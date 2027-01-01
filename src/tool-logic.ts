export type Locale = 'en' | 'zh-CN' | 'es' | 'pt-BR' | 'fr'
export type CaseFormat = 'upper' | 'lower' | 'title' | 'sentence' | 'camel' | 'snake'
export type SortMode = 'az' | 'za' | 'reverse'
export type JsonFormatMode = 'pretty' | 'minify'
export type ToolId =
  | 'word-counter'
  | 'character-counter'
  | 'case-converter'
  | 'text-cleaner'
  | 'duplicate-lines'
  | 'text-sorter'
  | 'find-replace'
  | 'text-diff'
  | 'lorem-ipsum'
  | 'reading-time'
  | 'keyword-density'
  | 'browser-notepad'
  | 'daily-todo-list'
  | 'meeting-agenda-builder'
  | 'meeting-minutes-builder'
  | 'text-to-speech'
  | 'json-formatter'

const HOME_FEATURED_TOOL_IDS = new Set([
  'word-counter',
  'character-counter',
  'case-converter',
  'text-cleaner',
  'json-formatter',
  'duplicate-lines',
  'find-replace',
  'text-diff',
  'lorem-ipsum',
  'reading-time',
  'keyword-density',
  'browser-notepad',
  'daily-todo-list',
  'meeting-agenda-builder',
])

export function getHomeFeaturedTools<T extends { id: string }>(tools: readonly T[]): T[] {
  return tools.filter((tool) => HOME_FEATURED_TOOL_IDS.has(tool.id))
}

export function splitSpeechText(input: string, maxLength = 80): string[] {
  if (!Number.isInteger(maxLength) || maxLength < 1) {
    throw new RangeError('Speech chunk length must be a positive integer.')
  }

  let remaining = input.trim()
  const chunks: string[] = []

  while (remaining.length > maxLength) {
    let cutAt = maxLength

    for (let index = maxLength; index > 0; index -= 1) {
      if (!/\s/u.test(remaining.charAt(index))) continue
      if (/[.!?…;:。！？；：]/u.test(remaining.charAt(index - 1))) {
        cutAt = index
        break
      }
    }

    if (cutAt === maxLength) {
      for (let index = maxLength; index > 0; index -= 1) {
        if (/\s/u.test(remaining.charAt(index))) {
          cutAt = index
          break
        }
      }
    }

    if (
      cutAt < remaining.length &&
      /[\uD800-\uDBFF]/u.test(remaining.charAt(cutAt - 1)) &&
      /[\uDC00-\uDFFF]/u.test(remaining.charAt(cutAt))
    ) {
      cutAt = cutAt > 1 ? cutAt - 1 : cutAt + 1
    }

    chunks.push(remaining.slice(0, cutAt).trimEnd())
    remaining = remaining.slice(cutAt).trimStart()
  }

  if (remaining) chunks.push(remaining)
  return chunks
}

export type TextListStyle = 'bulleted' | 'numbered'
export type TodoItem = { id: string; text: string; completed: boolean }
export type TodoLists = Record<string, TodoItem[]>
export type BrowserNote = {
  id: string
  title: string
  text: string
  createdAt: string
  updatedAt: string
}

export const BROWSER_NOTEPAD_STORAGE_KEY = 'texttools-browser-notepad'

export function getCurrentIsoTimestamp() {
  return new Date().toISOString()
}

const BROWSER_NOTES_FORMAT = 'texttools-browser-notes'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isValidTimestamp(value: unknown): value is string {
  return typeof value === 'string' && Number.isFinite(Date.parse(value))
}

export function parseBrowserNotes(
  value: string,
  defaultTitle = 'Untitled note',
  now = new Date(),
): BrowserNote[] {
  if (!value) return []

  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    const timestamp = now.toISOString()
    return [{
      id: 'migrated-note',
      title: defaultTitle,
      text: value,
      createdAt: timestamp,
      updatedAt: timestamp,
    }]
  }

  if (!isRecord(parsed) || parsed.format !== BROWSER_NOTES_FORMAT) {
    const timestamp = now.toISOString()
    return [{
      id: 'migrated-note',
      title: defaultTitle,
      text: value,
      createdAt: timestamp,
      updatedAt: timestamp,
    }]
  }

  if (parsed.version !== 1 || !Array.isArray(parsed.notes)) {
    throw new TypeError('Saved browser notes have an unsupported format.')
  }

  return parsed.notes.map((note) => {
    if (
      !isRecord(note) ||
      typeof note.id !== 'string' ||
      typeof note.title !== 'string' ||
      typeof note.text !== 'string' ||
      !isValidTimestamp(note.createdAt) ||
      !isValidTimestamp(note.updatedAt)
    ) {
      throw new TypeError('A saved browser note is invalid.')
    }

    return {
      id: note.id,
      title: note.title,
      text: note.text,
      createdAt: note.createdAt,
      updatedAt: note.updatedAt,
    }
  })
}

export function serializeBrowserNotes(notes: readonly BrowserNote[]) {
  return JSON.stringify({ format: BROWSER_NOTES_FORMAT, version: 1, notes })
}

