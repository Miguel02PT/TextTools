import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { LucideIcon } from 'lucide-react'
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Braces,
  CalendarDays,
  ClipboardList,
  Clock3,
  ChevronDown,
  Copy,
  Download,
  FileText,
  Grid2X2,
  Hash,
  List,
  ListFilter,
  ListOrdered,
  Moon,
  Plus,
  Replace,
  Rows3,
  Search,
  Sun,
  Trash2,
  Type,
  UserRound,
  Wand2,
  Volume2,
  X,
} from 'lucide-react'
import importedToolGuides from './tool-pages.json'
import CalendarPage from './CalendarPage'
import { getBrowserLocaleSuggestion } from './browser-language'
import { createGoogleAnalyticsCommand } from './google-analytics'
import { meetingRecapTemplate } from './meeting-recap-template'
import { projectCommunicationPlanTemplate } from './project-communication-plan-template'
import { storageConflictMessage } from './storage-conflict'
import {
  DAILY_TODO_LIST_STORAGE_KEY,
  WORKSPACE_STORAGE_CHANGED_EVENT,
  removeWorkspaceStorageItem,
  setWorkspaceStorageItem,
} from './workspace-storage'
import {
  sendToolAnalyticsEvent,
  type ToolAnalyticsEvent,
} from './analytics'
import {
  CALENDAR_EVENTS_STORAGE_KEY,
  createCalendarEventId,
  getCalendarEventColor,
  getCalendarEventEndTime,
  parseCalendarEvents,
  serializeCalendarEvents,
  type CalendarEvent,
} from './calendar-logic'
import {
  BROWSER_NOTEPAD_STORAGE_KEY,
  buildMeetingAgenda,
  buildMeetingMinutes,
  cleanText,
  computeMetrics,
  convertCase,
  formatJsonText,
  formatReadingTime,
  generateLoremText,
  getToolOutputContent,
  BLOG_POSTS_PER_PAGE,
  getBlogPageCount,
  getBlogPostsForLocale,
  getBlogPaginationItems,
  getBlogPagePath,
  getHomeFeaturedTools,
  getLocalDateInputValue,
  getCurrentIsoTimestamp,
  formatTodoList,
  getTodoDownloadFilename,
  parseBrowserNotes,
  parseTodoLists,
  serializeBrowserNotes,
  removeDuplicateLines,
  compareText,
  formatTextDiff,
  formatSelectedLinesAsList,
  replaceMatches,
  resolveRouteKind,
  getBrowserNoteDownloadFilename,
  splitSpeechText,
  sortLines,
  type BrowserNote,
  type CaseFormat,
  type MeetingAgendaLabels,
  type MeetingMinutesAction,
  type MeetingMinutesDraft,
  type MeetingMinutesLabels,
  type SpeechToolLabels,
  type JsonFormatMode,
  type Locale,
  type SortMode,
  type TodoItem,
  type TodoLists,
  type ToolId,
} from './tool-logic'

const FirebaseAccount = lazy(() => import('./FirebaseAccount'))

type Category = 'Writing' | 'Text Cleaning' | 'Text Formatting' | 'Text Analysis'

type TurnstileApi = {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string
      action: 'contact' | 'bug' | 'newsletter'
      callback: (token: string) => void
      'expired-callback': () => void
      'error-callback': () => void
    },
  ) => string
  remove: (widgetId: string) => void
}
const defaultSpeechToolLabels: SpeechToolLabels = {
  textLabel: 'Text to read aloud',
  placeholder: 'Paste or type text to hear it read aloud...',
  voice: 'Voice',
  defaultVoice: 'Device default',
  localVoice: 'local voice',
  networkVoice: 'network voice',
  voiceHint: 'Available voices depend on your browser and device.',
  rate: 'Speed',
  pitch: 'Pitch',
  play: 'Read aloud',
  pause: 'Pause',
  resume: 'Resume',
  stop: 'Stop',
  ready: 'Ready to read.',
  speaking: 'Reading aloud...',
  paused: 'Speech paused.',
  emptyText: 'Enter text before starting playback.',
  unsupported: 'Text-to-speech is not available in this browser.',
  playbackError: 'Speech could not be played. Try another voice or browser.',
  privacyHint: 'TextToools does not receive the text. Selected browser voices may use local or network services; check the provider terms.',
  characterCount: 'Characters',
  characterLimitHint: 'Up to 15,000 characters.',
}
type MeetingMinutesActionDraft = MeetingMinutesAction & { id: string }
type MeetingMinutesForm = Omit<MeetingMinutesDraft, 'actionItems'> & {
  actionItems: MeetingMinutesActionDraft[]
}
type SpeechPlaybackState = 'idle' | 'speaking' | 'paused'

const createEmptyMeetingMinutesForm = (): MeetingMinutesForm => ({
  meetingTitle: '',
  date: '',
  facilitator: '',
  attendees: '',
  objective: '',
  discussionNotes: '',
  decisions: '',
  actionItems: [],
  openQuestions: '',
})

declare global {
  interface Window {
    turnstile?: TurnstileApi
  }
}

type Tool = {
  id: ToolId
  name: string
  description: string
  category: Category
  icon: LucideIcon
}

type ToolGuide = {
  id: string
  heading: string
  intro: string
  comparisonLabels?: {
    original: string
    revised: string
    added: string
    removed: string
    unchanged: string
    tooLarge: string
  }
  formatterLabels?: {
    formatMode: string
    pretty: string
    minify: string
    indentation: string
    twoSpaces: string
    fourSpaces: string
    validJson: string
    invalidJson: string
  }
  agendaLabels?: MeetingAgendaLabels
  minutesLabels?: MeetingMinutesLabels
  speechLabels?: SpeechToolLabels
  sections: {
    heading: string
    paragraphs: string[]
    bullets?: string[]
    example?: {
      input: string
      output: string
    }
  }[]
  faqs: {
    question: string
    answer: string
  }[]
}

const emptyJsonFormatterResult = { output: '', error: null }
const emptyMeetingAgendaResult = { output: '', error: null }

type LocalizedToolGuide = Omit<ToolGuide, 'id'> & {
  name: string
  description: string
  title: string
  meta: string
}
type BlogSection = {
  heading: string
  paragraphs: string[]
  bullets?: string[]
  paragraphsAfterBullets?: string[]
  examples?: {
    text: string
    count: number
    explanation: string
    unit?: string
  }[]
}
export type BlogPost = {
  slug: string
  published: string
  modified?: string
  englishOnly?: boolean
  locales?: Locale[]
  title: string
  description: string
  summary: string
  image: string
  imageAlt: string
  sections: BlogSection[]
  sources?: { title: string; publisher: string; url: string }[]
}
export type LocalizedContent = {
  site: Record<string, string>
  inline?: Record<string, string>
  tools: Record<ToolId, LocalizedToolGuide>
  blog: {
    title: string
    description: string
    intro: string
    posts: Record<string, Omit<BlogPost, 'slug' | 'published'>>
  }
}

const GA_MEASUREMENT_ID = 'G-CDBK2W6TB0'
const ANALYTICS_CONSENT_STORAGE_KEY = 'texttools-ga4-consent'
const GOOGLE_ANALYTICS_SCRIPT_ID = 'google-analytics-script'
const ANALYTICS_CONSENT_CHANGE_EVENT = 'texttools-analytics-consent-change'
const TOOL_MENU_CLOSE_DISTANCE = 64

type AnalyticsConsent = 'accepted' | 'rejected' | null
let analyticsConsentMemoryFallback: AnalyticsConsent = null
let analyticsConsentStorageUnavailable = false

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
    [key: `ga-disable-${string}`]: boolean | undefined
  }
}

function getAnalyticsConsentSnapshot(): AnalyticsConsent {
  if (analyticsConsentStorageUnavailable) return analyticsConsentMemoryFallback

  try {
    const storedConsent = window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)
    return storedConsent === 'accepted' || storedConsent === 'rejected'
      ? storedConsent
      : null
  } catch (error) {
    analyticsConsentStorageUnavailable = true
    console.error('Unable to read the Google Analytics consent preference.', error)
    return analyticsConsentMemoryFallback
  }
}

function getServerAnalyticsConsentSnapshot(): AnalyticsConsent {
  return null
}

function subscribeToAnalyticsConsent(onChange: () => void) {
  window.addEventListener('storage', onChange)
  window.addEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, onChange)
  return () => {
    window.removeEventListener('storage', onChange)
    window.removeEventListener(ANALYTICS_CONSENT_CHANGE_EVENT, onChange)
  }
}

function saveAnalyticsConsent(consent: Exclude<AnalyticsConsent, null>) {
  analyticsConsentMemoryFallback = consent

  if (!analyticsConsentStorageUnavailable) {
    try {
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, consent)
    } catch (error) {
      analyticsConsentStorageUnavailable = true
      console.error('Unable to save the Google Analytics consent preference.', error)
    }
  }

  window.dispatchEvent(new Event(ANALYTICS_CONSENT_CHANGE_EVENT))
}

function clearGoogleAnalyticsCookies() {
  const cookieNames = document.cookie
    .split(';')
    .map((cookie) => cookie.split('=')[0].trim())
    .filter((name) => name === '_ga' || name.startsWith('_ga_'))

  for (const cookieName of cookieNames) {
    const domains = [undefined, window.location.hostname, `.${window.location.hostname}`]
    for (const domain of domains) {
      const domainAttribute = domain ? `; domain=${domain}` : ''
      document.cookie = `${cookieName}=; max-age=0; path=/${domainAttribute}; SameSite=Lax`
    }
  }
}

function loadGoogleAnalytics() {
  if (document.getElementById(GOOGLE_ANALYTICS_SCRIPT_ID)) return

  const dataLayer = window.dataLayer ?? []
  window.dataLayer = dataLayer
  const gtag = createGoogleAnalyticsCommand(dataLayer)
  window.gtag = gtag
  gtag('js', new Date())
  gtag('config', GA_MEASUREMENT_ID)

  const script = document.createElement('script')
  script.id = GOOGLE_ANALYTICS_SCRIPT_ID
  script.async = true
  script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
  document.head.appendChild(script)
}

const toolList: Tool[] = [
  {
    id: 'word-counter',
    name: 'Word Counter',
    description: 'Count words, characters, sentences, and paragraphs in a flash.',
    category: 'Text Analysis',
    icon: Hash,
  },
  {
    id: 'character-counter',
    name: 'Character Counter',
    description: 'Count characters, including whitespace, lines, and words.',
    category: 'Text Analysis',
    icon: FileText,
  },
  {
    id: 'case-converter',
    name: 'Case Converter',
    description: 'Switch between upper, lower, title, and more.',
    category: 'Text Formatting',
    icon: Type,
  },
  {
    id: 'text-cleaner',
    name: 'Text Cleaner',
    description: 'Trim, normalize spacing, and tidy messy text.',
    category: 'Text Cleaning',
    icon: Wand2,
  },
  {
    id: 'json-formatter',
    name: 'JSON Formatter & Validator',
    description: 'Format, minify, and validate JSON in your browser.',
    category: 'Text Formatting',
    icon: Braces,
  },
  {
    id: 'duplicate-lines',
    name: 'Remove Duplicate Lines',
    description: 'Deduplicate repeated lines while keeping the rest intact.',
    category: 'Text Cleaning',
    icon: Rows3,
  },
  {
    id: 'text-sorter',
    name: 'Text Sorter',
    description: 'Arrange lines alphabetically or reverse order.',
    category: 'Text Formatting',
    icon: ListFilter,
  },
  {
    id: 'find-replace',
    name: 'Find & Replace',
    description: 'Update repeated entries across your full text block.',
    category: 'Text Formatting',
    icon: Replace,
  },
  {
    id: 'text-diff',
    name: 'Compare Text',
    description: 'Compare two versions line by line and review what changed.',
    category: 'Text Analysis',
    icon: FileText,
  },
  {
    id: 'lorem-ipsum',
    name: 'Lorem Ipsum Generator',
    description: 'Generate instantly usable placeholder text for layouts.',
    category: 'Writing',
    icon: BookOpen,
  },
  {
    id: 'reading-time',
    name: 'Reading Time Calculator',
    description: 'Estimate how long it takes to read your content.',
    category: 'Text Analysis',
    icon: Clock3,
  },
  {
    id: 'text-to-speech',
    name: 'Text to Speech Reader',
    description: 'Listen to text with speech voices available in your browser or device.',
    category: 'Writing',
    icon: Volume2,
  },
  {
    id: 'keyword-density',
    name: 'Keyword Density Checker',
    description: 'See the most frequent words in your text.',
    category: 'Text Analysis',
    icon: BarChart3,
  },
  {
    id: 'browser-notepad',
    name: 'Browser Notepad',
    description: 'Write, organize, and copy notes in your browser.',
    category: 'Writing',
    icon: FileText,
  },
  {
    id: 'daily-todo-list',
    name: 'Daily To-Do List',
    description: 'Plan tasks by date and download a list for the selected day.',
    category: 'Writing',
    icon: CalendarDays,
  },
  {
    id: 'meeting-agenda-builder',
    name: 'Meeting Agenda Builder',
    description: 'Turn meeting topics into a clear agenda with an even time plan.',
    category: 'Writing',
    icon: ClipboardList,
  },
  {
    id: 'meeting-minutes-builder',
    name: 'Meeting Minutes Generator',
    description: 'Turn meeting notes into clear minutes, decisions, and assigned action items.',
    category: 'Writing',
    icon: FileText,
  },
]

const categories = ['All', 'Writing', 'Text Cleaning', 'Text Formatting', 'Text Analysis'] as const
const currentYear = new Date().getFullYear()
const toolGuides: ToolGuide[] = importedToolGuides
const englishGuideLinks: Record<string, { slug: string; title: string }[]> = {
  'how-to-write-meeting-minutes': [
    { slug: 'how-to-write-a-meeting-agenda', title: 'How to Write a Meeting Agenda' },
    { slug: 'how-to-write-meeting-action-items', title: 'How to Write Meeting Action Items' },
    { slug: 'how-to-write-a-meeting-recap-email', title: 'How to Write a Meeting Recap Email' },
    { slug: 'how-to-write-project-status-report', title: 'How to Write a Project Status Report' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
    { slug: 'how-to-write-project-handover-document', title: 'How to Write a Project Handover Document' },
  ],
  'how-to-write-a-meeting-agenda': [
    { slug: 'project-kickoff-meeting-template', title: 'Project Kickoff Meeting Template' },
    { slug: 'how-to-write-a-meeting-request-email', title: 'How to Write a Meeting Request Email' },
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-project-status-report', title: 'How to Write a Project Status Report' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
    { slug: 'how-to-write-project-handover-document', title: 'How to Write a Project Handover Document' },
  ],
  'how-to-write-meeting-action-items': [
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-a-meeting-agenda', title: 'How to Write a Meeting Agenda' },
    { slug: 'how-to-write-a-meeting-recap-email', title: 'How to Write a Meeting Recap Email' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
  ],
  'how-to-write-a-meeting-recap-email': [
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-meeting-action-items', title: 'How to Write Meeting Action Items' },
    { slug: 'how-to-write-follow-up-email', title: 'How to Write a Follow-Up Email' },
  ],
  'project-kickoff-meeting-template': [
    { slug: 'how-to-write-a-meeting-agenda', title: 'How to Write a Meeting Agenda' },
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-a-meeting-recap-email', title: 'How to Write a Meeting Recap Email' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
    { slug: 'project-risk-register-template', title: 'Project Risk Register Template' },
  ],
  'how-to-write-a-meeting-request-email': [
    { slug: 'how-to-write-a-meeting-agenda', title: 'How to Write a Meeting Agenda' },
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-follow-up-email', title: 'How to Write a Follow-Up Email' },
  ],
  'how-to-write-project-status-report': [
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-a-meeting-agenda', title: 'How to Write a Meeting Agenda' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
    { slug: 'how-to-write-project-handover-document', title: 'How to Write a Project Handover Document' },
    { slug: 'project-risk-register-template', title: 'Project Risk Register Template' },
    { slug: 'project-communication-plan-template', title: 'Project Communication Plan Template' },
  ],
  'project-communication-plan-template': [
    { slug: 'project-kickoff-meeting-template', title: 'Project Kickoff Meeting Template' },
    { slug: 'how-to-write-project-status-report', title: 'How to Write a Project Status Report' },
    { slug: 'project-risk-register-template', title: 'Project Risk Register Template' },
    { slug: 'how-to-write-project-handover-document', title: 'Project Handover Document' },
  ],
  'project-decision-log-template': [
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-a-meeting-agenda', title: 'How to Write a Meeting Agenda' },
    { slug: 'how-to-write-project-status-report', title: 'How to Write a Project Status Report' },
    { slug: 'how-to-write-project-handover-document', title: 'How to Write a Project Handover Document' },
    { slug: 'project-risk-register-template', title: 'Project Risk Register Template' },
  ],
  'how-to-write-project-handover-document': [
    { slug: 'how-to-write-meeting-minutes', title: 'How to Write Meeting Minutes' },
    { slug: 'how-to-write-project-status-report', title: 'How to Write a Project Status Report' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
    { slug: 'project-risk-register-template', title: 'Project Risk Register Template' },
  ],
  'project-risk-register-template': [
    { slug: 'how-to-write-project-status-report', title: 'How to Write a Project Status Report' },
    { slug: 'project-decision-log-template', title: 'Project Decision Log Template' },
    { slug: 'how-to-write-project-handover-document', title: 'How to Write a Project Handover Document' },
  ],
}
const informationPages = [
  { slug: 'faq', title: 'Frequently asked questions', label: 'FAQ' },
  { slug: 'about', title: 'About TextToools', label: 'About us' },
  { slug: 'privacy', title: 'Privacy', label: 'Privacy' },
  { slug: 'terms', title: 'Terms and conditions', label: 'Terms' },
  { slug: 'contact', title: 'Contact us', label: 'Contact us' },
  { slug: 'report-bug', title: 'Report a bug', label: 'Report a bug' },
] as const
const commonFaqs = [
  {
    question: 'Is TextToools free to use?',
    answer: 'Yes. The text tools are available to use in your browser without an account.',
  },
  {
    question: 'Is my text uploaded?',
    answer:
      'The text transformations and calculations run in your browser. Text entered into a tool is not sent to a TextToools server for processing.',
  },
  {
    question: 'How do I use a tool?',
    answer:
      'Choose a tool from the home page. Each tool has its own page with the controls, an explanation, examples where useful, and answers to tool-specific questions.',
  },
  {
    question: 'Can I suggest a tool or report a problem?',
    answer:
      'Yes. Use the Contact us or Report a bug form. Messages are emailed to the project mailbox so we can respond.',
  },
]
const categoryColors: Record<Category, string> = {
  Writing: 'bg-[#f0e9ff] text-[#7251ad]',
  'Text Cleaning': 'bg-[#e3f3e9] text-[#408454]',
  'Text Formatting': 'bg-[#e5efff] text-[#4776b5]',
  'Text Analysis': 'bg-slate-100 text-slate-700',
}

function clampGeneratorCount(value: string) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed)) return 1
  return Math.min(10, Math.max(1, Math.trunc(parsed)))
}

function getLocaleSite(locale: Locale, localizedContent?: LocalizedContent) {
  if (locale !== 'en') return localizedContent?.site
  return undefined
}

function formatNotepadDate(value: string, locale: Locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

function getLocaleOutputLabels(locale: Locale, localizedContent?: LocalizedContent) {
  const site = getLocaleSite(locale, localizedContent)
  if (!site) return undefined

  const labels: Record<string, string> = {}
  for (const [key, value] of Object.entries(site)) {
    if (typeof value === 'string') labels[key] = value
  }
  return labels
}

function localizedCopy(
  locale: Locale,
  english: string,
  chineseText: string,
  localizedContent?: LocalizedContent,
) {
  if (locale === 'zh-CN') return chineseText
  if (locale !== 'en') return localizedContent?.inline?.[english] ?? english
  return english
}

function subscribeToBrowserLocale() {
  return () => {}
}

function getBrowserLocaleSnapshot(): Locale | null {
  const preferredLanguages = navigator.languages.length ? navigator.languages : [navigator.language]
  return getBrowserLocaleSuggestion(preferredLanguages) ?? null
}

let turnstileScriptPromise: Promise<void> | null = null

function loadTurnstileScript(): Promise<void> {
  if (window.turnstile) return Promise.resolve()
  if (turnstileScriptPromise) return turnstileScriptPromise

  turnstileScriptPromise = new Promise<void>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    script.async = true
    script.defer = true
    script.onload = () => resolve()
    script.onerror = () => {
      turnstileScriptPromise = null
      reject(new Error('Unable to load Cloudflare Turnstile.'))
    }
    document.head.appendChild(script)
  })

  return turnstileScriptPromise
}

function TurnstileWidget({
  siteKey,
  action,
  onToken,
  unavailableLabel,
}: {
  siteKey: string
  action: 'contact' | 'bug' | 'newsletter'
  onToken: (token: string) => void
  unavailableLabel: string
}) {
  const containerRef = useRef<HTMLDivElement>(null)
  const onTokenRef = useRef(onToken)
  const [isUnavailable, setIsUnavailable] = useState(false)

  useEffect(() => {
    onTokenRef.current = onToken
  }, [onToken])

  useEffect(() => {
    let isMounted = true
    let widgetId: string | null = null

    loadTurnstileScript()
      .then(() => {
        if (!isMounted || !containerRef.current) return
        if (!window.turnstile) {
          setIsUnavailable(true)
          return
        }
        widgetId = window.turnstile.render(containerRef.current, {
          sitekey: siteKey,
          action,
          callback: (token) => onTokenRef.current(token),
          'expired-callback': () => onTokenRef.current(''),
          'error-callback': () => {
            onTokenRef.current('')
            setIsUnavailable(true)
          },
        })
      })
      .catch((error: unknown) => {
        if (!isMounted) return
        console.error('Unable to initialize the contact form challenge.', error)
        setIsUnavailable(true)
      })

    return () => {
      isMounted = false
      onTokenRef.current('')
      if (widgetId && window.turnstile) window.turnstile.remove(widgetId)
    }
  }, [action, siteKey])

  return (
    <div>
      <div ref={containerRef} />
      {isUnavailable ? (
        <p role="alert" className="text-sm text-rose-700">
          {unavailableLabel}
        </p>
      ) : null}
    </div>
  )
}

