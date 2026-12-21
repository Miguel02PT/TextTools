import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent as ReactKeyboardEvent } from 'react'
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Repeat, Trash2, X } from 'lucide-react'
import { storageConflictMessage } from './storage-conflict'
import {
  DAILY_TODO_LIST_STORAGE_KEY,
  WORKSPACE_STORAGE_CHANGED_EVENT,
  setWorkspaceStorageItem,
} from './workspace-storage'
import {
  BROWSER_NOTEPAD_STORAGE_KEY,
  parseBrowserNotes,
  parseTodoLists,
  type BrowserNote,
  type Locale,
  type TodoItem,
  type TodoLists,
} from './tool-logic'
import {
  CALENDAR_EVENTS_STORAGE_KEY,
  CALENDAR_EVENT_COLORS,
  createCalendarEventId,
  formatCalendarRange,
  getCalendarEventColor,
  getCalendarDateKey,
  getCalendarMonthDates,
  getCalendarWeekDates,
  getCalendarWeekdayLabels,
  parseCalendarEvents,
  serializeCalendarEvents,
  shiftCalendarDate,
  type CalendarEvent,
  type CalendarEventColor,
  type CalendarEventOccurrence,
  type CalendarRecurrence,
  type CalendarRecurrenceEnd,
  type CalendarView,
  getCalendarEventOccurrence,
  isValidCalendarRecurrence,
} from './calendar-logic'

const TODO_STORAGE_KEY = DAILY_TODO_LIST_STORAGE_KEY
const focusRingClasses = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2'

const eventColorClasses: Record<CalendarEventColor, string> = {
  indigo: 'border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100',
  blue: 'border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100',
  emerald: 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100',
  amber: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100',
  rose: 'border-rose-300 bg-rose-50 text-rose-900 hover:bg-rose-100',
  violet: 'border-violet-300 bg-violet-50 text-violet-900 hover:bg-violet-100',
}

const eventMarkerClasses: Record<CalendarEventColor, string> = {
  indigo: 'bg-indigo-100 text-indigo-900',
  blue: 'bg-blue-100 text-blue-900',
  emerald: 'bg-emerald-100 text-emerald-900',
  amber: 'bg-amber-100 text-amber-950',
  rose: 'bg-rose-100 text-rose-900',
  violet: 'bg-violet-100 text-violet-900',
}

type CalendarItem =
  | { kind: 'event'; event: CalendarEvent; occurrence: CalendarEventOccurrence }
  | { kind: 'todo'; task: TodoItem }

