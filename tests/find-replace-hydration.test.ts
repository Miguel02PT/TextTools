import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createElement, StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { JSDOM } from 'jsdom'
import { createServer } from 'vite'

async function assertPreRenderedRouteHydrates(
  pathname: string,
  expectedContent?: RegExp,
  initialDarkMode = false,
  verifyNotepad = false,
  verifyEmptyNotepad = false,
  verifyToolMenu = false,
  verifyAllToolsPage = false,
  verifyCalendar = false,
  verifyContentCalendar = false,
  verifyReadingTime = false,
  verifyConsent?: 'accepted' | 'rejected' | 'new' | 'invalid',
  failedStorageRead?: 'notepad' | 'todo' | 'calendar',
  crossTabConflict?: { tool: 'notepad' | 'todo' | 'calendar'; notify: boolean },
) {
  const vite = await createServer({
    configFile: join(process.cwd(), 'vite.config.ts'),
    mode: 'production',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  const priorWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const priorDocument = Object.getOwnPropertyDescriptor(globalThis, 'document')
  const priorNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  const priorEvent = Object.getOwnPropertyDescriptor(globalThis, 'Event')
  const priorActFlag = Object.getOwnPropertyDescriptor(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
  const priorConsoleError = console.error
  let dom: JSDOM | undefined
  let root: ReturnType<typeof import('react-dom/client').hydrateRoot> | undefined
  let storageBeforeFailure: { key: string; value: string; read: (key: string) => string | null } | undefined
  const errors: string[] = []

  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.tsx')
    const { loadBlogPosts, loadLocalizedContent } = await vite.ssrLoadModule('/src/locale-data.ts')
    const localizedContent = await loadLocalizedContent(pathname, '/')
    const blogPosts = await loadBlogPosts(pathname, '/')
    Object.defineProperty(globalThis, 'window', {
      configurable: true,
      value: { location: { pathname } },
    })
    const html = renderToString(
      createElement(StrictMode, null, createElement(App, { localizedContent, blogPosts })),
    )
    if (expectedContent) assert.match(html, expectedContent)

    const styles = verifyConsent
      ? readFileSync(join(process.cwd(), 'src/index.css'), 'utf8')
        .match(/html\.analytics-consent-saved \[data-analytics-consent-prompt\] \{[^}]+\}/)?.[0]
      : ''
    if (verifyConsent) assert.ok(styles)
    dom = new JSDOM(`<style>${styles ?? ''}</style><div id="root" data-prerendered="true">${html}</div>`, {
      url: `https://texttoools.com${pathname}`,
      pretendToBeVisual: true,
      runScripts: 'outside-only',
    })
    if (initialDarkMode) dom.window.document.documentElement.classList.add('dark')
    if (verifyConsent !== 'new') {
      dom.window.localStorage.setItem('texttools-ga4-consent', verifyConsent ?? 'accepted')
    }
    if (verifyConsent) {
      const bootstrap = readFileSync(join(process.cwd(), 'index.html'), 'utf8')
        .match(/<script>([\s\S]*?)<\/script>/)?.[1]
      assert.ok(bootstrap)
      dom.window.eval(bootstrap)
      const prompt = dom.window.document.querySelector<HTMLElement>('[data-analytics-consent-prompt]')
      assert.ok(prompt)
      assert.equal(
        dom.window.getComputedStyle(prompt).display === 'none',
        verifyConsent === 'accepted' || verifyConsent === 'rejected',
        'only a saved valid choice hides the initial prompt before hydration',
      )
    }
    if (verifyNotepad && !verifyEmptyNotepad) {
      dom.window.localStorage.setItem('texttools-browser-notepad', 'Migrated draft')
    }
    if (verifyCalendar) {
      const today = new Date()
      const todayKey = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, '0'),
        String(today.getDate()).padStart(2, '0'),
      ].join('-')
      dom.window.localStorage.setItem(
        'texttools-daily-todo-lists',
        JSON.stringify({
          [todayKey]: [{ id: 'todo-1', text: 'Read the assignment brief', completed: false }],
        }),
      )
      dom.window.localStorage.setItem(
        'texttools-browser-notepad',
        JSON.stringify({
          format: 'texttools-browser-notes',
          version: 1,
          notes: [{
            id: 'calendar-note-1',
            title: 'Planning note',
            text: 'First line\nSecond line',
            createdAt: '2026-01-02T03:04:05.000Z',
            updatedAt: '2026-01-02T03:04:05.000Z',
          }],
        }),
      )
    }
    if (failedStorageRead) {
      const key = failedStorageRead === 'notepad' ? 'texttools-browser-notepad'
        : failedStorageRead === 'todo' ? 'texttools-daily-todo-lists'
          : 'texttools-calendar-events'
      const value = failedStorageRead === 'notepad'
        ? '{"format":"texttools-browser-notes","version":1,"notes":[]}'
        : failedStorageRead === 'todo'
          ? '{"2026-01-01":[{"id":"one","text":"Saved task","completed":false}]}'
          : '{"format":"texttools-calendar-events","version":1,"events":[]}'
      dom.window.localStorage.setItem(key, value)
      const storage = dom.window.localStorage
      const prototype = dom.window.Storage.prototype
      const originalGetItem = prototype.getItem
      storageBeforeFailure = { key, value, read: (itemKey) => originalGetItem.call(storage, itemKey) }
      Object.defineProperty(prototype, 'getItem', {
        configurable: true,
        writable: true,
        value(this: Storage, itemKey: string) {
          if (itemKey === key) throw new DOMException('Storage unavailable', 'SecurityError')
          return originalGetItem.call(this, itemKey)
        },
      })
    }
    Object.defineProperty(globalThis, 'window', { configurable: true, value: dom.window })
    Object.defineProperty(globalThis, 'document', { configurable: true, value: dom.window.document })
    Object.defineProperty(globalThis, 'navigator', { configurable: true, value: dom.window.navigator })
    Object.defineProperty(globalThis, 'Event', { configurable: true, value: dom.window.Event })
    Object.defineProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT', { configurable: true, value: true })
    console.error = (...args: unknown[]) => errors.push(args.map(String).join(' '))

    const [{ hydrateRoot }, { act }] = await Promise.all([
      import('react-dom/client'),
      import('react'),
    ])
    await act(async () => {
      root = hydrateRoot(
        dom!.window.document.getElementById('root')!,
        createElement(StrictMode, null, createElement(App, { localizedContent, blogPosts })),
      )
    })

    assert.equal(errors.some((message) => /hydration|#418|didn't match/i.test(message)), false, errors.join('\n'))
    if (failedStorageRead) {
      await act(async () => {
        await new Promise((resolve) => dom!.window.setTimeout(resolve, 30))
      })
      assert.ok(dom.window.document.querySelector('[role="alert"]'))
      const mainText = dom.window.document.querySelector('main')?.textContent ?? ''
      if (failedStorageRead === 'notepad') {
        assert.doesNotMatch(mainText, /No notes yet\. Create your first note\./)
        assert.match(mainText, /could not load or save your notes/i)
      } else if (failedStorageRead === 'todo') {
        assert.doesNotMatch(mainText, /No tasks for this day yet\./)
      } else {
        for (const viewName of ['Day', 'Week', 'Year']) {
          const button = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button')]
            .find((item) => item.textContent?.trim() === viewName)
          assert.ok(button)
          await act(async () => button.click())
          assert.doesNotMatch(dom.window.document.querySelector('main')?.textContent ?? '', /No events for this day yet\.|0 events/)
        }
      }
      assert.ok(storageBeforeFailure)
      assert.equal(storageBeforeFailure.read(storageBeforeFailure.key), storageBeforeFailure.value)
    }
    if (crossTabConflict) {
      await act(async () => {
        await new Promise((resolve) => dom!.window.setTimeout(resolve, 30))
      })
      const { tool, notify } = crossTabConflict
      const changeValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value')?.set?.call(element, value)
        element.dispatchEvent(new dom!.window.Event('input', { bubbles: true }))
      }
      let input: HTMLInputElement | HTMLTextAreaElement
      let submit: HTMLButtonElement | null = null
      let key: string
      let externalValue: string
      if (tool === 'notepad') {
        input = dom.window.document.querySelector<HTMLTextAreaElement>('#tool-input')!
        key = 'texttools-browser-notepad'
        externalValue = JSON.stringify({
          format: 'texttools-browser-notes',
          version: 1,
          notes: [{ id: 'external', title: 'Other tab', text: 'External note', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' }],
        })
        await act(async () => changeValue(input, 'Local draft'))
      } else if (tool === 'todo') {
        input = dom.window.document.querySelector<HTMLInputElement>('#todo-task-input')!
        submit = input.form!.querySelector<HTMLButtonElement>('button[type="submit"]')
        key = 'texttools-daily-todo-lists'
        externalValue = JSON.stringify({ '2026-01-01': [{ id: 'external', text: 'External task', completed: false }] })
        await act(async () => changeValue(input, 'Local draft'))
      } else {
        const create = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button')]
          .find((button) => button.textContent?.trim() === 'New event')
        assert.ok(create)
        await act(async () => create.click())
        const dialog = dom.window.document.querySelector<HTMLElement>('[role="dialog"]')
        assert.ok(dialog)
        input = dialog.querySelector<HTMLInputElement>('input[required]:not([type])')!
        submit = dialog.querySelector<HTMLButtonElement>('button[type="submit"]')
        key = 'texttools-calendar-events'
        externalValue = JSON.stringify({
          format: 'texttools-calendar-events',
          version: 1,
          events: [{ id: 'external', title: 'External event', date: '2026-01-01', endDate: '2026-01-01', color: 'indigo', startTime: '09:00', endTime: '10:00', description: '' }],
        })
        await act(async () => changeValue(input, 'Local draft'))
      }
      assert.ok(input)
      dom.window.localStorage.setItem(key, externalValue)
      if (notify) {
        await act(async () => dom!.window.dispatchEvent(new dom!.window.StorageEvent('storage', {
          key, newValue: externalValue,
        })))
      }
      if (tool === 'notepad') {
        await act(async () => changeValue(input, 'Local draft edited'))
      } else {
        assert.ok(submit)
        if (notify) assert.equal(submit.disabled, true)
        else await act(async () => submit!.click())
      }
      assert.equal(dom.window.localStorage.getItem(key), externalValue)
      assert.match(dom.window.document.querySelector('[role="alert"]')?.textContent ?? '', /changed in another tab/i)
      if (tool === 'todo' && !notify) {
        assert.match(dom.window.document.querySelector('main')?.textContent ?? '', /Local draft/)
      } else {
        assert.match(input.value, /Local draft/)
      }
    }
    if (verifyConsent) {
      const saved = verifyConsent === 'accepted' || verifyConsent === 'rejected'
      assert.equal(dom.window.document.documentElement.classList.contains('analytics-consent-saved'), false)
      assert.equal(dom.window.document.querySelector('[data-analytics-consent-prompt]') === null, saved)
      if (saved) {
        const settings = [...dom.window.document.querySelectorAll('button')]
          .find((button) => button.textContent?.trim() === 'Privacy settings')
        assert.ok(settings)
        await act(async () => settings.click())
        const prompt = dom.window.document.querySelector<HTMLElement>('[aria-labelledby="analytics-consent-title"]')
        assert.ok(prompt)
        assert.notEqual(dom.window.getComputedStyle(prompt).display, 'none')
        const newChoice = verifyConsent === 'accepted' ? 'Reject Google Analytics' : 'Accept Google Analytics'
        const choice = [...prompt.querySelectorAll('button')]
          .find((button) => button.textContent?.trim() === newChoice)
        assert.ok(choice)
        await act(async () => choice.click())
        assert.equal(
          dom.window.localStorage.getItem('texttools-ga4-consent'),
          verifyConsent === 'accepted' ? 'rejected' : 'accepted',
        )
        dom.window.localStorage.removeItem('texttools-ga4-consent')
        await act(async () => dom!.window.dispatchEvent(new dom!.window.StorageEvent('storage', {
          key: 'texttools-ga4-consent',
          newValue: null,
        })))
        const resetPrompt = dom.window.document.querySelector<HTMLElement>('[data-analytics-consent-prompt]')
        assert.ok(resetPrompt)
        assert.notEqual(dom.window.getComputedStyle(resetPrompt).display, 'none')
      }
    }
    if (verifyToolMenu) {
      const nav = dom.window.document.querySelector('nav[aria-label="Main navigation"]')
      assert.ok(nav)
      const allToolsButton = [...nav.querySelectorAll('button')].find(
        (button) => button.textContent?.trim().startsWith('All tools'),
      )
      assert.ok(allToolsButton)
      await act(async () => allToolsButton.click())
      assert.ok(dom.window.document.querySelector('#all-tools-menu'))
      await act(async () => {
        nav.dispatchEvent(
          new dom!.window.MouseEvent('mouseout', {
            bubbles: true,
            relatedTarget: dom!.window.document.body,
          }),
        )
      })
      const menu = dom.window.document.querySelector<HTMLDivElement>('#all-tools-menu')
      assert.ok(menu)
      menu.getBoundingClientRect = () => new dom!.window.DOMRect(100, 100, 400, 300)
      await act(async () => {
        dom!.window.document.dispatchEvent(
          new dom!.window.MouseEvent('pointermove', {
            bubbles: true,
            clientX: 40,
            clientY: 200,
          }),
        )
      })
      assert.ok(dom.window.document.querySelector('#all-tools-menu'))
      await act(async () => {
        dom!.window.document.dispatchEvent(
          new dom!.window.MouseEvent('pointermove', {
            bubbles: true,
            clientX: 29,
            clientY: 200,
          }),
        )
      })
      assert.equal(dom.window.document.querySelector('#all-tools-menu'), null)

      const triggers = nav.querySelectorAll<HTMLButtonElement>('button[aria-controls="all-tools-menu"]')
      assert.equal(triggers.length, 2)
      for (const trigger of triggers) {
        trigger.focus()
        await act(async () => trigger.click())
        const panel = dom.window.document.querySelector<HTMLDivElement>('#all-tools-menu')
        const firstLink = panel?.querySelector<HTMLAnchorElement>('a[href]')
        assert.ok(panel)
        assert.ok(firstLink)
        const tab = new dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
        await act(async () => trigger.dispatchEvent(tab))
        assert.equal(tab.defaultPrevented, true)
        assert.equal(dom.window.document.activeElement, firstLink)

        panel.getBoundingClientRect = () => new dom!.window.DOMRect(100, 100, 400, 300)
        await act(async () => dom!.window.document.dispatchEvent(
          new dom!.window.MouseEvent('pointermove', { bubbles: true, clientX: 0, clientY: 0 }),
        ))
        assert.ok(dom.window.document.querySelector('#all-tools-menu'))

        const shiftTab = new dom.window.KeyboardEvent('keydown', {
          key: 'Tab', shiftKey: true, bubbles: true, cancelable: true,
        })
        await act(async () => firstLink.dispatchEvent(shiftTab))
        assert.equal(shiftTab.defaultPrevented, true)
        assert.equal(dom.window.document.activeElement, trigger)

        await act(async () => trigger.dispatchEvent(
          new dom!.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
        ))
        await act(async () => firstLink.dispatchEvent(
          new dom!.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        ))
        assert.equal(dom.window.document.querySelector('#all-tools-menu'), null)
        assert.equal(dom.window.document.activeElement, trigger)

        await act(async () => trigger.click())
        const close = dom.window.document.querySelector<HTMLButtonElement>('#all-tools-menu button[aria-label]')
        assert.ok(close)
        close.focus()
        await act(async () => close.click())
        assert.equal(dom.window.document.activeElement, trigger)
      }

      await act(async () => allToolsButton.click())
      const search = dom.window.document.querySelector<HTMLInputElement>('#search-tools input')
      assert.ok(search)
      search.focus()
      await act(async () => search.dispatchEvent(
        new dom!.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      ))
      assert.equal(dom.window.document.querySelector('#all-tools-menu'), null)
      assert.equal(dom.window.document.activeElement, search)
    }
    if (verifyAllToolsPage) {
      assert.equal(
        dom.window.document.querySelector('main h1')?.textContent,
        'All tools',
      )
      assert.ok(dom.window.document.querySelectorAll('main a[href^="/tools/"]').length >= 14)
    }
    if (verifyReadingTime) {
      const speedGroup = dom.window.document.querySelector(
        '[aria-label="Quick reading speed choices"]',
      )
      const fastButton = [...(speedGroup?.querySelectorAll('button') ?? [])].find(
        (button) => button.textContent?.includes('Fast'),
      )
      const slider = dom.window.document.querySelector<HTMLInputElement>(
        'input[aria-label="Reading speed in words per minute"]',
      )
      const editor = dom.window.document.querySelector<HTMLTextAreaElement>('#tool-input')
      assert.ok(speedGroup)
      assert.ok(fastButton)
      assert.ok(slider)
      assert.ok(editor)

      const setter = Object.getOwnPropertyDescriptor(
        Object.getPrototypeOf(editor),
        'value',
      )?.set
      setter?.call(editor, Array.from({ length: 500 }, () => 'word').join(' '))
      await act(async () => editor.dispatchEvent(new dom!.window.Event('input', { bubbles: true })))
      assert.equal(
        dom.window.document.querySelector('main p[aria-atomic="true"]')?.textContent?.trim(),
        '2 min 30 sec',
      )

      await act(async () => fastButton.click())
      assert.equal(slider.value, '300')
      assert.equal(fastButton.getAttribute('aria-pressed'), 'true')
      assert.equal(
        dom.window.document.querySelector('main p[aria-atomic="true"]')?.textContent?.trim(),
        '1 min 40 sec',
      )
    }
    if (verifyCalendar) {
      await act(async () => {
        await new Promise((resolve) => dom!.window.setTimeout(resolve, 20))
      })
      const notesPanel = dom.window.document.querySelector('aside[aria-labelledby="calendar-notes-heading"]')
      assert.ok(notesPanel)
      const noteButton = [...notesPanel.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent?.trim() === 'Planning note')
      assert.ok(noteButton)
      assert.doesNotMatch(notesPanel.textContent ?? '', /First line/)
      await act(async () => noteButton.click())
      assert.equal(noteButton.getAttribute('aria-pressed'), 'true')
      assert.equal(
        notesPanel.querySelector('[aria-label="Note content"]')?.textContent,
        'First line\nSecond line',
      )
      const currentDate = new Date()
      const currentDateKey = [
        currentDate.getFullYear(),
        String(currentDate.getMonth() + 1).padStart(2, '0'),
        String(currentDate.getDate()).padStart(2, '0'),
      ].join('-')
      const currentDateLabel = new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(currentDate)
      const currentDateButton = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button[aria-current="date"]')]
        .find((button) => button.getAttribute('aria-label') === currentDateLabel)
      assert.ok(currentDateButton)
      assert.equal(currentDateButton.getAttribute('aria-pressed'), 'true')
      assert.ok(dom.window.document.querySelector('[role="group"][aria-label="Calendar view"]'))
      const nextDate = new Date(currentDate)
      nextDate.setDate(nextDate.getDate() + 1)
      const nextDateLabel = new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(nextDate)
      const nextDateButton = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button[aria-label]')]
        .find((button) => button.getAttribute('aria-label') === nextDateLabel)
      assert.ok(nextDateButton)
      await act(async () => nextDateButton.click())
      assert.equal(nextDateButton.getAttribute('aria-pressed'), 'true')
      assert.equal(currentDateButton.getAttribute('aria-pressed'), 'false')
      assert.equal(nextDateButton.tabIndex, 0)
      assert.equal(currentDateButton.tabIndex, -1)
      assert.equal(nextDateButton.nextElementSibling?.getAttribute('tabindex'), '0')
      assert.equal(currentDateButton.nextElementSibling?.getAttribute('tabindex'), '-1')
      nextDateButton.focus()
      await act(async () => nextDateButton.dispatchEvent(
        new dom!.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
      ))
      const followingWeek = new Date(nextDate)
      followingWeek.setDate(followingWeek.getDate() + 7)
      const findDateButton = (date: Date) => [...dom!.window.document.querySelectorAll<HTMLButtonElement>('button[aria-label]')]
        .find((button) => button.getAttribute('aria-label') === new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(date))
      const followingWeekButton = findDateButton(followingWeek)
      assert.ok(followingWeekButton)
      assert.equal(dom.window.document.activeElement, followingWeekButton)
      assert.equal(followingWeekButton.getAttribute('aria-pressed'), 'true')
      assert.equal(followingWeekButton.nextElementSibling?.getAttribute('tabindex'), '0')
      const lastDay = new Date(followingWeek.getFullYear(), followingWeek.getMonth() + 1, 0)
      const lastDayButton = findDateButton(lastDay)
      assert.ok(lastDayButton)
      await act(async () => lastDayButton.click())
      lastDayButton.focus()
      await act(async () => lastDayButton.dispatchEvent(
        new dom!.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      ))
      const nextMonth = new Date(lastDay)
      nextMonth.setDate(nextMonth.getDate() + 1)
      const nextMonthButton = findDateButton(nextMonth)
      assert.ok(nextMonthButton)
      assert.equal(dom.window.document.activeElement, nextMonthButton)
      assert.equal(nextMonthButton.getAttribute('aria-pressed'), 'true')
      const todayButton = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button')]
        .find((button) => button.textContent?.trim() === 'Today')
      assert.ok(todayButton)
      await act(async () => todayButton.click())
      const restoredNextDateButton = findDateButton(nextDate)
      assert.ok(restoredNextDateButton)
      await act(async () => restoredNextDateButton.click())
      assert.equal(dom.window.document.querySelector('main h1')?.textContent, 'Calendar')
      assert.match(dom.window.document.querySelector('main')?.textContent ?? '', /Read the assignment brief/)
      await act(async () => {
        dom!.window.dispatchEvent(new dom!.window.StorageEvent('storage', {
          key: 'texttools-daily-todo-lists',
          newValue: JSON.stringify({
            [currentDateKey]: [{ id: 'todo-2', text: 'Updated task from another tab', completed: true }],
          }),
        }))
      })
      assert.match(dom.window.document.querySelector('main')?.textContent ?? '', /Updated task from another tab/)
      const updatedNotes = JSON.stringify({
        format: 'texttools-browser-notes',
        version: 1,
        notes: [{
          id: 'calendar-note-1',
          title: 'Updated planning note',
          text: 'Updated contents',
          createdAt: '2026-01-02T03:04:05.000Z',
          updatedAt: '2026-01-03T03:04:05.000Z',
        }],
      })
      dom.window.localStorage.setItem('texttools-browser-notepad', updatedNotes)
      await act(async () => {
        dom!.window.dispatchEvent(new dom!.window.StorageEvent('storage', {
          key: 'texttools-browser-notepad',
          newValue: updatedNotes,
        }))
      })
      assert.match(notesPanel.textContent ?? '', /Updated planning note/)
      assert.equal(
        notesPanel.querySelector('[aria-label="Note content"]')?.textContent,
        'Updated contents',
      )
      const createButton = [...dom.window.document.querySelectorAll('button')].find(
        (button) => button.textContent?.includes('New event'),
      )
      assert.ok(createButton)
      createButton.focus()
      await act(async () => createButton.click())
      let dialog = dom.window.document.querySelector('[role="dialog"]')
      assert.ok(dialog)
      const closeButton = dialog.querySelector<HTMLButtonElement>('button[aria-label="Close"]')
      const saveButton = [...dialog.querySelectorAll('button')].find(
        (button) => button.textContent?.includes('Save event'),
      )
      assert.ok(closeButton)
      assert.ok(saveButton)
      closeButton.focus()
      const backwardsTab = new dom.window.KeyboardEvent('keydown', {
        key: 'Tab', shiftKey: true, bubbles: true, cancelable: true,
      })
      await act(async () => closeButton.dispatchEvent(backwardsTab))
      assert.equal(backwardsTab.defaultPrevented, true)
      assert.equal(dom.window.document.activeElement, saveButton)
      const forwardsTab = new dom.window.KeyboardEvent('keydown', {
        key: 'Tab', bubbles: true, cancelable: true,
      })
      await act(async () => saveButton.dispatchEvent(forwardsTab))
      assert.equal(forwardsTab.defaultPrevented, true)
      assert.equal(dom.window.document.activeElement, closeButton)
      createButton.focus()
      assert.ok(dialog.contains(dom.window.document.activeElement))
      await act(async () => dom!.window.document.activeElement?.dispatchEvent(
        new dom!.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
      ))
      assert.equal(dom.window.document.querySelector('[role="dialog"]'), null)
      assert.equal(dom.window.document.activeElement, createButton)
      await act(async () => createButton.click())
      dialog = dom.window.document.querySelector('[role="dialog"]')
      assert.ok(dialog)
      const changeValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
        const setter = Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(element),
          'value',
        )?.set
        setter?.call(element, value)
        element.dispatchEvent(new dom!.window.Event('input', { bubbles: true }))
      }
      const titleInput = dialog.querySelector<HTMLInputElement>('input:not([type="date"]):not([type="time"])')
      const dateInputs = dialog.querySelectorAll<HTMLInputElement>('input[type="date"]')
      const dateInput = dateInputs[0]
      const endDateInput = dateInputs[1]
      assert.ok(titleInput)
      assert.ok(dateInput)
      assert.ok(endDateInput)
      const roseColorButton = dialog.querySelector<HTMLButtonElement>('button[aria-label="Event color: Rose"]')
      assert.ok(roseColorButton)
      await act(async () => roseColorButton.click())
      const eventDate = dateInput.value
      const eventEndDate = new Date(`${eventDate}T00:00:00`)
      eventEndDate.setDate(eventEndDate.getDate() + 2)
      const eventEndDateKey = [
        eventEndDate.getFullYear(),
        String(eventEndDate.getMonth() + 1).padStart(2, '0'),
        String(eventEndDate.getDate()).padStart(2, '0'),
      ].join('-')
      await act(async () => changeValue(titleInput, 'Test calendar event'))
      await act(async () => changeValue(endDateInput, eventEndDateKey))
      const submit = [...dialog.querySelectorAll('button')].find(
        (button) => button.textContent?.includes('Save event'),
      )
      assert.ok(submit)
      const endTimeInput = dialog.querySelectorAll<HTMLInputElement>('input[type="time"]')[1]
      assert.ok(endTimeInput)
      await act(async () => changeValue(endTimeInput, '08:00'))
      await act(async () => submit.click())
      const validationError = dialog.querySelector<HTMLElement>('#calendar-validation-error')
      assert.ok(validationError)
      assert.match(validationError.textContent ?? '', /end time must be later/i)
      assert.equal(dom.window.document.activeElement, validationError)
      assert.equal(endTimeInput.getAttribute('aria-invalid'), 'true')
      assert.equal(endTimeInput.getAttribute('aria-describedby'), 'calendar-validation-error')
      submit.focus()
      await act(async () => submit.click())
      assert.equal(dom.window.document.activeElement, validationError)
      await act(async () => changeValue(endTimeInput, '10:00'))
      assert.equal(dialog.querySelector('#calendar-validation-error'), null)
      assert.equal(endTimeInput.hasAttribute('aria-invalid'), false)
      await act(async () => submit.click())
      const saved = JSON.parse(dom.window.localStorage.getItem('texttools-calendar-events') ?? '{}')
      assert.equal(saved.format, 'texttools-calendar-events')
      assert.equal(saved.events.length, 1)
      assert.equal(saved.events[0].title, 'Test calendar event')
      assert.equal(saved.events[0].date, eventDate)
      assert.equal(saved.events[0].endDate, eventEndDateKey)
      assert.equal(saved.events[0].color, 'rose')
      const endDateButton = [...dom.window.document.querySelectorAll<HTMLButtonElement>('button[aria-label]')]
        .find((button) => button.getAttribute('aria-label') === new Intl.DateTimeFormat('en', { dateStyle: 'full' }).format(eventEndDate))
      assert.ok(endDateButton)
      assert.match(endDateButton.parentElement?.parentElement?.textContent ?? '', /Test calendar event/)
      assert.equal(dom.window.document.querySelector('[role="dialog"]'), null)

      const savedBeforeFailure = dom.window.localStorage.getItem('texttools-calendar-events')
      await act(async () => createButton.click())
      const retryDialog = dom.window.document.querySelector('[role="dialog"]')
      assert.ok(retryDialog)
      const retryTitle = retryDialog.querySelector<HTMLInputElement>('input:not([type="date"]):not([type="time"])')
      const retrySubmit = [...retryDialog.querySelectorAll('button')].find(
        (button) => button.textContent?.includes('Save event'),
      )
      assert.ok(retryTitle)
      assert.ok(retrySubmit)
      await act(async () => changeValue(retryTitle, 'Unsaved event'))
      const storagePrototype = dom.window.Storage.prototype
      const originalSetItem = Object.getOwnPropertyDescriptor(storagePrototype, 'setItem')
      assert.ok(originalSetItem)
      Object.defineProperty(storagePrototype, 'setItem', {
        ...originalSetItem,
        value() {
          throw new dom!.window.DOMException('Quota exceeded', 'QuotaExceededError')
        },
      })
      try {
        await act(async () => retrySubmit.click())
        const alert = retryDialog.querySelector('[role="alert"]')
        assert.ok(alert)
        assert.match(alert.textContent ?? '', /changes were not saved/i)
        assert.equal(dom.window.document.activeElement, alert)
        assert.equal(retryTitle.value, 'Unsaved event')
        assert.equal(dom.window.localStorage.getItem('texttools-calendar-events'), savedBeforeFailure)
      } finally {
        Object.defineProperty(storagePrototype, 'setItem', originalSetItem)
      }
      await act(async () => retrySubmit.click())
      assert.equal(dom.window.document.querySelector('[role="dialog"]'), null)
      const retried = JSON.parse(dom.window.localStorage.getItem('texttools-calendar-events') ?? '{}')
      assert.equal(retried.events.length, 2)
      assert.equal(retried.events[1].title, 'Unsaved event')
    }
    if (verifyContentCalendar) {
      assert.equal(
        dom.window.document.querySelector('main h1')?.textContent,
        'How to Create a Content Calendar: A Simple Step-by-Step Template | TextToools',
      )
      const mainLinks = [...dom.window.document.querySelectorAll('main a[href]')]
      assert.ok(mainLinks.some((link) => link.getAttribute('href')?.includes('/tools/daily-todo-list/')))
      assert.ok(mainLinks.some((link) => link.getAttribute('href')?.endsWith('/calendar/')))
      assert.ok(dom.window.document.querySelector('main img[alt*="four-week content calendar"]'))
    }
    if (verifyEmptyNotepad) {
      await act(async () => {
        await new Promise((resolve) => dom!.window.setTimeout(resolve, 30))
      })
      const emptyTitle = dom.window.document.querySelector<HTMLInputElement>('#notepad-title')
      const emptyEditor = dom.window.document.querySelector<HTMLTextAreaElement>('#tool-input')
      assert.ok(emptyTitle)
      assert.ok(emptyEditor)
      assert.equal(
        dom.window.document.querySelector('button[aria-label^="Open note:"]'),
        null,
      )
      const changeValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
        const setter = Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(element),
          'value',
        )?.set
        setter?.call(element, value)
        element.dispatchEvent(new dom!.window.Event('input', { bubbles: true }))
      }
      await act(async () => changeValue(emptyTitle, 'My first note'))
      await act(async () => changeValue(emptyEditor, 'The first note body'))
      const firstNoteStorage = JSON.parse(
        dom.window.localStorage.getItem('texttools-browser-notepad') ?? '{}',
      )
      assert.equal(firstNoteStorage.notes.length, 1)
      assert.equal(firstNoteStorage.notes[0].title, 'My first note')
      assert.equal(firstNoteStorage.notes[0].text, 'The first note body')
    }
    if (verifyNotepad) {
      await act(async () => {
        await new Promise((resolve) => dom!.window.setTimeout(resolve, 30))
      })
      const openButton = dom.window.document.querySelector<HTMLButtonElement>(
        'button[aria-label="Open note: Untitled note"]',
      )
      const defaultEditor = dom.window.document.querySelector<HTMLTextAreaElement>('#tool-input')
      const defaultTitle = dom.window.document.querySelector<HTMLInputElement>('#notepad-title')
      assert.ok(openButton)
      assert.ok(defaultEditor)
      assert.ok(defaultTitle)
      assert.ok(defaultTitle.classList.contains('notepad-title'))
      assert.equal(defaultEditor.value, '')
      const changeValue = (element: HTMLInputElement | HTMLTextAreaElement, value: string) => {
        const setter = Object.getOwnPropertyDescriptor(
          Object.getPrototypeOf(element),
          'value',
        )?.set
        setter?.call(element, value)
        element.dispatchEvent(new dom!.window.Event('input', { bubbles: true }))
      }
      defaultTitle.focus()
      changeValue(defaultTitle, 'Created with Enter')
      const enterEvent = new dom.window.KeyboardEvent('keydown', {
        key: 'Enter',
        bubbles: true,
        cancelable: true,
      })
      await act(async () => defaultTitle.dispatchEvent(enterEvent))
      assert.equal(enterEvent.defaultPrevented, true)
      const createdWithEnter = JSON.parse(
        dom.window.localStorage.getItem('texttools-browser-notepad') ?? '{}',
      )
      assert.ok(
        createdWithEnter.notes.some(
          (note: { title: string; text: string }) =>
            note.title === 'Created with Enter' && note.text === '',
        ),
      )
      await act(async () => changeValue(defaultTitle, 'Quick draft'))
      await act(async () => changeValue(defaultEditor, 'Written in the default editor'))
      const savedFromDefaultEditor = JSON.parse(
        dom.window.localStorage.getItem('texttools-browser-notepad') ?? '{}',
      )
      assert.ok(
        savedFromDefaultEditor.notes.some(
          (note: { title: string; text: string }) =>
            note.title === 'Quick draft' && note.text === 'Written in the default editor',
        ),
      )

      await act(async () => openButton.click())
      await act(async () => {
        await new Promise((resolve) => dom!.window.requestAnimationFrame(resolve))
      })
      const titleInput = dom.window.document.querySelector<HTMLInputElement>('#notepad-title')
      const noteInput = dom.window.document.querySelector<HTMLTextAreaElement>('#tool-input')
      const activeNoteCard = dom.window.document.querySelector<HTMLButtonElement>(
        'button[aria-label="Open note: Untitled note"]',
      )
      assert.ok(titleInput)
      assert.ok(noteInput)
      assert.ok(activeNoteCard)
      assert.equal(dom.window.document.activeElement, noteInput)
      assert.equal(activeNoteCard.getAttribute('aria-pressed'), 'true')
      assert.ok(activeNoteCard.classList.contains('notepad-note-selected'))
      await act(async () => {
        changeValue(titleInput, 'Meeting')
        changeValue(noteInput, 'Agenda\nActions')
      })

      const saved = JSON.parse(dom.window.localStorage.getItem('texttools-browser-notepad') ?? '{}')
      assert.ok(
        saved.notes.some(
          (note: { title: string; text: string }) =>
            note.title === 'Meeting' && note.text === 'Agenda\nActions',
        ),
      )
      assert.ok(
        dom.window.document.querySelector('button[aria-label="Open note: Meeting"]'),
      )
      const createButton = [...dom.window.document.querySelectorAll('button')].find(
        (button) => button.textContent?.includes('New note'),
      )
      assert.ok(createButton)
      await act(async () => createButton.click())
      await act(async () => {
        await new Promise((resolve) => dom!.window.requestAnimationFrame(resolve))
      })
      const savedWithNewNote = JSON.parse(
        dom.window.localStorage.getItem('texttools-browser-notepad') ?? '{}',
      )
      assert.equal(savedWithNewNote.notes.length, 3)
      assert.ok(dom.window.document.querySelector('#tool-input'))
      assert.equal(dom.window.document.activeElement?.id, 'tool-input')
    }
    if (pathname === '/blog/how-to-write-a-meeting-recap-email/') {
      let copied = ''
      let failCopy = false
      Object.defineProperty(dom.window.navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (value: string) => {
          if (failCopy) throw new Error('Clipboard unavailable')
          copied = value
        } },
      })
      const button = [...dom.window.document.querySelectorAll('button')]
        .find((item) => item.textContent?.trim() === 'Copy recap email template')
      assert.ok(button)
      button.focus()
      await act(async () => button.click())
      assert.equal(copied, readFileSync(join(process.cwd(), 'public/downloads/meeting-recap-email-template.txt'), 'utf8'))
      assert.equal(dom.window.document.activeElement, button)
      assert.ok([...dom.window.document.querySelectorAll('[role="status"]')]
        .some((item) => item.textContent?.trim() === 'Template copied to clipboard.'))
      failCopy = true
      await act(async () => button.click())
      assert.match(dom.window.document.querySelector('[role="alert"]')?.textContent ?? '', /Could not copy/)
    }
    if (pathname === '/blog/project-communication-plan-template/') {
      let copied = ''
      let failCopy = false
      Object.defineProperty(dom.window.navigator, 'clipboard', {
        configurable: true,
        value: { writeText: async (value: string) => {
          if (failCopy) throw new Error('Clipboard unavailable')
          copied = value
        } },
      })
      const button = [...dom.window.document.querySelectorAll('button')]
        .find((item) => item.textContent?.trim() === 'Copy communication plan template')
      assert.ok(button)
      await act(async () => button.click())
      assert.equal(
        copied,
        readFileSync(join(process.cwd(), 'public/downloads/project-communication-plan-template.txt'), 'utf8'),
      )
      assert.ok([...dom.window.document.querySelectorAll('[role="status"]')]
        .some((item) => item.textContent?.trim() === 'Template copied to clipboard.'))
      failCopy = true
      await act(async () => button.click())
      assert.match(dom.window.document.querySelector('[role="alert"]')?.textContent ?? '', /Could not copy/)
    }
    if (pathname === '/tools/json-formatter/') {
      const input = dom.window.document.querySelector<HTMLTextAreaElement>('#tool-input')
      assert.ok(input)
      const setValue = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')?.set
      assert.ok(setValue)
      await act(async () => {
        setValue.call(input, '{')
        input.dispatchEvent(new dom!.window.Event('input', { bubbles: true }))
      })
      assert.equal(input.getAttribute('aria-invalid'), 'true')
      assert.equal(input.getAttribute('aria-describedby'), 'json-format-error')
      assert.equal(dom.window.document.getElementById('json-format-error')?.getAttribute('role'), 'alert')
      await act(async () => {
        setValue.call(input, '{}')
        input.dispatchEvent(new dom!.window.Event('input', { bubbles: true }))
      })
      assert.equal(input.hasAttribute('aria-invalid'), false)
      assert.equal(input.hasAttribute('aria-describedby'), false)
    }
    if (initialDarkMode) {
      assert.equal(
        dom.window.document.querySelector('[aria-label="Switch to light mode"]') !== null,
        true,
      )
    }
  } finally {
    console.error = priorConsoleError
    if (root) {
      const { act } = await import('react')
      await act(async () => root?.unmount())
    }
    dom?.window.close()
    for (const [key, descriptor] of [
      ['window', priorWindow],
      ['document', priorDocument],
      ['navigator', priorNavigator],
      ['Event', priorEvent],
      ['IS_REACT_ACT_ENVIRONMENT', priorActFlag],
    ] as const) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
    await vite.close()
  }
}

