import type { Locale } from './tool-logic'

export type CalendarView = 'day' | 'week' | 'month' | 'year'
export type CalendarRecurrenceUnit = 'day' | 'week' | 'month'
export type CalendarRecurrenceEnd =
  | { type: 'never' }
  | { type: 'date'; date: string }
  | { type: 'count'; count: number }
export type CalendarRecurrence = {
  interval: number
  unit: CalendarRecurrenceUnit
  end: CalendarRecurrenceEnd
}
export const CALENDAR_EVENT_COLORS = [
  'indigo',
  'blue',
  'emerald',
  'amber',
  'rose',
  'violet',
] as const
export type CalendarEventColor = (typeof CALENDAR_EVENT_COLORS)[number]
export type CalendarEvent = {
  id: string
  title: string
  date: string
  endDate: string
  color: CalendarEventColor
  startTime: string
  endTime: string
  description: string
  recurrence?: CalendarRecurrence
}
export type CalendarEventOccurrence = {
  startDate: string
  endDate: string
}

export const CALENDAR_EVENTS_STORAGE_KEY = 'texttools-calendar-events'
const CALENDAR_EVENTS_FORMAT = 'texttools-calendar-events'
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/u
const TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string' || !DATE_PATTERN.test(value)) return false
  const [year, month, day] = value.split('-').map(Number)
  const parsed = new Date(year, month - 1, day)
  return (
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day
  )
}

function isCalendarEventColor(value: unknown): value is CalendarEventColor {
  return CALENDAR_EVENT_COLORS.some((color) => color === value)
}

export function isValidCalendarRecurrence(
  value: unknown,
  startDate: string,
): value is CalendarRecurrence {
  if (
    !isRecord(value) ||
    typeof value.interval !== 'number' ||
    !Number.isInteger(value.interval) ||
    value.interval < 1 ||
    value.interval > 999 ||
    (value.unit !== 'day' && value.unit !== 'week' && value.unit !== 'month') ||
    !isRecord(value.end)
  ) {
    return false
  }

  if (value.end.type === 'never') return true
  if (value.end.type === 'date') {
    return isCalendarDate(value.end.date) && value.end.date >= startDate
  }
  return (
    value.end.type === 'count' &&
    typeof value.end.count === 'number' &&
    Number.isInteger(value.end.count) &&
    value.end.count >= 1 &&
    value.end.count <= 9999
  )
}

export function getCalendarDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function getCalendarEventColor(index: number): CalendarEventColor {
  return CALENDAR_EVENT_COLORS[Math.abs(index) % CALENDAR_EVENT_COLORS.length]
}

