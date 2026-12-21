import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  areWorkspaceSnapshotsEqual,
  createCloudWorkspaceDocument,
  hasWorkspaceData,
  parseCloudWorkspaceDocument,
  readWorkspaceSnapshot,
  writeWorkspaceSnapshot,
  type WorkspaceSnapshot,
} from '../src/workspace-storage'

class MemoryStorage {
  private readonly values = new Map<string, string>()

  getItem(key: string) {
    return this.values.get(key) ?? null
  }

  setItem(key: string, value: string) {
    this.values.set(key, value)
  }

  removeItem(key: string) {
    this.values.delete(key)
  }
}

const emptyWorkspace: WorkspaceSnapshot = {
  notes: [],
  calendarEvents: [],
  todoLists: {},
}

test('workspace snapshots round-trip local notes, events, and tasks', () => {
  const storage = new MemoryStorage()
  const workspace: WorkspaceSnapshot = {
    notes: [{
      id: 'note-1',
      title: 'Travel notes',
      text: 'Bring the charger.',
      createdAt: '2026-12-20T12:00:00.000Z',
      updatedAt: '2026-12-20T12:30:00.000Z',
    }],
    calendarEvents: [{
      id: 'event-1',
      title: 'Project review',
      date: '2026-12-22',
      endDate: '2026-12-22',
      color: 'indigo',
      startTime: '10:00',
      endTime: '10:30',
      description: 'Review the launch plan.',
    }],
    todoLists: {
      '2026-12-22': [{ id: 'task-1', text: 'Prepare notes', completed: false }],
    },
  }

  writeWorkspaceSnapshot(storage, workspace)

  assert.deepEqual(readWorkspaceSnapshot(storage), workspace)
  assert.equal(hasWorkspaceData(workspace), true)
  assert.equal(areWorkspaceSnapshotsEqual(workspace, readWorkspaceSnapshot(storage)), true)
})

test('empty cloud workspace is represented as empty local data', () => {
  const storage = new MemoryStorage()

  writeWorkspaceSnapshot(storage, emptyWorkspace)

  assert.deepEqual(readWorkspaceSnapshot(storage), emptyWorkspace)
  assert.equal(hasWorkspaceData(emptyWorkspace), false)
})

test('cloud workspace documents are versioned and reject malformed stored data', () => {
  const document = createCloudWorkspaceDocument(emptyWorkspace, 3)
  assert.deepEqual(parseCloudWorkspaceDocument(document), {
    revision: 3,
    workspace: emptyWorkspace,
  })

  assert.throws(
    () => parseCloudWorkspaceDocument({ ...document, revision: 0 }),
    /unsupported format/,
  )
  assert.throws(
    () => parseCloudWorkspaceDocument({ ...document, todoLists: [] }),
    /unsupported format/,
  )
})

test('workspace replacement rolls back earlier keys when storage fails', () => {
  const storage = new MemoryStorage()
  const notesKey = 'texttools-browser-notepad'
  const calendarKey = 'texttools-calendar-events'
  storage.setItem(notesKey, 'previous notes')
  storage.setItem(calendarKey, 'previous events')

  const failingStorage = {
    getItem: (key: string) => storage.getItem(key),
    removeItem: (key: string) => storage.removeItem(key),
    setItem: (key: string, value: string) => {
      if (key === 'texttools-daily-todo-lists') throw new Error('Quota exceeded')
      storage.setItem(key, value)
    },
  }

  assert.throws(
    () => writeWorkspaceSnapshot(failingStorage, emptyWorkspace),
    /Quota exceeded/,
  )
  assert.equal(storage.getItem(notesKey), 'previous notes')
  assert.equal(storage.getItem(calendarKey), 'previous events')
})