test('consent prompt stays hidden for saved choices before hydration and remains editable', async () => {
  for (const consent of ['accepted', 'rejected', 'new', 'invalid'] as const) {
    await assertPreRenderedRouteHydrates('/', undefined, false, false, false, false, false, false, false, false, consent)
  }
})

test('pre-rendered find-replace route hydrates without React mismatch', async () => {
  await assertPreRenderedRouteHydrates('/tools/find-replace/')
})

test('pre-rendered text-diff route hydrates without React mismatch', async () => {
  await assertPreRenderedRouteHydrates('/tools/text-diff/')
})

test('pre-rendered JSON formatter route hydrates without React mismatch', async () => {
  await assertPreRenderedRouteHydrates(
    '/tools/json-formatter/',
    /Free JSON formatter and validator/,
  )
})

test('reading-time page hydrates, exposes quick speed controls, and recalculates the result', async () => {
  await assertPreRenderedRouteHydrates(
    '/tools/reading-time/',
    /Quick reading speed choices/,
    false,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
  )
})

test('English workplace writing pages link their free templates and related guides', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-meeting-minutes/',
    /meeting-minutes-workflow\.webm[\s\S]*meeting-minutes-template\.docx[\s\S]*how-to-write-a-meeting-agenda/,
  )
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-a-meeting-agenda/',
    /meeting-agenda-template\.pdf[\s\S]*how-to-write-project-status-report/,
  )
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-project-status-report/',
    /project-status-report-template\.docx[\s\S]*how-to-write-meeting-minutes/,
  )
  await assertPreRenderedRouteHydrates(
    '/blog/project-decision-log-template/',
    /project-decision-log-template\.csv[\s\S]*how-to-write-meeting-minutes/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/project-decision-log-template/', /404/)
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-project-handover-document/',
    /project-handover-template\.docx[\s\S]*how-to-write-project-status-report/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/how-to-write-project-handover-document/', /404/)
  await assertPreRenderedRouteHydrates(
    '/blog/project-risk-register-template/',
    /project-risk-register-template\.csv[\s\S]*how-to-write-project-status-report/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/project-risk-register-template/', /404/)
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-meeting-action-items/',
    /how-to-write-meeting-minutes[\s\S]*tools\/daily-todo-list/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/how-to-write-meeting-action-items/', /404/)
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-a-meeting-recap-email/',
    /meeting-recap-email-template\.txt[\s\S]*how-to-write-meeting-minutes[\s\S]*tools\/word-counter[\s\S]*tools\/browser-notepad/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/how-to-write-a-meeting-recap-email/', /404/)
  await assertPreRenderedRouteHydrates(
    '/blog/project-kickoff-meeting-template/',
    /Copyable project kickoff meeting template[\s\S]*how-to-write-a-meeting-agenda[\s\S]*tools\/browser-notepad[\s\S]*tools\/daily-todo-list/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/project-kickoff-meeting-template/', /404/)
  await assertPreRenderedRouteHydrates(
    '/blog/project-communication-plan-template/',
    /Copy communication plan template[\s\S]*project-communication-plan-template\.txt[\s\S]*project-kickoff-meeting-template[\s\S]*tools\/browser-notepad/,
  )
  await assertPreRenderedRouteHydrates('/fr/blog/project-communication-plan-template/', /404/)
  await assertPreRenderedRouteHydrates(
    '/tools/keyword-density/',
    /Read the keyword density guide/,
  )
})

test('article recommendations point to relevant tools in every locale', async () => {
  const vite = await createServer({
    configFile: join(process.cwd(), 'vite.config.ts'),
    mode: 'production',
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
  })
  const priorWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')

  try {
    const { default: App } = await vite.ssrLoadModule('/src/App.tsx')
    const { loadBlogPosts, loadLocalizedContent } = await vite.ssrLoadModule('/src/locale-data.ts')
    const articles = [
      ['youtube-description-character-limit', 'character-counter'],
      ['instagram-caption-character-limit', 'character-counter'],
      ['how-to-count-characters-in-excel', 'character-counter'],
      ['how-to-compare-document-versions', 'text-diff'],
      ['keyword-density-guide', 'keyword-density'],
    ]

    for (const prefix of ['', '/es', '/fr', '/pt-br', '/zh-cn']) {
      for (const [slug, tool] of articles) {
        const pathname = `${prefix}/blog/${slug}/`
        const localizedContent = await loadLocalizedContent(pathname, '/')
        const blogPosts = await loadBlogPosts(pathname, '/')
        Object.defineProperty(globalThis, 'window', {
          configurable: true,
          value: { location: { pathname } },
        })
        const html = renderToString(createElement(App, { localizedContent, blogPosts }))
        const dom = new JSDOM(html)
        const navs = dom.window.document.querySelectorAll('article nav')
        const relatedTools = navs[navs.length - 1]
        assert.ok(relatedTools, `${pathname} has related tools navigation`)
        assert.ok(
          relatedTools.querySelector(`a[href="${prefix}/tools/${tool}/"]`),
          `${pathname} links to the relevant localized tool`,
        )
        assert.equal(
          relatedTools.querySelector(`a[href="${prefix}/tools/word-counter/"]`),
          null,
          `${pathname} does not recommend the unrelated default tool`,
        )
        dom.window.close()
      }
    }
  } finally {
    if (priorWindow) Object.defineProperty(globalThis, 'window', priorWindow)
    else Reflect.deleteProperty(globalThis, 'window')
    await vite.close()
  }
})

test('meeting request guide connects to related English guides', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-a-meeting-request-email/',
    /blog\/how-to-write-a-meeting-agenda\/[\s\S]*blog\/how-to-write-meeting-minutes\/[\s\S]*blog\/how-to-write-follow-up-email\//,
  )
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-a-meeting-agenda/',
    /blog\/how-to-write-a-meeting-request-email\//,
  )
})