export function formatJsonText(
  input: string,
  mode: JsonFormatMode,
  indentation: 2 | 4 = 2,
) {
  if (!/[^ \t\r\n]/u.test(input)) return { output: '', error: null }

  try {
    JSON.parse(input)
  } catch (error) {
    if (error instanceof SyntaxError) return { output: '', error: error.message }
    throw error
  }

  const parts: string[] = []
  const indent = mode === 'pretty' ? ' '.repeat(indentation) : ''
  let depth = 0
  let lastToken = ''
  let index = 0

  while (index < input.length) {
    const character = input.charAt(index)
    if (character === ' ' || character === '\t' || character === '\r' || character === '\n') {
      index += 1
      continue
    }

    if (character === '"') {
      const start = index
      index += 1
      while (index < input.length) {
        const current = input.charAt(index)
        index += 1
        if (current === '\\') {
          index += 1
        } else if (current === '"') {
          break
        }
      }
      parts.push(input.slice(start, index))
      lastToken = 'string'
      continue
    }

    if (character === '{' || character === '[') {
      if (mode === 'pretty') {
        let next = index + 1
        while (
          input.charAt(next) === ' ' ||
          input.charAt(next) === '\t' ||
          input.charAt(next) === '\r' ||
          input.charAt(next) === '\n'
        ) {
          next += 1
        }

        const closingCharacter = character === '{' ? '}' : ']'
        if (input.charAt(next) === closingCharacter) {
          parts.push(character, closingCharacter)
          index = next + 1
          lastToken = closingCharacter
          continue
        }

        depth += 1
        parts.push(character, '\n', indent.repeat(depth))
      } else {
        parts.push(character)
      }
      lastToken = character
      index += 1
      continue
    }

    if (character === '}' || character === ']') {
      if (mode === 'pretty') {
        depth -= 1
        if (lastToken !== (character === '}' ? '{' : '[')) {
          parts.push('\n', indent.repeat(depth))
        }
      }
      parts.push(character)
      lastToken = character
      index += 1
      continue
    }

    if (character === ',') {
      parts.push(mode === 'pretty' ? `,\n${indent.repeat(depth)}` : ',')
      lastToken = character
      index += 1
      continue
    }

    if (character === ':') {
      parts.push(mode === 'pretty' ? ': ' : ':')
      lastToken = character
      index += 1
      continue
    }

    const start = index
    while (
      index < input.length &&
      !' \t\r\n{}[],:"'.includes(input.charAt(index))
    ) {
      index += 1
    }
    parts.push(input.slice(start, index))
    lastToken = 'value'
  }

  return { output: parts.join(''), error: null }
}

export const BLOG_POSTS_PER_PAGE = 10

export function getBlogPageCount(postCount: number) {
  return Math.max(1, Math.ceil(postCount / BLOG_POSTS_PER_PAGE))
}

export function getBlogPostsForLocale<T extends {
  englishOnly?: boolean
  locales?: readonly Locale[]
}>(
  posts: T[],
  locale: Locale,
) {
  return posts.filter((post) => post.locales
    ? post.locales.includes(locale)
    : locale === 'en' || !post.englishOnly)
}

export function getBlogPagePath(page: number) {
  return page <= 1 ? 'blog/' : `blog/page/${Math.trunc(page)}/`
}

export function getBlogPaginationItems(currentPage: number, totalPages: number) {
  const total = Math.max(1, Math.trunc(totalPages))
  const current = Math.min(total, Math.max(1, Math.trunc(currentPage)))
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)

  const pages = new Set([1, total])
  if (current <= 4) {
    for (let page = 2; page <= 5; page += 1) pages.add(page)
  } else if (current >= total - 3) {
    for (let page = total - 4; page < total; page += 1) pages.add(page)
  } else {
    for (let page = current - 1; page <= current + 1; page += 1) pages.add(page)
  }

  const orderedPages = [...pages].sort((left, right) => left - right)
  return orderedPages.flatMap((page, index) => [
    ...(index > 0 && page - orderedPages[index - 1] > 1 ? ['ellipsis' as const] : []),
    page,
  ])
}

export function getLocalDateInputValue(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseTodoLists(value: string): TodoLists {
  const parsed: unknown = JSON.parse(value)
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new TypeError('Saved task lists must be an object.')
  }

  const lists: TodoLists = {}
  for (const [date, items] of Object.entries(parsed)) {
    const parsedDate = new Date(`${date}T00:00:00.000Z`)
    if (
      !/^\d{4}-\d{2}-\d{2}$/u.test(date) ||
      Number.isNaN(parsedDate.getTime()) ||
      parsedDate.toISOString().slice(0, 10) !== date ||
      !Array.isArray(items)
    ) {
      throw new TypeError('Saved task lists contain an invalid date or list.')
    }

    lists[date] = items.map((item) => {
      if (
        !item ||
        typeof item !== 'object' ||
        typeof item.id !== 'string' ||
        typeof item.text !== 'string' ||
        typeof item.completed !== 'boolean'
      ) {
        throw new TypeError('A saved task is invalid.')
      }
      return { id: item.id, text: item.text, completed: item.completed }
    })
  }
  return lists
}

export function formatTodoList(
  date: string,
  items: readonly TodoItem[],
  labels = { heading: 'Tasks for', empty: 'No tasks for this date.' },
) {
  return [
    `${labels.heading} ${date}`,
    '',
    ...(items.length
      ? items.map((item) => `${item.completed ? '[x]' : '[ ]'} ${item.text}`)
      : [labels.empty]),
  ].join('\n')
}

