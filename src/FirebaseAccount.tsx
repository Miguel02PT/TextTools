import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  GoogleAuthProvider,
  linkWithPopup,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  reload,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth'
import { deleteDoc, doc } from 'firebase/firestore'
import { CalendarDays, Download, FileText, ListTodo, UserRound, X } from 'lucide-react'
import type { Locale } from './tool-logic'
import { getFirebaseClient, isFirebaseConfigured } from './firebase-client'
import {
  areWorkspaceSnapshotsEqual,
  hasWorkspaceData,
  readWorkspaceSnapshot,
  WORKSPACE_STORAGE_CHANGED_EVENT,
  WORKSPACE_STORAGE_KEYS,
  writeWorkspaceSnapshot,
  type WorkspaceSnapshot,
} from './workspace-storage'
import {
  loadCloudWorkspace,
  saveCloudWorkspace,
  WorkspaceRevisionConflict,
} from './firebase-workspace'

type Props = {
  locale: Locale
  site?: Record<string, string>
  open: boolean
  onClose: () => void
}

type PendingChoice = {
  cloudWorkspace: WorkspaceSnapshot | null
  revision: number
}

type SyncStatus = 'idle' | 'checking' | 'ready' | 'conflict' | 'local-only' | 'error' | 'verification'

type SyncBaseline = {
  revision: number
  fingerprint: string
}

const SYNC_BASELINE_PREFIX = 'texttools-cloud-sync-baseline:'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function getBaselineKey(userId: string) {
  return `${SYNC_BASELINE_PREFIX}${userId}`
}

function readSyncBaseline(userId: string): SyncBaseline | null {
  const serialized = window.localStorage.getItem(getBaselineKey(userId))
  if (!serialized) return null

  let value: unknown
  try {
    value = JSON.parse(serialized)
  } catch {
    throw new TypeError('The local sync checkpoint is invalid.')
  }

  if (
    !isRecord(value) ||
    typeof value.revision !== 'number' ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 0 ||
    typeof value.fingerprint !== 'string' ||
    !/^[a-f0-9]{64}$/u.test(value.fingerprint)
  ) {
    throw new TypeError('The local sync checkpoint has an unsupported format.')
  }

  return { revision: value.revision, fingerprint: value.fingerprint }
}

async function fingerprintWorkspace(workspace: WorkspaceSnapshot): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(workspace))
  const digest = await window.crypto.subtle.digest('SHA-256', bytes)
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
}

function errorCode(error: unknown): string {
  return isRecord(error) && typeof error.code === 'string' ? error.code : ''
}

function googleProvider() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return provider
}

function hasProvider(user: User, providerId: string) {
  return user.providerData.some((provider) => provider.providerId === providerId)
}