export function createCalendarEventId() {
  return globalThis.crypto?.randomUUID?.() ??
    `event-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function getCalendarEventEndTime(startTime: string, durationMinutes: number) {
  if (!TIME_PATTERN.test(startTime) || !Number.isSafeInteger(durationMinutes) || durationMinutes < 1) {
    return null
  }

  const [hours, minutes] = startTime.split(':').map(Number)
  const endMinutes = hours * 60 + minutes + durationMinutes
  if (endMinutes >= 24 * 60) return null

  return `${String(Math.floor(endMinutes / 60)).padStart(2, '0')}:${String(endMinutes % 60).padStart(2, '0')}`
}

const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000

function getUtcDate(year: number, monthIndex: number, day: number) {
  const date = new Date(0)
  date.setUTCHours(0, 0, 0, 0)
  date.setUTCFullYear(year, monthIndex, day)
  return date
}

function getDateOrdinal(dateKey: string) {
  const [year, month, day] = dateKey.split('-').map(Number)
  return Math.floor(getUtcDate(year, month - 1, day).getTime() / DAY_IN_MILLISECONDS)
}

function getDateKeyFromOrdinal(ordinal: number) {
  const date = new Date(ordinal * DAY_IN_MILLISECONDS)
  const year = String(date.getUTCFullYear()).padStart(4, '0')
  const month = String(date.getUTCMonth() + 1).padStart(2, '0')
  const day = String(date.getUTCDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function getMonthOccurrenceDate(dateKey: string, monthsFromStart: number) {
  const [year, month, day] = dateKey.split('-').map(Number)
  const monthIndex = year * 12 + month - 1 + monthsFromStart
  const targetYear = Math.floor(monthIndex / 12)
  const targetMonthIndex = monthIndex - targetYear * 12
  const lastDay = getUtcDate(targetYear, targetMonthIndex + 1, 0).getUTCDate()
  return getDateKeyFromOrdinal(
    Math.floor(getUtcDate(targetYear, targetMonthIndex, Math.min(day, lastDay)).getTime() / DAY_IN_MILLISECONDS),
  )
}

function getOccurrenceIndexOnOrBefore(
  startDate: string,
  targetDate: string,
  unit: CalendarRecurrenceUnit,
  interval: number,
) {
  if (unit === 'month') {
    const [startYear, startMonth] = startDate.split('-').map(Number)
    const [targetYear, targetMonth] = targetDate.split('-').map(Number)
    const monthsSinceStart = (targetYear - startYear) * 12 + targetMonth - startMonth
    let occurrenceIndex = Math.floor(monthsSinceStart / interval)
    if (getMonthOccurrenceDate(startDate, occurrenceIndex * interval) > targetDate) {
      occurrenceIndex -= 1
    }
    return occurrenceIndex
  }

  const daysSinceStart = getDateOrdinal(targetDate) - getDateOrdinal(startDate)
  const intervalInDays = interval * (unit === 'week' ? 7 : 1)
  return Math.floor(daysSinceStart / intervalInDays)
}

export function getCalendarEventOccurrence(
  event: CalendarEvent,
  dateKey: string,
): CalendarEventOccurrence | null {
  if (!isCalendarDate(dateKey) || dateKey < event.date) return null

  const durationInDays = getDateOrdinal(event.endDate) - getDateOrdinal(event.date)
  if (!event.recurrence) {
    return dateKey <= event.endDate
      ? { startDate: event.date, endDate: event.endDate }
      : null
  }

  const { interval, unit, end } = event.recurrence
  const currentIndex = getOccurrenceIndexOnOrBefore(event.date, dateKey, unit, interval)
  const lastAllowedIndex = end.type === 'count'
    ? end.count - 1
    : end.type === 'date'
      ? getOccurrenceIndexOnOrBefore(event.date, end.date, unit, interval)
      : Number.POSITIVE_INFINITY
  const occurrenceIndex = Math.min(currentIndex, lastAllowedIndex)
  if (occurrenceIndex < 0) return null

  const startDate = unit === 'month'
    ? getMonthOccurrenceDate(event.date, occurrenceIndex * interval)
    : getDateKeyFromOrdinal(
      getDateOrdinal(event.date) +
      occurrenceIndex * interval * (unit === 'week' ? 7 : 1),
    )

  const endDate = getDateKeyFromOrdinal(getDateOrdinal(startDate) + durationInDays)
  return dateKey <= endDate ? { startDate, endDate } : null
}

export function parseCalendarEvents(value: string): CalendarEvent[] {
  if (!value) return []

  let parsed: unknown
  try {
    parsed = JSON.parse(value)
  } catch {
    throw new TypeError('Saved calendar events are not valid JSON.')
  }

  if (
    !isRecord(parsed) ||
    parsed.format !== CALENDAR_EVENTS_FORMAT ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.events)
  ) {
    throw new TypeError('Saved calendar events have an unsupported format.')
  }

  return parsed.events.map((event, index) => {
    if (
      !isRecord(event) ||
      typeof event.id !== 'string' ||
      typeof event.title !== 'string' ||
      !event.title.trim() ||
      !isCalendarDate(event.date) ||
      (event.endDate !== undefined && !isCalendarDate(event.endDate)) ||
      (typeof event.endDate === 'string' && event.endDate < event.date) ||
      (event.color !== undefined && !isCalendarEventColor(event.color)) ||
      typeof event.startTime !== 'string' ||
      !TIME_PATTERN.test(event.startTime) ||
      typeof event.endTime !== 'string' ||
      !TIME_PATTERN.test(event.endTime) ||
      event.endTime <= event.startTime ||
      typeof event.description !== 'string'
    ) {
      throw new TypeError('A saved calendar event is invalid.')
    }

    const recurrence = event.recurrence
    if (recurrence !== undefined && !isValidCalendarRecurrence(recurrence, event.date)) {
      throw new TypeError('A saved calendar event is invalid.')
    }

    return {
      id: event.id,
      title: event.title,
      date: event.date,
      endDate: typeof event.endDate === 'string' ? event.endDate : event.date,
      color: isCalendarEventColor(event.color) ? event.color : getCalendarEventColor(index),
      startTime: event.startTime,
      endTime: event.endTime,
      description: event.description,
      ...(recurrence === undefined ? {} : { recurrence }),
    }
  })
}

export function serializeCalendarEvents(events: readonly CalendarEvent[]) {
  return JSON.stringify({
    format: CALENDAR_EVENTS_FORMAT,
    version: 1,
    events,
  })
}

export function getCalendarMonthDates(date: Date) {
  const firstDay = new Date(date.getFullYear(), date.getMonth(), 1)
  const start = new Date(
    firstDay.getFullYear(),
    firstDay.getMonth(),
    firstDay.getDate() - firstDay.getDay(),
  )
  const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()
  const cellCount = Math.ceil((firstDay.getDay() + daysInMonth) / 7) * 7
  return Array.from({ length: cellCount }, (_, index) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  )
}

export function getCalendarWeekDates(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate() - date.getDay())
  return Array.from({ length: 7 }, (_, index) =>
    new Date(start.getFullYear(), start.getMonth(), start.getDate() + index),
  )
}

export function shiftCalendarDate(date: Date, view: CalendarView, direction: -1 | 1) {
  if (view === 'year') return new Date(date.getFullYear() + direction, date.getMonth(), 1)
  if (view === 'month') return new Date(date.getFullYear(), date.getMonth() + direction, 1)
  const days = view === 'week' ? 7 : 1
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days * direction)
}

export function formatCalendarRange(date: Date, view: CalendarView, locale: Locale) {
  if (view === 'year') return new Intl.DateTimeFormat(locale, { year: 'numeric' }).format(date)
  if (view === 'month') {
    return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(date)
  }
  if (view === 'day') {
    return new Intl.DateTimeFormat(locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date)
  }
  const week = getCalendarWeekDates(date)
  const formatter = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' })
  return `${formatter.format(week[0])} – ${formatter.format(week[6])}, ${date.getFullYear()}`
}

export function getCalendarWeekdayLabels(locale: Locale) {
  const sunday = new Date(2024, 0, 7)
  const formatter = new Intl.DateTimeFormat(locale, { weekday: 'short' })
  return Array.from({ length: 7 }, (_, index) =>
    formatter.format(new Date(sunday.getFullYear(), sunday.getMonth(), sunday.getDate() + index)),
  )
}