export type MeetingAgendaLabels = {
  agendaTitle: string
  meetingTitle: string
  meeting: string
  date: string
  startTime: string
  objective: string
  attendees: string
  duration: string
  minutes: string
  topics: string
  topicsPlaceholder: string
  topicsHelp: string
  durationHint: string
  invalidDuration: string
  tooManyTopics: string
  addToCalendar: string
  calendarAdded: string
  calendarLocalHint: string
  calendarSaveError: string
  calendarTimeRangeError: string
}

export type MeetingMinutesLabels = {
  minutesTitle: string
  meetingTitle: string
  date: string
  facilitator: string
  attendees: string
  objective: string
  discussionNotes: string
  decisions: string
  actionItems: string
  action: string
  owner: string
  dueDate: string
  openQuestions: string
  addAction: string
  removeAction: string
  clearMinutes: string
  privacyHint: string
}

export type MeetingMinutesAction = {
  action: string
  owner: string
  dueDate: string
}

export type MeetingMinutesDraft = {
  meetingTitle: string
  date: string
  facilitator: string
  attendees: string
  objective: string
  discussionNotes: string
  decisions: string
  actionItems: readonly MeetingMinutesAction[]
  openQuestions: string
}

export type SpeechToolLabels = {
  textLabel: string
  placeholder: string
  voice: string
  defaultVoice: string
  localVoice: string
  networkVoice: string
  voiceHint: string
  rate: string
  pitch: string
  play: string
  pause: string
  resume: string
  stop: string
  ready: string
  speaking: string
  paused: string
  emptyText: string
  unsupported: string
  playbackError: string
  privacyHint: string
  characterCount: string
  characterLimitHint: string
}

export function buildMeetingMinutes(
  draft: MeetingMinutesDraft,
  labels: MeetingMinutesLabels,
) {
  const details = [
    [labels.date, draft.date],
    [labels.facilitator, draft.facilitator],
    [labels.attendees, draft.attendees],
    [labels.objective, draft.objective],
  ] as const
  const sections = [
    [labels.discussionNotes, draft.discussionNotes],
    [labels.decisions, draft.decisions],
    [labels.openQuestions, draft.openQuestions],
  ] as const
  const actionItems = draft.actionItems.filter((item) => item.action.trim())

  if (
    !draft.meetingTitle.trim() &&
    details.every(([, value]) => !value.trim()) &&
    sections.every(([, value]) => !value.trim()) &&
    actionItems.length === 0
  ) {
    return ''
  }

  const lines = [labels.minutesTitle]
  if (draft.meetingTitle.trim()) {
    lines.push(`${labels.meetingTitle}: ${draft.meetingTitle.trim()}`)
  }
  for (const [label, value] of details) {
    if (value.trim()) lines.push(`${label}: ${value.trim()}`)
  }
  for (const [heading, value] of sections) {
    if (value.trim()) lines.push('', `${heading}:`, value.trim())
  }
  if (actionItems.length > 0) {
    lines.push('', `${labels.actionItems}:`)
    for (const item of actionItems) {
      lines.push(`- ${item.action.trim()}`)
      if (item.owner.trim()) lines.push(`  ${labels.owner}: ${item.owner.trim()}`)
      if (item.dueDate.trim()) lines.push(`  ${labels.dueDate}: ${item.dueDate.trim()}`)
    }
  }

  return lines.join('\n')
}

export function buildMeetingAgenda(
  {
    meetingTitle,
    objective,
    attendees,
    durationMinutes,
    topicsText,
    meetingDate,
    meetingStartTime,
  }: {
    meetingTitle: string
    objective: string
    attendees: string
    durationMinutes: number
    topicsText: string
    meetingDate?: string
    meetingStartTime?: string
  },
  labels: MeetingAgendaLabels,
) {
  const topics = topicsText
    .split(/\r\n?|\n/u)
    .map((topic) => topic.trim())
    .filter(Boolean)

  if (!Number.isSafeInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
    return { output: '', error: labels.invalidDuration }
  }
  if (topics.length > durationMinutes) {
    return { output: '', error: labels.tooManyTopics }
  }
  if (topics.length === 0) return { output: '', error: null }

  const lines = [labels.agendaTitle]
  const details = [
    [labels.meeting, meetingTitle],
    [labels.date, meetingDate ?? ''],
    [labels.startTime, meetingStartTime ?? ''],
    [labels.objective, objective],
    [labels.attendees, attendees],
    [labels.duration, `${durationMinutes} ${labels.minutes}`],
  ] as const
  for (const [label, value] of details) {
    const trimmedValue = value.trim()
    if (trimmedValue) lines.push(`${label}: ${trimmedValue}`)
  }

  lines.push('', `${labels.topics}:`)
  let elapsedMinutes = 0
  const baseDuration = Math.floor(durationMinutes / topics.length)
  const extraMinutes = durationMinutes % topics.length
  for (const [index, topic] of topics.entries()) {
    const topicDuration = baseDuration + (index < extraMinutes ? 1 : 0)
    const start = formatAgendaTime(elapsedMinutes)
    elapsedMinutes += topicDuration
    const end = formatAgendaTime(elapsedMinutes)
    lines.push(`${start}–${end} · ${topic}`)
  }

  return { output: lines.join('\n'), error: null }
}

