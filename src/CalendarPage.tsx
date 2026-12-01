import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import type { Locale } from './tool-logic'
import {
  formatCalendarRange,
  getCalendarDateKey,
  getCalendarMonthDates,
  getCalendarWeekDates,
  getCalendarWeekdayLabels,
  parseCalendarEvents,
  serializeCalendarEvents,
  shiftCalendarDate,
  type CalendarEvent,
  type CalendarView,
} from './calendar-logic'

const STORAGE_KEY = 'texttools-calendar-events'

const calendarCopy = {
  en: {
    nav: 'Calendar',
    title: 'Calendar',
    intro: 'Plan your day, week, and month in one place.',
    storageNotice: 'Your events are saved only in this browser and on this device. They are not synced or uploaded.',
    storageError: 'This browser could not load or save your calendar. Your existing data was left untouched.',
    previous: 'Previous period',
    next: 'Next period',
    today: 'Today',
    day: 'Day',
    week: 'Week',
    month: 'Month',
    year: 'Year',
    addEvent: 'New event',
    noEvents: 'No events for this day yet.',
    eventTitle: 'Event title',
    date: 'Date',
    endDate: 'End date',
    startTime: 'Starts',
    endTime: 'Ends',
    description: 'Notes',
    descriptionPlaceholder: 'Add details (optional)',
    cancel: 'Cancel',
    save: 'Save event',
    update: 'Update event',
    delete: 'Delete event',
    deleteConfirm: 'Delete this event?',
    close: 'Close',
    invalidTime: 'The end time must be later than the start time.',
    invalidDateRange: 'The end date must be the same as or later than the start date.',
    allDay: 'All day',
    monthEvents: 'events',
  },
  'pt-BR': {
    nav: 'Calendário',
    title: 'Calendário',
    intro: 'Organize seu dia, sua semana e seu mês em um só lugar.',
    storageNotice: 'Seus eventos ficam salvos somente neste navegador e dispositivo. Eles não são enviados nem sincronizados.',
    storageError: 'Este navegador não conseguiu carregar ou salvar seu calendário. Os dados existentes foram mantidos.',
    previous: 'Período anterior',
    next: 'Próximo período',
    today: 'Hoje',
    day: 'Dia',
    week: 'Semana',
    month: 'Mês',
    year: 'Ano',
    addEvent: 'Novo evento',
    noEvents: 'Ainda não há eventos neste dia.',
    eventTitle: 'Título do evento',
    date: 'Data',
    endDate: 'Data final',
    startTime: 'Início',
    endTime: 'Fim',
    description: 'Observações',
    descriptionPlaceholder: 'Adicione detalhes (opcional)',
    cancel: 'Cancelar',
    save: 'Salvar evento',
    update: 'Atualizar evento',
    delete: 'Excluir evento',
    deleteConfirm: 'Excluir este evento?',
    close: 'Fechar',
    invalidTime: 'O horário de término precisa ser posterior ao horário de início.',
    invalidDateRange: 'A data final deve ser igual ou posterior à data de início.',
    allDay: 'Dia inteiro',
    monthEvents: 'eventos',
  },
  es: {
    nav: 'Calendario',
    title: 'Calendario',
    intro: 'Organiza tu día, semana y mes en un solo lugar.',
    storageNotice: 'Tus eventos se guardan solo en este navegador y dispositivo. No se envían ni se sincronizan.',
    storageError: 'Este navegador no pudo cargar o guardar tu calendario. Los datos existentes se conservaron.',
    previous: 'Periodo anterior',
    next: 'Periodo siguiente',
    today: 'Hoy',
    day: 'Día',
    week: 'Semana',
    month: 'Mes',
    year: 'Año',
    addEvent: 'Nuevo evento',
    noEvents: 'Todavía no hay eventos para este día.',
    eventTitle: 'Título del evento',
    date: 'Fecha',
    endDate: 'Fecha de finalización',
    startTime: 'Empieza',
    endTime: 'Termina',
    description: 'Notas',
    descriptionPlaceholder: 'Añade detalles (opcional)',
    cancel: 'Cancelar',
    save: 'Guardar evento',
    update: 'Actualizar evento',
    delete: 'Eliminar evento',
    deleteConfirm: '¿Eliminar este evento?',
    close: 'Cerrar',
    invalidTime: 'La hora de finalización debe ser posterior a la de inicio.',
    invalidDateRange: 'La fecha de finalización debe ser igual o posterior a la fecha de inicio.',
    allDay: 'Todo el día',
    monthEvents: 'eventos',
  },
  fr: {
    nav: 'Calendrier',
    title: 'Calendrier',
    intro: 'Organisez votre journée, votre semaine et votre mois au même endroit.',
    storageNotice: 'Vos événements sont enregistrés uniquement dans ce navigateur et sur cet appareil. Ils ne sont ni envoyés ni synchronisés.',
    storageError: 'Ce navigateur n’a pas pu charger ou enregistrer votre calendrier. Les données existantes ont été conservées.',
    previous: 'Période précédente',
    next: 'Période suivante',
    today: 'Aujourd’hui',
    day: 'Jour',
    week: 'Semaine',
    month: 'Mois',
    year: 'Année',
    addEvent: 'Nouvel événement',
    noEvents: 'Aucun événement pour cette journée.',
    eventTitle: 'Titre de l’événement',
    date: 'Date',
    endDate: 'Date de fin',
    startTime: 'Début',
    endTime: 'Fin',
    description: 'Notes',
    descriptionPlaceholder: 'Ajouter des détails (facultatif)',
    cancel: 'Annuler',
    save: 'Enregistrer',
    update: 'Modifier l’événement',
    delete: 'Supprimer l’événement',
    deleteConfirm: 'Supprimer cet événement ?',
    close: 'Fermer',
    invalidTime: 'L’heure de fin doit être postérieure à l’heure de début.',
    invalidDateRange: 'La date de fin doit être identique ou postérieure à la date de début.',
    allDay: 'Toute la journée',
    monthEvents: 'événements',
  },
  'zh-CN': {
    nav: '日历',
    title: '日历',
    intro: '在一个地方安排每天、每周和每月的日程。',
    storageNotice: '日程仅保存在此浏览器和设备中，不会上传或同步。',
    storageError: '此浏览器无法读取或保存日历，现有数据未被覆盖。',
    previous: '上一周期',
    next: '下一周期',
    today: '今天',
    day: '日',
    week: '周',
    month: '月',
    year: '年',
    addEvent: '新建日程',
    noEvents: '这一天还没有日程。',
    eventTitle: '日程标题',
    date: '日期',
    endDate: '结束日期',
    startTime: '开始时间',
    endTime: '结束时间',
    description: '备注',
    descriptionPlaceholder: '添加详情（可选）',
    cancel: '取消',
    save: '保存日程',
    update: '更新日程',
    delete: '删除日程',
    deleteConfirm: '确定删除此日程吗？',
    close: '关闭',
    invalidTime: '结束时间必须晚于开始时间。',
    invalidDateRange: '结束日期必须等于或晚于开始日期。',
    allDay: '全天',
    monthEvents: '项日程',
  },
} satisfies Record<Locale, Record<string, string>>