function FeedbackForm({
  kind,
  locale,
  localizedContent,
}: {
  kind: 'contact' | 'bug'
  locale: Locale
  localizedContent?: LocalizedContent
}) {
  const [submissionMessage, setSubmissionMessage] = useState('')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileWidgetVersion, setTurnstileWidgetVersion] = useState(0)
  const formEndpoint = import.meta.env.VITE_CONTACT_FORM_ENDPOINT
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const formEnabled = Boolean(formEndpoint && turnstileSiteKey)
  const text = getLocaleSite(locale, localizedContent)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!formEndpoint || !turnstileSiteKey || !turnstileToken) return

    const form = event.currentTarget
    setSubmissionMessage(text?.sending ?? 'Sending...')

    try {
      const response = await fetch(formEndpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          category: kind,
          page: window.location.pathname,
          turnstileToken,
          ...Object.fromEntries(new FormData(form)),
        }),
      })
      if (!response.ok) throw new Error(`Form service returned ${response.status}`)
      form.reset()
      setTurnstileToken('')
      setTurnstileWidgetVersion((version) => version + 1)
      setSubmissionMessage(text?.sent ?? 'Thanks — your message has been sent.')
    } catch (error) {
      console.error('Unable to submit the contact form.', error)
      setTurnstileToken('')
      setTurnstileWidgetVersion((version) => version + 1)
      setSubmissionMessage(text?.sendFailed ?? 'We could not send your message. Please try again later.')
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-2xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="space-y-1.5 text-sm font-medium text-slate-700">
          {text?.name ?? 'Name'} <span className="font-normal text-slate-400">({text?.optional ?? 'optional'})</span>
          <input
            name="name"
            type="text"
            autoComplete="name"
            maxLength={120}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500"
          />
        </label>
        <label className="space-y-1.5 text-sm font-medium text-slate-700">
          {text?.email ?? 'Email for a reply'}
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            maxLength={254}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500"
          />
        </label>
      </div>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        {text?.subject ?? 'Subject'}
        <input
          name="subject"
          type="text"
          required
          maxLength={200}
          defaultValue={
            kind === 'bug'
              ? localizedCopy(locale, 'Bug report', '问题反馈', localizedContent)
              : ''
          }
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500"
        />
      </label>
      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
        {text?.message ?? 'Message'}
        <textarea
          name="message"
          required
          rows={6}
          maxLength={6000}
          className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500"
        />
      </label>
      <label aria-hidden="true" className="hidden">
        <span>Leave this field empty</span>
        <input
          aria-hidden="true"
          name="website"
          type="text"
          tabIndex={-1}
          autoComplete="off"
        />
      </label>
      {formEnabled ? (
        <>
          <TurnstileWidget
            key={turnstileWidgetVersion}
            siteKey={turnstileSiteKey}
            action={kind}
            onToken={setTurnstileToken}
            unavailableLabel={text?.challengeUnavailable ?? 'The anti-spam check is unavailable. Please try again later.'}
          />
          <p className="text-sm leading-6 text-slate-500">
            {text?.submissionNotice ??
              'When sent, your name, reply email, and message will be sent to TextToools through an email provider so we can respond. Please do not include sensitive information.'}
          </p>
        </>
      ) : (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm leading-6 text-amber-900">
          {text?.formNotConfigured ?? 'Message sending is not configured yet. Nothing entered here will be sent or stored.'}
        </p>
      )}
      <button
        type="submit"
        disabled={!formEnabled || !turnstileToken}
        className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
      >
        {text?.sendMessage ?? 'Send message'}
      </button>
      {submissionMessage ? (
        <p role="status" className="text-sm text-slate-600">
          {submissionMessage}
        </p>
      ) : null}
    </form>
  )
}

function NewsletterSignup({
  locale,
  localizedContent,
  privacyHref,
}: {
  locale: Locale
  localizedContent?: LocalizedContent
  privacyHref: string
}) {
  const text = getLocaleSite(locale, localizedContent)
  const [submissionMessage, setSubmissionMessage] = useState(() =>
    new URLSearchParams(window.location.search).get('newsletter') === 'confirmed'
      ? text?.newsletterConfirmed ?? 'Your subscription is confirmed. Thanks for joining us.'
      : '',
  )
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileWidgetVersion, setTurnstileWidgetVersion] = useState(0)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const formEndpoint = import.meta.env.VITE_NEWSLETTER_FORM_ENDPOINT
  const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY
  const formEnabled = Boolean(formEndpoint && turnstileSiteKey)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!formEndpoint || !turnstileSiteKey || !turnstileToken || isSubmitting) return

    const form = event.currentTarget
    const formData = new FormData(form)
    setIsSubmitting(true)
    setSubmissionMessage(text?.newsletterSending ?? 'Submitting your signup…')

    try {
      const response = await fetch(formEndpoint, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          email: formData.get('email'),
          consent: formData.get('consent') === 'yes',
          locale,
          turnstileToken,
          website: formData.get('website'),
        }),
      })
      if (!response.ok) throw new Error(`Newsletter service returned ${response.status}`)
      form.reset()
      setTurnstileToken('')
      setTurnstileWidgetVersion((version) => version + 1)
      setSubmissionMessage(text?.newsletterSubmitted
        ?? 'Check your inbox for an email to confirm your subscription.')
    } catch (error) {
      console.error('Unable to submit the newsletter signup.', error)
      setTurnstileToken('')
      setTurnstileWidgetVersion((version) => version + 1)
      setSubmissionMessage(text?.newsletterFailed
        ?? 'We could not start your subscription. Please try again later.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section
      id="newsletter-signup"
      aria-labelledby="newsletter-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"
    >
      <div className="max-w-2xl">
        <h2 id="newsletter-heading" className="text-xl font-semibold tracking-tight text-slate-900">
          {text?.newsletterHeading ?? 'Useful notes for people who work with text'}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {text?.newsletterIntro
            ?? 'Get practical writing ideas, thoughtful examples, and notable TextToools updates by email.'}
        </p>
        {formEnabled ? (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <label className="block space-y-1.5 text-sm font-medium text-slate-700">
              {text?.newsletterEmail ?? 'Email address'}
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                maxLength={254}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500"
              />
            </label>
            <label aria-hidden="true" className="hidden">
              <span>Leave this field empty</span>
              <input
                aria-hidden="true"
                name="website"
                type="text"
                tabIndex={-1}
                autoComplete="off"
              />
            </label>
            <label className="flex items-start gap-2 text-sm leading-6 text-slate-600">
              <input
                name="consent"
                type="checkbox"
                value="yes"
                required
                className="mt-1 h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              <span>
                {text?.newsletterConsent
                  ?? 'I agree to receive the TextToools newsletter by email. I can unsubscribe at any time.'}
                {' '}
                <a
                  href={privacyHref}
                  className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:text-slate-950"
                >
                  {text?.newsletterPrivacyLink ?? 'Privacy policy'}
                </a>
              </span>
            </label>
            <TurnstileWidget
              key={turnstileWidgetVersion}
              siteKey={turnstileSiteKey}
              action="newsletter"
              onToken={setTurnstileToken}
              unavailableLabel={text?.newsletterChallengeUnavailable
                ?? 'The anti-spam check is unavailable. Please try again later.'}
            />
            <button
              type="submit"
              disabled={!turnstileToken || isSubmitting}
              className="rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {text?.newsletterSubmit ?? 'Subscribe'}
            </button>
          </form>
        ) : (
          <p role="status" className="mt-4 rounded-lg bg-slate-50 px-3 py-2 text-sm leading-6 text-slate-600">
            {text?.newsletterNotConfigured ?? 'Newsletter signups will be available here soon.'}
          </p>
        )}
        {submissionMessage ? (
          <p role="status" aria-live="polite" className="mt-4 text-sm leading-6 text-slate-700">
            {submissionMessage}
          </p>
        ) : null}
      </div>
    </section>
  )
}