function formatAgendaTime(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

export function getTodoDownloadFilename(date: string, prefix: string) {
  return `${prefix} ${date}.txt`
}

export function getBrowserNoteDownloadFilename(
  title: string,
  updatedAt: string,
  fallbackTitle = 'Untitled note',
) {
  const updatedDate = new Date(updatedAt)
  if (!Number.isFinite(updatedDate.getTime())) {
    throw new TypeError('Browser note has an invalid last-modified date.')
  }

  const safeTitle = (value: string) =>
    value
      .replace(/[<>:"/\\|?*]/g, ' ')
      .split('')
      .map((character) => (character.charCodeAt(0) < 32 ? ' ' : character))
      .join('')
      .replace(/\s+/g, ' ')
      .trim()
      .replace(/[. ]+$/g, '')
  const filenameTitle = safeTitle(title) || safeTitle(fallbackTitle)
  const date = [
    updatedDate.getUTCFullYear(),
    String(updatedDate.getUTCMonth() + 1).padStart(2, '0'),
    String(updatedDate.getUTCDate()).padStart(2, '0'),
  ].join('-')

  return `${filenameTitle} - ${date}.txt`
}

export function formatSelectedLinesAsList(
  text: string,
  selectionStart: number,
  selectionEnd: number,
  style: TextListStyle,
) {
  const start = Math.max(0, Math.min(selectionStart, text.length))
  const end = Math.max(start, Math.min(selectionEnd, text.length))
  const blockStart = text.lastIndexOf('\n', Math.max(0, start - 1)) + 1
  const endAnchor = end > start && text[end - 1] === '\n' ? end - 1 : end
  const nextLineBreak = text.indexOf('\n', endAnchor)
  const blockEnd = nextLineBreak === -1 ? text.length : nextLineBreak
  let itemNumber = 0
  const formattedBlock = text
    .slice(blockStart, blockEnd)
    .split('\n')
    .map((line) => {
      const match = line.match(/^(\s*)(?:(?:[-*•])\s+|\d+[.)]\s+)?(.*)$/u)
      const indentation = match?.[1] ?? ''
      const content = match?.[2] ?? line
      if (!content.trim()) return line
      itemNumber += 1
      const marker = style === 'numbered' ? `${itemNumber}.` : '-'
      return `${indentation}${marker} ${content}`
    })
    .join('\n')

  return {
    text: `${text.slice(0, blockStart)}${formattedBlock}${text.slice(blockEnd)}`,
    selectionStart: blockStart,
    selectionEnd: blockStart + formattedBlock.length,
  }
}

export type KeywordEntry = {
  word: string
  count: number
  percentage: number
}

export type KeywordData = {
  totalWords: number
  entries: KeywordEntry[]
}

export type TextDiffLine = {
  type: 'unchanged' | 'added' | 'removed'
  text: string
}

export type TextDiffResult = {
  lines: TextDiffLine[]
  additions: number
  deletions: number
  error: 'too-large' | null
}

const MAX_DIFF_LINES = 5000
const MAX_DIFF_CELLS = 2_000_000

export type ToolMetrics = {
  words: number
  characters: number
  charactersNoSpaces: number
  sentences: number
  paragraphs: number
  lines: number
  readingSeconds: number
  keywordData: KeywordData
}

const stopWords = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'but', 'by', 'for', 'from', 'has',
  'have', 'he', 'her', 'his', 'in', 'is', 'it', 'its', 'of', 'on', 'or', 'that',
  'the', 'their', 'there', 'they', 'this', 'to', 'was', 'we', 'with', 'you', 'your',
])
const chineseStopWords = new Set([
  '我们', '你们', '他们', '这个', '那个', '一个', '一些', '以及', '因为', '所以',
  '但是', '如果', '可以', '进行', '使用', '通过', '对于', '已经', '没有', '不是',
  '什么', '如何', '和', '与', '在', '是', '有', '了', '的', '地', '得', '而',
  '或', '及', '把', '被', '为', '从', '到', '对', '中', '上', '下',
])
const spanishStopWords = new Set([
  'a', 'al', 'algo', 'algunas', 'algunos', 'ante', 'antes', 'como', 'con',
  'contra', 'cual', 'cuando', 'de', 'del', 'desde', 'donde', 'durante', 'e',
  'el', 'ella', 'ellas', 'ellos', 'en', 'entre', 'era', 'es', 'esa', 'esas',
  'ese', 'eso', 'esos', 'esta', 'estaba', 'estaban', 'estado', 'estas', 'este',
  'esto', 'estos', 'fue', 'ha', 'hace', 'han', 'hasta', 'hay', 'la', 'las',
  'lo', 'los', 'más', 'me', 'mi', 'mis', 'mismo', 'mucho', 'muy', 'ni', 'no',
  'nos', 'o', 'otra', 'otras', 'otro', 'otros', 'para', 'pero', 'poco', 'por',
  'porque', 'que', 'qué', 'quien', 'quienes', 'se', 'sea', 'ser', 'si', 'sin',
  'sobre', 'son', 'su', 'sus', 'también', 'te', 'tiene', 'todo', 'tu', 'tus',
  'un', 'una', 'uno', 'unos', 'y', 'ya',
])
const portugueseStopWords = new Set([
  'a', 'à', 'agora', 'ainda', 'algumas', 'alguns', 'ao', 'aos', 'as', 'até',
  'com', 'como', 'da', 'das', 'de', 'dela', 'delas', 'dele', 'deles', 'depois',
  'do', 'dos', 'e', 'ela', 'elas', 'ele', 'eles', 'em', 'entre', 'era', 'essa',
  'essas', 'esse', 'esses', 'esta', 'está', 'estão', 'estas', 'este', 'estes',
  'eu', 'foi', 'for', 'há', 'isso', 'isto', 'já', 'lhe', 'lhes', 'mais', 'mas',
  'me', 'mesmo', 'meu', 'meus', 'minha', 'minhas', 'muito', 'na', 'nas', 'nem',
  'no', 'nos', 'nós', 'nossa', 'nossas', 'nosso', 'nossos', 'num', 'numa', 'o',
  'os', 'ou', 'para', 'pela', 'pelas', 'pelo', 'pelos', 'por', 'porque', 'qual',
  'quando', 'que', 'quem', 'se', 'sem', 'ser', 'seu', 'seus', 'só', 'sua',
  'suas', 'também', 'te', 'tem', 'têm', 'um', 'uma', 'você', 'vocês',
])
const frenchStopWords = new Set([
  'a', 'à', 'afin', 'après', 'au', 'aucun', 'aucune', 'aussi', 'autre',
  'autres', 'aux', 'avec', 'ce', 'cela', 'celle', 'celles', 'celui', 'cependant',
  'ces', 'cet', 'cette', 'ceux', 'chaque', 'chez', 'comme', 'comment', 'dans',
  'de', 'des', 'du', 'depuis', 'donc', 'dont', 'elle', 'elles', 'en', 'encore',
  'entre', 'est', 'et', 'eux', 'il', 'ils', 'je', 'la', 'le', 'les', 'leur',
  'leurs', 'lui', 'ma', 'mais', 'me', 'même', 'mes', 'moi', 'moins', 'mon',
  'ne', 'ni', 'notre', 'nous', 'on', 'ou', 'où', 'par', 'parce', 'pas',
  'pendant', 'peu', 'plus', 'pour', 'pourquoi', 'quand', 'que', 'quel',
  'quelle', 'quelles', 'quels', 'qui', 'quoi', 'sa', 'sans', 'se', 'ses',
  'si', 'soi', 'soit', 'son', 'sous', 'sur', 'ta', 'te', 'tes', 'toi', 'ton',
  'tous', 'tout', 'toute', 'toutes', 'très', 'tu', 'un', 'une', 'vos',
  'votre', 'vous', 'y', 'ça', 'être',
])
const chineseWordSegmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' })
const sentenceSegmenters: Record<Locale, Intl.Segmenter> = {
  en: new Intl.Segmenter('en', { granularity: 'sentence' }),
  'zh-CN': new Intl.Segmenter('zh-CN', { granularity: 'sentence' }),
  es: new Intl.Segmenter('es', { granularity: 'sentence' }),
  'pt-BR': new Intl.Segmenter('pt-BR', { granularity: 'sentence' }),
  fr: new Intl.Segmenter('fr', { granularity: 'sentence' }),
}