test('pre-rendered route synchronizes the dark theme after hydration', async () => {
  await assertPreRenderedRouteHydrates('/', undefined, true)
})

test('all-tools directory renders and hydrates with the complete tool catalog', async () => {
  await assertPreRenderedRouteHydrates('/all-tools/', undefined, false, false, false, false, true)
})

test('calendar page renders, hydrates, and saves an event in this browser', async () => {
  await assertPreRenderedRouteHydrates('/calendar/', undefined, false, false, false, false, false, true)
})

test('content calendar guide hydrates with its calendar and daily task list links', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-create-content-calendar/',
    undefined,
    false,
    false,
    false,
    false,
    false,
    false,
    true,
  )
})

test('meeting minutes guide renders its outline, worked examples, and downloadable templates', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-write-meeting-minutes/',
    /(?=[\s\S]*Meeting: \[name or group\])(?=[\s\S]*deadline not agreed)(?=[\s\S]*href="\/downloads\/meeting-minutes-template\.docx")(?=[\s\S]*href="\/downloads\/meeting-action-tracker-template\.docx")(?=[\s\S]*href="\/tools\/reading-time\/")/,
  )
})

test('meeting minutes generator renders its structured form and preview', async () => {
  await assertPreRenderedRouteHydrates(
    '/tools/meeting-minutes-builder/',
    /(?=[\s\S]*id="minutes-meeting-title")(?=[\s\S]*id="minutes-discussion")(?=[\s\S]*id="minutes-decisions")(?=[\s\S]*id="minutes-actions-heading")(?=[\s\S]*id="minutes-open-questions")(?=[\s\S]*Meeting Minutes Generator)/i,
  )
})

