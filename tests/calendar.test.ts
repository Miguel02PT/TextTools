import assert from 'node:assert/strict'
import test from 'node:test'
import {
  formatCalendarRange,
  getCalendarEventEndTime,
  getCalendarDateKey,
  getCalendarEventColor,
  getCalendarEventOccurrence,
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
  const recurringEvent: CalendarEvent = {
    ...sampleEvent,
    recurrence: {
      interval: 2,
      unit: 'week',
      end: { type: 'count', count: 8 },
    },
  }
  assert.deepEqual(
    parseCalendarEvents(serializeCalendarEvents([recurringEvent])),
    [recurringEvent],
  )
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
  assert.equal(getCalendarEventEndTime('09:30', 80), '10:50')
  assert.equal(getCalendarEventEndTime('23:30', 30), null)
  assert.equal(getCalendarEventEndTime('09:00', 0), null)
  assert.equal(getCalendarEventEndTime('25:00', 30), null)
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
    () => parseCalendarEvents(serializeCalendarEvents([{
      ...sampleEvent,
      recurrence: { interval: 0, unit: 'day', end: { type: 'never' } },
    }])),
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

test('daily recurrence respects its count and preserves the final multi-day occurrence', () => {
  const event: CalendarEvent = {
    ...sampleEvent,
    date: '2026-11-30',
    endDate: '2026-12-01',
    recurrence: {
      interval: 1,
      unit: 'day',
      end: { type: 'count', count: 3 },
    },
  }

  assert.deepEqual(getCalendarEventOccurrence(event, '2026-12-02'), {
    startDate: '2026-12-02',
    endDate: '2026-12-03',
  })
  assert.deepEqual(getCalendarEventOccurrence(event, '2026-12-03'), {
    startDate: '2026-12-02',
    endDate: '2026-12-03',
  })
  assert.equal(getCalendarEventOccurrence(event, '2026-12-04'), null)
})

test('weekly recurrence uses the start weekday and stops after its end date', () => {
  const event: CalendarEvent = {
    ...sampleEvent,
    recurrence: {
      interval: 2,
      unit: 'week',
      end: { type: 'date', date: '2026-12-14' },
    },
  }

  assert.deepEqual(getCalendarEventOccurrence(event, '2026-12-14'), {
    startDate: '2026-12-14',
    endDate: '2026-12-14',
  })
  assert.equal(getCalendarEventOccurrence(event, '2026-12-15'), null)
  assert.equal(getCalendarEventOccurrence(event, '2026-12-07'), null)

  const unboundedEvent: CalendarEvent = {
    ...sampleEvent,
    recurrence: {
      interval: 1,
      unit: 'week',
      end: { type: 'never' },
    },
  }
  assert.deepEqual(getCalendarEventOccurrence(unboundedEvent, '2027-01-04'), {
    startDate: '2027-01-04',
    endDate: '2027-01-04',
  })
})

test('monthly recurrence clamps short months and crosses year boundaries', () => {
  const event: CalendarEvent = {
    ...sampleEvent,
    date: '2024-01-31',
    endDate: '2024-01-31',
    recurrence: {
      interval: 1,
      unit: 'month',
      end: { type: 'count', count: 4 },
    },
  }

  assert.deepEqual(getCalendarEventOccurrence(event, '2024-02-29'), {
    startDate: '2024-02-29',
    endDate: '2024-02-29',
  })
  assert.deepEqual(getCalendarEventOccurrence(event, '2024-03-31'), {
    startDate: '2024-03-31',
    endDate: '2024-03-31',
  })
  assert.deepEqual(getCalendarEventOccurrence(event, '2024-04-30'), {
    startDate: '2024-04-30',
    endDate: '2024-04-30',
  })
  assert.equal(getCalendarEventOccurrence(event, '2024-05-01'), null)
})

test('monthly recurrence handles non-leap February and returns to the original day', () => {
  const event: CalendarEvent = {
    ...sampleEvent,
    date: '2025-01-31',
    endDate: '2025-01-31',
    recurrence: { interval: 1, unit: 'month', end: { type: 'never' } },
  }

  assert.deepEqual(getCalendarEventOccurrence(event, '2025-02-28'), {
    startDate: '2025-02-28',
    endDate: '2025-02-28',
  })
  assert.equal(getCalendarEventOccurrence(event, '2025-03-28'), null)
  assert.deepEqual(getCalendarEventOccurrence(event, '2025-03-31'), {
    startDate: '2025-03-31',
    endDate: '2025-03-31',
  })
})

test('recurrences and day navigation preserve calendar dates across clock changes', () => {
  for (const [start, occurrence, end] of [
    ['2024-03-08', '2024-03-10', '2024-03-11'],
    ['2024-03-29', '2024-03-31', '2024-04-01'],
    ['2024-10-25', '2024-10-27', '2024-10-28'],
    ['2024-11-01', '2024-11-03', '2024-11-04'],
  ]) {
    const [year, month, day] = start.split('-').map(Number)
    const event: CalendarEvent = {
      ...sampleEvent,
      date: start,
      endDate: getCalendarDateKey(new Date(year, month - 1, day + 1)),
      recurrence: { interval: 2, unit: 'day', end: { type: 'count', count: 2 } },
    }

    assert.deepEqual(getCalendarEventOccurrence(event, occurrence), {
      startDate: occurrence,
      endDate: end,
    })
    assert.deepEqual(getCalendarEventOccurrence(event, end), {
      startDate: occurrence,
      endDate: end,
    })
    const [occurrenceYear, occurrenceMonth, occurrenceDay] = occurrence.split('-').map(Number)
    assert.equal(
      getCalendarDateKey(shiftCalendarDate(new Date(occurrenceYear, occurrenceMonth - 1, occurrenceDay), 'day', 1)),
      end,
    )
  }
})