const loremWords = [
  'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit',
  'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore',
  'magna', 'aliqua', 'enim', 'ad', 'minim', 'veniam', 'quis', 'nostrud',
  'exercitation', 'ullamco', 'laboris', 'nisi', 'aliquip', 'ex', 'ea', 'commodo',
  'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit', 'voluptate', 'velit',
  'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint', 'occaecat',
  'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
  'mollit', 'anim', 'id', 'est', 'laborum',
]

export function countWords(text: string, locale: Locale = 'en') {
  if (!text.trim()) return 0
  if (locale === 'zh-CN') {
    return [...chineseWordSegmenter.segment(text)].filter((segment) => segment.isWordLike).length
  }
  return text.trim().split(/\s+/).filter(Boolean).length
}

export function countGraphemes(text: string) {
  let count = 0
  for (const _segment of graphemeSegmenter.segment(text)) count += 1
  return count
}

export function countSentences(text: string, locale: Locale = 'en') {
  if (!text.trim()) return 0

  let count = 0
  let pending = ''
  for (const { segment } of sentenceSegmenters[locale].segment(text)) {
    pending += segment
    if (/[.!?。！？…]["'’”»)\]}]*\s*$/u.test(segment)) {
      if (/[\p{L}\p{N}]/u.test(pending)) count += 1
      pending = ''
    }
  }
  if (/[\p{L}\p{N}]/u.test(pending)) count += 1
  return count
}

export function formatReadingTime(words: number, seconds: number, locale: Locale = 'en') {
  if (locale === 'fr') {
    if (words === 0) return '0 min 0 s'
    if (seconds < 60) return 'moins d’une minute'
    return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
  }
  if (locale === 'pt-BR') {
    if (words === 0) return '0 min 0 s'
    if (seconds < 60) return 'menos de 1 min'
    return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
  }
  if (words === 0) return locale === 'es' ? '0 min 0 s' : '0 min 0 sec'
  if (seconds < 60) return locale === 'es' ? 'menos de 1 min' : 'less than 1 min'
  if (locale === 'es') return `${Math.floor(seconds / 60)} min ${seconds % 60} s`
  return `${Math.floor(seconds / 60)} min ${seconds % 60} sec`
}

export function normalizeText(text: string) {
  return text.replace(/\r\n/g, '\n').replace(/\r/g, '\n')
}

export function compareText(originalText: string, revisedText: string): TextDiffResult {
  const original = normalizeText(originalText)
  const revised = normalizeText(revisedText)
  if (original === revised) {
    const lines = original ? original.split('\n') : []
    return {
      lines: lines.map((text) => ({ type: 'unchanged', text })),
      additions: 0,
      deletions: 0,
      error: null,
    }
  }

  const originalLines = original ? original.split('\n') : []
  const revisedLines = revised ? revised.split('\n') : []
  if (originalLines.length + revisedLines.length > MAX_DIFF_LINES) {
    return { lines: [], additions: 0, deletions: 0, error: 'too-large' }
  }

  let prefix = 0
  while (
    prefix < originalLines.length &&
    prefix < revisedLines.length &&
    originalLines[prefix] === revisedLines[prefix]
  ) {
    prefix += 1
  }

  let suffix = 0
  while (
    suffix < originalLines.length - prefix &&
    suffix < revisedLines.length - prefix &&
    originalLines[originalLines.length - suffix - 1] ===
      revisedLines[revisedLines.length - suffix - 1]
  ) {
    suffix += 1
  }

  const originalMiddleLength = originalLines.length - prefix - suffix
  const revisedMiddleLength = revisedLines.length - prefix - suffix
  const columns = revisedMiddleLength + 1
  const cellCount = (originalMiddleLength + 1) * columns
  if (cellCount > MAX_DIFF_CELLS) {
    return { lines: [], additions: 0, deletions: 0, error: 'too-large' }
  }

  const lines: TextDiffLine[] = originalLines
    .slice(0, prefix)
    .map((text) => ({ type: 'unchanged', text }))
  const middleLines: TextDiffLine[] = []
  let additions = 0
  let deletions = 0

  function flushChanges(pendingDeletions: string[], pendingAdditions: string[]) {
    if (pendingDeletions.length === 0 && pendingAdditions.length === 0) return
    const pairedCount = Math.min(pendingDeletions.length, pendingAdditions.length)
    for (let index = 0; index < pairedCount; index += 1) {
      middleLines.push({ type: 'removed', text: pendingDeletions[index] })
      middleLines.push({ type: 'added', text: pendingAdditions[index] })
    }
    middleLines.push(
      ...pendingDeletions
        .slice(pairedCount)
        .map((text) => ({ type: 'removed' as const, text })),
      ...pendingAdditions
        .slice(pairedCount)
        .map((text) => ({ type: 'added' as const, text })),
    )
  }

  if (originalMiddleLength === 0) {
    const addedLines = revisedLines.slice(prefix, revisedLines.length - suffix)
    additions = addedLines.length
    middleLines.push(...addedLines.map((text): TextDiffLine => ({ type: 'added', text })))
  } else if (revisedMiddleLength === 0) {
    const removedLines = originalLines.slice(prefix, originalLines.length - suffix)
    deletions = removedLines.length
    middleLines.push(...removedLines.map((text): TextDiffLine => ({ type: 'removed', text })))
  } else {
    const table = new Uint32Array(cellCount)
    for (let originalIndex = originalMiddleLength - 1; originalIndex >= 0; originalIndex -= 1) {
      for (let revisedIndex = revisedMiddleLength - 1; revisedIndex >= 0; revisedIndex -= 1) {
        const index = originalIndex * columns + revisedIndex
        if (originalLines[prefix + originalIndex] === revisedLines[prefix + revisedIndex]) {
          table[index] = table[index + columns + 1] + 1
        } else {
          table[index] = Math.max(table[index + columns], table[index + 1])
        }
      }
    }

    let originalIndex = 0
    let revisedIndex = 0
    let pendingDeletions: string[] = []
    let pendingAdditions: string[] = []
    while (originalIndex < originalMiddleLength || revisedIndex < revisedMiddleLength) {
      if (
        originalIndex < originalMiddleLength &&
        revisedIndex < revisedMiddleLength &&
        originalLines[prefix + originalIndex] === revisedLines[prefix + revisedIndex]
      ) {
        flushChanges(pendingDeletions, pendingAdditions)
        additions += pendingAdditions.length
        deletions += pendingDeletions.length
        pendingDeletions = []
        pendingAdditions = []
        middleLines.push({ type: 'unchanged', text: originalLines[prefix + originalIndex] })
        originalIndex += 1
        revisedIndex += 1
      } else if (
        originalIndex < originalMiddleLength &&
        (revisedIndex === revisedMiddleLength ||
          table[(originalIndex + 1) * columns + revisedIndex] >=
            table[originalIndex * columns + revisedIndex + 1])
      ) {
        pendingDeletions.push(originalLines[prefix + originalIndex])
        originalIndex += 1
      } else {
        pendingAdditions.push(revisedLines[prefix + revisedIndex])
        revisedIndex += 1
      }
    }
    flushChanges(pendingDeletions, pendingAdditions)
    additions += pendingAdditions.length
    deletions += pendingDeletions.length
  }

  lines.push(...middleLines)
  if (suffix > 0) {
    lines.push(
      ...originalLines
        .slice(originalLines.length - suffix)
        .map((text) => ({ type: 'unchanged' as const, text })),
    )
  }

  return {
    lines,
    additions,
    deletions,
    error: null,
  }
}

export function formatTextDiff(lines: readonly TextDiffLine[]) {
  return lines
    .map(({ type, text }) => `${type === 'added' ? '+' : type === 'removed' ? '-' : ' '} ${text}`)
    .join('\n')
}

export function toTitleCase(text: string) {
  return text
    .toLowerCase()
    .replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (word) => {
      const [first, ...rest] = Array.from(word)
      return `${first.toUpperCase()}${rest.join('')}`
    })
}