test('text-to-speech page renders voice selection and playback controls', async () => {
  await assertPreRenderedRouteHydrates(
    '/tools/text-to-speech/',
    /(?=[\s\S]*id="tool-input")(?=[\s\S]*id="speech-voice")(?=[\s\S]*id="speech-rate")(?=[\s\S]*id="speech-pitch")(?=[\s\S]*Read aloud)(?=[\s\S]*TextToools does not receive)/i,
  )
})

test('long-form articles have jump links and a readable editorial layout', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/how-to-proofread-your-own-writing/',
    /(?=[\s\S]*aria-label="In this article")(?=[\s\S]*href="#article-section-1")(?=[\s\S]*id="article-section-1")(?=[\s\S]*text-base leading-7)(?=[\s\S]*How to Proofread Your Own Writing)/i,
  )
  await assertPreRenderedRouteHydrates(
    '/es/blog/how-to-proofread-your-own-writing/',
    /(?=[\s\S]*aria-label="En este artículo")(?=[\s\S]*href="#article-section-1")(?=[\s\S]*id="article-section-1")(?=[\s\S]*text-base leading-7)(?=[\s\S]*Cómo corregir tu propio texto)/i,
  )
})

test('daily task list links back to the English meeting minutes guide', async () => {
  await assertPreRenderedRouteHydrates(
    '/tools/daily-todo-list/',
    /href="\/blog\/how-to-write-meeting-minutes\/"/,
  )
})