function App({ localizedContent, blogPosts }: {
  localizedContent?: LocalizedContent
  blogPosts: readonly BlogPost[]
}) {
  const basePath = import.meta.env.BASE_URL
  const pathWithinBase = window.location.pathname.startsWith(basePath)
    ? window.location.pathname.slice(basePath.length)
    : window.location.pathname.replace(/^\/+/, '')
  const [locale] = useState<Locale>(() => {
    if (pathWithinBase === 'zh-cn' || pathWithinBase.startsWith('zh-cn/')) return 'zh-CN'
    if (pathWithinBase === 'es' || pathWithinBase.startsWith('es/')) return 'es'
    if (pathWithinBase === 'pt-br' || pathWithinBase.startsWith('pt-br/')) return 'pt-BR'
    if (pathWithinBase === 'fr' || pathWithinBase.startsWith('fr/')) return 'fr'
    return 'en'
  })
  const isChineseLocale = locale === 'zh-CN'
  const isSpanishLocale = locale === 'es'
  const isPortugueseLocale = locale === 'pt-BR'
  const isFrenchLocale = locale === 'fr'
  const articleContentsLabel = isChineseLocale
    ? '本文内容'
    : isSpanishLocale
      ? 'En este artículo'
      : isPortugueseLocale
        ? 'Neste artigo'
        : isFrenchLocale
          ? 'Dans cet article'
          : 'In this article'
  const localePrefix = isChineseLocale
    ? 'zh-cn/'
    : isSpanishLocale
      ? 'es/'
      : isPortugueseLocale
        ? 'pt-br/'
        : isFrenchLocale
          ? 'fr/'
          : ''
  const relativePath = localePrefix
    ? pathWithinBase.slice(localePrefix.slice(0, -1).length).replace(/^\/+/, '')
    : pathWithinBase
  const sortedBlogPosts = useMemo(() => [...blogPosts].sort((left, right) =>
    right.published.localeCompare(left.published),
  ), [blogPosts])
  const routeBlogSlug = relativePath.match(/^blog\/([^/]+)\/?$/)?.[1]
  const requestedBlogPost = routeBlogSlug
    ? sortedBlogPosts.find((post) => post.slug === routeBlogSlug)
    : undefined
  const blogPostLocales = requestedBlogPost?.locales ??
    (requestedBlogPost?.englishOnly ? ['en'] : ['en', 'zh-CN', 'es', 'pt-BR', 'fr'])
  const availableBlogPosts = getBlogPostsForLocale(sortedBlogPosts, locale)
  const routeKind = resolveRouteKind(
    relativePath,
    toolList.map((tool) => tool.id),
    informationPages.map((page) => page.slug),
    availableBlogPosts.map((post) => post.slug),
  )
  const isHomePage = relativePath === '' || relativePath === '/'
  const isAllToolsPage = routeKind === 'all-tools'
  const isCalendarPage = routeKind === 'calendar'
  const calendarLabel =
    locale === 'pt-BR' ? 'Calendário' :
      locale === 'es' ? 'Calendario' :
        locale === 'fr' ? 'Calendrier' :
          locale === 'zh-CN' ? '日历' : 'Calendar'
  const localeText = getLocaleSite(locale, localizedContent)
  const copy = (english: string, chineseText: string) =>
    localizedCopy(locale, english, chineseText, localizedContent)
  const localizedHref = (path = '') => `${basePath}${localePrefix}${path}`
  const languageHref = (targetLocale: Locale) => {
    const targetLocalePrefix = targetLocale === 'en' ? ''
      : targetLocale === 'zh-CN' ? 'zh-cn/'
        : targetLocale === 'es' ? 'es/'
          : targetLocale === 'pt-BR' ? 'pt-br/' : 'fr/'
    const targetPath = routeBlogSlug &&
      requestedBlogPost &&
      !blogPostLocales.includes(targetLocale)
      ? 'blog/'
      : relativePath
    return `${basePath}${targetLocalePrefix}${targetPath}`
  }
  const languageOptions: { locale: Locale; href: string; label: string }[] = [
    { locale: 'en', href: languageHref('en'), label: 'English' },
    { locale: 'zh-CN', href: languageHref('zh-CN'), label: '简体中文' },
    { locale: 'es', href: languageHref('es'), label: 'Español' },
    { locale: 'pt-BR', href: languageHref('pt-BR'), label: 'Português' },
    { locale: 'fr', href: languageHref('fr'), label: 'Français' },
  ]
  const routeToolId = relativePath.match(/^tools\/([^/]+)\/?$/)?.[1]
  const routeTool = toolList.find((tool) => tool.id === routeToolId)
  const activeToolGuide = routeTool
    ? isChineseLocale
      ? localizedContent?.tools[routeTool.id]
      : isSpanishLocale
        ? localizedContent?.tools[routeTool.id]
        : isFrenchLocale
          ? localizedContent?.tools[routeTool.id]
          : isPortugueseLocale
            ? localizedContent?.tools[routeTool.id]
            : toolGuides.find((guide) => guide.id === routeTool.id)
    : undefined
  const agendaLabels = activeToolGuide?.agendaLabels
  const minutesLabels = activeToolGuide?.minutesLabels
  const speechLabels = activeToolGuide?.speechLabels ?? defaultSpeechToolLabels
  const routePageSlug = relativePath.match(/^(faq|about|privacy|terms|contact|report-bug)\/?$/)?.[1]
  const activeInformationPage = informationPages.find((page) => page.slug === routePageSlug)
  const activeBlogPost = routeBlogSlug
    ? availableBlogPosts.find((post) => post.slug === routeBlogSlug)
    : undefined
  const requestedBlogPage = relativePath.match(/^blog\/page\/(\d+)\/?$/)?.[1]
  const currentBlogPage = requestedBlogPage ? Number(requestedBlogPage) : 1
  const blogPageCount = getBlogPageCount(availableBlogPosts.length)
  const isBlogIndex = routeKind === 'blog-index'
  const localizedBlogPost =
    locale !== 'en' && activeBlogPost
      ? {
          ...activeBlogPost,
          ...(isChineseLocale
            ? localizedContent?.blog.posts[activeBlogPost.slug]
            : isSpanishLocale
              ? localizedContent?.blog.posts[activeBlogPost.slug]
              : isPortugueseLocale
                ? localizedContent?.blog.posts[activeBlogPost.slug]
                : localizedContent?.blog.posts[activeBlogPost.slug]),
        }
      : activeBlogPost
  const localizedBlogPosts = availableBlogPosts.map((post) => ({
    ...post,
    ...(isChineseLocale
      ? localizedContent?.blog.posts[post.slug]
      : isSpanishLocale
        ? localizedContent?.blog.posts[post.slug]
        : isFrenchLocale
          ? localizedContent?.blog.posts[post.slug]
          : isPortugueseLocale
            ? localizedContent?.blog.posts[post.slug]
            : undefined),
  }))
  const blogPageStart = (currentBlogPage - 1) * BLOG_POSTS_PER_PAGE
  const blogPagePosts = localizedBlogPosts.slice(
    blogPageStart,
    blogPageStart + BLOG_POSTS_PER_PAGE,
  )
  const [featuredBlogPost, ...otherBlogPosts] = blogPagePosts
  const blogSummaryTemplate =
    localeText?.blogShowingPosts ?? 'Showing {start}–{end} of {total} guides'
  const blogSummary = blogSummaryTemplate
    .replace('{start}', String(blogPageStart + 1))
    .replace('{end}', String(Math.min(blogPageStart + blogPagePosts.length, localizedBlogPosts.length)))
    .replace('{total}', String(localizedBlogPosts.length))
  const [activeTool] = useState<ToolId>(routeTool?.id ?? 'word-counter')
  const [isToolMenuOpen, setIsToolMenuOpen] = useState(false)
  const [isAccountDialogMounted, setIsAccountDialogMounted] = useState(false)
  const [isAccountDialogOpen, setIsAccountDialogOpen] = useState(false)
  const [toolMenuLeft, setToolMenuLeft] = useState(8)
  const [isDarkMode, setIsDarkMode] = useState(false)
  const [themeStorageError, setThemeStorageError] = useState(false)
  const [isLanguageSuggestionDismissed, setIsLanguageSuggestionDismissed] = useState(false)
  const toolMenuRef = useRef<HTMLElement>(null)
  const toolMenuPanelRef = useRef<HTMLDivElement>(null)
  const toolMenuAnchorRef = useRef<HTMLButtonElement>(null)
  const allToolsButtonRef = useRef<HTMLButtonElement>(null)
  const gridToolsButtonRef = useRef<HTMLButtonElement>(null)
  const [selectedCategory, setSelectedCategory] = useState<(typeof categories)[number]>('All')
  const [search, setSearch] = useState('')
  const [text, setText] = useState('')
  const [speechVoices, setSpeechVoices] = useState<SpeechSynthesisVoice[]>([])
  const [selectedSpeechVoiceURI, setSelectedSpeechVoiceURI] = useState('')
  const [speechRate, setSpeechRate] = useState(1)
  const [speechPitch, setSpeechPitch] = useState(1)
  const [speechPlaybackState, setSpeechPlaybackState] = useState<SpeechPlaybackState>('idle')
  const [speechError, setSpeechError] = useState('')
  const speechPlaybackIdRef = useRef(0)
  const [notepadStorageError, setNotepadStorageError] = useState(false)
  const [notepadStorageConflict, setNotepadStorageConflict] = useState(false)
  const [notepadLoaded, setNotepadLoaded] = useState(activeTool !== 'browser-notepad')
  const [notepadNotes, setNotepadNotes] = useState<BrowserNote[]>([])
  const notepadStoredValueRef = useRef<string | null | undefined>(undefined)
  const notepadSerializedRef = useRef<string | null>(null)
  const [activeNotepadNoteId, setActiveNotepadNoteId] = useState<string | null>(null)
  const activeNotepadNoteIdRef = useRef<string | null>(null)
  useLayoutEffect(() => {
    activeNotepadNoteIdRef.current = activeNotepadNoteId
  }, [activeNotepadNoteId])
  const [notepadDraftTitle, setNotepadDraftTitle] = useState(
    localeText?.notepadUntitled ?? 'Untitled note',
  )
  const [todoItemsByDate, setTodoItemsByDate] = useState<TodoLists>({})
  const [todoSelectedDate, setTodoSelectedDate] = useState('')
  const [todoDraft, setTodoDraft] = useState('')
  const [todoStorageError, setTodoStorageError] = useState(false)
  const [todoStorageConflict, setTodoStorageConflict] = useState(false)
  const [todoStorageLoaded, setTodoStorageLoaded] = useState(activeTool !== 'daily-todo-list')
  const todoStoredValueRef = useRef<string | null | undefined>(undefined)
  const todoSerializedRef = useRef('')
  const [revisedText, setRevisedText] = useState('')
  const [agendaMeetingTitle, setAgendaMeetingTitle] = useState('')
  const [agendaObjective, setAgendaObjective] = useState('')
  const [agendaAttendees, setAgendaAttendees] = useState('')
  const [agendaMeetingDate, setAgendaMeetingDate] = useState('')
  const [agendaMeetingStartTime, setAgendaMeetingStartTime] = useState('')
  const [agendaDurationMinutes, setAgendaDurationMinutes] = useState('30')
  const [meetingMinutesForm, setMeetingMinutesForm] = useState(createEmptyMeetingMinutesForm)
  const [calendarSaveError, setCalendarSaveError] = useState('')
  const [savedMeetingCalendarFingerprint, setSavedMeetingCalendarFingerprint] = useState('')
  const [findText, setFindText] = useState('')
  const [replaceText, setReplaceText] = useState('')
  const [jsonFormatMode, setJsonFormatMode] = useState<JsonFormatMode>('pretty')
  const [jsonIndentation, setJsonIndentation] = useState<2 | 4>(2)
  const [actionMessage, setActionMessage] = useState('')
  const [recapCopyStatus, setRecapCopyStatus] = useState<'copied' | 'failed' | null>(null)
  const [communicationPlanCopyStatus, setCommunicationPlanCopyStatus] = useState<'copied' | 'failed' | null>(null)
  const [matchCase, setMatchCase] = useState(false)
  const [wholeWord, setWholeWord] = useState(false)
  const [caseFormat, setCaseFormat] = useState<CaseFormat>('upper')
  const [sortMode, setSortMode] = useState<SortMode>('az')
  const [naturalNumberOrder, setNaturalNumberOrder] = useState(true)
  const [removeSorterEmptyLines, setRemoveSorterEmptyLines] = useState(false)
  const [paragraphCount, setParagraphCount] = useState(3)
  const [sentenceCount, setSentenceCount] = useState(5)
  const [startWithLorem, setStartWithLorem] = useState(true)
  const [readingSpeed, setReadingSpeed] = useState(isChineseLocale ? 400 : 200)
  const [trimCleanerLines, setTrimCleanerLines] = useState(true)
  const [collapseCleanerSpaces, setCollapseCleanerSpaces] = useState(true)
  const [removeExtraBlankLines, setRemoveExtraBlankLines] = useState(true)
  const notepadRef = useRef<HTMLTextAreaElement>(null)
  const activeNotepadNote = notepadNotes.find((note) => note.id === activeNotepadNoteId)

  useEffect(() => {
    if (activeTool !== 'text-to-speech' || typeof window === 'undefined' || !window.speechSynthesis) {
      return
    }

    const speechSynthesis = window.speechSynthesis
    const updateVoices = () => setSpeechVoices(speechSynthesis.getVoices())
    updateVoices()
    speechSynthesis.addEventListener('voiceschanged', updateVoices)

    return () => {
      speechSynthesis.removeEventListener('voiceschanged', updateVoices)
      speechPlaybackIdRef.current += 1
      speechSynthesis.cancel()
    }
  }, [activeTool])

  const openToolMenu = (anchor: HTMLButtonElement | null, alignRight = false) => {
    if (toolMenuPanelRef.current?.contains(document.activeElement)) return
    toolMenuAnchorRef.current = anchor
    const nav = toolMenuRef.current
    if (anchor && nav) {
      const navRect = nav.getBoundingClientRect()
      const anchorRect = anchor.getBoundingClientRect()
      const menuWidth = Math.min(window.innerWidth * 0.92, 768)
      const desiredLeft = alignRight
        ? anchorRect.right - navRect.left - menuWidth
        : anchorRect.left - navRect.left
      const maxLeft = Math.max(8, nav.clientWidth - menuWidth - 8)
      setToolMenuLeft(Math.max(8, Math.min(desiredLeft, maxLeft)))
    }
    setIsToolMenuOpen(true)
  }

  const focusToolMenu = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'Tab' || event.shiftKey || !isToolMenuOpen) return
    const firstLink = toolMenuPanelRef.current?.querySelector<HTMLAnchorElement>('a[href]')
    if (firstLink) {
      event.preventDefault()
      firstLink.focus()
    }
  }

  useEffect(() => {
    const syncTheme = () => {
      setIsDarkMode(document.documentElement.classList.contains('dark'))
    }

    syncTheme()
    window.addEventListener('texttools-theme-change', syncTheme)
    return () => window.removeEventListener('texttools-theme-change', syncTheme)
  }, [])

  useEffect(() => {
    if (activeTool !== 'daily-todo-list') return

    const frame = window.requestAnimationFrame(() => {
      try {
        const savedLists = window.localStorage.getItem(DAILY_TODO_LIST_STORAGE_KEY)
        const lists = savedLists ? parseTodoLists(savedLists) : {}
        todoStoredValueRef.current = savedLists
        todoSerializedRef.current = JSON.stringify(lists)
        setTodoItemsByDate(lists)
        setTodoStorageError(false)
      } catch (error) {
        console.error('Unable to load saved daily task lists.', error)
        setTodoStorageError(true)
      }
      setTodoSelectedDate(getLocalDateInputValue(new Date()))
      setTodoStorageLoaded(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeTool])
  useEffect(() => {
    function handleWorkspaceStorageChanged(event: Event) {
      const { keys } = (event as CustomEvent<{ keys: string[] }>).detail
      if (keys.includes(DAILY_TODO_LIST_STORAGE_KEY)) {
        try {
          const storedLists = window.localStorage.getItem(DAILY_TODO_LIST_STORAGE_KEY)
          const lists = storedLists ? parseTodoLists(storedLists) : {}
          todoStoredValueRef.current = storedLists
          todoSerializedRef.current = JSON.stringify(lists)
          setTodoItemsByDate(lists)
          setTodoStorageConflict(false)
          setTodoStorageError(false)
        } catch (error) {
          console.error('Unable to apply synchronized daily task lists.', error)
          setTodoStorageError(true)
        }
      }

      if (keys.includes(BROWSER_NOTEPAD_STORAGE_KEY)) {
        try {
          const storedNotes = window.localStorage.getItem(BROWSER_NOTEPAD_STORAGE_KEY)
          const notes = parseBrowserNotes(storedNotes ?? '', localeText?.notepadUntitled ?? 'Untitled note')
          notepadStoredValueRef.current = storedNotes
          notepadSerializedRef.current = notes.length ? serializeBrowserNotes(notes) : null
          setNotepadNotes(notes)
          const currentNoteId = activeNotepadNoteIdRef.current
          if (currentNoteId) {
            const activeNote = notes.find((note) => note.id === currentNoteId)
            setActiveNotepadNoteId(activeNote ? currentNoteId : null)
            setText(activeNote?.text ?? '')
            setNotepadDraftTitle(activeNote?.title ?? (localeText?.notepadUntitled ?? 'Untitled note'))
          }
          setNotepadStorageConflict(false)
          setNotepadStorageError(false)
        } catch (error) {
          console.error('Unable to apply synchronized browser notes.', error)
          setNotepadStorageError(true)
        }
      }
    }

    window.addEventListener(WORKSPACE_STORAGE_CHANGED_EVENT, handleWorkspaceStorageChanged)
    return () => window.removeEventListener(WORKSPACE_STORAGE_CHANGED_EVENT, handleWorkspaceStorageChanged)
  }, [localeText?.notepadUntitled])

  useEffect(() => {
    if (activeTool !== 'daily-todo-list' || !todoStorageLoaded || todoStorageError || todoStorageConflict) return

    try {
      const serialized = JSON.stringify(todoItemsByDate)
      if (serialized === todoSerializedRef.current) return
      if (window.localStorage.getItem(DAILY_TODO_LIST_STORAGE_KEY) !== todoStoredValueRef.current) {
        setTodoStorageConflict(true)
        return
      }
      setWorkspaceStorageItem(DAILY_TODO_LIST_STORAGE_KEY, serialized)
      todoStoredValueRef.current = serialized
      todoSerializedRef.current = serialized
    } catch (error) {
      console.error('Unable to save daily task lists.', error)
      const frame = window.requestAnimationFrame(() => setTodoStorageError(true))
      return () => window.cancelAnimationFrame(frame)
    }
  }, [activeTool, todoItemsByDate, todoStorageError, todoStorageLoaded, todoStorageConflict])

  useEffect(() => {
    if (activeTool !== 'browser-notepad') return

    const frame = window.requestAnimationFrame(() => {
      try {
        const savedNotes = window.localStorage.getItem(BROWSER_NOTEPAD_STORAGE_KEY)
        const notes = parseBrowserNotes(
          savedNotes ?? '',
          localeText?.notepadUntitled ?? 'Untitled note',
        )
        notepadStoredValueRef.current = savedNotes
        notepadSerializedRef.current = notes.length ? serializeBrowserNotes(notes) : null
        setNotepadNotes(notes)
        setActiveNotepadNoteId(null)
        setText('')
        setNotepadDraftTitle(localeText?.notepadUntitled ?? 'Untitled note')
        setNotepadStorageError(false)
      } catch (error) {
        console.error('Unable to load saved browser notes.', error)
        setNotepadStorageError(true)
      }
      setNotepadLoaded(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeTool, localeText?.notepadUntitled])

  useEffect(() => {
    if (activeTool !== 'browser-notepad' || !notepadLoaded || notepadStorageError || notepadStorageConflict) return

    try {
      const serialized = notepadNotes.length ? serializeBrowserNotes(notepadNotes) : null
      if (serialized === notepadSerializedRef.current) return
      if (window.localStorage.getItem(BROWSER_NOTEPAD_STORAGE_KEY) !== notepadStoredValueRef.current) {
        setNotepadStorageConflict(true)
        return
      }
      if (serialized !== null) {
        setWorkspaceStorageItem(BROWSER_NOTEPAD_STORAGE_KEY, serialized)
      } else {
        removeWorkspaceStorageItem(BROWSER_NOTEPAD_STORAGE_KEY)
      }
      notepadStoredValueRef.current = serialized
      notepadSerializedRef.current = serialized
    } catch (error) {
      console.error('Unable to save browser notes.', error)
      const frame = window.requestAnimationFrame(() => setNotepadStorageError(true))
      return () => window.cancelAnimationFrame(frame)
    }
  }, [activeTool, notepadLoaded, notepadNotes, notepadStorageError, notepadStorageConflict])

  useEffect(() => {
    const key = activeTool === 'browser-notepad' ? BROWSER_NOTEPAD_STORAGE_KEY
      : activeTool === 'daily-todo-list' ? DAILY_TODO_LIST_STORAGE_KEY : null
    if (!key) return

    function handleStorageChange(event: StorageEvent) {
      if (key === null || (event.key !== key && event.key !== null)) return
      const storedValue = activeTool === 'browser-notepad' ? notepadStoredValueRef : todoStoredValueRef
      if (storedValue.current === undefined) return
      try {
        if (window.localStorage.getItem(key) !== storedValue.current) {
          if (activeTool === 'browser-notepad') setNotepadStorageConflict(true)
          else setTodoStorageConflict(true)
        }
      } catch (error) {
        console.error('Unable to check for changes in another tab.', error)
        if (activeTool === 'browser-notepad') setNotepadStorageError(true)
        else setTodoStorageError(true)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [activeTool])
  const analyticsConsent = useSyncExternalStore(
    subscribeToAnalyticsConsent,
    getAnalyticsConsentSnapshot,
    getServerAnalyticsConsentSnapshot,
  )
  useEffect(() => {
    if (analyticsConsent !== null || getAnalyticsConsentSnapshot() === null) {
      document.documentElement.classList.remove('analytics-consent-saved')
    }
  }, [analyticsConsent])
  const [isConsentSettingsOpen, setIsConsentSettingsOpen] = useState(false)
  const hasTrackedToolStart = useRef(false)
  const hasTrackedToolResult = useRef(false)
  const browserLocale = useSyncExternalStore(
    subscribeToBrowserLocale,
    getBrowserLocaleSnapshot,
    () => null,
  )
  const suggestedLocale =
    isHomePage &&
    locale === 'en' &&
    !isLanguageSuggestionDismissed &&
    browserLocale !== 'en'
      ? browserLocale
      : null

  useEffect(() => {
    if (analyticsConsent === 'rejected') {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = true
    } else if (analyticsConsent === 'accepted') {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = false
      loadGoogleAnalytics()
    }
  }, [analyticsConsent])

  function trackToolEvent(eventName: ToolAnalyticsEvent) {
    if (analyticsConsent !== 'accepted') return false
    if (!window.gtag) loadGoogleAnalytics()
    return sendToolAnalyticsEvent(analyticsConsent, window.gtag, eventName, activeTool)
  }

  function trackToolStart() {
    if (hasTrackedToolStart.current) return
    hasTrackedToolStart.current = trackToolEvent('tool_start')
  }

  function chooseAnalyticsConsent(consent: Exclude<AnalyticsConsent, null>) {
    if (consent === 'rejected') {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = true
      clearGoogleAnalyticsCookies()
    } else {
      window[`ga-disable-${GA_MEASUREMENT_ID}`] = false
      if (
        analyticsConsent !== 'accepted' &&
        document.getElementById(GOOGLE_ANALYTICS_SCRIPT_ID)
      ) {
        window.gtag?.('event', 'page_view')
      }
    }

    saveAnalyticsConsent(consent)
    setIsConsentSettingsOpen(false)
  }

  useEffect(() => {
    if (!isToolMenuOpen) return

    function handlePointerDown(event: PointerEvent) {
      if (!toolMenuRef.current?.contains(event.target as Node)) {
        setIsToolMenuOpen(false)
      }
    }

    function handlePointerMove(event: PointerEvent) {
      const panel = toolMenuPanelRef.current
      if (!panel || panel.contains(document.activeElement)) return

      const rect = panel.getBoundingClientRect()
      const distanceX = Math.max(rect.left - event.clientX, 0, event.clientX - rect.right)
      const distanceY = Math.max(rect.top - event.clientY, 0, event.clientY - rect.bottom)
      if (Math.hypot(distanceX, distanceY) > TOOL_MENU_CLOSE_DISTANCE) {
        setIsToolMenuOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        if (toolMenuPanelRef.current?.contains(document.activeElement)) {
          toolMenuAnchorRef.current?.focus()
        }
        setIsToolMenuOpen(false)
      }
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('pointermove', handlePointerMove)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('pointermove', handlePointerMove)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isToolMenuOpen])

  const filteredTools = useMemo(() => {
    const availableTools = isAllToolsPage ? toolList : getHomeFeaturedTools(toolList)
    return availableTools.filter((tool) => {
      const matchesCategory = selectedCategory === 'All' || tool.category === selectedCategory
      const localizedTool = localizedContent?.tools[tool.id]
      const matchesSearch =
        search.trim().length === 0 ||
        tool.name.toLowerCase().includes(search.toLowerCase()) ||
        tool.description.toLowerCase().includes(search.toLowerCase()) ||
        `${localizedTool?.name ?? ''} ${localizedTool?.description ?? ''}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())

      return matchesCategory && matchesSearch
    })
  }, [
    isAllToolsPage,
    localizedContent,
    search,
    selectedCategory,
  ])
  const meetingMinutesResult = useMemo(() => {
    if (activeTool !== 'meeting-minutes-builder') return ''
    const labels = minutesLabels ?? {
      minutesTitle: 'MEETING MINUTES',
      meetingTitle: 'Meeting',
      date: 'Date',
      facilitator: 'Facilitator',
      attendees: 'Attendees',
      objective: 'Objective',
      discussionNotes: 'Discussion notes',
      decisions: 'Decisions',
      actionItems: 'Action items',
      action: 'Action',
      owner: 'Owner',
      dueDate: 'Due date',
      openQuestions: 'Open questions',
      addAction: 'Add action item',
      removeAction: 'Remove',
      clearMinutes: 'Clear all',
      privacyHint: 'Your minutes are processed in this browser and are not uploaded or saved.',
    }
    return buildMeetingMinutes(meetingMinutesForm, labels)
  }, [activeTool, meetingMinutesForm, minutesLabels])

  const activeToolInfo =
    toolList.find((tool) => tool.id === activeTool) ?? toolList[0]
  const getToolName = (tool: Tool) =>
    localizedContent?.tools[tool.id].name ?? tool.name
  const getToolDescription = (tool: Tool) =>
    localizedContent?.tools[tool.id].description ?? tool.description
  const categoryLabel = (category: (typeof categories)[number]) => {
    if (!localeText) return category
    const categoryKeys: Record<(typeof categories)[number], string> = {
      All: 'allTools',
      Writing: 'categoryWriting',
      'Text Cleaning': 'categoryTextCleaning',
      'Text Formatting': 'categoryTextFormatting',
      'Text Analysis': 'categoryTextAnalysis',
    }
    return localeText[categoryKeys[category]]
  }
  const renderToolGrid = (tools: Tool[], includeAllToolsCard = false) => (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {tools.map((tool) => {
        const Icon = tool.icon

        return (
          <a
            key={tool.id}
            href={localizedHref(`tools/${tool.id}/`)}
            className="group min-h-36 rounded-lg border border-slate-200 bg-white p-3.5 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_5px_16px_rgba(30,41,59,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:min-h-40 sm:p-4"
          >
            <div className="flex items-start justify-between gap-3">
              <span className={`flex h-9 w-9 items-center justify-center rounded-md sm:h-10 sm:w-10 ${categoryColors[tool.category]}`}>
                <Icon className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </span>
              <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-900 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
            </div>
            <h2 className="mt-3 text-base font-semibold leading-6 text-slate-900 sm:mt-4">{getToolName(tool)}</h2>
            <p className="mt-1 text-sm leading-6 text-slate-600">{getToolDescription(tool)}</p>
          </a>
        )
      })}
      {includeAllToolsCard ? (
        <a
          href={localizedHref('all-tools/')}
          className="group min-h-36 rounded-lg border border-slate-200 bg-[#f0eef8] p-3.5 text-left transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_5px_16px_rgba(30,41,59,0.07)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:min-h-40 sm:p-4"
        >
          <div className="flex items-start justify-between gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-md bg-white text-slate-700 sm:h-10 sm:w-10">
              <Grid2X2 className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
            </span>
            <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-slate-900 opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden="true" />
          </div>
          <h2 className="mt-3 text-base font-semibold leading-6 text-slate-900 sm:mt-4">
            {localeText?.allTools ?? 'All tools'}
          </h2>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            {localeText?.allToolsCardIntro ?? 'Browse every tool and feature in one place.'}
          </p>
        </a>
      ) : null}
    </div>
  )
  const renderToolFilters = () => (
    <div className="mb-5 flex flex-col-reverse gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div id="categories" className="flex flex-wrap gap-2">
        {categories.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            aria-pressed={selectedCategory === category}
            className={`rounded-full border px-3 py-1.5 text-sm transition ${
              selectedCategory === category
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-500 hover:text-slate-900'
            }`}
          >
            {categoryLabel(category)}
          </button>
        ))}
      </div>
      <label id="search-tools" className="flex w-full items-center gap-2 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-500 transition-colors focus-within:border-slate-900 focus-within:ring-2 focus-within:ring-slate-900 focus-within:ring-offset-2 sm:max-w-xs">
        <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className="sr-only">{localeText?.searchTools ?? 'Search tools'}</span>
        <input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={localeText?.searchTools ?? 'Search tools'}
          className="w-full bg-transparent text-slate-900 outline-none placeholder:text-slate-400"
        />
      </label>
    </div>
  )
  const activeToolName = getToolName(activeToolInfo)
  const updateMeetingMinutesField = (
    field: keyof Omit<MeetingMinutesForm, 'actionItems'>,
    value: string,
  ) => {
    setMeetingMinutesForm((current) => ({ ...current, [field]: value }))
    setActionMessage('')
  }
  const meetingTemplateDownloadClassName =
    'inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'

  const toggleTheme = () => {
    const nextIsDark = !isDarkMode
    document.documentElement.classList.toggle('dark', nextIsDark)
    document.documentElement.style.colorScheme = nextIsDark ? 'dark' : 'light'
    setIsDarkMode(nextIsDark)
    setThemeStorageError(false)

    try {
      window.localStorage.setItem('texttools-theme', nextIsDark ? 'dark' : 'light')
    } catch (error) {
      console.error('Unable to save the theme preference.', error)
      setThemeStorageError(true)
    }
  }

  const metrics = useMemo(
    () => computeMetrics(text, locale, readingSpeed),
    [locale, readingSpeed, text],
  )

  const findReplaceResult = useMemo(
    () => replaceMatches(text, findText, replaceText, matchCase, wholeWord),
    [findText, matchCase, replaceText, text, wholeWord],
  )
  const textDiffResult = useMemo(
    () => compareText(text, revisedText),
    [revisedText, text],
  )
  const jsonFormatterResult = useMemo(
    () =>
      activeTool === 'json-formatter'
        ? formatJsonText(text, jsonFormatMode, jsonIndentation)
        : emptyJsonFormatterResult,
    [activeTool, jsonFormatMode, jsonIndentation, text],
  )
  const meetingAgendaResult = useMemo(() => {
    if (activeTool !== 'meeting-agenda-builder') return emptyMeetingAgendaResult
    const labels = agendaLabels ?? {
      agendaTitle: 'MEETING AGENDA',
      meetingTitle: 'Meeting title',
      meeting: 'Meeting',
      date: 'Date',
      startTime: 'Start time',
      objective: 'Objective',
      attendees: 'Attendees',
      duration: 'Duration',
      minutes: 'minutes',
      topics: 'Agenda',
      topicsPlaceholder: 'One topic per line',
      topicsHelp: 'Each non-empty line becomes an agenda item.',
      durationHint: 'Choose between 5 and 480 minutes. The time is shared evenly.',
      invalidDuration: 'Choose a duration between 5 and 480 minutes.',
      tooManyTopics: 'Use no more agenda topics than meeting minutes.',
      addToCalendar: 'Add to calendar',
      calendarAdded: 'Added to your TextTools Calendar.',
      calendarLocalHint: 'The event is saved only in this browser and is not synced to Google or Outlook.',
      calendarSaveError: 'The event could not be saved. Existing calendar events were left unchanged.',
      calendarTimeRangeError: 'The meeting must end before midnight on the selected date.',
    }
    return buildMeetingAgenda({
      meetingTitle: agendaMeetingTitle,
      objective: agendaObjective,
      attendees: agendaAttendees,
      durationMinutes: Number(agendaDurationMinutes),
      topicsText: text,
      meetingDate: agendaMeetingDate,
      meetingStartTime: agendaMeetingStartTime,
    }, labels)
  }, [
    activeTool,
    agendaLabels,
    agendaAttendees,
    agendaDurationMinutes,
    agendaMeetingDate,
    agendaMeetingStartTime,
    agendaMeetingTitle,
    agendaObjective,
    text,
  ])
  const meetingEndTime = getCalendarEventEndTime(
    agendaMeetingStartTime,
    Number(agendaDurationMinutes),
  )
  const meetingCalendarFingerprint = JSON.stringify([
    agendaMeetingTitle,
    agendaObjective,
    agendaAttendees,
    agendaDurationMinutes,
    agendaMeetingDate,
    agendaMeetingStartTime,
    meetingAgendaResult.output,
    meetingEndTime,
  ])
  const meetingAlreadyInCalendar =
    Boolean(meetingAgendaResult.output) &&
    savedMeetingCalendarFingerprint === meetingCalendarFingerprint
  const canAddMeetingToCalendar = Boolean(
    agendaMeetingDate &&
    agendaMeetingStartTime &&
    meetingEndTime &&
    meetingAgendaResult.output &&
    !meetingAgendaResult.error,
  )
  const meetingTimeRangeError = Boolean(
    agendaMeetingStartTime &&
    !meetingEndTime &&
    meetingAgendaResult.output &&
    !meetingAgendaResult.error,
  )

  const transformedText = useMemo(() => {
    switch (activeTool) {
      case 'meeting-agenda-builder':
        return meetingAgendaResult.output

      case 'meeting-minutes-builder':
        return meetingMinutesResult

      case 'json-formatter':
        return jsonFormatterResult.output

      case 'text-diff':
        return formatTextDiff(textDiffResult.lines)

      case 'case-converter':
        return convertCase(text, caseFormat)

      case 'text-cleaner': {
        return cleanText(text, trimCleanerLines, collapseCleanerSpaces, removeExtraBlankLines)
      }

      case 'duplicate-lines':
        return removeDuplicateLines(text)

      case 'text-sorter':
        return sortLines(text, sortMode, naturalNumberOrder, removeSorterEmptyLines, locale)

      case 'find-replace':
        return findReplaceResult.text

      case 'lorem-ipsum':
        return generateLoremText(paragraphCount, sentenceCount, startWithLorem)

      case 'reading-time':
        return text

      case 'keyword-density':
        return text

      default:
        return text
    }
  }, [
    activeTool,
    meetingAgendaResult,
    meetingMinutesResult,
    jsonFormatterResult,
    textDiffResult,
    caseFormat,
    collapseCleanerSpaces,
    findReplaceResult,
    naturalNumberOrder,
    paragraphCount,
    removeExtraBlankLines,
    sentenceCount,
    sortMode,
    removeSorterEmptyLines,
    startWithLorem,
    text,
    trimCleanerLines,
    locale,
  ])

  const outputContent = useMemo(
    () => {
      if (activeTool === 'daily-todo-list') {
        return formatTodoList(
          todoSelectedDate,
          todoItemsByDate[todoSelectedDate] ?? [],
          {
            heading: localeText?.todoExportHeading ?? 'Tasks for',
            empty: localeText?.todoEmptyExport ?? 'No tasks for this date.',
          },
        )
      }

      return getToolOutputContent(
        activeTool,
        transformedText,
        metrics,
        readingSpeed,
        locale,
        getLocaleOutputLabels(locale, localizedContent),
      )
    },
    [
      activeTool,
      locale,
      localeText,
      localizedContent,
      metrics,
      readingSpeed,
      todoItemsByDate,
      todoSelectedDate,
      transformedText,
    ],
  )

  useEffect(() => {
    if (
      hasTrackedToolResult.current ||
      !hasTrackedToolStart.current ||
      activeTool === 'text-to-speech' ||
      !outputContent.trim()
    ) {
      return
    }

    hasTrackedToolResult.current = trackToolEvent('result_generated')
  }, [activeTool, analyticsConsent, outputContent])

  const startSpeechPlayback = () => {
    const textToSpeak = text.trim()
    if (!textToSpeak) {
      setSpeechError(speechLabels.emptyText)
      return
    }

    if (
      typeof window === 'undefined' ||
      !window.speechSynthesis ||
      typeof SpeechSynthesisUtterance === 'undefined'
    ) {
      setSpeechError(speechLabels.unsupported)
      return
    }

    const selectedVoice = speechVoices.find(
      (voice) => voice.voiceURI === selectedSpeechVoiceURI,
    )
    const speechSynthesis = window.speechSynthesis
    const chunks = splitSpeechText(textToSpeak)
    const playbackId = ++speechPlaybackIdRef.current
    let nextChunkIndex = 0
    let hasTrackedPlayback = false
    const language = selectedVoice?.lang ?? (
      locale === 'pt-BR' ? 'pt-BR' :
        locale === 'zh-CN' ? 'zh-CN' :
          locale === 'es' ? 'es-ES' :
            locale === 'fr' ? 'fr-FR' : 'en-US'
    )

    const failPlayback = (error: unknown) => {
      if (playbackId !== speechPlaybackIdRef.current) return
      console.error('Unable to continue browser speech playback.', error)
      speechPlaybackIdRef.current += 1
      setSpeechPlaybackState('idle')
      setSpeechError(speechLabels.playbackError)
    }

    const speakNextChunk = () => {
      if (playbackId !== speechPlaybackIdRef.current) return
      const chunk = chunks[nextChunkIndex]
      if (!chunk) {
        setSpeechPlaybackState('idle')
        return
      }

      nextChunkIndex += 1
      const utterance = new SpeechSynthesisUtterance(chunk)
      utterance.lang = language
      if (selectedVoice) utterance.voice = selectedVoice
      utterance.rate = speechRate
      utterance.pitch = speechPitch
      utterance.onstart = () => {
        if (playbackId !== speechPlaybackIdRef.current) return
        setSpeechPlaybackState('speaking')
        setSpeechError('')
        if (!hasTrackedPlayback) {
          hasTrackedPlayback = true
          hasTrackedToolResult.current = trackToolEvent('result_generated')
        }
      }
      utterance.onend = () => {
        if (playbackId === speechPlaybackIdRef.current) speakNextChunk()
      }
      utterance.onerror = (event) => {
        if (playbackId !== speechPlaybackIdRef.current) return
        speechPlaybackIdRef.current += 1
        setSpeechPlaybackState('idle')
        if (event.error !== 'canceled' && event.error !== 'interrupted') {
          setSpeechError(speechLabels.playbackError)
        }
      }

      try {
        speechSynthesis.speak(utterance)
      } catch (error) {
        failPlayback(error)
      }
    }

    setSpeechError('')
    try {
      speechSynthesis.cancel()
      speakNextChunk()
    } catch (error) {
      failPlayback(error)
    }
  }

  const copyText = async () => {
    const contentToCopy = outputContent
    setActionMessage('')
    try {
      await navigator.clipboard.writeText(contentToCopy)
      setActionMessage(localeText?.copied ?? 'Copied to clipboard.')
      trackToolEvent('copy_result')
    } catch (clipboardError) {
      const textarea = document.createElement('textarea')
      textarea.value = contentToCopy
      textarea.setAttribute('readonly', '')
      textarea.className = 'fixed left-[-9999px] top-0'
      document.body.appendChild(textarea)
      textarea.select()
      try {
        if (!document.execCommand('copy')) {
          throw clipboardError
        }
        setActionMessage(localeText?.copied ?? 'Copied to clipboard.')
        trackToolEvent('copy_result')
      } catch (fallbackError) {
        console.error('Unable to copy tool output.', fallbackError)
        setActionMessage(localeText?.copyFailed ?? 'Copy failed. Select and copy the output manually.')
      } finally {
        document.body.removeChild(textarea)
      }
    }
  }

  const copyRecapTemplate = async () => {
    try {
      await navigator.clipboard.writeText(meetingRecapTemplate)
      setRecapCopyStatus('copied')
    } catch (error) {
      console.error('Unable to copy the meeting recap template.', error)
      setRecapCopyStatus('failed')
    }
  }

  const copyCommunicationPlanTemplate = async () => {
    try {
      await navigator.clipboard.writeText(projectCommunicationPlanTemplate)
      setCommunicationPlanCopyStatus('copied')
    } catch (error) {
      console.error('Unable to copy the project communication plan template.', error)
      setCommunicationPlanCopyStatus('failed')
    }
  }

  const downloadText = () => {
    setActionMessage('')
    try {
      const blob = new Blob([outputContent], { type: 'text/plain;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download =
        activeTool === 'json-formatter'
          ? 'formatted.json'
          : activeTool === 'daily-todo-list'
            ? getTodoDownloadFilename(
                todoSelectedDate,
                localeText?.filenamePrefix ?? 'daily task list',
              )
            : activeTool === 'browser-notepad'
              ? getBrowserNoteDownloadFilename(
                  activeNotepadNote?.title ?? notepadDraftTitle,
                  activeNotepadNote?.updatedAt ?? getCurrentIsoTimestamp(),
                  localeText?.notepadUntitled ?? 'Untitled note',
                )
              : `${activeToolInfo.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.txt`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setActionMessage(localeText?.downloadStarted ?? 'Download started.')
      trackToolEvent('download_result')
    } catch (error) {
      console.error('Unable to download tool output.', error)
      setActionMessage(localeText?.downloadFailed ?? 'Download failed. Please try again.')
    }
  }

  const addMeetingToCalendar = () => {
    setCalendarSaveError('')
    if (
      !agendaMeetingDate ||
      !agendaMeetingStartTime ||
      !meetingEndTime ||
      !meetingAgendaResult.output ||
      meetingAgendaResult.error
    ) {
      return
    }

    try {
      const savedValue = window.localStorage.getItem(CALENDAR_EVENTS_STORAGE_KEY)
      const events = parseCalendarEvents(savedValue ?? '')
      if (window.localStorage.getItem(CALENDAR_EVENTS_STORAGE_KEY) !== savedValue) {
        setCalendarSaveError(storageConflictMessage[locale])
        return
      }

      const title = agendaMeetingTitle.trim() || agendaLabels?.meeting || 'Meeting'
      const existingEvent = events.find((event) =>
        event.title === title &&
        event.date === agendaMeetingDate &&
        event.startTime === agendaMeetingStartTime &&
        event.endTime === meetingEndTime &&
        event.description === meetingAgendaResult.output,
      )
      if (existingEvent) {
        setSavedMeetingCalendarFingerprint(meetingCalendarFingerprint)
        return
      }

      const event: CalendarEvent = {
        id: createCalendarEventId(),
        title,
        date: agendaMeetingDate,
        endDate: agendaMeetingDate,
        color: getCalendarEventColor(events.length),
        startTime: agendaMeetingStartTime,
        endTime: meetingEndTime,
        description: meetingAgendaResult.output,
      }
      const serialized = serializeCalendarEvents([...events, event])
      setWorkspaceStorageItem(CALENDAR_EVENTS_STORAGE_KEY, serialized)
      setSavedMeetingCalendarFingerprint(meetingCalendarFingerprint)
    } catch (error) {
      console.error('Unable to add the meeting agenda to the calendar.', error)
      setCalendarSaveError(
        agendaLabels?.calendarSaveError ??
          'The event could not be saved. Existing calendar events were left unchanged.',
      )
      return
    }

    trackToolEvent('calendar_event_add')
  }

  const updateActiveNotepadNote = (updates: Partial<Pick<BrowserNote, 'title' | 'text'>>) => {
    if (!activeNotepadNoteId) return
    const updatedAt = getCurrentIsoTimestamp()
    setNotepadNotes((current) =>
      current.map((note) =>
        note.id === activeNotepadNoteId ? { ...note, ...updates, updatedAt } : note,
      ),
    )
  }

  const createNotepadNote = (title = localeText?.notepadUntitled ?? 'Untitled note') => {
    if (notepadStorageConflict) return
    const timestamp = getCurrentIsoTimestamp()
    const note: BrowserNote = {
      id: window.crypto.randomUUID(),
      title: title.trim() || localeText?.notepadUntitled || 'Untitled note',
      text: '',
      createdAt: timestamp,
      updatedAt: timestamp,
    }
    setNotepadNotes((current) => [...current, note])
    setActiveNotepadNoteId(note.id)
    setNotepadDraftTitle(note.title)
    setText('')
    setActionMessage('')
    window.requestAnimationFrame(() => notepadRef.current?.focus())
  }

  const openNotepadNote = (note: BrowserNote) => {
    setActiveNotepadNoteId(note.id)
    setText(note.text)
    setActionMessage('')
    window.requestAnimationFrame(() => notepadRef.current?.focus())
  }

  const closeNotepadNote = () => {
    setActiveNotepadNoteId(null)
    setText('')
    setNotepadDraftTitle(localeText?.notepadUntitled ?? 'Untitled note')
    setActionMessage('')
  }

  const deleteActiveNotepadNote = () => {
    if (!activeNotepadNote) return
    const title = activeNotepadNote.title.trim() || localeText?.notepadUntitled || 'Untitled note'
    if (!window.confirm(`${localeText?.notepadDeleteConfirm ?? 'Delete this note?'}\n\n${title}`)) {
      return
    }
    setNotepadNotes((current) => current.filter((note) => note.id !== activeNotepadNote.id))
    closeNotepadNote()
  }

  const updateNotepadText = (value: string) => {
    setText(value)
    if (activeNotepadNoteId) {
      updateActiveNotepadNote({ text: value })
    } else if (value) {
      const timestamp = getCurrentIsoTimestamp()
      const note: BrowserNote = {
        id: window.crypto.randomUUID(),
        title: notepadDraftTitle,
        text: value,
        createdAt: timestamp,
        updatedAt: timestamp,
      }
      setNotepadNotes((current) => [...current, note])
      setActiveNotepadNoteId(note.id)
    }
  }

  const updateNotepadTitle = (value: string) => {
    if (activeNotepadNoteId) {
      updateActiveNotepadNote({ title: value })
    } else {
      setNotepadDraftTitle(value)
    }
  }

  const formatNoteAsList = (style: 'bulleted' | 'numbered') => {
    const textarea = notepadRef.current
    if (!textarea) return

    const formatted = formatSelectedLinesAsList(
      textarea.value,
      textarea.selectionStart,
      textarea.selectionEnd,
      style,
    )
    updateNotepadText(formatted.text)
    window.requestAnimationFrame(() => {
      textarea.focus()
      textarea.setSelectionRange(formatted.selectionStart, formatted.selectionEnd)
    })
  }

  const renderControls = () => {
    switch (activeTool) {
      case 'json-formatter': {
        const labels = activeToolGuide?.formatterLabels
        return (
          <div className="space-y-3">
            <div
              role="group"
              aria-label={labels?.formatMode ?? 'Formatting mode'}
              className="flex flex-wrap gap-2"
            >
              {([
                ['pretty', labels?.pretty ?? 'Pretty print'],
                ['minify', labels?.minify ?? 'Minify'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setJsonFormatMode(mode)}
                  aria-pressed={jsonFormatMode === mode}
                  className={`rounded-full border px-3 py-2 text-sm font-medium transition ${
                    jsonFormatMode === mode
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <label className="flex w-fit items-center gap-2 text-sm font-medium text-slate-700">
              {labels?.indentation ?? 'Indentation'}
              <select
                value={jsonIndentation}
                onChange={(event) => {
                  const indentation = Number(event.target.value)
                  if (indentation === 2 || indentation === 4) setJsonIndentation(indentation)
                }}
                disabled={jsonFormatMode === 'minify'}
                className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-slate-900 outline-none transition focus:border-slate-400 disabled:bg-slate-100"
              >
                <option value={2}>{labels?.twoSpaces ?? '2 spaces'}</option>
                <option value={4}>{labels?.fourSpaces ?? '4 spaces'}</option>
              </select>
            </label>
          </div>
        )
      }

      case 'case-converter': {
        const labels: Record<CaseFormat, string> = {
          upper: localeText?.upper ?? 'UPPERCASE',
          lower: localeText?.lower ?? 'lowercase',
          title: localeText?.titleCase ?? 'Title Case',
          sentence: localeText?.sentenceCase ?? 'Sentence case',
          camel: localeText?.camelCase ?? 'camelCase',
          snake: localeText?.snakeCase ?? 'snake_case',
        }
        return (
          <div className="flex flex-wrap gap-2">
            {(['upper', 'lower', 'title', 'sentence', 'camel', 'snake'] as CaseFormat[]).map((format) => (
              <button
                key={format}
                type="button"
                onClick={() => setCaseFormat(format)}
                aria-pressed={caseFormat === format}
                className={`rounded-full border px-3 py-2 text-sm font-medium transition ${
                  caseFormat === format
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {labels[format]}
              </button>
            ))}
          </div>
        )
      }

      case 'find-replace':
        return (
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm font-medium text-slate-700">
                {localeText?.find ?? 'Find'}
                <input
                  value={findText}
                  onChange={(event) => setFindText(event.target.value)}
                  placeholder={localeText?.findPlaceholder ?? 'Find text'}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </label>
              <label className="space-y-2 text-sm font-medium text-slate-700">
                {localeText?.replaceWith ?? 'Replace with'}
                <input
                  value={replaceText}
                  onChange={(event) => setReplaceText(event.target.value)}
                  placeholder={localeText?.replacePlaceholder ?? 'Replace with'}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={matchCase}
                  onChange={(event) => setMatchCase(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                {localeText?.matchCase ?? 'Match case'}
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={wholeWord}
                  onChange={(event) => setWholeWord(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                {localeText?.wholeWord ?? 'Whole word'}
              </label>
            </div>
            <p className="text-xs text-slate-500">
              {findReplaceResult.count} {findReplaceResult.count === 1
                ? localeText?.replacement ?? 'replacement'
                : localeText?.replacements ?? 'replacements'}
            </p>
          </div>
        )

      case 'text-sorter':
        return (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              {([
                ['az', localeText?.az ?? 'A-Z'],
                ['za', localeText?.za ?? 'Z-A'],
                ['reverse', localeText?.reverseOrder ?? 'Reverse order'],
              ] as const).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortMode(mode)}
                  aria-pressed={sortMode === mode}
                  className={`rounded-full border px-3 py-2 text-sm font-medium transition ${
                    sortMode === mode
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={naturalNumberOrder}
                  onChange={(event) => setNaturalNumberOrder(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                {localeText?.naturalNumberOrder ?? 'Natural number order'}
              </label>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={removeSorterEmptyLines}
                  onChange={(event) => setRemoveSorterEmptyLines(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                {localeText?.removeEmptyLines ?? 'Remove empty lines'}
              </label>
            </div>
          </div>
        )

      case 'lorem-ipsum':
        return (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <label className="space-y-2 text-sm font-medium text-slate-700">
                {localeText?.paragraphCount ?? 'Paragraphs'}
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={paragraphCount}
                  onChange={(event) => setParagraphCount(clampGeneratorCount(event.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </label>
              <label className="space-y-2 text-sm font-medium text-slate-700">
                {localeText?.sentencesPerParagraph ?? 'Sentences per paragraph'}
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={sentenceCount}
                  onChange={(event) => setSentenceCount(clampGeneratorCount(event.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-slate-900 outline-none transition focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={startWithLorem}
                onChange={(event) => setStartWithLorem(event.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              {localeText?.startWithLorem ?? 'Start with Lorem ipsum'}
            </label>
          </div>
        )

      case 'reading-time':
        return (
          <div className="space-y-3">
            <label className="block space-y-2 text-sm font-medium text-slate-700">
              <span className="flex flex-wrap items-baseline justify-between gap-2">
                <span>{localeText?.readingSpeed ?? 'Reading speed'}</span>
                <output className="font-semibold text-slate-900">
                  {readingSpeed} {isChineseLocale ? '字/分钟' : localeText?.wordsPerMinute ?? 'wpm'}
                </output>
              </span>
              <input
                type="range"
                min={100}
                max={isChineseLocale ? 1200 : 500}
                step={isChineseLocale ? 50 : 10}
                value={readingSpeed}
                onChange={(event) => setReadingSpeed(Number(event.target.value))}
                aria-label={isChineseLocale ? '阅读速度' : 'Reading speed in words per minute'}
                className="min-h-11 w-full accent-slate-900"
              />
            </label>
            {locale === 'en' ? (
              <div
                role="group"
                aria-label="Quick reading speed choices"
                className="grid grid-cols-3 gap-2"
              >
                {[
                  { label: 'Slow', speed: 150 },
                  { label: 'Default', speed: 200 },
                  { label: 'Fast', speed: 300 },
                ].map(({ label, speed }) => (
                  <button
                    key={speed}
                    type="button"
                    aria-pressed={readingSpeed === speed}
                    onClick={() => setReadingSpeed(speed)}
                    className="flex min-h-11 min-w-0 flex-col items-center justify-center rounded-lg border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 transition hover:border-slate-500 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 sm:flex-row sm:gap-1.5 sm:text-sm"
                  >
                    <span>{label}</span>
                    <span className="text-slate-500">{speed} wpm</span>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        )

      case 'text-cleaner':
        return (
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            {[
              {
                label: localeText?.trimLines ?? 'Trim lines',
                checked: trimCleanerLines,
                onChange: setTrimCleanerLines,
              },
              {
                label: localeText?.collapseSpaces ?? 'Collapse extra spaces',
                checked: collapseCleanerSpaces,
                onChange: setCollapseCleanerSpaces,
              },
              {
                label: localeText?.removeBlankLines ?? 'Remove extra blank lines',
                checked: removeExtraBlankLines,
                onChange: setRemoveExtraBlankLines,
              },
            ].map(({ label, checked, onChange }) => (
              <label key={label} className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={(event) => onChange(event.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                {label}
              </label>
            ))}
          </div>
        )

      default:
        return null
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f6fa] text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <nav
          ref={toolMenuRef}
          aria-label={copy('Main navigation', '主导航')}
          className="relative flex w-full items-center gap-4 px-4 py-3 sm:px-6 lg:px-8"
        >
          <a
            href={localizedHref()}
            aria-label={copy('TextToools home', 'TextToools 首页')}
            className="flex shrink-0 items-center gap-3"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-sm font-semibold text-white">
              T
            </span>
            <span className="text-lg font-semibold tracking-[-0.05em] text-slate-900">
              TextToools
            </span>
          </a>

          <div className="hidden min-w-0 flex-1 items-center gap-5 overflow-x-auto pl-5 text-sm font-medium text-slate-600 lg:flex">
            {toolList.slice(0, 4).map((tool) => (
              <a
                key={tool.id}
                href={localizedHref(`tools/${tool.id}/`)}
                aria-current={activeToolGuide && activeTool === tool.id ? 'page' : undefined}
                className={`shrink-0 transition hover:text-slate-950 ${
                  activeToolGuide && activeTool === tool.id ? 'text-slate-950' : ''
                }`}
              >
                {getToolName(tool)}
              </a>
            ))}
            <button
              ref={allToolsButtonRef}
              type="button"
              aria-expanded={isToolMenuOpen}
              aria-controls="all-tools-menu"
              onMouseEnter={() => openToolMenu(allToolsButtonRef.current)}
              onClick={() => openToolMenu(allToolsButtonRef.current)}
              onKeyDown={focusToolMenu}
              className="inline-flex shrink-0 items-center gap-1 transition hover:text-slate-950"
            >
              {localeText?.allTools ?? 'All tools'}
              <ChevronDown className={`h-4 w-4 transition-transform ${isToolMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            <a
              href={localizedHref('calendar/')}
              aria-current={isCalendarPage ? 'page' : undefined}
              className={`shrink-0 transition hover:text-slate-950 ${isCalendarPage ? 'text-slate-950' : ''}`}
            >
              {calendarLabel}
            </a>
          </div>

          <div className="ml-auto flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setIsAccountDialogMounted(true)
              setIsAccountDialogOpen(true)
            }}
            aria-label={localeText?.accountButton ?? 'Cloud account and sync'}
            title={localeText?.accountButton ?? 'Cloud account and sync'}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            <UserRound className="h-5 w-5" aria-hidden="true" />
          </button>
          {isAccountDialogMounted ? (
            <Suspense fallback={null}>
              <FirebaseAccount
                locale={locale}
                site={localeText}
                open={isAccountDialogOpen}
                onClose={() => setIsAccountDialogOpen(false)}
              />
            </Suspense>
          ) : null}
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={
              isDarkMode
                ? (localeText?.switchToLightMode ?? 'Switch to light mode')
                : (localeText?.switchToDarkMode ?? 'Switch to dark mode')
            }
            title={
              isDarkMode
                ? (localeText?.switchToLightMode ?? 'Switch to light mode')
                : (localeText?.switchToDarkMode ?? 'Switch to dark mode')
            }
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            {isDarkMode
              ? <Sun className="h-5 w-5" aria-hidden="true" />
              : <Moon className="h-5 w-5" aria-hidden="true" />}
          </button>
          <span className="sr-only" role="status" aria-live="polite">
            {themeStorageError
              ? (localeText?.themeSaveError ?? 'Your browser could not save this theme preference.')
              : ''}
          </span>
          <a
            href={localizedHref('calendar/')}
            aria-label={calendarLabel}
            aria-current={isCalendarPage ? 'page' : undefined}
            title={calendarLabel}
            className={`flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 lg:hidden ${
              isCalendarPage ? 'border-slate-400' : ''
            }`}
          >
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </a>
          <div className="relative shrink-0">
            <button
              ref={gridToolsButtonRef}
              type="button"
              aria-label={isToolMenuOpen
                ? (localeText?.closeToolsMenu ?? 'Close all tools menu')
                : (localeText?.openToolsMenu ?? 'Open all tools menu')}
              aria-expanded={isToolMenuOpen}
              aria-controls="all-tools-menu"
              onMouseEnter={() => openToolMenu(gridToolsButtonRef.current, true)}
              onClick={() => openToolMenu(gridToolsButtonRef.current, true)}
              onKeyDown={focusToolMenu}
              className="flex h-10 w-10 items-center justify-center gap-0 rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
            >
              <Grid2X2 className="h-5 w-5" aria-hidden="true" />
              <ChevronDown className={`h-3 w-3 transition-transform ${isToolMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>

          </div>
          </div>

          {isToolMenuOpen ? (
            <div
              ref={toolMenuPanelRef}
              id="all-tools-menu"
              style={{ left: `${toolMenuLeft}px` }}
              onKeyDown={(event) => {
                if (
                  event.key === 'Tab' &&
                  event.shiftKey &&
                  event.target === toolMenuPanelRef.current?.querySelector('a[href]')
                ) {
                  event.preventDefault()
                  toolMenuAnchorRef.current?.focus()
                }
              }}
              className="absolute left-2 top-full z-30 mt-2 max-h-[calc(100dvh-5rem)] w-[min(92vw,48rem)] overflow-y-auto overscroll-contain rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:p-5"
            >
                <div className="mb-4 flex items-start justify-between gap-4">
                  <div>
                    <h2 className="font-semibold text-slate-900">{localeText?.allTextTools ?? 'All text tools'}</h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {localeText?.chooseTool ?? 'Choose a tool to open its dedicated page.'}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <a
                      href={localizedHref('all-tools/')}
                      onClick={() => setIsToolMenuOpen(false)}
                      className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                    >
                      {localeText?.browseAll ?? 'Browse all'}
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        toolMenuAnchorRef.current?.focus()
                        setIsToolMenuOpen(false)
                      }}
                      aria-label={localeText?.closeToolsMenu ?? 'Close all tools menu'}
                      className="flex h-8 w-8 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-x-5 gap-y-5 sm:grid-cols-2">
                  {categories.slice(1).map((category) => (
                    <section key={category} aria-label={categoryLabel(category)}>
                      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        {categoryLabel(category)}
                      </h3>
                      <div className="grid gap-1">
                        {toolList
                          .filter((tool) => tool.category === category)
                          .map((tool) => {
                            const Icon = tool.icon
                            return (
                              <a
                                key={tool.id}
                                href={localizedHref(`tools/${tool.id}/`)}
                                onClick={() => setIsToolMenuOpen(false)}
                                className="flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-slate-700 transition hover:bg-slate-50 hover:text-slate-950"
                              >
                                <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                                {getToolName(tool)}
                              </a>
                            )
                          })}
                      </div>
                    </section>
                  ))}
                </div>
                <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 border-t border-slate-100 pt-3 text-sm">
                  <a
                    href={localizedHref('faq/')}
                    onClick={() => setIsToolMenuOpen(false)}
                    className="text-slate-600 hover:text-slate-950"
                  >
                    {localeText?.faq ?? 'FAQ'}
                  </a>
                  <a
                    href={localizedHref('about/')}
                    onClick={() => setIsToolMenuOpen(false)}
                    className="text-slate-600 hover:text-slate-950"
                  >
                    {localeText?.about ?? 'About us'}
                  </a>
                  <a
                    href={localizedHref('contact/')}
                    onClick={() => setIsToolMenuOpen(false)}
                    className="text-slate-600 hover:text-slate-950"
                  >
                    {localeText?.contact ?? 'Contact us'}
                  </a>
                  <a
                  href={localizedHref('blog/')}
                  onClick={() => setIsToolMenuOpen(false)}
                  className="text-slate-600 hover:text-slate-950"
                  >
                  {localeText?.blog ?? 'Blog'}
                  </a>
                </div>
            </div>
          ) : null}
        </nav>
      </header>

      {suggestedLocale ? (
        <aside
          role="status"
          aria-live="polite"
          className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm sm:mx-6 lg:mx-8"
        >
          <p>
            {suggestedLocale === 'es'
              ? '¿Prefieres ver TextToools en español?'
              : suggestedLocale === 'pt-BR'
                ? 'Prefere acessar o TextToools em português?'
                : suggestedLocale === 'fr'
                  ? 'Préférez-vous utiliser TextToools en français ?'
                  : '您更喜欢使用简体中文浏览 TextToools 吗？'}
          </p>
          <div className="flex items-center gap-3">
            <a
              href={`${basePath}${
                suggestedLocale === 'es'
                  ? 'es/'
                  : suggestedLocale === 'pt-BR'
                    ? 'pt-br/'
                    : suggestedLocale === 'fr'
                      ? 'fr/'
                      : 'zh-cn/'
              }`}
              className="font-medium text-slate-900 underline decoration-slate-300 underline-offset-4"
            >
              {suggestedLocale === 'es'
                ? 'Ver en español'
                : suggestedLocale === 'pt-BR'
                  ? 'Acessar em português'
                  : suggestedLocale === 'fr'
                    ? 'Voir en français'
                    : '切换到简体中文'}
            </a>
            <button
              type="button"
              onClick={() => setIsLanguageSuggestionDismissed(true)}
              className="text-slate-500 hover:text-slate-900"
            >
              {suggestedLocale === 'es'
                ? 'Seguir en inglés'
                : suggestedLocale === 'pt-BR'
                  ? 'Continuar em inglês'
                  : suggestedLocale === 'fr'
                    ? 'Continuer en anglais'
                    : '继续使用英文'}
            </button>
          </div>
        </aside>
      ) : null}
      {locale === 'en' && activeTool === 'reading-time' ? (
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Estimate the reading time for a meeting record
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Paste your draft to compare estimates at a few reading speeds. If you are preparing the record itself, the meeting minutes guide covers decisions, owners, and follow-up dates.
          </p>
          <a
            href={localizedHref('blog/how-to-write-meeting-minutes/')}
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            Read the meeting minutes guide
          </a>
        </aside>
      ) : null}
      {locale === 'en' && activeTool === 'keyword-density' ? (
        <aside className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900">
            Use frequency as an editing signal, not a ranking target
          </h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            The guide explains the calculation, the checker’s limits, and why there is no universal percentage to aim for.
          </p>
          <a
            href={localizedHref('blog/keyword-density-guide/')}
            className="mt-3 inline-flex min-h-11 items-center font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
          >
            Read the keyword density guide
          </a>
        </aside>
      ) : null}

      <main
        className={`mx-auto ${isHomePage ? 'max-w-[1760px]' : 'max-w-7xl'} px-4 pb-20 pt-8 sm:px-6 lg:px-8`}
      >
        {routeKind === 'not-found' ? (
          <section className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 text-center sm:p-10">
            <p className="text-sm font-medium text-slate-500">404</p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
              {copy('Page not found', '找不到此页面')}
            </h1>
            <p className="mt-3 text-slate-600">
              {copy('This address does not exist or may have moved.', '此地址不存在或已移动。')}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <a
                href={localizedHref()}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              >
                {copy('Go to homepage', '返回首页')}
              </a>
              <a
                href={localizedHref('#tools')}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
              >
                {copy('Browse tools', '浏览工具')}
              </a>
            </div>
          </section>
        ) : null}

        {routeKind === 'home' ? (
          <>
            <section className="rounded-2xl bg-[#f0eef8] px-5 py-9 text-center sm:px-8 sm:py-12">
          <p className="mb-2 text-xs font-semibold uppercase tracking-[0.16em] text-slate-600">
            TextToools
          </p>
          <h1 className="text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
          {localeText?.homeHeading ?? 'The text tools you need, all in one place'}
          </h1>
          <p className="mx-auto mt-2 max-w-2xl text-base text-slate-600">
          {localeText?.homeIntro ?? 'Count, clean, format, and analyze text with free tools that work in your browser.'}
          </p>
        </section>

        <section id="tools" className="scroll-mt-20 py-7">
          {renderToolFilters()}
          {renderToolGrid(
            filteredTools,
            selectedCategory === 'All' && search.trim().length === 0,
          )}
          {filteredTools.length === 0 ? (
            <p className="border-b border-slate-200 py-6 text-sm text-slate-500">
              {localeText?.noToolsFound ?? 'No tools found. Try a different search.'}
            </p>
          ) : null}
        </section>
          </>
        ) : null}

        {isAllToolsPage ? (
          <section className="space-y-6">
            <nav aria-label={copy('Breadcrumb', '面包屑导航')} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <a href={localizedHref()} className="hover:text-slate-900">
                {localeText?.home ?? 'Home'}
              </a>
              <span aria-hidden="true">/</span>
              <span className="text-slate-700">
                {localeText?.allToolsPageTitle ?? 'All tools'}
              </span>
            </nav>
            <header className="rounded-2xl bg-[#f0eef8] px-5 py-7 sm:px-8">
              <p className="text-sm font-medium text-slate-600">TextToools</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
                {localeText?.allToolsPageTitle ?? 'All tools'}
              </h1>
              <p className="mt-2 max-w-3xl text-base leading-7 text-slate-600">
                {localeText?.allToolsPageIntro ?? 'Browse every tool and its features. Choose one to open its dedicated page.'}
              </p>
            </header>
            {renderToolFilters()}
            {renderToolGrid(filteredTools)}
            {filteredTools.length === 0 ? (
              <p className="border-b border-slate-200 py-6 text-sm text-slate-500">
                {localeText?.noToolsFound ?? 'No tools found. Try a different search.'}
              </p>
            ) : null}
          </section>
        ) : null}

        {isCalendarPage ? (
          <CalendarPage locale={locale} homeHref={localizedHref()} />
        ) : null}

        {activeToolGuide ? (
          <div className="mb-5 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <a href={localizedHref()} className="hover:text-slate-900">
              {localeText?.home ?? 'Home'}
            </a>
            <span aria-hidden="true">/</span>
            <a href={localizedHref('all-tools/')} className="hover:text-slate-900">
              {localeText?.toolBreadcrumb ?? 'All tools'}
            </a>
            <span aria-hidden="true">/</span>
            <span className="text-slate-700">{routeTool ? getToolName(routeTool) : ''}</span>
          </div>
        ) : null}

        {activeToolGuide ? (
          <section className="mb-5 rounded-2xl bg-[#f0eef8] px-5 py-7 sm:px-8">
            <p className="text-sm font-medium text-slate-600">
              {routeTool ? categoryLabel(routeTool.category) : ''}
            </p>
            <h1 className="mt-1 text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
              {activeToolGuide.heading}
            </h1>
            <p className="mt-2 max-w-3xl text-base leading-7 text-slate-600">
              {activeToolGuide.intro}
            </p>
          </section>
        ) : null}

        {activeToolGuide ? (
        <section
          id="toolbox"
          aria-label={`${activeToolName} ${copy('tool', '工具')}`}
          className="scroll-mt-24 py-3"
          onChange={trackToolStart}
          onClick={trackToolStart}
          onInput={trackToolStart}
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-6">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="mt-1 text-base text-slate-600">{getToolDescription(activeToolInfo)}</p>
              </div>
              {activeTool !== 'text-to-speech' ? (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={copyText}
                  disabled={
                    (activeTool === 'text-diff' && textDiffResult.error !== null) ||
                    (activeTool === 'daily-todo-list' && !todoSelectedDate) ||
                    (activeTool === 'browser-notepad' && (!activeNotepadNoteId || !text)) ||
                    (activeTool === 'meeting-agenda-builder' &&
                      (meetingAgendaResult.error !== null || !meetingAgendaResult.output)) ||
                    (activeTool === 'meeting-minutes-builder' && !meetingMinutesResult) ||
                    (activeTool === 'json-formatter' &&
                      (jsonFormatterResult.error !== null || !text.trim()))
                  }
                  title={copy('Copy the output content', '复制结果')}
                  className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Copy className="h-4 w-4" />
                  {localeText?.copy ?? 'Copy'}
                </button>
                <button
                  type="button"
                  onClick={downloadText}
                  disabled={
                    (activeTool === 'text-diff' && textDiffResult.error !== null) ||
                    (activeTool === 'daily-todo-list' && !todoSelectedDate) ||
                    (activeTool === 'browser-notepad' && (!activeNotepadNoteId || !text)) ||
                    (activeTool === 'meeting-agenda-builder' &&
                      (meetingAgendaResult.error !== null || !meetingAgendaResult.output)) ||
                    (activeTool === 'meeting-minutes-builder' && !meetingMinutesResult) ||
                    (activeTool === 'json-formatter' &&
                      (jsonFormatterResult.error !== null || !text.trim()))
                  }
                  title={copy('Download the output content', '下载结果')}
                  className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-3.5 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-4 w-4" />
                  {localeText?.download ?? 'Download'}
                </button>
              </div>
              ) : null}
            </div>
            <p className="min-h-5 text-sm text-slate-600" aria-live="polite" role="status">
              {actionMessage}
            </p>

            <div className="space-y-5">
              <div
                className={`grid grid-cols-1 gap-4 ${
                  activeTool === 'lorem-ipsum' ||
                  activeTool === 'browser-notepad' ||
                  activeTool === 'daily-todo-list' ||
                  activeTool === 'text-to-speech'
                    ? ''
                    : 'lg:grid-cols-2'
                }`}
              >
                {activeTool !== 'lorem-ipsum' ? (
                  activeTool === 'text-diff' ? (
                    <div className="space-y-2">
                      <div className="grid gap-4 lg:grid-cols-2">
                        <label className="block space-y-2 text-sm font-medium text-slate-700">
                          {activeToolGuide?.comparisonLabels?.original ?? 'Original text'}
                          <textarea
                            id="tool-input"
                            value={text}
                            onChange={(event) => {
                              setText(event.target.value)
                              setNotepadStorageError(false)
                              setActionMessage('')
                            }}
                            rows={10}
                            placeholder={localeText?.inputPlaceholder ?? 'Paste or type your text here...'}
                            autoCapitalize="off"
                            spellCheck={false}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                          />
                        </label>
                        <label className="block space-y-2 text-sm font-medium text-slate-700">
                          {activeToolGuide?.comparisonLabels?.revised ?? 'Revised text'}
                          <textarea
                            id="revised-text-input"
                            value={revisedText}
                            onChange={(event) => {
                              setRevisedText(event.target.value)
                              setActionMessage('')
                            }}
                            rows={10}
                            placeholder={localeText?.inputPlaceholder ?? 'Paste or type your text here...'}
                            autoCapitalize="off"
                            spellCheck={false}
                            className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                          />
                        </label>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setText('')
                          setRevisedText('')
                          setActionMessage('')
                        }}
                        disabled={!text && !revisedText}
                        className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
                      >
                        {localeText?.clearInput ?? 'Clear input'}
                      </button>
                    </div>
                  ) : activeTool === 'browser-notepad' ? (
                    <div className="space-y-4">
                      {!notepadLoaded ? (
                        <p role="status" className="py-8 text-center text-sm text-slate-500">
                          {localeText?.notepadLoading ?? 'Loading your notes…'}
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-wrap items-center justify-between gap-3">
                            <div>
                              <h2 className="text-lg font-semibold text-slate-900">
                                {localeText?.notepadNotesHeading ?? 'Your notes'}
                              </h2>
                              <p className="mt-1 text-sm text-slate-500">
                                {localeText?.notepadStorageNotice ??
                                  'Notes are saved automatically in this browser and on this device only.'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => createNotepadNote()}
                              disabled={notepadStorageError || notepadStorageConflict}
                              className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                            >
                              <Plus className="h-4 w-4" aria-hidden="true" />
                              {localeText?.notepadCreate ?? 'New note'}
                            </button>
                          </div>
                          {notepadNotes.length ? (
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                              {[...notepadNotes]
                                .sort(
                                  (left, right) =>
                                    Date.parse(right.updatedAt) - Date.parse(left.updatedAt),
                                )
                                .map((note) => {
                                  const title =
                                    note.title.trim() ||
                                    localeText?.notepadUntitled ||
                                    'Untitled note'
                                  return (
                                    <button
                                      key={note.id}
                                      type="button"
                                      onClick={() => openNotepadNote(note)}
                                      aria-label={`${localeText?.notepadOpen ?? 'Open note'}: ${title}`}
                                      aria-pressed={note.id === activeNotepadNoteId}
                                      className={`min-h-36 rounded-xl border bg-white p-4 text-left transition hover:border-slate-400 hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 ${
                                        note.id === activeNotepadNoteId
                                          ? 'notepad-note-selected'
                                          : 'border-slate-200'
                                      }`}
                                    >
                                      <span className="block truncate text-base font-semibold text-slate-900">
                                        {title}
                                      </span>
                                      <span className="mt-2 block max-h-12 overflow-hidden whitespace-pre-wrap break-words text-sm leading-6 text-slate-600">
                                        {note.text.trim() ||
                                          localeText?.notepadEmptyContent ||
                                          'No text yet'}
                                      </span>
                                      <span className="mt-3 block text-xs text-slate-500">
                                        {localeText?.notepadUpdated ?? 'Last edited'}{' '}
                                        {formatNotepadDate(note.updatedAt, locale)}
                                      </span>
                                    </button>
                                  )
                                })}
                            </div>
                          ) : !notepadStorageError && !notepadStorageConflict ? (
                            <p className="rounded-xl border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
                              {localeText?.notepadEmpty ?? 'No notes yet. Create your first note.'}
                            </p>
                          ) : null}
                        </>
                      )}
                      {notepadLoaded ? (
                        <>
                          <label
                            htmlFor="notepad-title"
                            className="block space-y-2 text-sm font-medium text-slate-700"
                          >
                            {localeText?.notepadTitleLabel ?? 'Title'}
                            <input
                              id="notepad-title"
                              type="text"
                              value={activeNotepadNote?.title ?? notepadDraftTitle}
                              onChange={(event) => updateNotepadTitle(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter' && !activeNotepadNoteId) {
                                  event.preventDefault()
                                  createNotepadNote(notepadDraftTitle)
                                }
                              }}
                              maxLength={120}
                              className="notepad-title w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                            />
                          </label>
                          {activeNotepadNote ? (
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
                                <p>
                                  <span className="font-medium text-slate-600">
                                    {localeText?.notepadCreated ?? 'Created'}
                                  </span>{' '}
                                  {formatNotepadDate(activeNotepadNote.createdAt, locale)}
                                </p>
                                <p>
                                  <span className="font-medium text-slate-600">
                                    {localeText?.notepadUpdated ?? 'Last edited'}
                                  </span>{' '}
                                  {formatNotepadDate(activeNotepadNote.updatedAt, locale)}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={deleteActiveNotepadNote}
                                disabled={notepadStorageConflict}
                                className="inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm font-medium text-rose-700 transition hover:bg-rose-50"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                                {localeText?.notepadDelete ?? 'Delete note'}
                              </button>
                            </div>
                          ) : null}
                          <div
                            role="toolbar"
                            aria-label={localeText?.notepadListTools ?? 'Note formatting'}
                            className="flex flex-wrap gap-2"
                          >
                            <button
                              type="button"
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => formatNoteAsList('bulleted')}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                            >
                              <List className="h-4 w-4" aria-hidden="true" />
                              {localeText?.notepadBullets ?? 'Bullet list'}
                            </button>
                            <button
                              type="button"
                              onMouseDown={(event) => event.preventDefault()}
                              onClick={() => formatNoteAsList('numbered')}
                              className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
                            >
                              <ListOrdered className="h-4 w-4" aria-hidden="true" />
                              {localeText?.notepadNumbers ?? 'Numbered list'}
                            </button>
                          </div>
                          <label htmlFor="tool-input" className="sr-only">
                            {localeText?.notepadEditorLabel ?? 'Note'}
                          </label>
                          <textarea
                            ref={notepadRef}
                            id="tool-input"
                            value={text}
                            onChange={(event) => {
                              updateNotepadText(event.target.value)
                              setActionMessage('')
                            }}
                            rows={18}
                            placeholder={
                              localeText?.notepadPlaceholder ??
                              'Write your notes here. Paste text or use the list buttons above.'
                            }
                            autoCapitalize="off"
                            spellCheck
                            className="notepad-editor min-h-[420px] w-full resize-y rounded-xl border border-slate-200 bg-slate-50 p-4 font-mono text-base leading-7 text-slate-900 outline-none transition focus:border-slate-400"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              updateNotepadText('')
                              setActionMessage('')
                            }}
                            disabled={!text}
                            className="w-fit rounded-md px-2 py-1 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
                          >
                            {localeText?.notepadClear ?? 'Clear note'}
                          </button>
                        </>
                      ) : null}
                      <p
                        role={notepadStorageError || notepadStorageConflict ? 'alert' : 'status'}
                        className={`text-xs leading-5 ${
                          notepadStorageError || notepadStorageConflict ? 'text-rose-700' : 'text-slate-500'
                        }`}
                      >
                        {notepadStorageConflict
                          ? storageConflictMessage[locale]
                          : notepadStorageError
                          ? localeText?.notepadSaveError ??
                            'This browser could not load or save your notes. Copy or download any open note before leaving.'
                          : activeNotepadNote || notepadDraftTitle
                            ? localeText?.notepadStorageNotice ??
                              'Notes are saved automatically in this browser and on this device only.'
                            : ''}
                      </p>
                    </div>
                  ) : activeTool === 'daily-todo-list' ? (
                    <div className="space-y-6">
                      <label className="flex w-fit flex-col gap-2 text-sm font-medium text-slate-700 sm:flex-row sm:items-center">
                        <span className="inline-flex items-center gap-2">
                          <CalendarDays className="h-4 w-4" aria-hidden="true" />
                          {localeText?.todoChooseDate ?? 'Choose a day'}
                        </span>
                        <input
                          type="date"
                          value={todoSelectedDate}
                          onChange={(event) => {
                            setTodoSelectedDate(event.target.value)
                            setTodoDraft('')
                            setActionMessage('')
                          }}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                        />
                      </label>

                      <form
                        onSubmit={(event) => {
                          event.preventDefault()
                          const taskText = todoDraft.trim()
                          if (!taskText || !todoSelectedDate || todoStorageError || todoStorageConflict) return
                          const task: TodoItem = {
                            id: window.crypto.randomUUID(),
                            text: taskText,
                            completed: false,
                          }
                          setTodoItemsByDate((current) => ({
                            ...current,
                            [todoSelectedDate]: [...(current[todoSelectedDate] ?? []), task],
                          }))
                          setTodoDraft('')
                        }}
                        className="flex flex-col gap-2 sm:flex-row"
                      >
                        <label htmlFor="todo-task-input" className="sr-only">
                          {localeText?.todoTaskLabel ?? 'New task'}
                        </label>
                        <input
                          id="todo-task-input"
                          type="text"
                          value={todoDraft}
                          onChange={(event) => setTodoDraft(event.target.value)}
                          placeholder={localeText?.todoTaskPlaceholder ?? 'Add a task for this day'}
                          disabled={!todoSelectedDate || todoStorageError}
                          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 disabled:bg-slate-100"
                        />
                        <button
                          type="submit"
                          disabled={!todoDraft.trim() || !todoSelectedDate || todoStorageError || todoStorageConflict}
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          <Plus className="h-4 w-4" aria-hidden="true" />
                          {localeText?.todoAdd ?? 'Add task'}
                        </button>
                      </form>

                      {todoSelectedDate ? (
                        <ul aria-label={`${localeText?.todoTasksFor ?? 'Tasks for'} ${todoSelectedDate}`} className="divide-y divide-slate-100">
                          {(todoItemsByDate[todoSelectedDate] ?? []).map((task) => (
                            <li key={task.id} className="flex items-center gap-3 py-3">
                              <input
                                type="checkbox"
                                checked={task.completed}
                                disabled={todoStorageError || todoStorageConflict}
                                aria-label={`${localeText?.todoMarkComplete ?? 'Mark complete'}: ${task.text}`}
                                onChange={() =>
                                  setTodoItemsByDate((current) => ({
                                    ...current,
                                    [todoSelectedDate]: (current[todoSelectedDate] ?? []).map((item) =>
                                      item.id === task.id ? { ...item, completed: !item.completed } : item,
                                    ),
                                  }))
                                }
                                className="h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900"
                              />
                              <span className={`min-w-0 flex-1 break-words text-sm leading-6 ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                                {task.text}
                              </span>
                              <button
                                type="button"
                                disabled={todoStorageError || todoStorageConflict}
                                aria-label={`${localeText?.todoRemoveTask ?? 'Remove task'}: ${task.text}`}
                                onClick={() =>
                                  setTodoItemsByDate((current) => ({
                                    ...current,
                                    [todoSelectedDate]: (current[todoSelectedDate] ?? []).filter(
                                      (item) => item.id !== task.id,
                                    ),
                                  }))
                                }
                                className="rounded-md p-2 text-slate-400 transition hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {todoSelectedDate && !todoStorageError && !todoStorageConflict && (todoItemsByDate[todoSelectedDate] ?? []).length === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500">
                          {localeText?.todoEmptyDay ?? 'No tasks for this day yet.'}
                        </p>
                      ) : null}
                      <p
                        role={todoStorageError || todoStorageConflict ? 'alert' : 'status'}
                        className={`text-xs leading-5 ${todoStorageError || todoStorageConflict ? 'text-rose-700' : 'text-slate-500'}`}
                      >
                        {todoStorageConflict
                          ? storageConflictMessage[locale]
                          : todoStorageError
                          ? localeText?.todoStorageError ??
                            'This browser could not load or save tasks. Copy or download your list before leaving.'
                          : localeText?.todoStorageNotice ??
                            'Task lists are saved only in this browser on this device. They are not uploaded or synced.'}
                      </p>
                    </div>
                  ) : activeTool === 'meeting-agenda-builder' ? (
                    <div className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label htmlFor="agenda-meeting-title" className="space-y-2 text-sm font-medium text-slate-700">
                          {agendaLabels?.meetingTitle ?? 'Meeting title'}
                          <input
                            id="agenda-meeting-title"
                            value={agendaMeetingTitle}
                            onChange={(event) => {
                              setAgendaMeetingTitle(event.target.value)
                              setCalendarSaveError('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="agenda-duration" className="space-y-2 text-sm font-medium text-slate-700">
                          {agendaLabels?.duration ?? 'Duration'} ({agendaLabels?.minutes ?? 'minutes'})
                          <input
                            id="agenda-duration"
                            type="number"
                            min={5}
                            max={480}
                            step={1}
                            value={agendaDurationMinutes}
                            aria-invalid={
                              !Number.isSafeInteger(Number(agendaDurationMinutes)) ||
                              Number(agendaDurationMinutes) < 5 ||
                              Number(agendaDurationMinutes) > 480
                            }
                            aria-describedby="agenda-duration-hint"
                            onChange={(event) => {
                              setAgendaDurationMinutes(event.target.value)
                              setCalendarSaveError('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                          <span id="agenda-duration-hint" className="block text-xs font-normal text-slate-500">
                            {agendaLabels?.durationHint ?? 'Choose between 5 and 480 minutes.'}
                          </span>
                        </label>
                        <label htmlFor="agenda-objective" className="space-y-2 text-sm font-medium text-slate-700">
                          {agendaLabels?.objective ?? 'Objective'}
                          <input
                            id="agenda-objective"
                            value={agendaObjective}
                            onChange={(event) => {
                              setAgendaObjective(event.target.value)
                              setCalendarSaveError('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="agenda-attendees" className="space-y-2 text-sm font-medium text-slate-700">
                          {agendaLabels?.attendees ?? 'Attendees'}
                          <input
                            id="agenda-attendees"
                            value={agendaAttendees}
                            onChange={(event) => {
                              setAgendaAttendees(event.target.value)
                              setCalendarSaveError('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="agenda-meeting-date" className="space-y-2 text-sm font-medium text-slate-700">
                          {agendaLabels?.date ?? 'Date'}
                          <input
                            id="agenda-meeting-date"
                            type="date"
                            value={agendaMeetingDate}
                            onChange={(event) => {
                              setAgendaMeetingDate(event.target.value)
                              setCalendarSaveError('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="agenda-meeting-start-time" className="space-y-2 text-sm font-medium text-slate-700">
                          {agendaLabels?.startTime ?? 'Start time'}
                          <input
                            id="agenda-meeting-start-time"
                            type="time"
                            value={agendaMeetingStartTime}
                            aria-invalid={meetingTimeRangeError || undefined}
                            aria-describedby={meetingTimeRangeError ? 'agenda-calendar-time-error' : undefined}
                            onChange={(event) => {
                              setAgendaMeetingStartTime(event.target.value)
                              setCalendarSaveError('')
                            }}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                          {meetingTimeRangeError ? (
                            <span id="agenda-calendar-time-error" role="alert" className="block text-xs font-normal text-rose-700">
                              {agendaLabels?.calendarTimeRangeError ?? 'The meeting must end before midnight on the selected date.'}
                            </span>
                          ) : null}
                        </label>
                      </div>
                      <p className="text-xs leading-5 text-slate-500">
                        {agendaLabels?.calendarLocalHint ?? 'The event is saved only in this browser.'}
                      </p>
                      <label htmlFor="tool-input" className="block space-y-2 text-sm font-medium text-slate-700">
                        {agendaLabels?.topics ?? 'Agenda topics'}
                        <textarea
                          id="tool-input"
                          value={text}
                          onChange={(event) => {
                            setText(event.target.value)
                            setActionMessage('')
                            setCalendarSaveError('')
                          }}
                          rows={8}
                          placeholder={agendaLabels?.topicsPlaceholder ?? 'Enter one topic per line'}
                          aria-describedby="agenda-topics-help"
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                        />
                        <span id="agenda-topics-help" className="block text-xs font-normal text-slate-500">
                          {agendaLabels?.topicsHelp ?? 'Each non-empty line becomes an agenda item.'}
                        </span>
                      </label>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={addMeetingToCalendar}
                          disabled={!canAddMeetingToCalendar || meetingAlreadyInCalendar}
                          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          <CalendarDays className="h-4 w-4" aria-hidden="true" />
                          {agendaLabels?.addToCalendar ?? 'Add to calendar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setText('')
                            setActionMessage('')
                            setCalendarSaveError('')
                          }}
                          disabled={!text}
                          className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
                        >
                          {localeText?.clearInput ?? 'Clear input'}
                        </button>
                      </div>
                      {meetingAlreadyInCalendar ? (
                        <p role="status" className="text-sm text-emerald-700">
                          {agendaLabels?.calendarAdded ?? 'Added to your TextTools Calendar.'}
                        </p>
                      ) : null}
                      {calendarSaveError ? (
                        <p role="alert" className="text-sm text-rose-700">
                          {calendarSaveError}
                        </p>
                      ) : null}
                    </div>
                  ) : activeTool === 'meeting-minutes-builder' ? (
                    <div className="space-y-5">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label htmlFor="minutes-meeting-title" className="space-y-2 text-sm font-medium text-slate-700">
                          {minutesLabels?.meetingTitle ?? 'Meeting title'}
                          <input
                            id="minutes-meeting-title"
                            value={meetingMinutesForm.meetingTitle}
                            onChange={(event) => updateMeetingMinutesField('meetingTitle', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="minutes-date" className="space-y-2 text-sm font-medium text-slate-700">
                          {minutesLabels?.date ?? 'Date'}
                          <input
                            id="minutes-date"
                            type="date"
                            value={meetingMinutesForm.date}
                            onChange={(event) => updateMeetingMinutesField('date', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="minutes-facilitator" className="space-y-2 text-sm font-medium text-slate-700">
                          {minutesLabels?.facilitator ?? 'Facilitator'}
                          <input
                            id="minutes-facilitator"
                            value={meetingMinutesForm.facilitator}
                            onChange={(event) => updateMeetingMinutesField('facilitator', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="minutes-attendees" className="space-y-2 text-sm font-medium text-slate-700">
                          {minutesLabels?.attendees ?? 'Attendees'}
                          <input
                            id="minutes-attendees"
                            value={meetingMinutesForm.attendees}
                            onChange={(event) => updateMeetingMinutesField('attendees', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                        <label htmlFor="minutes-objective" className="space-y-2 text-sm font-medium text-slate-700 sm:col-span-2">
                          {minutesLabels?.objective ?? 'Objective'}
                          <input
                            id="minutes-objective"
                            value={meetingMinutesForm.objective}
                            onChange={(event) => updateMeetingMinutesField('objective', event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                      </div>
                      <label htmlFor="minutes-discussion" className="block space-y-2 text-sm font-medium text-slate-700">
                        {minutesLabels?.discussionNotes ?? 'Discussion notes'}
                        <textarea
                          id="minutes-discussion"
                          value={meetingMinutesForm.discussionNotes}
                          onChange={(event) => updateMeetingMinutesField('discussionNotes', event.target.value)}
                          rows={5}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                        />
                      </label>
                      <label htmlFor="minutes-decisions" className="block space-y-2 text-sm font-medium text-slate-700">
                        {minutesLabels?.decisions ?? 'Decisions'}
                        <textarea
                          id="minutes-decisions"
                          value={meetingMinutesForm.decisions}
                          onChange={(event) => updateMeetingMinutesField('decisions', event.target.value)}
                          rows={3}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                        />
                      </label>
                      <section aria-labelledby="minutes-actions-heading" className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h3 id="minutes-actions-heading" className="text-sm font-medium text-slate-700">
                            {minutesLabels?.actionItems ?? 'Action items'}
                          </h3>
                          <button
                            type="button"
                            onClick={() => {
                              setMeetingMinutesForm((current) => ({
                                ...current,
                                actionItems: [
                                  ...current.actionItems,
                                  { id: window.crypto.randomUUID(), action: '', owner: '', dueDate: '' },
                                ],
                              }))
                              setActionMessage('')
                            }}
                            className="rounded-md px-2 py-1 text-sm font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
                          >
                            {minutesLabels?.addAction ?? 'Add action item'}
                          </button>
                        </div>
                        {meetingMinutesForm.actionItems.map((item, index) => (
                          <div key={item.id} className="space-y-3 rounded-xl border border-slate-200 p-3">
                            <div className="grid gap-3 sm:grid-cols-2">
                              <label htmlFor={`minutes-action-${item.id}`} className="space-y-2 text-sm font-medium text-slate-700 sm:col-span-2">
                                {minutesLabels?.action ?? 'Action'}
                                <input
                                  id={`minutes-action-${item.id}`}
                                  value={item.action}
                                  onChange={(event) => {
                                    setMeetingMinutesForm((current) => ({
                                      ...current,
                                      actionItems: current.actionItems.map((action) =>
                                        action.id === item.id ? { ...action, action: event.target.value } : action,
                                      ),
                                    }))
                                    setActionMessage('')
                                  }}
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                />
                              </label>
                              <label htmlFor={`minutes-owner-${item.id}`} className="space-y-2 text-sm font-medium text-slate-700">
                                {minutesLabels?.owner ?? 'Owner'}
                                <input
                                  id={`minutes-owner-${item.id}`}
                                  value={item.owner}
                                  onChange={(event) => {
                                    setMeetingMinutesForm((current) => ({
                                      ...current,
                                      actionItems: current.actionItems.map((action) =>
                                        action.id === item.id ? { ...action, owner: event.target.value } : action,
                                      ),
                                    }))
                                    setActionMessage('')
                                  }}
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                />
                              </label>
                              <label htmlFor={`minutes-due-${item.id}`} className="space-y-2 text-sm font-medium text-slate-700">
                                {minutesLabels?.dueDate ?? 'Due date'}
                                <input
                                  id={`minutes-due-${item.id}`}
                                  type="date"
                                  value={item.dueDate}
                                  onChange={(event) => {
                                    setMeetingMinutesForm((current) => ({
                                      ...current,
                                      actionItems: current.actionItems.map((action) =>
                                        action.id === item.id ? { ...action, dueDate: event.target.value } : action,
                                      ),
                                    }))
                                    setActionMessage('')
                                  }}
                                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                                />
                              </label>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setMeetingMinutesForm((current) => ({
                                  ...current,
                                  actionItems: current.actionItems.filter((action) => action.id !== item.id),
                                }))
                                setActionMessage('')
                              }}
                              className="text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
                            >
                              {minutesLabels?.removeAction ?? 'Remove'} {index + 1}
                            </button>
                          </div>
                        ))}
                      </section>
                      <label htmlFor="minutes-open-questions" className="block space-y-2 text-sm font-medium text-slate-700">
                        {minutesLabels?.openQuestions ?? 'Open questions'}
                        <textarea
                          id="minutes-open-questions"
                          value={meetingMinutesForm.openQuestions}
                          onChange={(event) => updateMeetingMinutesField('openQuestions', event.target.value)}
                          rows={3}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                        />
                      </label>
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <p className="text-xs leading-5 text-slate-500">
                          {minutesLabels?.privacyHint ?? 'Your minutes are processed in this browser and are not uploaded or saved.'}
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setMeetingMinutesForm(createEmptyMeetingMinutesForm())
                            setActionMessage('')
                          }}
                          className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900"
                        >
                          {minutesLabels?.clearMinutes ?? 'Clear all'}
                        </button>
                      </div>
                    </div>
                  ) : activeTool === 'text-to-speech' ? (
                    <div className="space-y-5">
                      <label htmlFor="tool-input" className="block space-y-2 text-sm font-medium text-slate-700">
                        {speechLabels.textLabel}
                        <textarea
                          id="tool-input"
                          value={text}
                          maxLength={15000}
                          rows={10}
                          placeholder={speechLabels.placeholder}
                          onChange={(event) => {
                            setText(event.target.value)
                            setSpeechError('')
                            setSpeechPlaybackState('idle')
                            speechPlaybackIdRef.current += 1
                            if (typeof window !== 'undefined' && window.speechSynthesis) {
                              window.speechSynthesis.cancel()
                            }
                          }}
                          className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                        />
                        <span className="flex flex-wrap justify-between gap-2 text-xs font-normal text-slate-500">
                          <span>{speechLabels.characterLimitHint}</span>
                          <span>{speechLabels.characterCount}: {text.length.toLocaleString(locale)} / 15,000</span>
                        </span>
                      </label>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <label htmlFor="speech-voice" className="block space-y-2 text-sm font-medium text-slate-700 sm:col-span-2">
                          {speechLabels.voice}
                          <select
                            id="speech-voice"
                            value={selectedSpeechVoiceURI}
                            onChange={(event) => setSelectedSpeechVoiceURI(event.target.value)}
                            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-base text-slate-900 outline-none focus:border-slate-400 focus:ring-2 focus:ring-slate-200"
                          >
                            <option value="">{speechLabels.defaultVoice}</option>
                            {speechVoices.map((voice) => (
                              <option key={voice.voiceURI} value={voice.voiceURI}>
                                {voice.name} ({voice.lang}) · {voice.localService
                                  ? speechLabels.localVoice
                                  : speechLabels.networkVoice}
                              </option>
                            ))}
                          </select>
                          <span className="block text-xs font-normal text-slate-500">
                            {speechLabels.voiceHint}
                          </span>
                        </label>
                        <label htmlFor="speech-rate" className="block space-y-2 text-sm font-medium text-slate-700">
                          <span className="flex items-center justify-between gap-3">
                            {speechLabels.rate}
                            <output htmlFor="speech-rate" className="font-normal text-slate-500">
                              {speechRate.toFixed(1)}×
                            </output>
                          </span>
                          <input
                            id="speech-rate"
                            type="range"
                            min="0.6"
                            max="1.6"
                            step="0.1"
                            value={speechRate}
                            onChange={(event) => setSpeechRate(Number(event.target.value))}
                            className="w-full accent-slate-900"
                          />
                        </label>
                        <label htmlFor="speech-pitch" className="block space-y-2 text-sm font-medium text-slate-700">
                          <span className="flex items-center justify-between gap-3">
                            {speechLabels.pitch}
                            <output htmlFor="speech-pitch" className="font-normal text-slate-500">
                              {speechPitch.toFixed(1)}
                            </output>
                          </span>
                          <input
                            id="speech-pitch"
                            type="range"
                            min="0.5"
                            max="2"
                            step="0.1"
                            value={speechPitch}
                            onChange={(event) => setSpeechPitch(Number(event.target.value))}
                            className="w-full accent-slate-900"
                          />
                        </label>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={startSpeechPlayback}
                          disabled={!text.trim()}
                          className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300"
                        >
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                          {speechLabels.play}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!window.speechSynthesis) {
                              setSpeechError(speechLabels.unsupported)
                              return
                            }
                            if (speechPlaybackState === 'paused') {
                              window.speechSynthesis.resume()
                              setSpeechPlaybackState('speaking')
                            } else {
                              window.speechSynthesis.pause()
                              setSpeechPlaybackState('paused')
                            }
                          }}
                          disabled={speechPlaybackState === 'idle'}
                          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {speechPlaybackState === 'paused' ? speechLabels.resume : speechLabels.pause}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            speechPlaybackIdRef.current += 1
                            if (typeof window !== 'undefined' && window.speechSynthesis) {
                              window.speechSynthesis.cancel()
                            }
                            setSpeechPlaybackState('idle')
                            setSpeechError('')
                          }}
                          disabled={speechPlaybackState === 'idle'}
                          className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {speechLabels.stop}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setText('')
                            setSpeechError('')
                            setSpeechPlaybackState('idle')
                            speechPlaybackIdRef.current += 1
                            if (typeof window !== 'undefined' && window.speechSynthesis) {
                              window.speechSynthesis.cancel()
                            }
                          }}
                          disabled={!text}
                          className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
                        >
                          {localeText?.clearInput ?? 'Clear input'}
                        </button>
                      </div>

                      <p role={speechError ? 'alert' : 'status'} aria-live="polite" className="text-sm text-slate-600">
                        {speechError || (
                          speechPlaybackState === 'speaking'
                            ? speechLabels.speaking
                            : speechPlaybackState === 'paused'
                              ? speechLabels.paused
                              : speechLabels.ready
                        )}
                      </p>
                      <p className="text-xs leading-5 text-slate-500">
                        {speechLabels.privacyHint}
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <label
                        htmlFor="tool-input"
                        className="block text-sm font-medium text-slate-700"
                      >
                        {localeText?.toolInput ?? 'Input text'}
                      </label>
                      <textarea
                        id="tool-input"
                        value={text}
                        aria-invalid={activeTool === 'json-formatter' && jsonFormatterResult.error ? true : undefined}
                        aria-describedby={activeTool === 'json-formatter' && jsonFormatterResult.error ? 'json-format-error' : undefined}
                        onChange={(event) => {
                          setText(event.target.value)
                          setActionMessage('')
                        }}
                        rows={10}
                        placeholder={localeText?.inputPlaceholder ?? 'Paste or type your text here...'}
                        autoCapitalize="off"
                        spellCheck={false}
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-base text-slate-900 outline-none transition focus:border-slate-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setText('')
                          setActionMessage('')
                        }}
                        disabled={!text}
                        className="rounded-md px-2 py-1 text-sm font-medium text-slate-600 underline decoration-slate-300 underline-offset-4 transition hover:text-slate-900 disabled:cursor-not-allowed disabled:text-slate-400"
                      >
                        {localeText?.clearInput ?? 'Clear input'}
                      </button>
                    </div>
                  )
                ) : null}

                <div
                  className={`${                  activeTool === 'browser-notepad' || activeTool === 'daily-todo-list' || activeTool === 'text-to-speech'
                    ? 'hidden '
                    : ''
                  }space-y-2 text-sm font-medium text-slate-700 ${
                    activeTool === 'text-diff' || activeTool === 'text-to-speech'
                      ? 'lg:col-span-2'
                      : ''
                  }`}
                >
                  <p id="tool-output-label">{localeText?.output ?? 'Output'}</p>
                  <div className="min-h-[240px] rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm leading-7 text-slate-700">
                    {activeTool === 'text-diff' ? (
                      textDiffResult.error ? (
                        <p role="alert" className="text-rose-700">
                          {activeToolGuide?.comparisonLabels?.tooLarge ??
                            'These texts are too large to compare at once. Try shorter sections.'}
                        </p>
                      ) : (
                        <>
                          {textDiffResult.lines.length > 0 ? (
                            <>
                              <p className="mb-3 text-xs font-medium text-slate-600">
                                + {textDiffResult.additions} {activeToolGuide?.comparisonLabels?.added ?? 'added'}
                                {' · '}
                                − {textDiffResult.deletions} {activeToolGuide?.comparisonLabels?.removed ?? 'removed'}
                                {textDiffResult.additions === 0 && textDiffResult.deletions === 0
                                  ? ` · ${activeToolGuide?.comparisonLabels?.unchanged ?? 'No changes'}`
                                  : ''}
                              </p>
                              <pre
                                aria-labelledby="tool-output-label"
                                className="min-h-[208px] whitespace-pre-wrap break-words font-mono text-xs leading-6"
                              >
                                {textDiffResult.lines.map((line, index) => (
                                  <span
                                    key={`${index}-${line.type}`}
                                    className={
                                      line.type === 'added'
                                        ? 'block bg-emerald-100 px-2 text-emerald-900'
                                        : line.type === 'removed'
                                          ? 'block bg-rose-100 px-2 text-rose-900'
                                          : 'block px-2 text-slate-600'
                                    }
                                  >
                                    {line.type === 'added' ? '+ ' : line.type === 'removed' ? '− ' : '  '}
                                    {line.text || ' '}
                                  </span>
                                ))}
                              </pre>
                            </>
                          ) : (
                            <p>{localeText?.emptyOutput ?? 'Your result will appear here when you enter text.'}</p>
                          )}
                        </>
                      )
                    ) : activeTool === 'meeting-agenda-builder' && meetingAgendaResult.error ? (
                      <p role="alert" className="text-rose-700">
                        {meetingAgendaResult.error}
                      </p>
                    ) : activeTool === 'json-formatter' && jsonFormatterResult.error ? (
                      <p id="json-format-error" role="alert" className="text-rose-700">
                        {activeToolGuide?.formatterLabels?.invalidJson ?? 'Invalid JSON'}: {jsonFormatterResult.error}
                      </p>
                    ) : (
                      <>
                        {activeTool === 'json-formatter' && text.trim() ? (
                          <p role="status" className="mb-3 text-xs font-medium text-emerald-700">
                            {activeToolGuide?.formatterLabels?.validJson ?? 'Valid JSON'}
                          </p>
                        ) : null}
                        <pre
                          aria-labelledby="tool-output-label"
                          className={`h-full min-h-[208px] whitespace-pre-wrap break-words ${
                            activeTool === 'json-formatter' ? 'font-mono text-xs leading-6' : 'font-sans'
                          }`}
                        >
                          {activeTool === 'json-formatter' && !text.trim()
                            ? (localeText?.emptyOutput ?? 'Your result will appear here when you enter text.')
                            : activeTool === 'text-cleaner' ||
                                activeTool === 'case-converter' ||
                                activeTool === 'lorem-ipsum' ||
                                activeTool === 'find-replace' ||
                                activeTool === 'text-sorter'
                              ? transformedText ||
                                (text
                                  ? (localeText?.emptyResult ?? 'The result is empty.')
                                  : (localeText?.emptyOutput ?? 'Your result will appear here when you enter text.'))
                              : outputContent ||
                                (localeText?.transformedOutput ?? 'Your transformed text will appear here.')}
                        </pre>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {renderControls()}

              {activeTool === 'word-counter' ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.wordCount ?? 'Words'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.words}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.characters ?? 'Characters'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.characters}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.withoutWhitespace ?? 'No whitespace'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.charactersNoSpaces}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.sentences ?? 'Sentences'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.sentences}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.paragraphs ?? 'Paragraphs'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.paragraphs}</p>
                  </div>
                </div>
              ) : null}

              {activeTool === 'character-counter' ? (
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.characters ?? 'Characters'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.characters}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.withoutWhitespace ?? 'No whitespace'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.charactersNoSpaces}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.lines ?? 'Lines'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.lines}</p>
                  </div>
                  <div className="rounded-2xl bg-slate-50 p-4">
                    <p className="text-sm text-slate-500">{localeText?.wordCount ?? 'Words'}</p>
                    <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{metrics.words}</p>
                  </div>
                </div>
              ) : null}

              {activeTool === 'reading-time' ? (
                <div className="rounded-2xl bg-slate-50 p-4">
                  <p className="text-sm text-slate-500">{isChineseLocale ? '预计阅读时间' : localeText?.estimatedReadingTime ?? 'Estimated reading time'}</p>
                  <p aria-live="polite" aria-atomic="true" className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">
                    {formatReadingTime(metrics.words, metrics.readingSeconds, locale)}
                  </p>
                  <p className="mt-1 text-sm text-slate-500">
                    {isChineseLocale
                      ? `${metrics.words} 个词，阅读速度 ${readingSpeed} 字/分钟`
                      : isSpanishLocale
                        ? `${metrics.words} ${metrics.words === 1 ? 'palabra' : 'palabras'} a ${readingSpeed} ${localeText?.wordsPerMinute ?? 'palabras por minuto'}`
                        : isFrenchLocale
                          ? `${metrics.words} ${metrics.words === 1 ? 'mot' : 'mots'} à ${readingSpeed} ${localeText?.wordsPerMinute ?? 'mots par minute'}`
                        : isPortugueseLocale
                          ? `${metrics.words} ${metrics.words === 1 ? 'palavra' : 'palavras'} a ${readingSpeed} ${localeText?.wordsPerMinute ?? 'palavras por minuto'}`
                          : `${metrics.words} words at ${readingSpeed} words per minute`}
                  </p>
                </div>
              ) : null}

              {activeTool === 'keyword-density' ? (
                <div className="overflow-x-auto rounded-2xl border border-slate-200">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-3 font-semibold text-slate-700">{localeText?.rank ?? 'Rank'}</th>
                        <th className="px-4 py-3 font-semibold text-slate-700">{localeText?.keyword ?? 'Keyword'}</th>
                        <th className="px-4 py-3 font-semibold text-slate-700">{localeText?.count ?? 'Count'}</th>
                        <th className="px-4 py-3 font-semibold text-slate-700">{localeText?.density ?? 'Density'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {metrics.keywordData.entries.length ? (
                        metrics.keywordData.entries.map(({ word, count, percentage }, index) => (
                          <tr key={word}>
                            <td className="px-4 py-3 text-slate-600">{index + 1}</td>
                            <td className="px-4 py-3 font-medium text-slate-900">{word}</td>
                            <td className="px-4 py-3 text-slate-600">{count}</td>
                            <td className="px-4 py-3 text-slate-600">{percentage.toFixed(1)}%</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td className="px-4 py-3 text-slate-500" colSpan={4}>
                            {localeText?.searchNoResults ?? 'No keywords found. Add text to calculate keyword density.'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          </div>
        </section>
        ) : null}

        {activeToolGuide ? (
          <section aria-label={`${activeToolName} ${copy('guide', '指南')}`} className="space-y-6 py-8">
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {activeToolGuide.sections.map((section) => (
                <article
                  key={section.heading}
                  className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
                >
                  <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                    {section.heading}
                  </h2>
                  <div className="mt-3 space-y-3 text-sm leading-7 text-slate-600">
                    {section.paragraphs.map((paragraph) => (
                      <p key={paragraph}>{paragraph}</p>
                    ))}
                    {section.bullets ? (
                      <ul className="list-disc space-y-1 pl-5">
                        {section.bullets.map((bullet) => (
                          <li key={bullet}>{bullet}</li>
                        ))}
                      </ul>
                    ) : null}
                    {section.example ? (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {localeText?.exampleInput ?? 'Example input'}
                          </p>
                          <pre className="whitespace-pre-wrap break-words font-sans text-sm">
                            {section.example.input}
                          </pre>
                        </div>
                        <div className="min-w-0 rounded-xl bg-slate-50 p-3">
                          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                            {localeText?.result ?? 'Result'}
                          </p>
                          <pre className="whitespace-pre-wrap break-words font-sans text-sm">
                            {section.example.output}
                          </pre>
                        </div>
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>

            <div className="space-y-3">
              <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                {localeText?.frequentlyAsked ?? 'Frequently asked questions'}
              </h2>
              {activeToolGuide.faqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-xl border border-slate-200 bg-white px-4 py-3"
                >
                  <summary className="cursor-pointer font-medium text-slate-800 marker:text-slate-400">
                    {faq.question}
                  </summary>
                  <p className="mt-2 max-w-4xl text-sm leading-6 text-slate-600">{faq.answer}</p>
                </details>
              ))}
            </div>

            {locale === 'en' && activeTool === 'daily-todo-list' ? (
              <aside className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-lg font-semibold tracking-tight text-slate-900">
                  Turn meeting decisions into follow-up tasks
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Clear minutes make it easier to carry owners and next steps into your daily task list.
                </p>
                <a
                  href={localizedHref('blog/how-to-write-meeting-minutes/')}
                  className="mt-3 inline-flex min-h-11 items-center font-semibold text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2"
                >
                  Read the meeting minutes guide
                </a>
              </aside>
            ) : null}

            <section id="other-tools" className="space-y-4 pt-4">
              <div>
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  {localeText?.exploreTools ?? 'Explore other text tools'}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {localeText?.exploreToolsIntro ?? 'Each tool opens on its own page, so you can switch tasks without losing your way.'}
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {toolList
                  .filter((tool) => tool.id !== activeTool)
                  .map((tool) => {
                    const Icon = tool.icon
                    return (
                      <a
                        key={tool.id}
                        href={localizedHref(`tools/${tool.id}/`)}
                        className="flex min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 transition hover:border-slate-400"
                      >
                        <span
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${categoryColors[tool.category]}`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <span className="min-w-0">
                          <span className="block font-medium text-slate-900">{getToolName(tool)}</span>
                          <span className="block truncate text-sm text-slate-500">
                            {getToolDescription(tool)}
                          </span>
                        </span>
                        <ArrowRight className="ml-auto h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                      </a>
                    )
                  })}
              </div>
            </section>
          </section>
        ) : null}

        {activeInformationPage ? (
          <section className="mx-auto max-w-4xl space-y-6">
            <div className="rounded-2xl bg-[#f0eef8] px-5 py-7 sm:px-8">
              <p className="text-sm font-medium text-slate-500">TextToools</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
                {localeText
                  ? localeText[activeInformationPage.slug === 'report-bug' ? 'reportBug' : activeInformationPage.slug]
                  : activeInformationPage.title}
              </h1>
            </div>

            {activeInformationPage.slug === 'faq' ? (
              <div className="space-y-3">
                {(localeText
                  ? [
                      { question: localeText.isFree, answer: localeText.yesFree },
                      { question: localeText.privacyFaq, answer: localeText.noUpload },
                      { question: localeText.howToUse, answer: localeText.chooseToolAnswer },
                      { question: localeText.feedbackFaq, answer: localeText.feedbackAnswer },
                    ]
                  : commonFaqs).map((faq) => (
                  <details
                    key={faq.question}
                    className="group rounded-xl border border-slate-200 bg-white px-4 py-3"
                  >
                    <summary className="cursor-pointer font-medium text-slate-800 marker:text-slate-400">
                      {faq.question}
                    </summary>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{faq.answer}</p>
                  </details>
                ))}
              </div>
            ) : null}

            {activeInformationPage.slug === 'about' ? (
              <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600 sm:p-6">
                <p>
                  {localeText
                    ? localeText.aboutText
                    : <>TextToools is a collection of focused utilities for counting, cleaning,
                        formatting, and understanding text. The home page helps you choose a task;
                        each tool then opens on its own page with its controls and a practical guide.</>}
                </p>
                <p>
                  {localeText
                    ? localeText.aboutPrivacy
                    : 'Text processing happens in your browser. Text entered into tools is not uploaded for processing. Notes, tasks, and calendar entries stay local by default; optional account sync stores a copy in Firebase.'}
                </p>
                <p>
                  {localeText
                    ? localeText.aboutGoal
                    : 'The goal is to keep everyday text tasks clear and uncomplicated. Use the Contact us form to send a suggestion.'}
                </p>
              </article>
            ) : null}

            {activeInformationPage.slug === 'privacy' ? (
              <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600 sm:p-6">
                <p className="font-medium text-slate-800">{localeText?.lastUpdated ?? 'Last updated:'} {currentYear}</p>
                <h2 className="text-lg font-semibold text-slate-900">{localeText?.privacyInputHeading ?? 'Text entered into tools'}</h2>
                <p>
                  {localeText?.privacyInput ?? 'Text transformations and calculations run in your browser; text is not sent to TextToools servers. Other tools keep text only in memory and clear it when you close the page. Calendar events, Browser Notepad notes, and Daily To-Do List entries are saved locally by default. If you choose account sync and verify your email, copies are stored in Firebase for access on other devices; they are not end-to-end encrypted. Firebase Authentication processes your email address and, if you choose Google sign-in, Google shares basic account details such as your name and email with Firebase Authentication. Clearing this site’s browser data can remove the local copy. Do not store sensitive information here.'}
                </p>
                {localeText?.privacyGoogleAuth ? <p>{localeText.privacyGoogleAuth}</p> : null}
                <h2 className="text-lg font-semibold text-slate-900">{localeText?.privacyFormsHeading ?? 'Contact forms'}</h2>
                <p>
                  {localeText?.privacyForms ?? 'Submitting a contact or bug report sends your name (if provided), reply email, subject, message, form type, and page path to TextToools. Cloudflare Turnstile checks the anti-spam token and receives your connection IP for verification. Resend delivers the message to the project mailbox. Delivered emails are retained there according to that mailbox’s settings. Resend states that its Free plan retains email event data for 30 days. Do not include passwords, payment details, or private document text.'}
                </p>
                <h2 className="text-lg font-semibold text-slate-900">
                  {localeText?.privacyNewsletterHeading ?? 'Newsletter'}
                </h2>
                <p>
                  {localeText?.privacyNewsletter
                    ?? 'If you subscribe, your email address is sent to Brevo to deliver a double opt-in confirmation. Brevo adds it to the TextToools newsletter list only after you confirm, stores the subscription status, and processes newsletter delivery and unsubscribe requests. Cloudflare Turnstile checks the signup for spam and receives your connection IP for verification. You can unsubscribe using the link in any newsletter email.'}
                </p>
                <p>
                  <a
                    href="https://www.brevo.com/legal/privacypolicy/"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                  >
                    {localeText?.privacyNewsletterProvider ?? 'Read Brevo’s privacy policy.'}
                  </a>
                </p>
                <h2 className="text-lg font-semibold text-slate-900">{localeText?.privacyStorageHeading ?? 'Local storage and analytics'}</h2>
                <p>
                  {localeText?.privacyStorage ?? 'Calendar events, Browser Notepad notes, and Daily To-Do List entries are saved in this browser by default. If you choose account sync and verify your email, copies of those items are stored in Google Firebase so you can access them on other devices; they are not end-to-end encrypted. Firebase Authentication processes your email address and, if you choose Google sign-in, Google shares basic account details such as your name and email with Firebase Authentication. Other tool text is not saved or uploaded, and no account is required to use the tools. We do not currently use Cloudflare Web Analytics. We use Google Analytics 4 (GA4) to understand site usage only after you explicitly accept. If you reject or make no choice, the GA4 tag is not loaded and no GA4 requests are sent. With consent, GA4 records page views, tool starts, generated results, and copy, download, or calendar-add actions. Your choice is stored in this browser’s local storage and can be changed at any time using Privacy settings. GA4 never receives notes, tasks, calendar events, text entered into other tools, search terms, replacement values, or generated output.'}
                </p>
                <p>
                  <a
                    href="https://policies.google.com/privacy"
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                  >
                    {copy('Learn how Google handles data.', '了解 Google 如何处理数据。')}
                  </a>
                </p>
              </article>
            ) : null}

            {activeInformationPage.slug === 'terms' ? (
              <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 text-sm leading-7 text-slate-600 sm:p-6">
                <p className="font-medium text-slate-800">{localeText?.lastUpdated ?? 'Last updated:'} {currentYear}</p>
                <h2 className="text-lg font-semibold text-slate-900">{localeText?.termsUsageHeading ?? 'Using the tools'}</h2>
                <p>
                  {localeText?.termsUsage ?? 'TextToools provides browser-based utilities for general informational and productivity use. You are responsible for reviewing the results and deciding whether they meet your needs. Do not rely on a tool as a substitute for professional advice or for a destination platform’s own limits and rules.'}
                </p>
                <h2 className="text-lg font-semibold text-slate-900">{localeText?.termsAvailabilityHeading ?? 'Availability and changes'}</h2>
                <p>
                  {localeText?.termsAvailability ?? 'Features may change as the site is improved. The service is provided without a guarantee that it will always be available, error-free, or suitable for a particular purpose. Keep your own copy of important text and review downloads before using them.'}
                </p>
                <h2 className="text-lg font-semibold text-slate-900">{localeText?.termsContactHeading ?? 'Contact'}</h2>
                <p>
                  {localeText?.termsContact ?? 'If you have a question about these terms, use the Contact us page. These plain-language terms should be reviewed for the applicable business and jurisdiction before the site is launched publicly.'}
                </p>
              </article>
            ) : null}

            {activeInformationPage.slug === 'contact' ||
            activeInformationPage.slug === 'report-bug' ? (
              <div className="space-y-4">
                <p className="max-w-2xl text-sm leading-6 text-slate-600">
                  {activeInformationPage.slug === 'report-bug'
                    ? (localeText?.bugIntro ?? 'Tell us what happened, what you expected, and which tool you were using. Please do not include sensitive text from your documents.')
                    : (localeText?.contactIntro ?? 'Send a question, suggestion, or feedback. Your email address is only included in the message so we can reply; it is not displayed publicly.')}
                </p>
                <FeedbackForm
                  key={activeInformationPage.slug}
                  kind={activeInformationPage.slug === 'report-bug' ? 'bug' : 'contact'}
                  locale={locale}
                  localizedContent={localizedContent}
                />
              </div>
            ) : null}
          </section>
        ) : null}

        {isBlogIndex ? (
          <section className="mx-auto max-w-5xl space-y-6">
            <div className="rounded-2xl bg-[#f0eef8] px-5 py-7 sm:px-8">
              <p className="text-sm font-medium text-slate-500">TextToools</p>
              <h1 className="mt-1 text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
                {localizedContent?.blog.title ?? 'TextToools Blog'}
              </h1>
              <p className="mt-2 max-w-3xl text-base leading-7 text-slate-600">
                {localizedContent?.blog.intro ??
                  'Practical, clear guides to counting, cleaning, and working with text.'}
              </p>
              <p className="mt-4 text-sm text-slate-500">{blogSummary}</p>
            </div>
            <NewsletterSignup
              locale={locale}
              localizedContent={localizedContent}
              privacyHref={localizedHref('privacy/')}
            />
            {featuredBlogPost ? (
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white md:grid md:grid-cols-2">
                <a
                  href={localizedHref(`blog/${featuredBlogPost.slug}/`)}
                  aria-label={featuredBlogPost.title}
                  className="block overflow-hidden bg-[#f0eef8] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-slate-900"
                >
                  <img
                    src={`${basePath}${featuredBlogPost.image}`}
                    alt=""
                    width="1200"
                    height="630"
                    fetchPriority="high"
                    decoding="async"
                    className="h-full min-h-56 w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                  />
                </a>
                <div className="flex flex-col justify-center p-5 sm:p-8">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-700">
                    {copy('Featured guide', '精选指南')}
                  </p>
                  <p className="mt-3 text-xs font-medium text-slate-500">
                    {featuredBlogPost.modified
                      ? `${copy('Updated:', '更新于')} ${featuredBlogPost.modified}`
                      : `${localeText?.articleDate ?? 'Published:'} ${featuredBlogPost.published}`}
                  </p>
                  <h2 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl">
                    <a href={localizedHref(`blog/${featuredBlogPost.slug}/`)} className="hover:underline">
                      {featuredBlogPost.title}
                    </a>
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    {featuredBlogPost.summary}
                  </p>
                  <a
                    href={localizedHref(`blog/${featuredBlogPost.slug}/`)}
                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-800 hover:text-slate-950"
                  >
                    {copy('Read guide', '阅读指南')}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                </div>
              </article>
            ) : null}
            {otherBlogPosts.length > 0 ? (
              <section aria-labelledby="more-guides-heading">
                <h2 id="more-guides-heading" className="mb-4 text-xl font-semibold tracking-tight text-slate-900">
                  {copy('More practical guides', '更多实用指南')}
                </h2>
                <div className="grid gap-5 md:grid-cols-2">
                  {otherBlogPosts.map((post) => (
                    <article
                      key={post.slug}
                      className="flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
                    >
                      <a
                        href={localizedHref(`blog/${post.slug}/`)}
                        aria-label={post.title}
                        className="block overflow-hidden bg-[#f0eef8] focus-visible:outline-2 focus-visible:outline-offset-[-4px] focus-visible:outline-slate-900"
                      >
                        <img
                          src={`${basePath}${post.image}`}
                          alt=""
                          width="1200"
                          height="630"
                          loading="lazy"
                          decoding="async"
                          className="aspect-[16/9] w-full object-cover transition-transform duration-300 hover:scale-[1.02]"
                        />
                      </a>
                      <div className="flex flex-1 flex-col p-5 sm:p-6">
                        <p className="text-xs font-medium text-slate-500">
                          {localeText?.articleDate ?? 'Published:'} {post.published}
                        </p>
                        <h3 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
                          <a href={localizedHref(`blog/${post.slug}/`)} className="hover:underline">
                            {post.title}
                          </a>
                        </h3>
                        <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">
                          {post.summary}
                        </p>
                        <a
                          href={localizedHref(`blog/${post.slug}/`)}
                          className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-slate-800 hover:text-slate-950"
                        >
                          {copy('Read guide', '阅读指南')}
                          <ArrowRight className="h-4 w-4" aria-hidden="true" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
            {blogPageCount > 1 ? (
              <nav
                aria-label={localeText?.blogPaginationLabel ?? 'Blog pages'}
                className="flex flex-wrap items-center justify-center gap-1.5 pt-2"
              >
                {currentBlogPage > 1 ? (
                  <a
                    href={localizedHref(getBlogPagePath(currentBlogPage - 1))}
                    aria-label={localeText?.blogPreviousPage ?? 'Previous page'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
                  </a>
                ) : (
                  <span
                    aria-disabled="true"
                    aria-label={localeText?.blogPreviousPage ?? 'Previous page'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-100 text-slate-300"
                  >
                    <ArrowRight className="h-4 w-4 rotate-180" aria-hidden="true" />
                  </span>
                )}
                {getBlogPaginationItems(currentBlogPage, blogPageCount).map((page, index) =>
                  page === 'ellipsis' ? (
                    <span
                      key={`ellipsis-${index}`}
                      aria-hidden="true"
                      className="inline-flex h-10 min-w-7 items-center justify-center text-sm text-slate-500"
                    >
                      …
                    </span>
                  ) : page === currentBlogPage ? (
                    <span
                      key={page}
                      aria-current="page"
                      aria-label={(localeText?.blogPageLabel ?? 'Page {page}').replace(
                        '{page}',
                        String(page),
                      )}
                      className="inline-flex h-10 min-w-10 items-center justify-center rounded-full bg-slate-900 px-3 text-sm font-medium text-white"
                    >
                      {page}
                    </span>
                  ) : (
                    <a
                      key={page}
                      href={localizedHref(getBlogPagePath(page))}
                      aria-label={(localeText?.blogPageLabel ?? 'Page {page}').replace(
                        '{page}',
                        String(page),
                      )}
                      className="inline-flex h-10 min-w-10 items-center justify-center rounded-full border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                    >
                      {page}
                    </a>
                  ),
                )}
                {currentBlogPage < blogPageCount ? (
                  <a
                    href={localizedHref(getBlogPagePath(currentBlogPage + 1))}
                    aria-label={localeText?.blogNextPage ?? 'Next page'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </a>
                ) : (
                  <span
                    aria-disabled="true"
                    aria-label={localeText?.blogNextPage ?? 'Next page'}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-slate-100 text-slate-300"
                  >
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                )}
              </nav>
            ) : null}
          </section>
        ) : null}

        {activeBlogPost && localizedBlogPost ? (
          <article className="mx-auto max-w-4xl space-y-8">
            <nav aria-label={copy('Breadcrumb', '面包屑导航')} className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <a href={localizedHref()} className="hover:text-slate-900">
                {localeText?.home ?? 'Home'}
              </a>
              <span aria-hidden="true">/</span>
              <a href={localizedHref('blog/')} className="hover:text-slate-900">
                {localeText?.blog ?? 'Blog'}
              </a>
              <span aria-hidden="true">/</span>
              <span className="text-slate-700">{localizedBlogPost.title}</span>
            </nav>
            <header className="rounded-2xl bg-[#f0eef8] px-5 py-7 sm:px-8">
              <p className="text-sm font-medium text-slate-600">
                <time dateTime={activeBlogPost.published}>
                  {localeText?.articleDate ?? 'Published:'} {activeBlogPost.published}
                </time>
                {activeBlogPost.modified ? (
                  <>
                    {' · '}
                    <time dateTime={activeBlogPost.modified}>
                      {localeText?.lastUpdated ?? 'Updated:'} {activeBlogPost.modified}
                    </time>
                  </>
                ) : null}
              </p>
              <h1 className="mt-2 text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
                {localizedBlogPost.title}
              </h1>
              <p className="mt-3 max-w-3xl text-base leading-7 text-slate-600">
                {localizedBlogPost.summary}
              </p>
            </header>
            <figure className="overflow-hidden rounded-2xl border border-slate-200 bg-[#f0eef8]">
              <img
                src={`${basePath}${localizedBlogPost.image}`}
                alt={localizedBlogPost.imageAlt}
                width="1200"
                height="630"
                fetchPriority="high"
                decoding="async"
                className="aspect-[1200/630] w-full object-cover"
              />
            </figure>
            <nav
              aria-label={articleContentsLabel}
              className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white px-5 py-4 sm:px-6"
            >
              <details>
                <summary className="cursor-pointer font-semibold text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:ring-offset-2">
                  {articleContentsLabel}
                </summary>
                <ol className="mt-4 grid list-decimal gap-x-8 gap-y-2 pl-5 text-sm leading-6 text-slate-700 sm:grid-cols-2">
                  {localizedBlogPost.sections.map((section, index) => (
                    <li key={section.heading}>
                      <a
                        href={`#article-section-${index + 1}`}
                        className="underline decoration-slate-300 underline-offset-4 hover:text-slate-950 hover:decoration-slate-700"
                      >
                        {section.heading}
                      </a>
                    </li>
                  ))}
                </ol>
              </details>
            </nav>
            {locale === 'en' && activeBlogPost.slug === 'how-to-write-meeting-minutes' ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  Watch: turn rough notes into clear minutes
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  This silent, fictional example separates a meeting outcome from its follow-up and shows what to record when no due date was agreed.
                </p>
                <video
                  className="mt-4 aspect-video w-full rounded-xl bg-slate-950"
                  controls
                  preload="none"
                  poster={`${basePath}videos/meeting-minutes-workflow-poster.png`}
                  aria-label="Animated example of recording a meeting decision and follow-up action"
                >
                  <source
                    src={`${basePath}videos/meeting-minutes-workflow.webm`}
                    type="video/webm"
                  />
                  <track
                    kind="captions"
                    src={`${basePath}videos/meeting-minutes-workflow-en.vtt`}
                    srcLang="en"
                    label="English"
                    default
                  />
                  Your browser does not support embedded video. Read the text version below.
                </video>
                <details className="mt-4 rounded-xl bg-slate-50 px-4 py-3">
                  <summary className="cursor-pointer font-medium text-slate-800">
                    Read the video text version
                  </summary>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm leading-6 text-slate-600">
                    <li>Record that no launch date was approved.</li>
                    <li>Write the follow-up as a separate action: confirm the access test with QA.</li>
                    <li>Name Jordan as the owner and mark the due date as to be confirmed.</li>
                  </ol>
                </details>
              </section>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'how-to-write-a-meeting-recap-email' ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="font-semibold text-slate-900">Free meeting recap email template</h2>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" onClick={copyRecapTemplate} className={meetingTemplateDownloadClassName}>
                    Copy recap email template
                  </button>
                  <a
                    href={`${basePath}downloads/meeting-recap-email-template.txt`}
                    download
                    className={meetingTemplateDownloadClassName}
                  >
                    Download the editable recap email template (.txt)
                  </a>
                </div>
                {recapCopyStatus ? (
                  <p role={recapCopyStatus === 'failed' ? 'alert' : 'status'} className="mt-3 text-sm text-slate-700">
                    {recapCopyStatus === 'copied'
                      ? 'Template copied to clipboard.'
                      : 'Could not copy the template. Download it or select the template in the article instead.'}
                  </p>
                ) : null}
              </section>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'project-communication-plan-template' ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="font-semibold text-slate-900">Free project communication plan template</h2>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button type="button" onClick={copyCommunicationPlanTemplate} className={meetingTemplateDownloadClassName}>
                    Copy communication plan template
                  </button>
                  <a
                    href={`${basePath}downloads/project-communication-plan-template.txt`}
                    download
                    className={meetingTemplateDownloadClassName}
                  >
                    Download the editable communication plan template (.txt)
                  </a>
                </div>
                {communicationPlanCopyStatus ? (
                  <p role={communicationPlanCopyStatus === 'failed' ? 'alert' : 'status'} className="mt-3 text-sm text-slate-700">
                    {communicationPlanCopyStatus === 'copied'
                      ? 'Template copied to clipboard.'
                      : 'Could not copy the template. Download it or select the template in the article instead.'}
                  </p>
                ) : null}
              </section>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'how-to-write-a-meeting-agenda' ? (
              <nav
                aria-label="Free meeting agenda template"
                className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <a
                  href={`${basePath}downloads/meeting-agenda-template.pdf`}
                  download
                  className={meetingTemplateDownloadClassName}
                >
                  Download the free agenda template (PDF)
                </a>
              </nav>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'how-to-write-project-status-report' ? (
              <nav
                aria-label="Free project status report template"
                className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <a
                  href={`${basePath}downloads/project-status-report-template.docx`}
                  download
                  className={meetingTemplateDownloadClassName}
                >
                  Download the free editable report template (.docx)
                </a>
              </nav>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'how-to-write-meeting-minutes' ? (
              <nav
                aria-label="Free meeting minutes templates"
                className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                  <a
                    href={`${basePath}downloads/meeting-minutes-template.docx`}
                    download
                    className={meetingTemplateDownloadClassName}
                  >
                    Free minutes template (.docx)
                  </a>
                  <a
                    href={`${basePath}downloads/meeting-action-tracker-template.docx`}
                    download
                    className={meetingTemplateDownloadClassName}
                  >
                    Action tracker (.docx)
                  </a>
              </nav>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'project-decision-log-template' ? (
              <nav
                aria-label="Free project decision log template"
                className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <a
                  href={`${basePath}downloads/project-decision-log-template.csv`}
                  download
                  className={meetingTemplateDownloadClassName}
                >
                  Download the free project decision log template (.csv)
                </a>
              </nav>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'how-to-write-project-handover-document' ? (
              <nav
                aria-label="Free project handover template"
                className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <a
                  href={`${basePath}downloads/project-handover-template.docx`}
                  download
                  className={meetingTemplateDownloadClassName}
                >
                  Download the free editable project handover template (.docx)
                </a>
              </nav>
            ) : null}
            {locale === 'en' && activeBlogPost.slug === 'project-risk-register-template' ? (
              <nav
                aria-label="Free project risk register template"
                className="flex flex-wrap gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <a
                  href={`${basePath}downloads/project-risk-register-template.csv`}
                  download
                  className={meetingTemplateDownloadClassName}
                >
                  Download the free project risk register template (.csv)
                </a>
              </nav>
            ) : null}
            <div className="space-y-12">
              {localizedBlogPost.sections.map((section, index) => (
                <section
                  key={section.heading}
                  id={`article-section-${index + 1}`}
                  className="mx-auto max-w-3xl scroll-mt-24 border-t border-slate-200 pt-8 first:border-t-0 first:pt-0"
                >
                  <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                    {section.heading}
                  </h2>
                  <div className="mt-4 space-y-4 text-base leading-7 text-slate-700">
                    {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
                  </div>
                  {section.bullets?.length ? (
                    <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-7 text-slate-700">
                      {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                    </ul>
                  ) : null}
                  {section.paragraphsAfterBullets?.length ? (
                    <div className="mt-4 space-y-4 text-base leading-7 text-slate-700">
                      {section.paragraphsAfterBullets.map((paragraph) => (
                        <p key={paragraph}>{paragraph}</p>
                      ))}
                    </div>
                  ) : null}
                  {section.examples ? (
                    <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                      {section.examples.map((example) => (
                        <li
                          key={example.text}
                          className="rounded-xl border border-slate-200 bg-slate-50 p-4"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <code className="break-words whitespace-pre-wrap font-sans text-base font-medium text-slate-900">
                              {example.text}
                            </code>
                            <span className="rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-700">
                              {example.count}{' '}
                              {example.unit === 'sentence'
                                ? isChineseLocale
                                  ? '个句子'
                                  : isSpanishLocale
                                    ? example.count === 1 ? 'oración' : 'oraciones'
                                      : isFrenchLocale
                                        ? example.count === 1 ? 'phrase' : 'phrases'
                                        : isPortugueseLocale
                                          ? example.count === 1 ? 'frase' : 'frases'
                                          : example.count === 1 ? 'sentence' : 'sentences'
                                : isChineseLocale
                                  ? '个词'
                                  : isSpanishLocale
                                    ? example.count === 1 ? 'palabra' : 'palabras'
                                    : isFrenchLocale
                                      ? example.count === 1 ? 'mot' : 'mots'
                                      : isPortugueseLocale
                                        ? example.count === 1 ? 'palavra' : 'palavras'
                                        : example.count === 1 ? 'word' : 'words'}
                            </span>
                          </div>
                          <p className="mt-2 text-sm leading-6 text-slate-600">
                            {example.explanation}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              ))}
            </div>
            {localizedBlogPost.sources?.length ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
                <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                  {copy('Sources and further reading', '资料来源与延伸阅读')}
                </h2>
                <ul className="mt-3 list-inside list-disc space-y-2 text-sm leading-7 text-slate-600">
                  {localizedBlogPost.sources.map((source) => (
                    <li key={source.url}>
                      <a
                        href={source.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-slate-800 underline decoration-slate-300 underline-offset-4 hover:decoration-slate-700"
                      >
                        {source.title}
                      </a>
                      {' — '}{source.publisher}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {locale === 'en' && englishGuideLinks[activeBlogPost.slug]?.length ? (
              <nav
                aria-label="Related workplace writing guides"
                className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
              >
                <h2 className="font-semibold text-slate-900">
                  Continue with a related workplace writing guide
                </h2>
                <div className="mt-3 flex flex-wrap gap-3">
                  {englishGuideLinks[activeBlogPost.slug].map(({ slug, title }) => (
                    <a
                      key={slug}
                      href={localizedHref(`blog/${slug}/`)}
                      className="rounded-full border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:border-slate-400"
                    >
                      {title}
                    </a>
                  ))}
                </div>
              </nav>
            ) : null}
            <nav aria-label={copy('Related tools', '相关工具')} className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="font-semibold text-slate-900">
                {copy('Use a related text tool', '继续使用文本工具')}
              </h2>
              <div className="mt-3 flex flex-wrap gap-3">
                {(
                      activeBlogPost.slug === 'what-does-lorem-ipsum-mean'
                        ? toolList.filter((tool) => tool.id === 'lorem-ipsum')
                        : activeBlogPost.slug === 'how-to-write-a-meeting-agenda'
                          ? toolList.filter((tool) => tool.id === 'meeting-agenda-builder')
                        : activeBlogPost.slug === 'how-to-write-meeting-minutes' && locale === 'en'
                          ? toolList.filter(
                              (tool) =>
                                tool.id === 'daily-todo-list' ||
                                tool.id === 'reading-time' ||
                                tool.id === 'meeting-agenda-builder' ||
                                tool.id === 'meeting-minutes-builder',
                            )
                          : activeBlogPost.slug === 'how-to-write-project-status-report' && locale === 'en'
                            ? toolList.filter(
                                (tool) => tool.id === 'daily-todo-list' || tool.id === 'browser-notepad',
                              )
                          : activeBlogPost.slug === 'project-decision-log-template' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'daily-todo-list')
                          : activeBlogPost.slug === 'how-to-write-project-handover-document' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'daily-todo-list')
                          : activeBlogPost.slug === 'project-risk-register-template' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'daily-todo-list')
                          : activeBlogPost.slug === 'how-to-write-meeting-action-items' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'daily-todo-list')
                          : activeBlogPost.slug === 'how-to-write-a-meeting-recap-email' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'word-counter' || tool.id === 'browser-notepad')
                          : activeBlogPost.slug === 'project-kickoff-meeting-template' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'browser-notepad' || tool.id === 'daily-todo-list')
                          : activeBlogPost.slug === 'project-communication-plan-template' && locale === 'en'
                            ? toolList.filter((tool) => tool.id === 'browser-notepad')
                        : activeBlogPost.slug === 'keyword-density-guide'
                          ? toolList.filter((tool) => tool.id === 'keyword-density')
                        : activeBlogPost.slug === 'youtube-description-character-limit' ||
                          activeBlogPost.slug === 'instagram-caption-character-limit' ||
                          activeBlogPost.slug === 'how-to-count-characters-in-excel'
                          ? toolList.filter((tool) => tool.id === 'character-counter')
                        : activeBlogPost.slug === 'how-to-compare-document-versions'
                          ? toolList.filter((tool) => tool.id === 'text-diff')
                        : activeBlogPost.slug === 'microsoft-word-character-count'
                        ? toolList.filter((tool) => tool.id === 'character-counter')
                        : activeBlogPost.slug === 'how-to-change-text-case'
                        ? toolList.filter((tool) => tool.id === 'case-converter')
                        : activeBlogPost.slug === 'google-docs-character-count'
                      ? toolList.filter((tool) => tool.id === 'character-counter')
                      : activeBlogPost.slug === 'remove-duplicate-lines-from-text'
                      ? toolList.filter((tool) => tool.id === 'duplicate-lines')
                      : activeBlogPost.slug === 'clean-pasted-text-without-losing-formatting'
                      ? toolList.filter((tool) => tool.id === 'text-cleaner')
                    : activeBlogPost.slug === 'how-to-count-characters-including-spaces'
                      ? toolList.filter((tool) => tool.id === 'character-counter')
                        : activeBlogPost.slug === 'sms-character-limit-explained'
                          ? toolList.filter((tool) => tool.id === 'character-counter')
                      : activeBlogPost.slug === 'how-long-to-read-1000-words'
                        ? toolList.filter((tool) => tool.id === 'reading-time')
                        : activeBlogPost.slug === 'how-long-should-a-blog-post-be'
                          ? toolList.filter((tool) => tool.id === 'word-counter' || tool.id === 'reading-time')
                          : activeBlogPost.slug === 'how-to-create-content-calendar'
                            ? toolList.filter((tool) => tool.id === 'daily-todo-list')
                            : activeBlogPost.slug === 'how-to-prioritize-tasks'
                            ? toolList.filter((tool) => tool.id === 'daily-todo-list')
                            : activeBlogPost.slug === 'find-replace-text-safely'
                            ? toolList.filter((tool) => tool.id === 'find-replace')
                            : activeBlogPost.slug === 'fix-json-syntax-errors'
                              ? toolList.filter((tool) => tool.id === 'json-formatter')
                                : activeBlogPost.slug === 'sort-list-alphabetically'
                                  ? toolList.filter((tool) => tool.id === 'text-sorter')
                              : toolList.filter((tool) => tool.id === 'word-counter')
                ).map((tool) => (
                  <a
                    key={tool.id}
                    href={localizedHref(`tools/${tool.id}/`)}
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
                  >
                    {getToolName(tool)}
                  </a>
                ))}
                {activeBlogPost.slug === 'how-to-create-content-calendar' ? (
                  <a
                    href={localizedHref('calendar/')}
                    className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
                  >
                    {locale === 'pt-BR'
                      ? 'Abrir calendário'
                      : locale === 'es'
                        ? 'Abrir calendario'
                        : locale === 'fr'
                          ? 'Ouvrir le calendrier'
                          : locale === 'zh-CN'
                            ? '打开日历'
                            : 'Open Calendar'}
                  </a>
                ) : null}
                <a
                  href={localizedHref('blog/')}
                  className="rounded-full border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-700 hover:border-slate-400"
                >
                  {copy('All guides', '所有指南')}
                </a>
              </div>
            </nav>
          </article>
        ) : null}

      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div
          className={`mx-auto ${isHomePage ? 'max-w-[1760px]' : 'max-w-7xl'} px-4 py-10 sm:px-6 lg:px-8`}
        >
          <div className="grid grid-cols-1 gap-8 border-b border-slate-200 pb-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_repeat(5,minmax(0,1fr))]">
            <div className="space-y-2">
              <a href={localizedHref()} className="font-semibold text-slate-900">
                TextToools
              </a>
              <p className="max-w-sm text-sm leading-6 text-slate-500">
                {localeText?.footerDescription ?? 'Free text tools that run in your browser. Text you enter is not sent to a server for processing.'}
              </p>
            </div>

            <nav aria-label={localeText?.product ?? 'Product'} className="grid content-start gap-2 text-sm">
              <h2 className="mb-1 font-semibold text-slate-800">{localeText?.product ?? 'Product'}</h2>
              <a href={localizedHref('all-tools/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.allTools ?? 'All tools'}
              </a>
              <a href={localizedHref('calendar/')} className="text-slate-500 hover:text-slate-900">
                {calendarLabel}
              </a>
              <a href={localizedHref('faq/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.faq ?? 'FAQ'}
              </a>
            </nav>

            <nav aria-label={localeText?.popularTools ?? 'Popular tools'} className="grid content-start gap-2 text-sm">
              <h2 className="mb-1 font-semibold text-slate-800">{localeText?.popularTools ?? 'Popular tools'}</h2>
              {toolList.slice(0, 4).map((tool) => (
                <a
                  key={tool.id}
                  href={localizedHref(`tools/${tool.id}/`)}
                  className="text-slate-500 hover:text-slate-900"
                >
                  {getToolName(tool)}
                </a>
              ))}
            </nav>

            <nav aria-label={localeText?.resources ?? 'Resources'} className="grid content-start gap-2 text-sm">
              <h2 className="mb-1 font-semibold text-slate-800">{localeText?.resources ?? 'Resources'}</h2>
              <a href={localizedHref('about/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.about ?? 'About us'}
              </a>
              <a href={localizedHref('contact/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.contact ?? 'Contact us'}
              </a>
              <a href={localizedHref('report-bug/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.reportBug ?? 'Report a bug'}
              </a>
              <a href={localizedHref('blog/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.blog ?? 'Blog'}
              </a>
              <a href={localizedHref('blog/#newsletter-signup')} className="text-slate-500 hover:text-slate-900">
                {localeText?.newsletterLink ?? 'Newsletter'}
              </a>
            </nav>

            <nav aria-label={localeText?.legal ?? 'Legal'} className="grid content-start gap-2 text-sm">
              <h2 className="mb-1 font-semibold text-slate-800">{localeText?.legal ?? 'Legal'}</h2>
              <a href={localizedHref('privacy/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.privacy ?? 'Privacy'}
              </a>
              <a href={localizedHref('terms/')} className="text-slate-500 hover:text-slate-900">
                {localeText?.terms ?? 'Terms and conditions'}
              </a>
              <button
                type="button"
                onClick={() => setIsConsentSettingsOpen(true)}
                className="w-fit text-left text-slate-500 hover:text-slate-900"
              >
                {localeText?.privacySettings ?? 'Privacy settings'}
              </button>
            </nav>

            <nav aria-label={localeText?.socialLinks ?? 'Follow us'} className="grid content-start gap-2 text-sm">
              <h2 className="mb-1 font-semibold text-slate-800">{localeText?.socialLinks ?? 'Follow us'}</h2>
              <a
                href="https://www.instagram.com/texttoools/"
                target="_blank"
                rel="noreferrer"
                className="text-slate-500 hover:text-slate-900"
              >
                Instagram
              </a>
              <a
                href="https://www.pinterest.com/texttoools/"
                target="_blank"
                rel="noreferrer"
                className="text-slate-500 hover:text-slate-900"
              >
                Pinterest
              </a>
            </nav>
          </div>

          <div className="flex flex-col gap-3 pt-5 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
            <p>© {currentYear} TextToools</p>
            <p>{localeText?.footerTagline ?? 'Simple text tools. Private by design.'}</p>
            <details className="group relative">
              <summary
                aria-label={`${localeText?.switchLanguage ?? 'Language'}: ${localeText?.language ?? 'English'}`}
                className="flex w-fit cursor-pointer list-none items-center gap-2 rounded-md px-2 py-1 text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 [&::-webkit-details-marker]:hidden"
              >
                <span>{localeText?.language ?? 'English'}</span>
                <ChevronDown
                  className="h-4 w-4 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="absolute bottom-full right-0 z-30 mb-2 min-w-44 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                {languageOptions.map((option) => (
                  <a
                    key={option.locale}
                    href={option.href}
                    aria-current={locale === option.locale ? 'page' : undefined}
                    className={`block rounded-lg px-3 py-2 transition hover:bg-slate-50 ${
                      locale === option.locale ? 'font-medium text-slate-900' : 'text-slate-600'
                    }`}
                  >
                    {option.label}
                  </a>
                ))}
              </div>
            </details>
          </div>
        </div>
      </footer>
      {analyticsConsent === null || isConsentSettingsOpen ? (
        <section
          aria-labelledby="analytics-consent-title"
          data-analytics-consent-prompt={!isConsentSettingsOpen ? '' : undefined}
          className="fixed inset-x-3 bottom-3 z-50 mx-auto max-h-[calc(100vh-1.5rem)] max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-4 shadow-xl sm:inset-x-6 sm:p-5"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-2xl">
              <h2 id="analytics-consent-title" className="font-semibold text-slate-900">
                {copy('Google Analytics choice', 'Google Analytics 选择')}
              </h2>
              <p className="mt-1 text-sm leading-6 text-slate-600">
                {localeText?.analyticsConsentBody ?? 'Cloudflare Web Analytics is currently disabled. Google Analytics 4 loads only if you explicitly accept; if you reject or make no choice, no GA4 requests are sent to Google. After acceptance, GA4 records page views, tool starts, generated results, and copy, download, or calendar-add actions, but never the text you enter. Your choice is saved in this browser and can be changed at any time in Privacy settings.'}
                {' '}
                <a
                  href={localizedHref('privacy/')}
                  className="font-medium text-slate-700 underline decoration-slate-300 underline-offset-4 hover:text-slate-900"
                >
                  {copy('Privacy policy', '隐私政策')}
                </a>
              </p>
            </div>
            <div className="flex shrink-0 flex-col gap-2 sm:min-w-40">
              <button
                type="button"
                onClick={() => chooseAnalyticsConsent('rejected')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                {copy('Reject Google Analytics', '拒绝 Google Analytics')}
              </button>
              <button
                type="button"
                onClick={() => chooseAnalyticsConsent('accepted')}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
              >
                {copy('Accept Google Analytics', '接受 Google Analytics')}
              </button>
              {analyticsConsent !== null ? (
                <button
                  type="button"
                  onClick={() => setIsConsentSettingsOpen(false)}
                  className="rounded-lg px-4 py-2 text-sm font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
                >
                  {copy('Close', '关闭')}
                </button>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}
    </div>
  )
}

export default App