export function toSentenceCase(text: string) {
  return text
    .toLowerCase()
    .replace(/(^[\s\S]*?[\p{L}\p{N}]|[.!?]\s+[\p{L}\p{N}])/gu, (match) => {
      const chars = Array.from(match)
      chars[chars.length - 1] = chars[chars.length - 1].toUpperCase()
      return chars.join('')
    })
}

export function toCamelCase(text: string) {
  return normalizeText(text)
    .split('\n')
    .map((line) => {
      const words = line.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean)
      return words
        .map((word, index) => {
          if (index === 0) return word
          const [first, ...rest] = Array.from(word)
          return `${first.toUpperCase()}${rest.join('')}`
        })
        .join('')
    })
    .join('\n')
}

export function toSnakeCase(text: string) {
  return normalizeText(text)
    .split('\n')
    .map((line) =>
      line
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(Boolean)
        .join('_'),
    )
    .join('\n')
}

export function convertCase(text: string, format: CaseFormat) {
  switch (format) {
    case 'upper':
      return text.toUpperCase()
    case 'lower':
      return text.toLowerCase()
    case 'title':
      return toTitleCase(text)
    case 'sentence':
      return toSentenceCase(text)
    case 'camel':
      return toCamelCase(text)
    case 'snake':
      return toSnakeCase(text)
  }
}

