import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatCalendarRange,
  getCalendarDateKey,
  getCalendarEventColor,
  getCalendarMonthDates,
  getCalendarWeekDates,
  parseCalendarEvents,
  serializeCalendarEvents,
  shiftCalendarDate,
  type CalendarEvent,
} from '../src/calendar-logic.ts'

const sampleEvent: CalendarEvent = {
  id: 'event-1',
  title: 'Planning',
  date: '2026-11-30',
  endDate: '2026-11-30',
  color: 'indigo',
  startTime: '09:00',
  endTime: '10:00',
  description: 'Weekly review',
}

test('calendar events round-trip and reject malformed stored data', () => {
  assert.deepEqual(parseCalendarEvents(serializeCalendarEvents([sampleEvent])), [sampleEvent])
  const legacyEvent = { ...sampleEvent }
  delete (legacyEvent as Partial<CalendarEvent>).endDate
  assert.deepEqual(
    parseCalendarEvents(JSON.stringify({
      format: 'texttools-calendar-events',
      version: 1,
      events: [legacyEvent],
    })),
    [sampleEvent],
  )
  assert.equal(getCalendarEventColor(1), 'blue')
  assert.deepEqual(parseCalendarEvents(''), [])
  assert.throws(() => parseCalendarEvents('{bad json'), /not valid JSON/)
  assert.throws(() => parseCalendarEvents(JSON.stringify({ format: 'other', version: 1, events: [] })), /unsupported format/)
  assert.throws(
    () => parseCalendarEvents(serializeCalendarEvents([{ ...sampleEvent, endTime: '08:59' }])),
    /invalid/,
  )
  assert.throws(
    () => parseCalendarEvents(serializeCalendarEvents([{ ...sampleEvent, date: '2026-02-30' }])),
    /invalid/,
  )
  assert.throws(
    () => parseCalendarEvents(serializeCalendarEvents([{ ...sampleEvent, endDate: '2026-11-29' }])),
    /invalid/,
  )
  assert.throws(
    () => parseCalendarEvents(JSON.stringify({
      format: 'texttools-calendar-events',
      version: 1,
      events: [{ ...sampleEvent, color: 'invalid' }],
    })),
    /invalid/,
  )
})

test('calendar date helpers cover adjacent months and navigate each view', () => {
  const date = new Date(2026, 10, 30)
  assert.equal(getCalendarDateKey(date), '2026-11-30')
  assert.equal(getCalendarMonthDates(date).length, 35)
  assert.equal(getCalendarMonthDates(new Date(2026, 11, 1)).length, 35)
  assert.equal(getCalendarMonthDates(new Date(2026, 4, 1)).length, 42)
  assert.deepEqual(
    getCalendarMonthDates(new Date(2026, 11, 1)).slice(-7).map(getCalendarDateKey),
    ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'],
  )
  assert.deepEqual(
    getCalendarWeekDates(date).map(getCalendarDateKey),
    ['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'],
  )
  assert.equal(getCalendarDateKey(shiftCalendarDate(date, 'day', 1)), '2026-12-01')
  assert.equal(getCalendarDateKey(shiftCalendarDate(date, 'week', -1)), '2026-11-23')
  assert.equal(getCalendarDateKey(shiftCalendarDate(date, 'month', 1)), '2026-12-01')
  assert.equal(getCalendarDateKey(shiftCalendarDate(date, 'year', 1)), '2027-11-01')
  assert.equal(formatCalendarRange(date, 'year', 'en'), '2026')
})
