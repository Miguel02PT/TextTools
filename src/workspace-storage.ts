import {
  BROWSER_NOTEPAD_STORAGE_KEY,
  parseBrowserNotes,
  parseTodoLists,
  serializeBrowserNotes,
  type BrowserNote,
  type TodoLists,
} from './tool-logic'
import {
  CALENDAR_EVENTS_STORAGE_KEY,
  parseCalendarEvents,
  serializeCalendarEvents,
  type CalendarEvent,
} from './calendar-logic'

export const DAILY_TODO_LIST_STORAGE_KEY = 'texttools-daily-todo-lists'
export const WORKSPACE_STORAGE_CHANGED_EVENT = 'texttools-workspace-storage-changed'
export const WORKSPACE_STORAGE_KEYS = [
  BROWSER_NOTEPAD_STORAGE_KEY,
  CALENDAR_EVENTS_STORAGE_KEY,
  DAILY_TODO_LIST_STORAGE_KEY,
] as const

export type WorkspaceSnapshot = {
  notes: BrowserNote[]
  calendarEvents: CalendarEvent[]
  todoLists: TodoLists
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

type WorkspaceStorageChangedDetail = {
  keys: string[]
}

const WORKSPACE_FORMAT = 'texttools-cloud-workspace'
const WORKSPACE_SCHEMA_VERSION = 1
export const MAX_WORKSPACE_BYTES = 800_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readWorkspaceSnapshot(storage: StorageLike): WorkspaceSnapshot {
  return {
    notes: parseBrowserNotes(storage.getItem(BROWSER_NOTEPAD_STORAGE_KEY) ?? ''),
    calendarEvents: parseCalendarEvents(storage.getItem(CALENDAR_EVENTS_STORAGE_KEY) ?? ''),
    todoLists: parseTodoLists(storage.getItem(DAILY_TODO_LIST_STORAGE_KEY) ?? '{}'),
  }
}

export function hasWorkspaceData(workspace: WorkspaceSnapshot): boolean {
  return workspace.notes.length > 0 ||
    workspace.calendarEvents.length > 0 ||
    Object.values(workspace.todoLists).some((items) => items.length > 0)
}

export function areWorkspaceSnapshotsEqual(
  left: WorkspaceSnapshot,
  right: WorkspaceSnapshot,
): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}

export function parseCloudWorkspaceDocument(value: unknown): {
  revision: number
  workspace: WorkspaceSnapshot
} {
  if (
    !isRecord(value) ||
    value.format !== WORKSPACE_FORMAT ||
    value.schemaVersion !== WORKSPACE_SCHEMA_VERSION ||
    typeof value.revision !== 'number' ||
    !Number.isSafeInteger(value.revision) ||
    value.revision < 1 ||
    !Array.isArray(value.notes) ||
    !Array.isArray(value.calendarEvents) ||
    !isRecord(value.todoLists)
  ) {
    throw new TypeError('The saved cloud workspace has an unsupported format.')
  }

  const notes = parseBrowserNotes(JSON.stringify({
    format: 'texttools-browser-notes',
    version: 1,
    notes: value.notes,
  }))
  const calendarEvents = parseCalendarEvents(JSON.stringify({
    format: 'texttools-calendar-events',
    version: 1,
    events: value.calendarEvents,
  }))
  const todoLists = parseTodoLists(JSON.stringify(value.todoLists))
  const workspace = { notes, calendarEvents, todoLists }

  if (new TextEncoder().encode(JSON.stringify(workspace)).byteLength > MAX_WORKSPACE_BYTES) {
    throw new RangeError('The cloud workspace exceeds the supported size limit.')
  }

  return { revision: value.revision, workspace }
}

export function createCloudWorkspaceDocument(
  workspace: WorkspaceSnapshot,
  revision: number,
) {
  if (!Number.isSafeInteger(revision) || revision < 1) {
    throw new RangeError('The cloud workspace revision is invalid.')
  }

  const document = {
    format: WORKSPACE_FORMAT,
    schemaVersion: WORKSPACE_SCHEMA_VERSION,
    revision,
    notes: workspace.notes,
    calendarEvents: workspace.calendarEvents,
    todoLists: workspace.todoLists,
  }

  if (new TextEncoder().encode(JSON.stringify(document)).byteLength > MAX_WORKSPACE_BYTES) {
    throw new RangeError('The cloud workspace exceeds the supported size limit.')
  }

  return document
}

export function notifyWorkspaceStorageChanged(keys: readonly string[]) {
  if (typeof window === 'undefined') return

  window.dispatchEvent(new window.CustomEvent<WorkspaceStorageChangedDetail>(
    WORKSPACE_STORAGE_CHANGED_EVENT,
    { detail: { keys: [...keys] } },
  ))
}

export function setWorkspaceStorageItem(key: string, value: string) {
  window.localStorage.setItem(key, value)
  notifyWorkspaceStorageChanged([key])
}

export function removeWorkspaceStorageItem(key: string) {
  window.localStorage.removeItem(key)
  notifyWorkspaceStorageChanged([key])
}

export function writeWorkspaceSnapshot(
  storage: StorageLike,
  workspace: WorkspaceSnapshot,
): void {
  const values = new Map<string, string | null>([
    [
      BROWSER_NOTEPAD_STORAGE_KEY,
      workspace.notes.length ? serializeBrowserNotes(workspace.notes) : null,
    ],
    [CALENDAR_EVENTS_STORAGE_KEY, serializeCalendarEvents(workspace.calendarEvents)],
    [DAILY_TODO_LIST_STORAGE_KEY, JSON.stringify(workspace.todoLists)],
  ])
  const previousValues = new Map<string, string | null>()
  for (const key of values.keys()) previousValues.set(key, storage.getItem(key))

  const updatedKeys: string[] = []
  try {
    for (const [key, value] of values) {
      if (value === null) storage.removeItem(key)
      else storage.setItem(key, value)
      updatedKeys.push(key)
    }
  } catch (error) {
    for (const key of updatedKeys.reverse()) {
      try {
        const previousValue = previousValues.get(key) ?? null
        if (previousValue === null) storage.removeItem(key)
        else storage.setItem(key, previousValue)
      } catch (rollbackError) {
        console.error('Unable to roll back a partial workspace restore.', rollbackError)
      }
    }
    throw error
  }

  notifyWorkspaceStorageChanged([...values.keys()])
}