export function cleanText(
  text: string,
  trimLines: boolean,
  collapseSpaces: boolean,
  removeExtraBlankLines: boolean,
) {
  if (!text) return ''

  let lines = normalizeText(text).split('\n')
  if (trimLines) {
    lines = lines.map((line) => line.replace(/^[ \t]+|[ \t]+$/g, ''))
  }
  if (collapseSpaces) {
    lines = lines.map((line) => line.replace(/[ \t]{2,}/g, ' '))
  }

  let cleaned = lines.join('\n')
  if (removeExtraBlankLines) {
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n')
  }
  return cleaned.trim()
}

export function removeDuplicateLines(text: string) {
  const lines = normalizeText(text).split('\n')
  return Array.from(new Set(lines)).join('\n')
}

export function sortLines(
  text: string,
  mode: SortMode,
  naturalNumberOrder: boolean,
  removeEmptyLines: boolean,
  locale: Locale,
) {
  if (!text) return ''

  let lines = normalizeText(text).split('\n')
  if (removeEmptyLines) {
    lines = lines.filter((line) => line.trim().length > 0)
  }
  if (mode === 'reverse') {
    return lines.reverse().join('\n')
  }

  const sorted = [...lines].sort((a, b) =>
    a.localeCompare(b, locale, { sensitivity: 'base', numeric: naturalNumberOrder }),
  )
  if (mode === 'za') sorted.reverse()
  return sorted.join('\n')
}

export function replaceMatches(
  text: string,
  findText: string,
  replaceText: string,
  matchCase: boolean,
  wholeWord: boolean,
) {
  if (!findText) return { text, count: 0 }

  const term = escapeRegExp(findText)
  const pattern = wholeWord ? `(?<![\\p{L}\\p{N}_])${term}(?![\\p{L}\\p{N}_])` : term
  const flags = `${matchCase ? '' : 'i'}gu`
  const count = text.match(new RegExp(pattern, flags))?.length ?? 0
  const replacedText = text.replace(new RegExp(pattern, flags), () => replaceText)
  return { text: replacedText, count }
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function createSeededRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}

function generateLoremSentence(paragraphIndex: number, sentenceIndex: number) {
  const seed =
    Math.imul(paragraphIndex + 1, 0x85ebca6b) ^
    Math.imul(sentenceIndex + 1, 0xc2b2ae35)
  const random = createSeededRandom(seed)
  const wordCount = 8 + Math.floor(random() * 9)
  const words = Array.from({ length: wordCount }, (_, index) => {
    if (index === 0) {
      return loremWords[(paragraphIndex * 11 + sentenceIndex * 7) % loremWords.length]
    }
    return loremWords[Math.floor(random() * loremWords.length)]
  })

  if (wordCount >= 10 && random() < 0.35) {
    const commaIndex = 4 + Math.floor(random() * (wordCount - 5))
    words[commaIndex] += ','
  }

  const [first, ...rest] = words
  return `${first.charAt(0).toUpperCase()}${first.slice(1)} ${rest.join(' ')}.`
}

export function generateLoremText(
  paragraphCount: number,
  sentenceCount: number,
  startWithLorem: boolean,
) {
  return Array.from({ length: paragraphCount }, (_, paragraphIndex) => {
    const sentences = Array.from({ length: sentenceCount }, (_, sentenceIndex) => {
      if (startWithLorem && paragraphIndex === 0 && sentenceIndex === 0) {
        return 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.'
      }
      return generateLoremSentence(paragraphIndex, sentenceIndex)
    })
    return sentences.join(' ')
  }).join('\n\n')
}

export function getKeywordData(text: string, locale: Locale): KeywordData {
  const normalized = normalizeText(text).toLowerCase()
  const tokens =
    locale === 'zh-CN'
      ? [...chineseWordSegmenter.segment(normalized)]
          .filter((segment) => segment.isWordLike)
          .map((segment) => segment.segment)
      : Array.from(normalized.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu), ([token]) => token)

  const counts = new Map<string, number>()
  for (const token of tokens) {
    if (
      (locale !== 'zh-CN' && token.length <= 1) ||
      (locale === 'en'
        ? stopWords.has(token)
        : locale === 'es'
          ? spanishStopWords.has(token)
          : locale === 'pt-BR'
            ? portugueseStopWords.has(token)
            : locale === 'fr'
              ? frenchStopWords.has(token)
              : chineseStopWords.has(token))
    ) continue
    counts.set(token, (counts.get(token) ?? 0) + 1)
  }

  return {
    totalWords: tokens.length,
    entries: [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 10)
      .map(([word, count]) => ({
        word,
        count,
        percentage: tokens.length === 0 ? 0 : (count / tokens.length) * 100,
      })),
  }
}