function downloadWorkspaceBackup(workspace: WorkspaceSnapshot, locale: Locale) {
  const content = JSON.stringify({
    format: 'texttools-local-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    workspace,
  }, null, 2)
  const blob = new Blob([content], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `texttools-backup-${new Intl.DateTimeFormat(locale).format(new Date()).replace(/[^\d-]/gu, '-')}.json`
  anchor.click()
  URL.revokeObjectURL(url)
}

export default function FirebaseAccount({ locale, site, open, onClose }: Props) {
  const [mode, setMode] = useState<'sign-in' | 'create' | 'reset-password' | 'reset-sent'>('sign-in')
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(!isFirebaseConfigured)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [acceptedCloudStorage, setAcceptedCloudStorage] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('idle')
  const [pendingChoice, setPendingChoice] = useState<PendingChoice | null>(null)
  const [deleteConfirmation, setDeleteConfirmation] = useState(false)
  const [isBusy, setIsBusy] = useState(false)
  const emailInputRef = useRef<HTMLInputElement>(null)
  const userRef = useRef<User | null>(null)
  const syncStatusRef = useRef<SyncStatus>('idle')
  const revisionRef = useRef(0)
  const syncedFingerprintRef = useRef<string | null>(null)
  const pendingChoiceRef = useRef<PendingChoice | null>(null)
  const runLocalSyncRef = useRef<() => Promise<void>>(async () => {})
  const refreshRemoteRef = useRef<() => Promise<void>>(async () => {})
  const initializeSyncRef = useRef<(currentUser: User) => Promise<void>>(async () => {})
  const labels = useCallback((key: string, fallback: string) => site?.[key] ?? fallback, [site])
  const updateSyncStatus = (nextStatus: SyncStatus) => {
    syncStatusRef.current = nextStatus
    setSyncStatus(nextStatus)
  }

  async function markSynchronized(
    userId: string,
    revision: number,
    workspace: WorkspaceSnapshot,
  ) {
    const fingerprint = await fingerprintWorkspace(workspace)
    window.localStorage.setItem(
      getBaselineKey(userId),
      JSON.stringify({ revision, fingerprint }),
    )
    revisionRef.current = revision
    syncedFingerprintRef.current = fingerprint
    setPendingChoice(null)
    updateSyncStatus('ready')
    setStatusMessage(labels('accountSyncReady', 'Your notes, tasks, and calendar are synced.'))
    setErrorMessage('')
  }

  async function applyCloudWorkspace(
    currentUser: User,
    revision: number,
    workspace: WorkspaceSnapshot,
  ) {
    writeWorkspaceSnapshot(window.localStorage, workspace)
    await markSynchronized(currentUser.uid, revision, workspace)
  }

  async function pushLocalWorkspace(
    currentUser: User,
    expectedRevision: number,
    workspace: WorkspaceSnapshot,
  ) {
    const nextRevision = await saveCloudWorkspace(currentUser.uid, expectedRevision, workspace)
    await markSynchronized(currentUser.uid, nextRevision, workspace)
    if (!areWorkspaceSnapshotsEqual(readWorkspaceSnapshot(window.localStorage), workspace)) {
      window.setTimeout(() => void runLocalSyncRef.current(), 0)
    }
  }

  async function initializeSync(currentUser: User) {
    if (!currentUser.emailVerified) {
      updateSyncStatus('verification')
      setStatusMessage(labels(
        'accountVerifyRequired',
        'Verify your email address before syncing your workspace.',
      ))
      return
    }

    updateSyncStatus('checking')
    setStatusMessage(labels('accountSyncChecking', 'Checking your cloud workspace…'))
    setErrorMessage('')

    try {
      const localWorkspace = readWorkspaceSnapshot(window.localStorage)
      const localFingerprint = await fingerprintWorkspace(localWorkspace)
      const baseline = readSyncBaseline(currentUser.uid)
      const remote = await loadCloudWorkspace(currentUser.uid)

      if (!remote) {
        revisionRef.current = 0
        syncedFingerprintRef.current = null
        if (hasWorkspaceData(localWorkspace)) {
          setPendingChoice({ cloudWorkspace: null, revision: 0 })
          updateSyncStatus('conflict')
          setStatusMessage(labels(
            'accountImportPrompt',
            'Your current device has saved data. Choose whether to upload it to your account.',
          ))
        } else {
          await markSynchronized(currentUser.uid, 0, localWorkspace)
        }
        return
      }

      const remoteFingerprint = await fingerprintWorkspace(remote.workspace)
      revisionRef.current = remote.revision
      if (
        !hasWorkspaceData(localWorkspace) ||
        localFingerprint === remoteFingerprint ||
        baseline?.fingerprint === localFingerprint
      ) {
        if (!areWorkspaceSnapshotsEqual(
          readWorkspaceSnapshot(window.localStorage),
          localWorkspace,
        )) {
          setPendingChoice({
            cloudWorkspace: remote.workspace,
            revision: remote.revision,
          })
          updateSyncStatus('conflict')
          setStatusMessage(labels(
            'accountConflictText',
            'This device and your cloud account have different saved data. Choose which copy to keep.',
          ))
          return
        }
        await applyCloudWorkspace(currentUser, remote.revision, remote.workspace)
        return
      }

      if (baseline?.fingerprint === remoteFingerprint) {
        syncedFingerprintRef.current = remoteFingerprint
        await pushLocalWorkspace(currentUser, remote.revision, localWorkspace)
        return
      }

      setPendingChoice({
        cloudWorkspace: remote.workspace,
        revision: remote.revision,
      })
      updateSyncStatus('conflict')
      setStatusMessage(labels(
        'accountConflictText',
        'This device and your cloud account have different saved data. Choose which copy to keep.',
      ))
    } catch (error) {
      console.error('Unable to prepare cloud workspace sync.', errorCode(error) || 'unknown error')
      updateSyncStatus('error')
      setErrorMessage(labels(
        'accountSyncError',
        'Sync could not be completed. Your data remains saved on this device.',
      ))
    }
  }

  async function saveLocalChanges() {
    const currentUser = userRef.current
    if (
      !currentUser ||
      !currentUser.emailVerified ||
      syncStatusRef.current !== 'ready' ||
      pendingChoiceRef.current
    ) return

    try {
      const workspace = readWorkspaceSnapshot(window.localStorage)
      const fingerprint = await fingerprintWorkspace(workspace)
      if (fingerprint === syncedFingerprintRef.current) return

      updateSyncStatus('checking')
      await pushLocalWorkspace(currentUser, revisionRef.current, workspace)
    } catch (error) {
      if (error instanceof WorkspaceRevisionConflict) {
        try {
          const remote = await loadCloudWorkspace(currentUser.uid)
          setPendingChoice({
            cloudWorkspace: remote?.workspace ?? null,
            revision: remote?.revision ?? 0,
          })
          updateSyncStatus('conflict')
          setStatusMessage(labels(
            'accountConflictText',
            'This device and your cloud account have different saved data. Choose which copy to keep.',
          ))
          return
        } catch (loadError) {
          console.error('Unable to load conflicting cloud workspace.', errorCode(loadError) || 'unknown error')
        }
      } else {
        console.error('Unable to sync local workspace changes.', errorCode(error) || 'unknown error')
      }
      updateSyncStatus('error')
      setErrorMessage(labels(
        'accountSyncError',
        'Sync could not be completed. Your data remains saved on this device.',
      ))
    }
  }

  async function refreshRemoteWorkspace() {
    const currentUser = userRef.current
    if (
      !currentUser ||
      !currentUser.emailVerified ||
      syncStatusRef.current !== 'ready' ||
      pendingChoiceRef.current
    ) return

    try {
      const remote = await loadCloudWorkspace(currentUser.uid)
      if (!remote) {
        if (revisionRef.current > 0) {
          setPendingChoice({ cloudWorkspace: null, revision: 0 })
          updateSyncStatus('conflict')
          setStatusMessage(labels(
            'accountConflictText',
            'This device and your cloud account have different saved data. Choose which copy to keep.',
          ))
        }
        return
      }
      if (remote.revision === revisionRef.current) return

      const localWorkspace = readWorkspaceSnapshot(window.localStorage)
      const localFingerprint = await fingerprintWorkspace(localWorkspace)
      if (localFingerprint === syncedFingerprintRef.current) {
        if (!areWorkspaceSnapshotsEqual(
          readWorkspaceSnapshot(window.localStorage),
          localWorkspace,
        )) {
          setPendingChoice({
            cloudWorkspace: remote.workspace,
            revision: remote.revision,
          })
          updateSyncStatus('conflict')
          setStatusMessage(labels(
            'accountConflictText',
            'This device and your cloud account have different saved data. Choose which copy to keep.',
          ))
          return
        }
        await applyCloudWorkspace(currentUser, remote.revision, remote.workspace)
        return
      }

      const remoteFingerprint = await fingerprintWorkspace(remote.workspace)
      if (remoteFingerprint === syncedFingerprintRef.current) {
        revisionRef.current = remote.revision
        await markSynchronized(currentUser.uid, remote.revision, remote.workspace)
        return
      }

      setPendingChoice({
        cloudWorkspace: remote.workspace,
        revision: remote.revision,
      })
      updateSyncStatus('conflict')
      setStatusMessage(labels(
        'accountConflictText',
        'This device and your cloud account have different saved data. Choose which copy to keep.',
      ))
    } catch (error) {
      console.error('Unable to refresh cloud workspace.', errorCode(error) || 'unknown error')
      setErrorMessage(labels(
        'accountSyncError',
        'Sync could not be completed. Your data remains saved on this device.',
      ))
    }
  }

  useEffect(() => {
    userRef.current = user
    syncStatusRef.current = syncStatus
    pendingChoiceRef.current = pendingChoice
    runLocalSyncRef.current = saveLocalChanges
    refreshRemoteRef.current = refreshRemoteWorkspace
    initializeSyncRef.current = initializeSync
  })

  useEffect(() => {
    if (!isFirebaseConfigured) return

    let active = true
    let initializationErrorFrame = 0
    try {
      const { auth } = getFirebaseClient()
      const unsubscribe = onAuthStateChanged(
        auth,
        (nextUser) => {
          if (!active) return
          setUser(nextUser)
          userRef.current = nextUser
          if (nextUser) void initializeSyncRef.current(nextUser)
          else {
            setPendingChoice(null)
            updateSyncStatus('idle')
            setStatusMessage('')
            setErrorMessage('')
            syncedFingerprintRef.current = null
            revisionRef.current = 0
          }
          setAuthReady(true)
        },
        (error) => {
          if (!active) return
          console.error('Firebase authentication state could not be loaded.', errorCode(error) || 'unknown error')
          setErrorMessage(labels('accountSyncError', 'Account status could not be loaded.'))
          setAuthReady(true)
        },
      )
      return () => {
        active = false
        unsubscribe()
      }
    } catch (error) {
      console.error('Firebase account service is unavailable.', errorCode(error) || 'unknown error')
      initializationErrorFrame = window.requestAnimationFrame(() => {
        if (!active) return
        setErrorMessage(labels('accountNotConfigured', 'Cloud accounts are not configured on this site yet.'))
        setAuthReady(true)
      })
      return () => {
        active = false
        window.cancelAnimationFrame(initializationErrorFrame)
      }
    }
  }, [labels])

  useEffect(() => {
    let timer = 0
    const queueSync = () => {
      if (syncStatusRef.current !== 'ready' || !userRef.current) return
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        void runLocalSyncRef.current()
      }, 700)
    }
    const handleWorkspaceChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ keys: string[] }>).detail
      if (detail?.keys.some((key) => (WORKSPACE_STORAGE_KEYS as readonly string[]).includes(key))) {
        queueSync()
      }
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || (WORKSPACE_STORAGE_KEYS as readonly string[]).includes(event.key)) {
        queueSync()
      }
    }
    const handleVisible = () => {
      if (document.visibilityState === 'visible') void refreshRemoteRef.current()
    }

    window.addEventListener(WORKSPACE_STORAGE_CHANGED_EVENT, handleWorkspaceChanged)
    window.addEventListener('storage', handleStorage)
    window.addEventListener('focus', handleVisible)
    document.addEventListener('visibilitychange', handleVisible)
    window.addEventListener('online', handleVisible)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener(WORKSPACE_STORAGE_CHANGED_EVENT, handleWorkspaceChanged)
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('focus', handleVisible)
      document.removeEventListener('visibilitychange', handleVisible)
      window.removeEventListener('online', handleVisible)
    }
  }, [])

  useEffect(() => {
    if (open && mode !== 'reset-sent') emailInputRef.current?.focus()
  }, [open, authReady, mode])

  async function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setStatusMessage('')
    if (!isFirebaseConfigured) {
      setErrorMessage(labels('accountNotConfigured', 'Cloud accounts are not configured on this site yet.'))
      return
    }
    if (!acceptedCloudStorage) {
      setErrorMessage(labels(
        'accountConsentRequired',
        'Confirm that you understand which data is stored in your cloud account.',
      ))
      return
    }
    setIsBusy(true)
    try {
      const { auth } = getFirebaseClient()
      if (mode === 'create') {
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password)
        await sendEmailVerification(credential.user)
        setPassword('')
        setStatusMessage(labels(
          'accountVerifySent',
          'Check your email to verify your account before syncing.',
        ))
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password)
        setPassword('')
      }
    } catch (error) {
      console.error('Firebase sign-in failed.', errorCode(error) || 'unknown error')
      setErrorMessage(getAccountErrorMessage(errorCode(error), labels))
    } finally {
      setIsBusy(false)
    }
  }

  async function signInWithGoogle() {
    setErrorMessage('')
    setStatusMessage('')
    if (!isFirebaseConfigured) {
      setErrorMessage(labels('accountNotConfigured', 'Cloud accounts are not configured on this site yet.'))
      return
    }
    if (!acceptedCloudStorage) {
      setErrorMessage(labels(
        'accountConsentRequired',
        'Confirm that you understand which data is stored in your cloud account.',
      ))
      return
    }
    setIsBusy(true)
    try {
      await signInWithPopup(getFirebaseClient().auth, googleProvider())
    } catch (error) {
      console.error('Google sign-in failed.', errorCode(error) || 'unknown error')
      setErrorMessage(getAccountErrorMessage(errorCode(error), labels))
    } finally {
      setIsBusy(false)
    }
  }

  async function linkGoogleSignIn() {
    if (!user) return
    setIsBusy(true)
    setErrorMessage('')
    setStatusMessage('')
    try {
      const credential = await linkWithPopup(user, googleProvider())
      setUser(credential.user)
      setStatusMessage(labels('accountGoogleLinked', 'Google sign-in is linked to this account.'))
    } catch (error) {
      console.error('Unable to link Google sign-in.', errorCode(error) || 'unknown error')
      setErrorMessage(getAccountErrorMessage(errorCode(error), labels))
    } finally {
      setIsBusy(false)
    }
  }

  async function resendVerification() {
    if (!user) return
    setIsBusy(true)
    setErrorMessage('')
    try {
      await sendEmailVerification(user)
      setStatusMessage(labels('accountVerifySent', 'A verification email has been sent.'))
    } catch (error) {
      const code = errorCode(error)
      console.error('Unable to send Firebase verification email.', code || 'unknown error')
      setErrorMessage(
        code === 'auth/too-many-requests'
          ? labels(
            'accountTooManyRequests',
            'Firebase is temporarily limiting verification emails. Check your inbox and spam folder, then wait before requesting another.',
          )
          : labels('accountSyncError', 'The email could not be sent. Please try again later.'),
      )
    } finally {
      setIsBusy(false)
    }
  }

  async function refreshVerifiedStatus() {
    if (!user) return
    setIsBusy(true)
    setErrorMessage('')
    try {
      await reload(user)
      if (user.emailVerified) {
        await user.getIdToken(true)
        setUser(user)
        await initializeSync(user)
      } else {
        setStatusMessage(labels(
          'accountVerifyRequired',
          'Verify your email address before syncing your workspace.',
        ))
      }
    } catch (error) {
      console.error('Unable to refresh Firebase verification status.', errorCode(error) || 'unknown error')
      setErrorMessage(labels('accountSyncError', 'Could not verify the account status. Please try again.'))
    } finally {
      setIsBusy(false)
    }
  }

  function beginPasswordReset() {
    setMode('reset-password')
    setPassword('')
    setErrorMessage('')
    setStatusMessage('')
  }

  async function submitPasswordReset(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setErrorMessage('')
    setStatusMessage('')
    if (!isFirebaseConfigured) {
      setErrorMessage(labels('accountNotConfigured', 'Cloud accounts are not configured on this site yet.'))
      return
    }
    if (!email.trim()) {
      setErrorMessage(labels('accountEmailRequired', 'Enter your email address first.'))
      return
    }
    setIsBusy(true)
    try {
      const { auth } = getFirebaseClient()
      await sendPasswordResetEmail(auth, email.trim())
      setMode('reset-sent')
      setStatusMessage(labels(
        'accountResetSent',
        'If an account exists for this address, check your inbox shortly. If nothing arrives, wait a while and try again.',
      ))
    } catch (error) {
      const code = errorCode(error)
      console.error('Firebase password reset request failed.', code || 'unknown error')
      // Keep account and rate-limit responses indistinguishable from accepted reset requests.
      if (code === 'auth/user-not-found' || code === 'auth/too-many-requests') {
        setMode('reset-sent')
        setStatusMessage(labels(
          'accountResetSent',
          'If an account exists for this address, check your inbox shortly. If nothing arrives, wait a while and try again.',
        ))
      } else if (code === 'auth/invalid-email') {
        setErrorMessage(labels('accountInvalidEmail', 'Enter a valid email address.'))
      } else {
        setErrorMessage(labels('accountResetError', 'We could not send the reset request. Please try again later.'))
      }
    } finally {
      setIsBusy(false)
    }
  }

  async function chooseCloudCopy() {
    if (!user || !pendingChoice?.cloudWorkspace) return
    setIsBusy(true)
    setErrorMessage('')
    try {
      await applyCloudWorkspace(
        user,
        pendingChoice.revision,
        pendingChoice.cloudWorkspace,
      )
    } catch (error) {
      console.error('Unable to restore the cloud workspace.', errorCode(error) || 'unknown error')
      updateSyncStatus('error')
      setErrorMessage(labels('accountSyncError', 'Cloud data could not be restored. Local data was kept.'))
    } finally {
      setIsBusy(false)
    }
  }

  async function chooseLocalCopy() {
    if (!user || !pendingChoice) return
    setIsBusy(true)
    setErrorMessage('')
    try {
      await pushLocalWorkspace(
        user,
        pendingChoice.revision,
        readWorkspaceSnapshot(window.localStorage),
      )
    } catch (error) {
      if (error instanceof WorkspaceRevisionConflict) {
        try {
          const latest = await loadCloudWorkspace(user.uid)
          setPendingChoice({
            cloudWorkspace: latest?.workspace ?? null,
            revision: latest?.revision ?? 0,
          })
          setErrorMessage(labels(
            'accountConflictRetry',
            'The cloud changed again. Review the latest copy and choose again.',
          ))
        } catch (loadError) {
          console.error('Unable to reload the latest cloud workspace.', errorCode(loadError) || 'unknown error')
          setErrorMessage(labels('accountSyncError', 'The latest cloud data could not be loaded.'))
        }
      } else {
        console.error('Unable to upload the local workspace.', errorCode(error) || 'unknown error')
        setErrorMessage(labels('accountSyncError', 'Local data could not be uploaded. It remains on this device.'))
      }
    } finally {
      setIsBusy(false)
    }
  }

  async function handleSignOut() {
    setIsBusy(true)
    setErrorMessage('')
    try {
      await signOut(getFirebaseClient().auth)
      setPassword('')
    } catch (error) {
      console.error('Firebase sign-out failed.', errorCode(error) || 'unknown error')
      setErrorMessage(labels('accountSyncError', 'Could not sign out. Please try again.'))
    } finally {
      setIsBusy(false)
    }
  }

  function keepLocalOnly() {
    setPendingChoice(null)
    updateSyncStatus('local-only')
    setErrorMessage('')
    setStatusMessage(labels(
      'accountLocalOnly',
      'Cloud sync is paused. Your data remains on this device.',
    ))
  }

  async function handleDeleteAccount() {
    const usesGoogle = user ? hasProvider(user, 'google.com') : false
    const usesPassword = user ? hasProvider(user, 'password') : false
    if (!user || (!usesGoogle && !usesPassword) || (!usesGoogle && !password)) {
      setErrorMessage(labels('accountPasswordRequired', 'Enter your password to delete the account.'))
      return
    }
    setIsBusy(true)
    setErrorMessage('')
    try {
      const { database } = getFirebaseClient()
      if (usesGoogle) {
        await reauthenticateWithPopup(user, googleProvider())
      } else if (user.email) {
        const credential = EmailAuthProvider.credential(user.email, password)
        await reauthenticateWithCredential(user, credential)
      } else {
        throw new Error('The account has no supported reauthentication method.')
      }
      if (user.emailVerified) {
        await deleteDoc(doc(database, 'users', user.uid, 'workspace', 'current'))
      }
      await deleteUser(user)
      window.localStorage.removeItem(getBaselineKey(user.uid))
      setDeleteConfirmation(false)
      setPassword('')
      setStatusMessage(labels(
        'accountDeleted',
        'Your cloud workspace and account were deleted. Local data remains on this device.',
      ))
    } catch (error) {
      console.error('Firebase account deletion failed.', errorCode(error) || 'unknown error')
      setErrorMessage(labels(
        'accountDeleteError',
        'The account could not be fully deleted. Your local data remains on this device.',
      ))
    } finally {
      setIsBusy(false)
    }
  }

  const closeDialog = () => {
    onClose()
    setMode('sign-in')
    setPassword('')
    setErrorMessage('')
    setStatusMessage('')
  }
  const hasGoogleSignIn = user ? hasProvider(user, 'google.com') : false
  const hasPasswordSignIn = user ? hasProvider(user, 'password') : false
  const showAuthPanel = authReady && isFirebaseConfigured && !user

  return open
    ? createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/40 p-4"
          onKeyDown={(event) => {
            if (event.key === 'Escape' && !isBusy) closeDialog()
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="firebase-account-title"
            className={`firebase-account-dialog my-auto max-h-[calc(100dvh-2rem)] w-full overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl ${
              showAuthPanel ? 'max-w-5xl p-3 sm:p-4' : 'max-w-lg p-5 sm:p-7'
            }`}
          >
            <div className={showAuthPanel ? 'grid gap-3 md:grid-cols-[minmax(0,1.05fr)_minmax(19rem,0.95fr)]' : undefined}>
              <div className={showAuthPanel ? 'min-w-0 px-1 py-1 sm:px-3 sm:py-3 lg:px-7 lg:py-6' : undefined}>
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="mb-5 flex items-center gap-2 text-sm font-semibold tracking-tight text-slate-900">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white" aria-hidden="true">T</span>
                      TextToools
                    </p>
                    <h2 id="firebase-account-title" className="text-2xl font-semibold tracking-tight text-slate-950">
                      {mode === 'reset-password'
                        ? labels('accountResetTitle', 'Reset your password')
                        : mode === 'reset-sent'
                          ? labels('accountResetSentTitle', 'Check your email')
                          : user
                            ? labels('accountTitle', 'Your TextToools account')
                            : mode === 'create'
                              ? labels('accountCreateHeading', 'Create your TextToools account')
                              : labels('accountSignInHeading', 'Sign in to TextToools')}
                    </h2>
                    <p className="mt-2 max-w-md text-sm leading-6 text-slate-600">
                      {mode === 'reset-password'
                        ? labels(
                          'accountResetInstructions',
                          'Enter the email address for your account. If an account exists, we will send password reset instructions.',
                        )
                        : mode === 'reset-sent'
                          ? labels('accountResetCheckFolders', 'Check your inbox and spam folder.')
                          : user
                            ? labels(
                              'accountConsent',
                              'Optional sync stores your notes, tasks, and calendar in Firebase so you can access them on other devices. This data is not end-to-end encrypted.',
                            )
                            : labels(
                              'accountAuthIntro',
                              'Sign in to sync your notes, tasks, and calendar across devices. Sync is optional; the text tools work without an account.',
                            )}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeDialog}
                    aria-label={labels('accountClose', 'Close')}
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                  >
                    <X className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>

                {!authReady ? (
                  <p className="mt-5 text-sm text-slate-600" role="status">
                    {labels('accountSyncChecking', 'Checking account availability…')}
                  </p>
                ) : !isFirebaseConfigured ? (
                  <p className="mt-5 rounded-lg bg-amber-50 p-3 text-sm text-amber-900" role="status">
                    {labels(
                      'accountNotConfigured',
                      'Cloud sync is not configured on this site yet. Your data remains local.',
                    )}
                  </p>
                ) : user ? (
                  <div className="mt-5 space-y-4">
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200">
                      <UserRound className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        {labels('accountConnectedAs', 'Signed in as')}
                      </p>
                      <p className="break-all text-sm font-semibold text-slate-900">
                        {user.email ?? labels('accountEmailUnavailable', 'Email unavailable')}
                      </p>
                    </div>
                  </div>
                  <span className={`inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-2.5 py-1 text-xs font-medium ${
                    user.emailVerified
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-900'
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${
                      user.emailVerified ? 'bg-emerald-600' : 'bg-amber-600'
                    }`} aria-hidden="true" />
                    {user.emailVerified
                      ? labels('accountVerified', 'Email verified')
                      : labels('accountUnverified', 'Email not verified')}
                  </span>
                </div>
                {!user.emailVerified ? (
                  <div className="space-y-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
                    <p>{labels('accountVerifyRequired', 'Verify your email address before syncing your workspace.')}</p>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={isBusy} onClick={() => void resendVerification()} className="rounded-md border border-amber-300 px-3 py-2 font-medium hover:bg-amber-100 disabled:opacity-50">
                        {labels('accountResendVerification', 'Send verification email')}
                      </button>
                      <button type="button" disabled={isBusy} onClick={() => void refreshVerifiedStatus()} className="rounded-md border border-amber-300 px-3 py-2 font-medium hover:bg-amber-100 disabled:opacity-50">
                        {labels('accountCheckVerification', 'I verified my email')}
                      </button>
                    </div>
                  </div>
                ) : null}

                {syncStatus === 'checking' ? (
                  <p role="status" className="text-sm text-slate-600">
                    {labels('accountSyncing', 'Syncing your workspace…')}
                  </p>
                ) : null}

                {syncStatus === 'conflict' && pendingChoice ? (
                  <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                    <p className="font-semibold">{labels('accountConflictTitle', 'Choose which saved copy to keep')}</p>
                    <p>{statusMessage || labels('accountConflictText', 'This device and your cloud account have different saved data.')}</p>
                    <div className="flex flex-wrap gap-2">
                      {pendingChoice.cloudWorkspace ? (
                        <button type="button" disabled={isBusy} onClick={() => void chooseCloudCopy()} className="rounded-md bg-slate-900 px-3 py-2 font-medium text-white hover:bg-slate-700 disabled:opacity-50">
                          {labels('accountUseCloud', 'Use cloud copy on this device')}
                        </button>
                      ) : null}
                      <button type="button" disabled={isBusy} onClick={() => void chooseLocalCopy()} className="rounded-md border border-amber-400 px-3 py-2 font-medium hover:bg-amber-100 disabled:opacity-50">
                        {pendingChoice.cloudWorkspace
                          ? labels('accountReplaceCloud', 'Replace cloud copy with this device')
                          : labels('accountUploadLocal', 'Upload this device’s data')}
                      </button>
                      <button type="button" disabled={isBusy} onClick={keepLocalOnly} className="rounded-md border border-slate-300 px-3 py-2 font-medium hover:bg-white disabled:opacity-50">
                        {labels('accountKeepLocal', 'Keep using this device only')}
                      </button>
                    </div>
                  </div>
                ) : null}

                {syncStatus === 'ready' || syncStatus === 'local-only' ? (
                  <p role="status" className="text-sm text-emerald-800">
                    {syncStatus === 'ready'
                      ? labels('accountSyncReady', 'Your notes, tasks, and calendar are synced.')
                      : labels('accountLocalOnly', 'Cloud sync is paused. Your data remains on this device.')}
                  </p>
                ) : null}

                {statusMessage && syncStatus !== 'conflict' ? (
                  <p role="status" className="text-sm text-slate-600">{statusMessage}</p>
                ) : null}
                {errorMessage ? (
                  <p role="alert" className="text-sm text-red-700">{errorMessage}</p>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {syncStatus === 'local-only' || syncStatus === 'error' ? (
                    <button type="button" disabled={isBusy} onClick={() => void initializeSync(user)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
                      {labels('accountSyncNow', 'Sync now')}
                    </button>
                  ) : null}
                  <button type="button" onClick={() => downloadWorkspaceBackup(readWorkspaceSnapshot(window.localStorage), locale)} className="inline-flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">
                    <Download className="h-4 w-4" aria-hidden="true" />
                    {labels('accountExport', 'Download backup')}
                  </button>
                  {!hasGoogleSignIn ? (
                    <button type="button" disabled={isBusy} onClick={() => void linkGoogleSignIn()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
                      {labels('accountLinkGoogle', 'Add Google sign-in')}
                    </button>
                  ) : null}
                  <button type="button" disabled={isBusy} onClick={() => void handleSignOut()} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50">
                    {labels('accountSignOut', 'Sign out')}
                  </button>
                  <button type="button" disabled={isBusy} onClick={() => setDeleteConfirmation((current) => !current)} className="rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50">
                    {labels('accountDelete', 'Delete account')}
                  </button>
                </div>

                {deleteConfirmation ? (
                  <div className="space-y-3 rounded-lg border border-red-300 bg-red-50 p-3">
                    <p className="text-sm text-red-900">
                      {labels('accountDeletePrompt', 'This deletes your cloud workspace and account. Local data on this device will remain.')}
                    </p>
                    {hasGoogleSignIn ? (
                      <p className="text-sm text-red-900">
                        {labels('accountDeleteGoogleReauth', 'You will confirm this account with Google before deletion.')}
                      </p>
                    ) : hasPasswordSignIn ? (
                      <label className="grid gap-1 text-sm font-medium text-red-950">
                        {labels('accountPassword', 'Password')}
                        <input
                          type="password"
                          autoComplete="current-password"
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          className="rounded-lg border border-red-300 bg-white px-3 py-2 text-slate-900"
                        />
                      </label>
                    ) : null}
                    <div className="flex gap-2">
                      <button type="button" disabled={isBusy} onClick={() => void handleDeleteAccount()} className="rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white hover:bg-red-800 disabled:opacity-50">
                        {labels('accountDeleteConfirm', 'Delete cloud data and account')}
                      </button>
                      <button type="button" disabled={isBusy} onClick={() => setDeleteConfirmation(false)} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-white disabled:opacity-50">
                        {labels('accountCancel', 'Cancel')}
                      </button>
                    </div>
                  </div>
                ) : null}
                  </div>
                ) : mode === 'reset-sent' ? (
                  <div className="mt-6 space-y-5">
                    <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-700 ring-1 ring-slate-200">
                        <FileText className="h-5 w-5" aria-hidden="true" />
                      </span>
                      <p role="status" className="pt-1 text-sm leading-6 text-slate-700">
                        {statusMessage || labels(
                          'accountResetSent',
                          'If an account exists for this address, a password reset email will arrive shortly.',
                        )}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setEmail('')
                          setMode('reset-password')
                          setErrorMessage('')
                          setStatusMessage('')
                        }}
                        className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
                      >
                        {labels('accountUseDifferentEmail', 'Use a different email')}
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setMode('sign-in')
                          setErrorMessage('')
                          setStatusMessage('')
                        }}
                        className="rounded-lg px-4 py-2.5 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
                      >
                        {labels('accountSignIn', 'Back to sign in')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <form
                    className="mt-6 space-y-4"
                    onSubmit={(event) => void (
                      mode === 'reset-password'
                        ? submitPasswordReset(event)
                        : submitAuth(event)
                    )}
                  >
                    {mode !== 'reset-password' ? (
                      <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1" aria-label="Account options">
                        {(['sign-in', 'create'] as const).map((nextMode) => (
                          <button
                            key={nextMode}
                            type="button"
                            aria-pressed={mode === nextMode}
                            disabled={isBusy}
                            onClick={() => {
                              setMode(nextMode)
                              setErrorMessage('')
                              setStatusMessage('')
                            }}
                            className={`rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50 ${
                              mode === nextMode
                                ? 'bg-white text-slate-950 shadow-sm'
                                : 'text-slate-600 hover:text-slate-950'
                            }`}
                          >
                            {nextMode === 'create'
                              ? labels('accountCreate', 'Create account')
                              : labels('accountSignIn', 'Sign in')}
                          </button>
                        ))}
                      </div>
                    ) : null}

                    <label className="grid gap-1.5 text-sm font-medium text-slate-800">
                      {labels('accountEmail', 'Email')}
                      <input
                        ref={emailInputRef}
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                      />
                    </label>

                    {mode !== 'reset-password' ? (
                      <>
                        <div>
                          <label className="grid gap-1.5 text-sm font-medium text-slate-800">
                            {labels('accountPassword', 'Password')}
                            <input
                              type="password"
                              autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                              minLength={8}
                              required
                              value={password}
                              onChange={(event) => setPassword(event.target.value)}
                              className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                            />
                          </label>
                          {mode === 'sign-in' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={beginPasswordReset}
                              className="mt-2 text-sm font-medium text-slate-600 underline underline-offset-4 transition hover:text-slate-950 disabled:opacity-50"
                            >
                              {labels('accountResetPassword', 'Forgot password?')}
                            </button>
                          ) : null}
                        </div>
                        <label className="flex items-start gap-2.5 text-sm leading-5 text-slate-600">
                          <input
                            type="checkbox"
                            checked={acceptedCloudStorage}
                            onChange={(event) => setAcceptedCloudStorage(event.target.checked)}
                            className="mt-1 h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900"
                          />
                          <span>{labels(
                            'accountConsent',
                            'I understand that notes, tasks, and calendar entries are stored in Firebase for syncing and are not end-to-end encrypted.',
                          )}</span>
                        </label>
                      </>
                    ) : null}

                    {errorMessage ? (
                      <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
                        {errorMessage}
                      </p>
                    ) : null}
                    {statusMessage ? (
                      <p role="status" className="text-sm text-slate-600">{statusMessage}</p>
                    ) : null}

                    {mode === 'reset-password' ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        <button
                          type="submit"
                          disabled={isBusy}
                          className="rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                          {isBusy
                            ? labels('accountWorking', 'Please wait…')
                            : labels('accountSendReset', 'Send reset link')}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setMode('sign-in')
                            setErrorMessage('')
                            setStatusMessage('')
                          }}
                          className="rounded-lg border border-slate-300 px-4 py-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                          {labels('accountSignIn', 'Back to sign in')}
                        </button>
                      </div>
                    ) : (
                      <>
                        <button
                          type="submit"
                          disabled={isBusy}
                          className="w-full rounded-lg bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                          {isBusy
                            ? labels('accountWorking', 'Please wait…')
                            : mode === 'create'
                              ? labels('accountCreate', 'Create account')
                              : labels('accountSignIn', 'Sign in')}
                        </button>
                        <div className="flex items-center gap-3 py-1 text-xs text-slate-500">
                          <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                          <span>{labels('accountOrContinue', 'or continue with')}</span>
                          <span className="h-px flex-1 bg-slate-200" aria-hidden="true" />
                        </div>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void signInWithGoogle()}
                          className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-50"
                        >
                          {labels('accountGoogleSignIn', 'Continue with Google')}
                        </button>
                      </>
                    )}
                  </form>
                )}

                <div className="mt-5 border-t border-slate-200 pt-4">
                  <button type="button" onClick={closeDialog} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
                    {labels('accountClose', 'Close')}
                  </button>
                </div>
              </div>

              {showAuthPanel ? (
                <aside
                  aria-labelledby="firebase-account-panel-title"
                  className="relative hidden min-h-[480px] flex-col justify-between overflow-hidden rounded-xl bg-slate-50 p-7 text-slate-950 ring-1 ring-inset ring-slate-200 md:flex lg:p-9"
                >
                  <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full border border-slate-200">
                    <span className="absolute inset-6 rounded-full border border-slate-200" />
                    <span className="absolute inset-12 rounded-full border border-slate-200" />
                  </div>
                  <div className="relative">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                      {labels('accountPanelKicker', 'Optional cloud sync')}
                    </p>
                    <h3 id="firebase-account-panel-title" className="mt-4 max-w-sm text-3xl font-semibold leading-tight tracking-tight">
                      {labels('accountPanelHeading', 'Your workspace, on your terms')}
                    </h3>
                    <p className="mt-4 max-w-sm text-sm leading-6 text-slate-600">
                      {labels(
                        'accountPanelCopy',
                        'Keep notes, tasks, and calendar events available across your devices. You choose whether to sync; the text tools work without an account.',
                      )}
                    </p>
                  </div>
                  <div aria-hidden="true" className="relative mt-10 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                      <span className="h-2.5 w-24 rounded-full bg-slate-200" />
                      <span className="h-2.5 w-10 rounded-full bg-slate-100" />
                    </div>
                    <div className="mt-4 grid grid-cols-3 gap-3">
                      {[FileText, ListTodo, CalendarDays].map((Icon, index) => (
                        <div key={index} className="rounded-lg bg-slate-50 p-3">
                          <Icon className="h-4 w-4 text-slate-600" />
                          <span className="mt-3 block h-1.5 w-full rounded-full bg-slate-200" />
                          <span className="mt-1.5 block h-1.5 w-2/3 rounded-full bg-slate-100" />
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
                      <span className="block h-2 w-full rounded-full bg-slate-100" />
                      <span className="block h-2 w-4/5 rounded-full bg-slate-100" />
                      <span className="block h-2 w-3/5 rounded-full bg-slate-100" />
                    </div>
                  </div>
                </aside>
              ) : null}
            </div>
          </section>
        </div>,
        document.body,
      )
    : null
}

function getAccountErrorMessage(
  code: string,
  labels: (key: string, fallback: string) => string,
) {
  switch (code) {
    case 'auth/invalid-email':
      return labels('accountInvalidEmail', 'Enter a valid email address.')
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return labels('accountInvalidCredentials', 'The email or password is not correct.')
    case 'auth/account-exists-with-different-credential':
      return labels(
        'accountProviderAlreadyExists',
        'An account already uses this email. Sign in with its current method, then link Google from your account.',
      )
    case 'auth/email-already-in-use':
      return labels(
        'accountEmailAlreadyInUse',
        'An account already uses this email. Sign in with its current method instead.',
      )
    case 'auth/credential-already-in-use':
      return labels(
        'accountGoogleAlreadyLinked',
        'This Google account is already linked to another TextTools account.',
      )
    case 'auth/too-many-requests':
      return labels(
        'accountTooManyRequests',
        'Firebase is temporarily limiting requests. Wait before trying again.',
      )
    case 'auth/popup-closed-by-user':
      return labels('accountGoogleCancelled', 'Google sign-in was cancelled.')
    case 'auth/popup-blocked':
      return labels('accountGooglePopupBlocked', 'Your browser blocked the sign-in window. Allow pop-ups and try again.')
    default:
      return labels('accountAuthError', 'The account request failed. Check your details and try again.')
  }
}