type EventDraft = Omit<CalendarEvent, 'id'>

function createEventId() {
  return globalThis.crypto?.randomUUID?.() ??
    `event-${Date.now()}-${Math.random().toString(36).slice(2)}`
}

function getDefaultDraft(date: Date): EventDraft {
  return {
    title: '',
    date: getCalendarDateKey(date),
    endDate: getCalendarDateKey(date),
    startTime: '09:00',
    endTime: '10:00',
    description: '',
  }
}

function formatDay(date: Date, locale: Locale) {
  return new Intl.DateTimeFormat(locale, { day: 'numeric' }).format(date)
}

function sortEvents(events: readonly CalendarEvent[]) {
  return [...events].sort((left, right) =>
    left.date.localeCompare(right.date) ||
    left.startTime.localeCompare(right.startTime) ||
    left.title.localeCompare(right.title),
  )
}

export default function CalendarPage({
  locale,
  homeHref,
}: {
  locale: Locale
  homeHref: string
}) {
  const text = calendarCopy[locale]
  const [selectedDate, setSelectedDate] = useState(() => new Date())
  const [todayKey] = useState(() => getCalendarDateKey(new Date()))
  const [view, setView] = useState<CalendarView>('month')
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [eventsLoaded, setEventsLoaded] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [editorEventId, setEditorEventId] = useState<string | null>(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [draft, setDraft] = useState<EventDraft>(() => getDefaultDraft(new Date()))
  const [validationMessage, setValidationMessage] = useState('')

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        setEvents(parseCalendarEvents(window.localStorage.getItem(STORAGE_KEY) ?? ''))
      } catch (error) {
        console.error('Unable to load saved calendar events.', error)
        setStorageError(true)
      }
      setEventsLoaded(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  const orderedEvents = useMemo(() => sortEvents(events), [events])
  const weekdays = useMemo(() => getCalendarWeekdayLabels(locale), [locale])

  function persistEvents(nextEvents: CalendarEvent[]) {
    try {
      window.localStorage.setItem(STORAGE_KEY, serializeCalendarEvents(nextEvents))
      setEvents(nextEvents)
      setStorageError(false)
      return true
    } catch (error) {
      console.error('Unable to save calendar events.', error)
      setStorageError(true)
      return false
    }
  }

  function openNewEvent(date = selectedDate) {
    if (!eventsLoaded || storageError) return
    setEditorEventId(null)
    setDraft(getDefaultDraft(date))
    setValidationMessage('')
    setSelectedDate(date)
    setIsEditorOpen(true)
  }

  function openEvent(event: CalendarEvent) {
    if (!eventsLoaded || storageError) return
    setEditorEventId(event.id)
    setDraft({
      title: event.title,
      date: event.date,
      endDate: event.endDate,
      startTime: event.startTime,
      endTime: event.endTime,
      description: event.description,
    })
    setValidationMessage('')
    setIsEditorOpen(true)
  }

  function closeEditor() {
    setEditorEventId(null)
    setValidationMessage('')
    setIsEditorOpen(false)
  }

  function handleSaveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.endDate < draft.date) {
      setValidationMessage(text.invalidDateRange)
      return
    }
    if (draft.endTime <= draft.startTime) {
      setValidationMessage(text.invalidTime)
      return
    }

    const savedEvent: CalendarEvent = {
      id: editorEventId ?? createEventId(),
      ...draft,
      title: draft.title.trim(),
      description: draft.description.trim(),
    }
    const nextEvents = editorEventId
      ? events.map((item) => item.id === editorEventId ? savedEvent : item)
      : [...events, savedEvent]

    if (persistEvents(nextEvents)) closeEditor()
  }

  function handleDeleteEvent() {
    if (!editorEventId || !window.confirm(text.deleteConfirm)) return
    const nextEvents = events.filter((event) => event.id !== editorEventId)
    if (persistEvents(nextEvents)) closeEditor()
  }

  function changePeriod(direction: -1 | 1) {
    setSelectedDate((current) => shiftCalendarDate(current, view, direction))
  }

  function getEvents(date: Date) {
    const key = getCalendarDateKey(date)
    return orderedEvents.filter((event) => event.date <= key && event.endDate >= key)
  }

  const monthDates = getCalendarMonthDates(selectedDate)
  const weekDates = getCalendarWeekDates(selectedDate)
  const monthNames = Array.from({ length: 12 }, (_, month) =>
    new Intl.DateTimeFormat(locale, { month: 'long' }).format(
      new Date(selectedDate.getFullYear(), month, 1),
    ),
  )
  const editingEvent = editorEventId !== null

  function renderEventButton(event: CalendarEvent, date: Date, compact = false) {
    const dateKey = getCalendarDateKey(date)
    const isMultiDay = event.endDate > event.date
    const timeLabel = !isMultiDay || dateKey === event.date
      ? event.startTime
      : dateKey === event.endDate
        ? event.endTime
        : text.allDay
    return (
      <button
        key={event.id}
        type="button"
        onClick={() => openEvent(event)}
        disabled={!eventsLoaded || storageError}
        className={`block w-full truncate rounded-md bg-indigo-50 px-2 py-1 text-left text-xs text-indigo-900 transition hover:bg-indigo-100 disabled:cursor-not-allowed ${
          compact ? 'mt-1' : 'mt-2'
        }`}
        aria-label={`${timeLabel} ${event.title}`}
      >
        <span className="font-semibold">{timeLabel}</span>{' '}
        <span>{event.title}</span>
      </button>
    )
  }

  function renderDateEvents(date: Date, compact = false) {
    const dayEvents = getEvents(date)
    if (!dayEvents.length) {
      return <p className="mt-3 text-xs text-slate-400">{text.noEvents}</p>
    }
    return (
      <div className={compact ? 'mt-1 space-y-1' : 'space-y-2'}>
        {dayEvents.map((event) => renderEventButton(event, date, compact))}
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm text-slate-600">
        <a href={homeHref} className="hover:text-slate-900">
          {locale === 'pt-BR' ? 'Início' : locale === 'es' ? 'Inicio' : locale === 'fr' ? 'Accueil' : locale === 'zh-CN' ? '首页' : 'Home'}
        </a>
        <span aria-hidden="true">/</span>
        <span className="text-slate-700">{text.title}</span>
      </nav>

      <header className="rounded-2xl bg-[#f0eef8] px-5 py-7 sm:px-8">
        <div className="flex items-center gap-3">
          <CalendarDays className="h-6 w-6 text-slate-700" aria-hidden="true" />
          <h1 className="text-3xl font-semibold tracking-[-0.05em] text-slate-900 sm:text-4xl">
            {text.title}
          </h1>
        </div>
        <p className="mt-2 text-base leading-7 text-slate-600">{text.intro}</p>
        <p className="mt-2 text-sm leading-6 text-slate-500">{text.storageNotice}</p>
      </header>

      {storageError ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {text.storageError}
        </p>
      ) : null}

      <section aria-label={text.title} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(new Date())}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              {text.today}
            </button>
            <button
              type="button"
              onClick={() => changePeriod(-1)}
              aria-label={text.previous}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => changePeriod(1)}
              aria-label={text.next}
              className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="min-w-[12rem] text-lg font-semibold text-slate-900" aria-live="polite">
              {formatCalendarRange(selectedDate, view, locale)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 p-1" role="group" aria-label="Calendar view">
              {(['day', 'week', 'month', 'year'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className={`rounded-md px-2.5 py-1.5 text-sm transition sm:px-3 ${
                    view === option ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {text[option]}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => openNewEvent()}
              disabled={!eventsLoaded || storageError}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {text.addEvent}
            </button>
          </div>
        </div>

        {view === 'month' ? (
          <div className="overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-slate-200">
                {weekdays.map((weekday, index) => (
                  <div key={`${weekday}-${index}`} className="px-3 py-2 text-center text-xs font-semibold uppercase text-slate-500">
                    {weekday}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {monthDates.map((date) => {
                  const key = getCalendarDateKey(date)
                  const isCurrentMonth = date.getMonth() === selectedDate.getMonth()
                  const isToday = key === todayKey
                  const isSelected = key === getCalendarDateKey(selectedDate)
                  return (
                    <div key={key} className={`min-h-28 border-b border-r border-slate-100 p-2 ${isCurrentMonth ? '' : 'bg-slate-50/70'}`}>
                      <div className="flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedDate(date)}
                          aria-label={new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(date)}
                          className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm ${
                            isToday ? 'bg-slate-900 font-semibold text-white' : `${isSelected ? 'ring-1 ring-slate-400 ' : ''}${isCurrentMonth ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-400 hover:bg-white'}`
                          }`}
                        >
                          {formatDay(date, locale)}
                        </button>
                        <button
                          type="button"
                          onClick={() => openNewEvent(date)}
                          disabled={!eventsLoaded || storageError}
                          aria-label={`${text.addEvent}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)}`}
                          className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-1 max-h-20 overflow-y-auto">
                        {getEvents(date).map((event) => renderEventButton(event, date, true))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
        ) : null}

        {view === 'week' ? (
          <div className="overflow-x-auto">
            <div className="grid min-w-[700px] grid-cols-7 divide-x divide-slate-100">
              {weekDates.map((date, index) => {
                const key = getCalendarDateKey(date)
                const isToday = key === todayKey
                const isSelected = key === getCalendarDateKey(selectedDate)
                return (
                  <section key={key} className="min-h-72 p-3">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedDate(date)
                        setView('day')
                      }}
                      className="flex w-full flex-col items-center rounded-lg py-2 text-sm text-slate-600 hover:bg-slate-50"
                    >
                      <span className="text-xs uppercase text-slate-500">{weekdays[index]}</span>
                      <span className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full ${isToday ? 'bg-slate-900 font-semibold text-white' : isSelected ? 'ring-1 ring-slate-400 text-slate-800' : 'text-slate-800'}`}>
                        {formatDay(date, locale)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openNewEvent(date)}
                      disabled={!eventsLoaded || storageError}
                      className="mt-2 flex w-full items-center justify-center rounded-md border border-dashed border-slate-200 py-1 text-slate-400 hover:border-slate-400 hover:text-slate-700 disabled:opacity-40"
                      aria-label={`${text.addEvent}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)}`}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    {renderDateEvents(date, true)}
                  </section>
                )
              })}
            </div>
          </div>
        ) : null}

        {view === 'day' ? (
          <section className="mx-auto max-w-3xl p-4 sm:p-6">
            <h3 className="sr-only">
              {new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(selectedDate)}
            </h3>
            {getEvents(selectedDate).length ? (
              <div className="divide-y divide-slate-100">
                {getEvents(selectedDate).map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    onClick={() => openEvent(event)}
                    disabled={storageError}
                    className="flex w-full gap-4 py-4 text-left transition hover:bg-slate-50"
                  >
                    <span className="w-24 shrink-0 pt-0.5 text-sm font-medium text-slate-500">
                      {event.date === event.endDate
                        ? `${event.startTime} – ${event.endTime}`
                        : getCalendarDateKey(selectedDate) === event.date
                          ? event.startTime
                          : getCalendarDateKey(selectedDate) === event.endDate
                            ? event.endTime
                            : text.allDay}
                    </span>
                    <span className="min-w-0 flex-1 border-l-2 border-indigo-400 pl-4">
                      <span className="block font-semibold text-slate-900">{event.title}</span>
                      {event.description ? <span className="mt-1 block whitespace-pre-wrap text-sm text-slate-600">{event.description}</span> : null}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="py-12 text-center text-sm text-slate-500">{text.noEvents}</p>
            )}
          </section>
        ) : null}

        {view === 'year' ? (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
            {monthNames.map((monthName, month) => {
              const firstDay = new Date(selectedDate.getFullYear(), month, 1)
              const days = getCalendarMonthDates(firstDay).filter((date) => date.getMonth() === month)
              const eventCount = new Set(days.flatMap((date) => getEvents(date).map((event) => event.id))).size
              return (
                <button
                  key={monthName}
                  type="button"
                  onClick={() => {
                    setSelectedDate(firstDay)
                    setView('month')
                  }}
                  className="rounded-xl border border-slate-200 p-4 text-left transition hover:border-slate-400 hover:bg-slate-50"
                >
                  <span className="font-semibold capitalize text-slate-900">{monthName}</span>
                  <span className="mt-1 block text-sm text-slate-500">
                    {eventCount} {text.monthEvents}
                  </span>
                  <span className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-slate-500">
                    {days.map((date) => (
                      <span
                        key={getCalendarDateKey(date)}
                        className={getEvents(date).length ? 'rounded-full bg-indigo-100 font-semibold text-indigo-900' : ''}
                      >
                        {formatDay(date, locale)}
                      </span>
                    ))}
                  </span>
                </button>
              )
            })}
          </div>
        ) : null}
      </section>

      {isEditorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeEditor()
        }}>
          <section role="dialog" aria-modal="true" aria-labelledby="calendar-event-heading" className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <h2 id="calendar-event-heading" className="text-xl font-semibold text-slate-900">
                {editingEvent ? text.update : text.addEvent}
              </h2>
              <button type="button" onClick={closeEditor} aria-label={text.close} className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form className="space-y-4" onSubmit={handleSaveEvent}>
              <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                {text.eventTitle}
                <input
                  autoFocus
                  required
                  maxLength={120}
                  value={draft.title}
                  onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                />
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  {text.date}
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={(event) => setDraft((current) => ({
                      ...current,
                      date: event.target.value,
                      endDate: current.endDate < event.target.value ? event.target.value : current.endDate,
                    }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  {text.endDate}
                  <input
                    type="date"
                    required
                    min={draft.date}
                    value={draft.endDate}
                    onChange={(event) => setDraft((current) => ({ ...current, endDate: event.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  {text.startTime}
                  <input
                    type="time"
                    required
                    value={draft.startTime}
                    onChange={(event) => setDraft((current) => ({ ...current, startTime: event.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  />
                </label>
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  {text.endTime}
                  <input
                    type="time"
                    required
                    value={draft.endTime}
                    onChange={(event) => setDraft((current) => ({ ...current, endTime: event.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  />
                </label>
              </div>
              <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                {text.description}
                <textarea
                  rows={3}
                  maxLength={2000}
                  value={draft.description}
                  placeholder={text.descriptionPlaceholder}
                  onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none placeholder:text-slate-400 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                />
              </label>
              {validationMessage ? <p role="alert" className="text-sm text-rose-700">{validationMessage}</p> : null}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                  {editingEvent ? (
                    <button type="button" onClick={handleDeleteEvent} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50">
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {text.delete}
                    </button>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={closeEditor} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    {text.cancel}
                  </button>
                  <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800">
                    {editingEvent ? text.update : text.save}
                  </button>
                </div>
              </div>
            </form>
          </section>
        </div>
      ) : null}
    </section>
  )
}