export function computeMetrics(text: string, locale: Locale, readingSpeed: number): ToolMetrics {
  const normalized = normalizeText(text)
  const words = countWords(normalized, locale)
  const characters = countGraphemes(normalized)
  const charactersNoSpaces = countGraphemes(normalized.replace(/\s/gu, ''))
  const sentences = countSentences(normalized, locale)
  const paragraphs = normalized
    .split(/\n\s*\n/)
    .filter((segment) => segment.trim().length > 0).length
  const lines = normalized.length === 0 ? 0 : normalized.split('\n').length
  const readingUnits = locale === 'zh-CN'
    ? Array.from(normalized.replace(/[\s\p{P}\p{S}]/gu, '')).length
    : words
  const readingSeconds =
    readingUnits === 0 ? 0 : Math.ceil((readingUnits / readingSpeed) * 60)

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs: paragraphs || (normalized.trim() ? 1 : 0),
    lines,
    readingSeconds,
    keywordData: getKeywordData(normalized, locale),
  }
}

export function getToolOutputContent(
  tool: ToolId,
  transformedText: string,
  metrics: ToolMetrics,
  readingSpeed: number,
  locale: Locale,
  labels?: Record<string, string>,
) {
  const label = (key: string, fallback: string) => labels?.[key] ?? fallback
  switch (tool) {
    case 'word-counter':
      return [
        `${label('wordCount', 'Words')}: ${metrics.words}`,
        `${label('characters', 'Characters')}: ${metrics.characters}`,
        `${label('withoutWhitespace', 'Characters without whitespace')}: ${metrics.charactersNoSpaces}`,
        `${label('sentences', 'Sentences')}: ${metrics.sentences}`,
        `${label('paragraphs', 'Paragraphs')}: ${metrics.paragraphs}`,
      ].join('\n')
    case 'character-counter':
      return [
        `${label('characters', 'Characters')}: ${metrics.characters}`,
        `${label('withoutWhitespace', 'Characters without whitespace')}: ${metrics.charactersNoSpaces}`,
        `${label('lines', 'Lines')}: ${metrics.lines}`,
        `${label('wordCount', 'Words')}: ${metrics.words}`,
      ].join('\n')
    case 'reading-time': {
      const time = formatReadingTime(metrics.words, metrics.readingSeconds, locale)
      return [
        `${label('wordCount', 'Words')}: ${metrics.words}`,
        `${label('readingSpeed', 'Reading speed')}: ${readingSpeed} ${locale === 'zh-CN' ? '字/分钟' : label('wordsPerMinute', 'wpm')}`,
        `${locale === 'zh-CN' ? '预计阅读时间' : label('estimatedReadingTime', 'Estimated reading time')}: ${time}`,
      ].join('\n')
    }
    case 'keyword-density':
      return [
        `${label('totalWords', 'Total words')}: ${metrics.keywordData.totalWords}`,
        label('topKeywords', 'Top keywords (count and percentage of total words):'),
        ...(metrics.keywordData.entries.length
          ? metrics.keywordData.entries.map(
              ({ word, count, percentage }, index) =>
                `${index + 1}. ${word}: ${count} (${percentage.toFixed(1)}%)`,
            )
          : [label('noKeywords', 'No keywords found.')]),
      ].join('\n')
    case 'text-diff':
      return transformedText
    default:
      return transformedText
  }
}

export type RouteKind = 'home' | 'all-tools' | 'calendar' | 'tool' | 'information' | 'blog-index' | 'blog-post' | 'not-found'

export function resolveRouteKind(
  relativePath: string,
  toolIds: readonly string[],
  informationSlugs: readonly string[],
  blogSlugs: readonly string[],
): RouteKind {
  if (relativePath === '' || relativePath === 'index.html') return 'home'
  if (relativePath === 'all-tools' || relativePath === 'all-tools/') return 'all-tools'
  if (relativePath === 'calendar' || relativePath === 'calendar/') return 'calendar'
  if (relativePath === 'blog' || relativePath === 'blog/') return 'blog-index'
  const blogPage = relativePath.match(/^blog\/page\/(\d+)\/?$/)?.[1]
  if (blogPage) {
    const page = Number(blogPage)
    if (Number.isSafeInteger(page) && page >= 2 && page <= getBlogPageCount(blogSlugs.length)) {
      return 'blog-index'
    }
    return 'not-found'
  }

  const toolSlug = relativePath.match(/^tools\/([^/]+)\/?$/)?.[1]
  if (toolSlug && toolIds.includes(toolSlug)) return 'tool'

  const informationSlug = relativePath.match(/^(faq|about|privacy|terms|contact|report-bug)\/?$/)?.[1]
  if (informationSlug && informationSlugs.includes(informationSlug)) return 'information'

  const blogSlug = relativePath.match(/^blog\/([^/]+)\/?$/)?.[1]
  if (blogSlug && blogSlugs.includes(blogSlug)) return 'blog-post'

  return 'not-found'
}