const calendarCopy = {
  en: {
    nav: 'Calendar',
    title: 'Calendar',
    intro: 'Plan your day, week, and month in one place.',
    storageNotice: 'Your events and notes are saved only in this browser and on this device. They are not synced or uploaded.',
    storageError: 'This browser could not load or save your calendar. Your existing data was left untouched.',
    eventSaveError: 'Your changes were not saved. The event remains open; try again or copy its details before closing.',
    todoStorageError: 'Daily task lists could not be loaded, so they are not shown on the calendar.',
    notesHeading: 'Notes',
    notesLoading: 'Loading notes…',
    noSavedNotes: 'There are no saved notes yet.',
    chooseNote: 'Select a note to preview its contents.',
    notesStorageError: 'Saved notes could not be loaded.',
    untitledNote: 'Untitled note',
    notesListLabel: 'Saved notes',
    noteContentLabel: 'Note content',
    breadcrumb: 'Breadcrumb',
    viewLabel: 'Calendar view',
    monthKeyboardHint: 'Use the arrow keys to select a date. The new event button follows the selected date.',
    scrollHint: 'Scroll horizontally to see all days.',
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
    eventColor: 'Event color',
    colors: { indigo: 'Indigo', blue: 'Blue', emerald: 'Emerald', amber: 'Amber', rose: 'Rose', violet: 'Violet' },
    taskLabel: 'Task',
    completedLabel: 'Completed',
    date: 'Date',
    endDate: 'End date',
    repeat: 'Repeat',
    doesNotRepeat: 'Does not repeat',
    customRepeat: 'Custom interval',
    repeatEvery: 'Repeat every',
    repeatDays: 'days',
    repeatWeeks: 'weeks',
    repeatMonths: 'months',
    repeatEnd: 'End repetition',
    never: 'Never',
    onDate: 'On a date',
    afterCount: 'After a number of occurrences',
    repeatUntilDate: 'Repeat until',
    repeatCountLabel: 'Number of occurrences',
    repeatPatternHint: 'Weekly events use the weekday of the start date. Monthly events use the same day, or the last day of a shorter month.',
    recurringSeriesNote: 'Editing or deleting this event applies to the whole series.',
    invalidRecurrence: 'Check the repeat interval and end condition.',
    repeats: 'Repeats',
    deleteRecurringConfirm: 'Delete this recurring event and its whole series?',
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
    storageNotice: 'Seus eventos e notas ficam salvos somente neste navegador e dispositivo. Eles não são enviados nem sincronizados.',
    storageError: 'Este navegador não conseguiu carregar ou salvar seu calendário. Os dados existentes foram mantidos.',
    eventSaveError: 'As alterações não foram salvas. O evento continua aberto; tente novamente ou copie os detalhes antes de fechar.',
    todoStorageError: 'Não foi possível carregar as listas de tarefas diárias; por isso, elas não aparecem no calendário.',
    notesHeading: 'Notas',
    notesLoading: 'Carregando notas…',
    noSavedNotes: 'Ainda não há notas salvas.',
    chooseNote: 'Selecione uma nota para ver o conteúdo.',
    notesStorageError: 'Não foi possível carregar as notas salvas.',
    untitledNote: 'Nota sem título',
    notesListLabel: 'Notas salvas',
    noteContentLabel: 'Conteúdo da nota',
    breadcrumb: 'Navegação estrutural',
    viewLabel: 'Visualização do calendário',
    monthKeyboardHint: 'Use as setas para selecionar uma data. O botão de novo evento vem depois da data selecionada.',
    scrollHint: 'Role horizontalmente para ver todos os dias.',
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
    eventColor: 'Cor do evento',
    colors: { indigo: 'Índigo', blue: 'Azul', emerald: 'Esmeralda', amber: 'Âmbar', rose: 'Rosa', violet: 'Violeta' },
    taskLabel: 'Tarefa',
    completedLabel: 'Concluída',
    date: 'Data',
    endDate: 'Data final',
    repeat: 'Repetir',
    doesNotRepeat: 'Não se repete',
    customRepeat: 'Intervalo personalizado',
    repeatEvery: 'Repetir a cada',
    repeatDays: 'dias',
    repeatWeeks: 'semanas',
    repeatMonths: 'meses',
    repeatEnd: 'Fim da repetição',
    never: 'Nunca',
    onDate: 'Em uma data',
    afterCount: 'Após um número de ocorrências',
    repeatUntilDate: 'Repetir até',
    repeatCountLabel: 'Número de ocorrências',
    repeatPatternHint: 'Eventos semanais usam o dia da semana da data inicial. Eventos mensais usam o mesmo dia ou o último dia de um mês mais curto.',
    recurringSeriesNote: 'Editar ou excluir este evento altera toda a série.',
    invalidRecurrence: 'Confira o intervalo e o fim da repetição.',
    repeats: 'Repetição',
    deleteRecurringConfirm: 'Excluir este evento recorrente e toda a série?',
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
    storageNotice: 'Tus eventos y notas se guardan solo en este navegador y dispositivo. No se envían ni se sincronizan.',
    storageError: 'Este navegador no pudo cargar o guardar tu calendario. Los datos existentes se conservaron.',
    eventSaveError: 'Los cambios no se guardaron. El evento sigue abierto; inténtalo de nuevo o copia sus detalles antes de cerrar.',
    todoStorageError: 'No se pudieron cargar las listas de tareas diarias, por lo que no aparecen en el calendario.',
    notesHeading: 'Notas',
    notesLoading: 'Cargando notas…',
    noSavedNotes: 'Todavía no hay notas guardadas.',
    chooseNote: 'Selecciona una nota para ver su contenido.',
    notesStorageError: 'No se pudieron cargar las notas guardadas.',
    untitledNote: 'Nota sin título',
    notesListLabel: 'Notas guardadas',
    noteContentLabel: 'Contenido de la nota',
    breadcrumb: 'Ruta de navegación',
    viewLabel: 'Vista del calendario',
    monthKeyboardHint: 'Usa las flechas para seleccionar una fecha. El botón de nuevo evento sigue a la fecha seleccionada.',
    scrollHint: 'Desplázate horizontalmente para ver todos los días.',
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
    eventColor: 'Color del evento',
    colors: { indigo: 'Índigo', blue: 'Azul', emerald: 'Esmeralda', amber: 'Ámbar', rose: 'Rosa', violet: 'Violeta' },
    taskLabel: 'Tarea',
    completedLabel: 'Completada',
    date: 'Fecha',
    endDate: 'Fecha de finalización',
    repeat: 'Repetir',
    doesNotRepeat: 'No se repite',
    customRepeat: 'Intervalo personalizado',
    repeatEvery: 'Repetir cada',
    repeatDays: 'días',
    repeatWeeks: 'semanas',
    repeatMonths: 'meses',
    repeatEnd: 'Fin de la repetición',
    never: 'Nunca',
    onDate: 'En una fecha',
    afterCount: 'Después de un número de repeticiones',
    repeatUntilDate: 'Repetir hasta',
    repeatCountLabel: 'Número de repeticiones',
    repeatPatternHint: 'Los eventos semanales usan el día de la semana de la fecha inicial. Los mensuales usan el mismo día o el último día de un mes más corto.',
    recurringSeriesNote: 'Editar o eliminar este evento afecta a toda la serie.',
    invalidRecurrence: 'Comprueba el intervalo y el fin de la repetición.',
    repeats: 'Se repite',
    deleteRecurringConfirm: '¿Eliminar este evento recurrente y toda la serie?',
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
    storageNotice: 'Vos événements et notes sont enregistrés uniquement dans ce navigateur et sur cet appareil. Ils ne sont ni envoyés ni synchronisés.',
    storageError: 'Ce navigateur n’a pas pu charger ou enregistrer votre calendrier. Les données existantes ont été conservées.',
    eventSaveError: 'Les modifications n’ont pas été enregistrées. L’événement reste ouvert ; réessayez ou copiez ses détails avant de fermer.',
    todoStorageError: 'Les listes de tâches quotidiennes n’ont pas pu être chargées et ne s’affichent donc pas dans le calendrier.',
    notesHeading: 'Notes',
    notesLoading: 'Chargement des notes…',
    noSavedNotes: 'Aucune note enregistrée pour le moment.',
    chooseNote: 'Sélectionnez une note pour afficher son contenu.',
    notesStorageError: 'Impossible de charger les notes enregistrées.',
    untitledNote: 'Note sans titre',
    notesListLabel: 'Notes enregistrées',
    noteContentLabel: 'Contenu de la note',
    breadcrumb: 'Fil d’Ariane',
    viewLabel: 'Vue du calendrier',
    monthKeyboardHint: 'Utilisez les flèches pour sélectionner une date. Le bouton de nouvel événement suit la date sélectionnée.',
    scrollHint: 'Faites défiler horizontalement pour voir tous les jours.',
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
    eventColor: 'Couleur de l’événement',
    colors: { indigo: 'Indigo', blue: 'Bleu', emerald: 'Émeraude', amber: 'Ambre', rose: 'Rose', violet: 'Violet' },
    taskLabel: 'Tâche',
    completedLabel: 'Terminée',
    date: 'Date',
    endDate: 'Date de fin',
    repeat: 'Répétition',
    doesNotRepeat: 'Ne se répète pas',
    customRepeat: 'Intervalle personnalisé',
    repeatEvery: 'Répéter tous les',
    repeatDays: 'jours',
    repeatWeeks: 'semaines',
    repeatMonths: 'mois',
    repeatEnd: 'Fin de la répétition',
    never: 'Jamais',
    onDate: 'À une date',
    afterCount: 'Après un nombre de répétitions',
    repeatUntilDate: 'Répéter jusqu’au',
    repeatCountLabel: 'Nombre de répétitions',
    repeatPatternHint: 'Les événements hebdomadaires reprennent le jour de la semaine de la date de début. Les événements mensuels reprennent le même jour, ou le dernier jour d’un mois plus court.',
    recurringSeriesNote: 'Modifier ou supprimer cet événement affecte toute la série.',
    invalidRecurrence: 'Vérifiez l’intervalle et la fin de la répétition.',
    repeats: 'Répétition',
    deleteRecurringConfirm: 'Supprimer cet événement récurrent et toute sa série ?',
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
    storageNotice: '日程和笔记仅保存在此浏览器和设备中，不会上传或同步。',
    storageError: '此浏览器无法读取或保存日历，现有数据未被覆盖。',
    eventSaveError: '更改未保存。日程仍处于打开状态；请重试或在关闭前复制详情。',
    todoStorageError: '无法加载每日任务清单，因此任务不会显示在日历中。',
    notesHeading: '笔记',
    notesLoading: '正在加载笔记…',
    noSavedNotes: '还没有保存的笔记。',
    chooseNote: '选择一条笔记以预览内容。',
    notesStorageError: '无法加载已保存的笔记。',
    untitledNote: '无标题笔记',
    notesListLabel: '已保存的笔记',
    noteContentLabel: '笔记内容',
    breadcrumb: '面包屑导航',
    viewLabel: '日历视图',
    monthKeyboardHint: '使用方向键选择日期。新建日程按钮位于所选日期之后。',
    scrollHint: '水平滚动以查看所有日期。',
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
    eventColor: '日程颜色',
    colors: { indigo: '靛蓝', blue: '蓝色', emerald: '翠绿', amber: '琥珀', rose: '玫瑰', violet: '紫罗兰' },
    taskLabel: '任务',
    completedLabel: '已完成',
    date: '日期',
    endDate: '结束日期',
    repeat: '重复',
    doesNotRepeat: '不重复',
    customRepeat: '自定义间隔',
    repeatEvery: '每隔',
    repeatDays: '天',
    repeatWeeks: '周',
    repeatMonths: '个月',
    repeatEnd: '重复结束',
    never: '永不',
    onDate: '指定日期',
    afterCount: '指定重复次数后',
    repeatUntilDate: '重复至',
    repeatCountLabel: '重复次数',
    repeatPatternHint: '每周按开始日期对应的星期重复；每月按同一日期重复，较短月份则使用最后一天。',
    recurringSeriesNote: '编辑或删除此日程会影响整个重复系列。',
    invalidRecurrence: '请检查重复间隔和结束条件。',
    repeats: '重复',
    deleteRecurringConfirm: '确定删除此重复日程及整个系列吗？',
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
} satisfies Record<
  Locale,
  { colors: Record<CalendarEventColor, string>; [key: string]: string | Record<CalendarEventColor, string> }
>

type EventDraft = Omit<CalendarEvent, 'id'>

function getDefaultDraft(date: Date): EventDraft {
  return {
    title: '',
    date: getCalendarDateKey(date),
    endDate: getCalendarDateKey(date),
    color: 'indigo',
    startTime: '09:00',
    endTime: '10:00',
    description: '',
  }
}

function getDefaultRecurrence(): CalendarRecurrence {
  return {
    interval: 1,
    unit: 'week',
    end: { type: 'never' },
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
  const [todoItemsByDate, setTodoItemsByDate] = useState<TodoLists>({})
  const [savedNotes, setSavedNotes] = useState<BrowserNote[]>([])
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)
  const [todoStorageError, setTodoStorageError] = useState(false)
  const [eventsLoaded, setEventsLoaded] = useState(false)
  const [storageError, setStorageError] = useState(false)
  const [storageConflict, setStorageConflict] = useState(false)
  const storedEventsRef = useRef<string | null | undefined>(undefined)
  const [notesLoaded, setNotesLoaded] = useState(false)
  const [notesStorageError, setNotesStorageError] = useState(false)
  const [editorEventId, setEditorEventId] = useState<string | null>(null)
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [draft, setDraft] = useState<EventDraft>(() => getDefaultDraft(new Date()))
  const [validationMessage, setValidationMessage] = useState('')
  const editorRef = useRef<HTMLElement>(null)
  const eventSaveErrorRef = useRef<HTMLParagraphElement>(null)
  const validationErrorRef = useRef<HTMLParagraphElement>(null)
  const editorOpenerRef = useRef<HTMLElement | null>(null)
  const newEventButtonRef = useRef<HTMLButtonElement>(null)
  const selectedMonthDateRef = useRef<HTMLButtonElement>(null)
  const focusSelectedMonthDateRef = useRef(false)

  useEffect(() => {
    if (view === 'month' && focusSelectedMonthDateRef.current) {
      focusSelectedMonthDateRef.current = false
      selectedMonthDateRef.current?.focus()
    }
  }, [selectedDate, view])

  useEffect(() => {
    if (isEditorOpen && (storageError || storageConflict)) eventSaveErrorRef.current?.focus()
  }, [isEditorOpen, storageError, storageConflict])

  useEffect(() => {
    if (isEditorOpen && validationMessage) validationErrorRef.current?.focus()
  }, [isEditorOpen, validationMessage])

  useEffect(() => {
    if (!isEditorOpen) return
    const editor = editorRef.current
    if (!editor) return
    const newEventButton = newEventButtonRef.current

    const focusableSelector = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])'
    const focusInitial = () => editor.querySelector<HTMLElement>('input[required]')?.focus()
    focusInitial()

    function handleKeyDown(event: KeyboardEvent) {
      if (event.defaultPrevented || event.isComposing) return
      if (event.key === 'Escape') {
        event.preventDefault()
        setEditorEventId(null)
        setValidationMessage('')
        setIsEditorOpen(false)
      } else if (event.key === 'Tab') {
        const focusable = [...editor!.querySelectorAll<HTMLElement>(focusableSelector)]
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last?.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first?.focus()
        }
      }
    }

    function handleFocusIn(event: FocusEvent) {
      if (event.target instanceof window.Node && !editor!.contains(event.target)) focusInitial()
    }

    document.addEventListener('keydown', handleKeyDown)
    document.addEventListener('focusin', handleFocusIn)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.removeEventListener('focusin', handleFocusIn)
      const opener = editorOpenerRef.current
      if (opener?.isConnected && !opener.matches(':disabled')) opener.focus()
      else newEventButton?.focus()
    }
  }, [isEditorOpen])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        const savedEvents = window.localStorage.getItem(CALENDAR_EVENTS_STORAGE_KEY)
        const parsedEvents = parseCalendarEvents(savedEvents ?? '')
        storedEventsRef.current = savedEvents
        setEvents(parsedEvents)
      } catch (error) {
        console.error('Unable to load saved calendar events.', error)
        setStorageError(true)
      }
      try {
        const savedTodoLists = window.localStorage.getItem(TODO_STORAGE_KEY)
        setTodoItemsByDate(savedTodoLists ? parseTodoLists(savedTodoLists) : {})
        setTodoStorageError(false)
      } catch (error) {
        console.error('Unable to load daily task lists for the calendar.', error)
        setTodoStorageError(true)
      }
      setEventsLoaded(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [])

  useEffect(() => {
    function handleStorageChange(event: StorageEvent) {
      if ((event.key !== CALENDAR_EVENTS_STORAGE_KEY && event.key !== null) || storedEventsRef.current === undefined) return
      try {
        if (window.localStorage.getItem(CALENDAR_EVENTS_STORAGE_KEY) !== storedEventsRef.current) {
          setStorageConflict(true)
        }
      } catch (error) {
        console.error('Unable to check for calendar changes in another tab.', error)
        setStorageError(true)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [])

  useEffect(() => {
    function handleWorkspaceStorageChanged(event: Event) {
      const { keys } = (event as CustomEvent<{ keys: string[] }>).detail
      if (keys.includes(CALENDAR_EVENTS_STORAGE_KEY)) {
        try {
          const storedEvents = window.localStorage.getItem(CALENDAR_EVENTS_STORAGE_KEY)
          const nextEvents = parseCalendarEvents(storedEvents ?? '')
          storedEventsRef.current = storedEvents
          setEvents(nextEvents)
          setStorageConflict(false)
          setStorageError(false)
        } catch (error) {
          console.error('Unable to apply synchronized calendar events.', error)
          setStorageError(true)
        }
      }

      if (keys.includes(TODO_STORAGE_KEY)) {
        try {
          const storedLists = window.localStorage.getItem(TODO_STORAGE_KEY)
          setTodoItemsByDate(storedLists ? parseTodoLists(storedLists) : {})
          setTodoStorageError(false)
        } catch (error) {
          console.error('Unable to apply synchronized daily task lists to the calendar.', error)
          setTodoStorageError(true)
        }
      }

      if (keys.includes(BROWSER_NOTEPAD_STORAGE_KEY)) {
        try {
          const storedNotes = window.localStorage.getItem(BROWSER_NOTEPAD_STORAGE_KEY)
          const nextNotes = parseBrowserNotes(storedNotes ?? '', text.untitledNote)
          setSavedNotes(nextNotes)
          setSelectedNoteId((current) => (
            current && nextNotes.some((note) => note.id === current) ? current : null
          ))
          setNotesStorageError(false)
        } catch (error) {
          console.error('Unable to apply synchronized notes to the calendar.', error)
          setNotesStorageError(true)
        }
      }
    }

    window.addEventListener(WORKSPACE_STORAGE_CHANGED_EVENT, handleWorkspaceStorageChanged)
    return () => window.removeEventListener(WORKSPACE_STORAGE_CHANGED_EVENT, handleWorkspaceStorageChanged)
  }, [text.untitledNote])

  useEffect(() => {
    function handleStorageChange(event: StorageEvent) {
      if (event.key !== TODO_STORAGE_KEY) return
      try {
        setTodoItemsByDate(event.newValue ? parseTodoLists(event.newValue) : {})
        setTodoStorageError(false)
      } catch (error) {
        console.error('Unable to update daily task lists in the calendar.', error)
        setTodoStorageError(true)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [])

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      try {
        setSavedNotes(parseBrowserNotes(
          window.localStorage.getItem(BROWSER_NOTEPAD_STORAGE_KEY) ?? '',
          text.untitledNote,
        ))
        setNotesStorageError(false)
      } catch (error) {
        console.error('Unable to load saved browser notes for the calendar.', error)
        setNotesStorageError(true)
      }
      setNotesLoaded(true)
    })
    return () => window.cancelAnimationFrame(frame)
  }, [text.untitledNote])

  useEffect(() => {
    function handleStorageChange(event: StorageEvent) {
      if (event.key !== BROWSER_NOTEPAD_STORAGE_KEY && event.key !== null) return
      try {
        const nextNotes = parseBrowserNotes(event.newValue ?? '', text.untitledNote)
        setSavedNotes(nextNotes)
        setSelectedNoteId((current) => (
          current && nextNotes.some((note) => note.id === current) ? current : null
        ))
        setNotesStorageError(false)
      } catch (error) {
        console.error('Unable to update saved browser notes in the calendar.', error)
        setNotesStorageError(true)
      }
    }

    window.addEventListener('storage', handleStorageChange)
    return () => window.removeEventListener('storage', handleStorageChange)
  }, [text.untitledNote])

  const orderedEvents = useMemo(() => sortEvents(events), [events])
  const orderedNotes = useMemo(
    () => [...savedNotes].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt)),
    [savedNotes],
  )
  const weekdays = useMemo(() => getCalendarWeekdayLabels(locale), [locale])
  const selectedNote = savedNotes.find((note) => note.id === selectedNoteId)

  function persistEvents(nextEvents: CalendarEvent[]) {
    try {
      if (storageConflict || window.localStorage.getItem(CALENDAR_EVENTS_STORAGE_KEY) !== storedEventsRef.current) {
        setStorageConflict(true)
        return false
      }
      const serialized = serializeCalendarEvents(nextEvents)
      setWorkspaceStorageItem(CALENDAR_EVENTS_STORAGE_KEY, serialized)
      storedEventsRef.current = serialized
      setEvents(nextEvents)
      setStorageError(false)
      return true
    } catch (error) {
      console.error('Unable to save calendar events.', error)
      setStorageError(true)
      return false
    }
  }

  function openNewEvent(date: Date, opener: HTMLButtonElement) {
    if (!eventsLoaded || storageError || storageConflict) return
    editorOpenerRef.current = opener
    setEditorEventId(null)
    setDraft({ ...getDefaultDraft(date), color: getCalendarEventColor(events.length) })
    setValidationMessage('')
    setSelectedDate(date)
    setIsEditorOpen(true)
  }

  function openEvent(event: CalendarEvent, opener: HTMLButtonElement) {
    if (!eventsLoaded || storageError || storageConflict) return
    editorOpenerRef.current = opener
    setEditorEventId(event.id)
    setDraft({
      title: event.title,
      date: event.date,
      endDate: event.endDate,
      color: event.color,
      startTime: event.startTime,
      endTime: event.endTime,
      description: event.description,
      ...(event.recurrence ? { recurrence: event.recurrence } : {}),
    })
    setValidationMessage('')
    setIsEditorOpen(true)
  }

  function closeEditor() {
    setEditorEventId(null)
    setValidationMessage('')
    setIsEditorOpen(false)
  }

  function changeRepeatMode(mode: string) {
    setDraft((current) => {
      if (mode === 'none') {
        const nextDraft = { ...current }
        delete nextDraft.recurrence
        return nextDraft
      }
      return {
        ...current,
        recurrence: current.recurrence ?? getDefaultRecurrence(),
      }
    })
  }

  function changeRecurrenceUnit(unit: string) {
    if (unit !== 'day' && unit !== 'week' && unit !== 'month') return
    setDraft((current) => current.recurrence
      ? { ...current, recurrence: { ...current.recurrence, unit } }
      : current,
    )
  }

  function changeRecurrenceEnd(endType: string) {
    setDraft((current) => {
      if (!current.recurrence) return current

      let end: CalendarRecurrenceEnd
      if (endType === 'date') {
        end = {
          type: 'date',
          date: current.recurrence.end.type === 'date'
            ? current.recurrence.end.date
            : current.date,
        }
      } else if (endType === 'count') {
        end = {
          type: 'count',
          count: current.recurrence.end.type === 'count'
            ? current.recurrence.end.count
            : 10,
        }
      } else if (endType === 'never') {
        end = { type: 'never' }
      } else {
        return current
      }

      return {
        ...current,
        recurrence: { ...current.recurrence, end },
      }
    })
  }

  function handleSaveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    function showValidationError(message: string) {
      if (validationMessage === message) validationErrorRef.current?.focus()
      setValidationMessage(message)
    }

    if (draft.endDate < draft.date) {
      showValidationError(text.invalidDateRange)
      return
    }
    if (draft.endTime <= draft.startTime) {
      showValidationError(text.invalidTime)
      return
    }
    if (draft.recurrence && !isValidCalendarRecurrence(draft.recurrence, draft.date)) {
      showValidationError(text.invalidRecurrence)
      return
    }

    const savedEvent: CalendarEvent = {
      id: editorEventId ?? createCalendarEventId(),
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
    const eventToDelete = events.find((event) => event.id === editorEventId)
    if (
      !editorEventId ||
      !window.confirm(eventToDelete?.recurrence ? text.deleteRecurringConfirm : text.deleteConfirm)
    ) return
    const nextEvents = events.filter((event) => event.id !== editorEventId)
    if (persistEvents(nextEvents)) closeEditor()
  }

  function changePeriod(direction: -1 | 1) {
    setSelectedDate((current) => shiftCalendarDate(current, view, direction))
  }

  function navigateMonthDate(event: ReactKeyboardEvent<HTMLButtonElement>, date: Date) {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
    const offset = event.key === 'ArrowLeft' ? -1
      : event.key === 'ArrowRight' ? 1
        : event.key === 'ArrowUp' ? -7
          : event.key === 'ArrowDown' ? 7 : 0
    if (!offset) return
    event.preventDefault()
    const nextDate = new Date(date)
    nextDate.setDate(nextDate.getDate() + offset)
    focusSelectedMonthDateRef.current = true
    setSelectedDate(nextDate)
  }

  function getEvents(date: Date) {
    const key = getCalendarDateKey(date)
    return orderedEvents.flatMap((event) => {
      const occurrence = getCalendarEventOccurrence(event, key)
      return occurrence ? [{ event, occurrence }] : []
    })
  }

  function getCalendarItems(date: Date): CalendarItem[] {
    return [
      ...getEvents(date).map(({ event, occurrence }) => ({
        kind: 'event' as const,
        event,
        occurrence,
      })),
      ...(todoItemsByDate[getCalendarDateKey(date)] ?? []).map((task) => ({
        kind: 'todo' as const,
        task,
      })),
    ]
  }

  function getCalendarMarkerClass(date: Date) {
    const firstItem = getCalendarItems(date)[0]
    if (!firstItem) return ''
    return firstItem.kind === 'event'
      ? eventMarkerClasses[firstItem.event.color]
      : 'bg-cyan-100 text-cyan-950'
  }

  const monthDates = getCalendarMonthDates(selectedDate)
  const weekDates = getCalendarWeekDates(selectedDate)
  const monthNames = Array.from({ length: 12 }, (_, month) =>
    new Intl.DateTimeFormat(locale, { month: 'long' }).format(
      new Date(selectedDate.getFullYear(), month, 1),
    ),
  )
  const editingEvent = editorEventId !== null

  function renderEventButton(
    event: CalendarEvent,
    occurrence: CalendarEventOccurrence,
    date: Date,
    compact = false,
  ) {
    const dateKey = getCalendarDateKey(date)
    const isMultiDay = occurrence.endDate > occurrence.startDate
    const timeLabel = !isMultiDay || dateKey === occurrence.startDate
      ? event.startTime
      : dateKey === occurrence.endDate
        ? event.endTime
        : text.allDay
    return (
      <button
        key={event.id}
        type="button"
        onClick={(clickEvent) => openEvent(event, clickEvent.currentTarget)}
        disabled={!eventsLoaded || storageError || storageConflict}
        className={`block w-full truncate rounded-md border-l-2 px-2 py-1 text-left text-xs transition disabled:cursor-not-allowed ${focusRingClasses} ${eventColorClasses[event.color]} ${
          compact ? 'mt-1' : 'mt-2'
        }`}
        aria-label={`${timeLabel} ${event.title}${event.recurrence ? `, ${text.repeats}` : ''}`}
      >
        <span className="font-semibold">{timeLabel}</span>{' '}
        <span>
          {event.title}
          {event.recurrence ? <Repeat className="ml-1 inline h-3 w-3" aria-hidden="true" /> : null}
        </span>
      </button>
    )
  }

  function renderCalendarItem(item: CalendarItem, date: Date, compact = false) {
    if (item.kind === 'event') {
      return renderEventButton(item.event, item.occurrence, date, compact)
    }

    return (
      <div
        key={`todo-${item.task.id}`}
        aria-label={`${text.taskLabel}: ${item.task.text}${item.task.completed ? `, ${text.completedLabel}` : ''}`}
        className={`flex w-full items-center gap-1 truncate rounded-md border-l-2 border-cyan-400 bg-cyan-50 px-2 py-1 text-xs text-cyan-950 ${
          item.task.completed ? 'line-through opacity-70' : ''
        } ${compact ? 'mt-1' : 'mt-2'}`}
      >
        <span aria-hidden="true" className="shrink-0">{item.task.completed ? '✓' : '○'}</span>
        <span className="truncate">{item.task.text}</span>
      </div>
    )
  }

  function renderDateEvents(date: Date, compact = false) {
    const items = getCalendarItems(date)
    if (!items.length) {
      return storageError || storageConflict || todoStorageError
        ? null
        : <p className="mt-3 text-xs text-slate-400">{text.noEvents}</p>
    }
    return (
      <div className={compact ? 'mt-1 space-y-1' : 'space-y-2'}>
        {items.map((item) => renderCalendarItem(item, date, compact))}
      </div>
    )
  }

  return (
    <section className="space-y-6">
      <nav aria-label={text.breadcrumb} className="flex items-center gap-2 text-sm text-slate-600">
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

      {(storageError || storageConflict) && !isEditorOpen ? (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
          {storageConflict ? storageConflictMessage[locale] : text.storageError}
        </p>
      ) : null}
      {todoStorageError ? (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          {text.todoStorageError}
        </p>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section aria-label={text.title} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-4 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDate(new Date())}
              className={`rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 ${focusRingClasses}`}
            >
              {text.today}
            </button>
            <button
              type="button"
              onClick={() => changePeriod(-1)}
              aria-label={text.previous}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 ${focusRingClasses}`}
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => changePeriod(1)}
              aria-label={text.next}
              className={`flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition hover:bg-slate-50 ${focusRingClasses}`}
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <h2 className="min-w-[12rem] text-lg font-semibold text-slate-900" aria-live="polite">
              {formatCalendarRange(selectedDate, view, locale)}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 p-1" role="group" aria-label={text.viewLabel}>
              {(['day', 'week', 'month', 'year'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-pressed={view === option}
                  onClick={() => setView(option)}
                  className={`rounded-md px-2.5 py-1.5 text-sm transition sm:px-3 ${focusRingClasses} ${
                    view === option ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {text[option]}
                </button>
              ))}
            </div>
            <button
              ref={newEventButtonRef}
              type="button"
              onClick={(event) => openNewEvent(selectedDate, event.currentTarget)}
              disabled={!eventsLoaded || storageError || storageConflict}
              className={`inline-flex items-center gap-2 rounded-lg bg-slate-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 ${focusRingClasses}`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {text.addEvent}
            </button>
          </div>
        </div>

        {view === 'month' ? (
          <p id="calendar-month-keyboard-hint" className="px-4 pb-2 text-xs text-slate-600">
            {text.monthKeyboardHint}
          </p>
        ) : null}
        {view === 'month' || view === 'week' ? (
          <p className="px-4 pb-2 text-xs text-slate-600 sm:hidden">{text.scrollHint}</p>
        ) : null}

        {view === 'month' ? (
          <div className="overflow-x-auto">
            <div className="min-w-[560px] sm:min-w-[700px]">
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
                          ref={isSelected ? selectedMonthDateRef : undefined}
                          type="button"
                          onClick={() => setSelectedDate(date)}
                          onKeyDown={(event) => navigateMonthDate(event, date)}
                          tabIndex={isSelected ? 0 : -1}
                          aria-label={new Intl.DateTimeFormat(locale, { dateStyle: 'full' }).format(date)}
                          aria-describedby="calendar-month-keyboard-hint"
                          aria-current={isToday ? 'date' : undefined}
                          aria-pressed={isSelected}
                          className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1 text-sm ${focusRingClasses} ${
                            isToday ? 'bg-slate-900 font-semibold text-white' : `${isSelected ? 'ring-1 ring-slate-400 ' : ''}${isCurrentMonth ? 'text-slate-700 hover:bg-slate-100' : 'text-slate-400 hover:bg-white'}`
                          }`}
                        >
                          {formatDay(date, locale)}
                        </button>
                        <button
                          type="button"
                          onClick={(event) => openNewEvent(date, event.currentTarget)}
                          tabIndex={isSelected ? 0 : -1}
                          disabled={!eventsLoaded || storageError || storageConflict}
                          aria-label={`${text.addEvent}: ${new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)}`}
                          className={`flex h-7 w-7 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-40 ${focusRingClasses}`}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-1 max-h-20 overflow-y-auto">
                        {getCalendarItems(date).map((item) => renderCalendarItem(item, date, true))}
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
            <div className="grid min-w-[560px] grid-cols-7 divide-x divide-slate-100 sm:min-w-[700px]">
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
                      aria-current={isToday ? 'date' : undefined}
                      aria-pressed={isSelected}
                      className={`flex w-full flex-col items-center rounded-lg py-2 text-sm text-slate-600 hover:bg-slate-50 ${focusRingClasses}`}
                    >
                      <span className="text-xs uppercase text-slate-500">{weekdays[index]}</span>
                      <span className={`mt-1 flex h-8 w-8 items-center justify-center rounded-full ${isToday ? 'bg-slate-900 font-semibold text-white' : isSelected ? 'ring-1 ring-slate-400 text-slate-800' : 'text-slate-800'}`}>
                        {formatDay(date, locale)}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={(event) => openNewEvent(date, event.currentTarget)}
                      disabled={!eventsLoaded || storageError || storageConflict}
                      className={`mt-2 flex w-full items-center justify-center rounded-md border border-dashed border-slate-200 py-2 text-slate-400 hover:border-slate-400 hover:text-slate-700 disabled:opacity-40 ${focusRingClasses}`}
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
            {getCalendarItems(selectedDate).length ? (
              <div className="divide-y divide-slate-100">
                {getCalendarItems(selectedDate).map((item) => item.kind === 'todo' ? (
                  <div
                    key={`todo-${item.task.id}`}
                    aria-label={`${text.taskLabel}: ${item.task.text}${item.task.completed ? `, ${text.completedLabel}` : ''}`}
                    className={`flex w-full gap-4 py-4 text-left ${item.task.completed ? 'opacity-70' : ''}`}
                  >
                    <span aria-hidden="true" className="w-24 shrink-0 pt-0.5 text-center text-sm text-cyan-800">
                      {item.task.completed ? '✓' : '○'}
                    </span>
                    <span className={`min-w-0 flex-1 border-l-2 border-cyan-400 pl-4 text-slate-900 ${item.task.completed ? 'line-through' : ''}`}>
                      <span className="block font-semibold">{item.task.text}</span>
                      <span className="mt-1 block text-xs text-cyan-800">{text.taskLabel}</span>
                    </span>
                  </div>
                ) : (
                  <button
                    key={item.event.id}
                    type="button"
                    onClick={(event) => openEvent(item.event, event.currentTarget)}
                    disabled={storageError || storageConflict}
                    aria-label={`${item.event.title}${item.event.recurrence ? `, ${text.repeats}` : ''}`}
                    className={`flex w-full gap-4 py-4 text-left transition ${eventColorClasses[item.event.color]}`}
                  >
                    <span className="w-24 shrink-0 pt-0.5 text-sm font-medium">
                      {item.occurrence.startDate === item.occurrence.endDate
                        ? `${item.event.startTime} – ${item.event.endTime}`
                        : getCalendarDateKey(selectedDate) === item.occurrence.startDate
                          ? item.event.startTime
                          : getCalendarDateKey(selectedDate) === item.occurrence.endDate
                            ? item.event.endTime
                            : text.allDay}
                    </span>
                    <span className="min-w-0 flex-1 border-l-2 border-current pl-4">
                      <span className="block break-words font-semibold">
                        {item.event.title}
                        {item.event.recurrence ? <Repeat className="ml-1 inline h-3 w-3" aria-hidden="true" /> : null}
                      </span>
                      {item.event.description ? <span className="mt-1 block whitespace-pre-wrap break-words text-sm">{item.event.description}</span> : null}
                    </span>
                  </button>
                ))}
              </div>
            ) : !storageError && !storageConflict && !todoStorageError ? (
              <p className="py-12 text-center text-sm text-slate-500">{text.noEvents}</p>
            ) : null}
          </section>
        ) : null}

        {view === 'year' ? (
          <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2 sm:p-6 lg:grid-cols-3">
            {monthNames.map((monthName, month) => {
              const firstDay = new Date(selectedDate.getFullYear(), month, 1)
              const days = getCalendarMonthDates(firstDay).filter((date) => date.getMonth() === month)
              const eventCount = new Set(days.flatMap((date) => getCalendarItems(date).map((item) =>
                item.kind === 'event' ? item.event.id : `todo-${item.task.id}`,
              ))).size
              return (
                <button
                  key={monthName}
                  type="button"
                  onClick={() => {
                    setSelectedDate(firstDay)
                    setView('month')
                  }}
                  aria-label={storageError || storageConflict || todoStorageError
                    ? monthName
                    : `${monthName}, ${eventCount} ${text.monthEvents}`}
                  className={`rounded-xl border border-slate-200 p-4 text-left transition hover:border-slate-400 hover:bg-slate-50 ${focusRingClasses}`}
                >
                  <span className="font-semibold capitalize text-slate-900">{monthName}</span>
                  {!storageError && !storageConflict && !todoStorageError ? (
                    <span className="mt-1 block text-sm text-slate-500">
                      {eventCount} {text.monthEvents}
                    </span>
                  ) : null}
                  <span aria-hidden="true" className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] text-slate-500">
                    {days.map((date) => (
                      <span
                        key={getCalendarDateKey(date)}
                        className={`rounded-full font-semibold ${getCalendarMarkerClass(date)}`}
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

      <aside
        aria-labelledby="calendar-notes-heading"
        className="min-w-0 self-start rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
      >
        <h2 id="calendar-notes-heading" className="text-lg font-semibold text-slate-900">
          {text.notesHeading}
        </h2>
        {notesStorageError ? (
          <p role="alert" className="mt-3 text-sm text-rose-700">{text.notesStorageError}</p>
        ) : !notesLoaded ? (
          <p role="status" className="mt-3 text-sm text-slate-500">{text.notesLoading}</p>
        ) : orderedNotes.length ? (
          <div className="mt-4 space-y-4">
            <ul aria-label={text.notesListLabel} className="max-h-64 space-y-1 overflow-y-auto">
              {orderedNotes.map((note) => {
                const isSelected = selectedNoteId === note.id
                return (
                  <li key={note.id}>
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedNoteId(note.id)}
                      className={`w-full rounded-lg px-3 py-2 text-left text-sm transition ${isSelected
                        ? 'bg-slate-100 font-medium text-slate-900'
                        : 'text-slate-600 hover:bg-slate-50'} ${focusRingClasses}`}
                    >
                      <span className="block truncate">{note.title.trim() || text.untitledNote}</span>
                    </button>
                  </li>
                )
              })}
            </ul>
            {selectedNote ? (
              <section
                role="region"
                aria-label={text.noteContentLabel}
                className="max-h-[28rem] overflow-y-auto border-t border-slate-100 pt-4"
              >
                <p className="whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                  {selectedNote.text}
                </p>
              </section>
            ) : (
              <p role="status" className="text-sm text-slate-500">{text.chooseNote}</p>
            )}
          </div>
        ) : (
          <p role="status" className="mt-3 text-sm text-slate-500">{text.noSavedNotes}</p>
        )}
      </aside>
      </div>

      {isEditorOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeEditor()
        }}>
          <section ref={editorRef} role="dialog" aria-modal="true" aria-labelledby="calendar-event-heading" className="max-h-[calc(100vh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="mb-5 flex items-start justify-between gap-4">
              <h2 id="calendar-event-heading" className="text-xl font-semibold text-slate-900">
                {editingEvent ? text.update : text.addEvent}
              </h2>
              <button type="button" onClick={closeEditor} aria-label={text.close} className={`flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 ${focusRingClasses}`}>
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <form
              className="space-y-4"
              onSubmit={handleSaveEvent}
              onChange={() => {
                if (validationMessage) setValidationMessage('')
              }}
            >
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
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium text-slate-700">{text.eventColor}</legend>
                <div className="flex flex-wrap gap-2">
                  {CALENDAR_EVENT_COLORS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      aria-label={`${text.eventColor}: ${text.colors[color]}`}
                      aria-pressed={draft.color === color}
                      onClick={() => setDraft((current) => ({ ...current, color }))}
                      className={`h-8 w-8 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 ${{
                        indigo: 'bg-indigo-500',
                        blue: 'bg-blue-500',
                        emerald: 'bg-emerald-500',
                        amber: 'bg-amber-500',
                        rose: 'bg-rose-500',
                        violet: 'bg-violet-500',
                      }[color]} ${draft.color === color ? 'ring-2 ring-slate-900 ring-offset-2' : ''}`}
                    />
                  ))}
                </div>
              </fieldset>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  {text.date}
                  <input
                    type="date"
                    required
                    value={draft.date}
                    onChange={(event) => setDraft((current) => {
                      const date = event.target.value
                      const nextRecurrence = current.recurrence?.end.type === 'date' &&
                        current.recurrence.end.date < date
                        ? { ...current.recurrence, end: { type: 'date' as const, date } }
                        : current.recurrence
                      return {
                        ...current,
                        date,
                        endDate: current.endDate < date ? date : current.endDate,
                        ...(nextRecurrence ? { recurrence: nextRecurrence } : {}),
                      }
                    })}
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
                    aria-invalid={validationMessage === text.invalidDateRange ? true : undefined}
                    aria-describedby={validationMessage === text.invalidDateRange ? 'calendar-validation-error' : undefined}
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
                    aria-invalid={validationMessage === text.invalidTime ? true : undefined}
                    aria-describedby={validationMessage === text.invalidTime ? 'calendar-validation-error' : undefined}
                    onChange={(event) => setDraft((current) => ({ ...current, endTime: event.target.value }))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  />
                </label>
              </div>
              <div className="space-y-3">
                <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                  {text.repeat}
                  <select
                    value={draft.recurrence ? 'custom' : 'none'}
                    onChange={(event) => changeRepeatMode(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                  >
                    <option value="none">{text.doesNotRepeat}</option>
                    <option value="custom">{text.customRepeat}</option>
                  </select>
                </label>
                {draft.recurrence ? (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                        {text.repeatEvery}
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={1}
                            max={999}
                            required
                            value={draft.recurrence.interval}
                            onChange={(event) => setDraft((current) => current.recurrence
                              ? {
                                  ...current,
                                  recurrence: {
                                    ...current.recurrence,
                                    interval: Number(event.target.value),
                                  },
                                }
                              : current,
                            )}
                            className="w-24 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                          />
                          <select
                            aria-label={text.repeat}
                            value={draft.recurrence.unit}
                            onChange={(event) => changeRecurrenceUnit(event.target.value)}
                            className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                          >
                            <option value="day">{text.repeatDays}</option>
                            <option value="week">{text.repeatWeeks}</option>
                            <option value="month">{text.repeatMonths}</option>
                          </select>
                        </div>
                      </label>
                      <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                        {text.repeatEnd}
                        <select
                          value={draft.recurrence.end.type}
                          onChange={(event) => changeRecurrenceEnd(event.target.value)}
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                        >
                          <option value="never">{text.never}</option>
                          <option value="date">{text.onDate}</option>
                          <option value="count">{text.afterCount}</option>
                        </select>
                      </label>
                      {draft.recurrence.end.type === 'date' ? (
                        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                          {text.repeatUntilDate}
                          <input
                            type="date"
                            required
                            min={draft.date}
                            value={draft.recurrence.end.date}
                            onChange={(event) => setDraft((current) => current.recurrence?.end.type === 'date'
                              ? {
                                  ...current,
                                  recurrence: {
                                    ...current.recurrence,
                                    end: { type: 'date', date: event.target.value },
                                  },
                                }
                              : current,
                            )}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                      ) : null}
                      {draft.recurrence.end.type === 'count' ? (
                        <label className="block space-y-1.5 text-sm font-medium text-slate-700">
                          {text.repeatCountLabel}
                          <input
                            type="number"
                            min={1}
                            max={9999}
                            required
                            value={draft.recurrence.end.count}
                            onChange={(event) => setDraft((current) => current.recurrence?.end.type === 'count'
                              ? {
                                  ...current,
                                  recurrence: {
                                    ...current.recurrence,
                                    end: { type: 'count', count: Number(event.target.value) },
                                  },
                                }
                              : current,
                            )}
                            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
                          />
                        </label>
                      ) : null}
                    </div>
                    <p className="text-xs leading-relaxed text-slate-600">{text.repeatPatternHint}</p>
                    {editingEvent ? (
                      <p className="text-xs font-medium text-slate-700">{text.recurringSeriesNote}</p>
                    ) : null}
                  </div>
                ) : null}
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
              {validationMessage ? (
                <p id="calendar-validation-error" ref={validationErrorRef} role="alert" tabIndex={-1} className="text-sm text-rose-700">
                  {validationMessage}
                </p>
              ) : null}
              {storageError || storageConflict ? (
                <p ref={eventSaveErrorRef} role="alert" tabIndex={-1} className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">
                  {storageConflict ? storageConflictMessage[locale] : text.eventSaveError}
                </p>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div>
                  {editingEvent ? (
                    <button type="button" onClick={handleDeleteEvent} disabled={storageConflict} className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-40 ${focusRingClasses}`}>
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                      {text.delete}
                    </button>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button type="button" onClick={closeEditor} className={`rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 ${focusRingClasses}`}>
                    {text.cancel}
                  </button>
                  <button type="submit" disabled={storageConflict} className={`rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-40 ${focusRingClasses}`}>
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