test('SMS character-limit guide links to the Character Counter', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/sms-character-limit-explained/',
    /href="\/tools\/character-counter\/"/,
  )
})

test('localized calendar page hydrates with the selected language', async () => {
  await assertPreRenderedRouteHydrates(
    '/pt-br/calendar/',
    /(?=[\s\S]*Calendário)(?=[\s\S]*aria-label="Navegação estrutural")(?=[\s\S]*aria-label="Visualização do calendário")/,
  )
})

test('all-tools menu remains open while the pointer moves away from the navigation', async () => {
  await assertPreRenderedRouteHydrates('/', undefined, false, false, false, true)
})

test('pre-rendered daily todo list route hydrates without React mismatch', async () => {
  await assertPreRenderedRouteHydrates('/tools/daily-todo-list/')
})

test('storage read failures do not show false empty states or overwrite saved data', async () => {
  for (const [pathname, storage] of [
    ['/tools/browser-notepad/', 'notepad'],
    ['/tools/daily-todo-list/', 'todo'],
    ['/calendar/', 'calendar'],
  ] as const) {
    await assertPreRenderedRouteHydrates(
      pathname, undefined, false, false, false, false, false, false, false, false, undefined, storage,
    )
  }
})

test('conflicting changes from another tab do not overwrite saved notes, tasks, or events', async () => {
  for (const [pathname, tool] of [
    ['/tools/browser-notepad/', 'notepad'],
    ['/tools/daily-todo-list/', 'todo'],
    ['/calendar/', 'calendar'],
  ] as const) {
    for (const notify of [true, false]) {
      await assertPreRenderedRouteHydrates(
        pathname, undefined, false, false, false, false, false, false, false, false,
        undefined, undefined, { tool, notify },
      )
    }
  }
})

test('browser notepad migrates, edits, and saves multiple notes', async () => {
  await assertPreRenderedRouteHydrates('/tools/browser-notepad/', undefined, false, true)
})

test('browser notepad keeps the title when creating the first note from an empty state', async () => {
  await assertPreRenderedRouteHydrates('/tools/browser-notepad/', undefined, false, false, true)
})

test('paginated blog routes show the correct range and localized navigation', async () => {
  await assertPreRenderedRouteHydrates(
    '/blog/page/2/',
    /Showing 11–20 of \d+ guides/,
  )
  await assertPreRenderedRouteHydrates(
    '/pt-br/blog/page/2/',
    /Exibindo 11–20 de \d+ guias/,
  )
})
