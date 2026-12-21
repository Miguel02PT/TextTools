import {
  deleteDoc,
  doc,
  getDoc,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore'
import { getFirebaseClient } from './firebase-client'
import {
  createCloudWorkspaceDocument,
  parseCloudWorkspaceDocument,
  type WorkspaceSnapshot,
} from './workspace-storage'

const WORKSPACE_DOCUMENT_ID = 'current'

export class WorkspaceRevisionConflict extends Error {
  constructor() {
    super('The cloud workspace changed on another device.')
    this.name = 'WorkspaceRevisionConflict'
  }
}

function getWorkspaceDocument(userId: string) {
  if (!userId.trim()) throw new TypeError('A signed-in user is required.')
  const { database } = getFirebaseClient()
  return doc(database, 'users', userId, 'workspace', WORKSPACE_DOCUMENT_ID)
}

export async function loadCloudWorkspace(userId: string) {
  const snapshot = await getDoc(getWorkspaceDocument(userId))
  return snapshot.exists() ? parseCloudWorkspaceDocument(snapshot.data()) : null
}

export async function saveCloudWorkspace(
  userId: string,
  expectedRevision: number,
  workspace: WorkspaceSnapshot,
): Promise<number> {
  if (!Number.isSafeInteger(expectedRevision) || expectedRevision < 0) {
    throw new RangeError('The expected cloud workspace revision is invalid.')
  }

  const { database } = getFirebaseClient()
  const workspaceDocument = getWorkspaceDocument(userId)

  return runTransaction(database, async (transaction) => {
    const snapshot = await transaction.get(workspaceDocument)
    const currentRevision = snapshot.exists()
      ? snapshot.data().revision
      : 0

    if (
      typeof currentRevision !== 'number' ||
      !Number.isSafeInteger(currentRevision) ||
      currentRevision !== expectedRevision
    ) {
      throw new WorkspaceRevisionConflict()
    }

    const nextRevision = currentRevision + 1
    transaction.set(workspaceDocument, {
      ...createCloudWorkspaceDocument(workspace, nextRevision),
      updatedAt: serverTimestamp(),
    })
    return nextRevision
  })
}

export async function deleteCloudWorkspace(userId: string): Promise<void> {
  await deleteDoc(getWorkspaceDocument(userId))
}
