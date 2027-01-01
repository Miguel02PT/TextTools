import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMeetingAgenda,
  buildMeetingMinutes,
  compareText,
  cleanText,
  computeMetrics,
  convertCase,
  countGraphemes,
  countSentences,
  countWords,
  formatJsonText,
  getBlogPageCount,
  getBlogPostsForLocale,
  getBlogPaginationItems,
  getBlogPagePath,
  getHomeFeaturedTools,
  formatReadingTime,
  formatTextDiff,
  formatSelectedLinesAsList,
  formatTodoList,
  getLocalDateInputValue,
  getBrowserNoteDownloadFilename,
  getTodoDownloadFilename,
  generateLoremText,
  getKeywordData,
  parseBrowserNotes,
  parseTodoLists,
  serializeBrowserNotes,
  splitSpeechText,
  getToolOutputContent,
  removeDuplicateLines,
  replaceMatches,
  resolveRouteKind,
  sortLines,
} from '../src/tool-logic.ts'

test('homepage tool list stays curated while new tools remain available to All tools', () => {
  const tools = [
    { id: 'word-counter' },
    { id: 'text-sorter' },
    { id: 'meeting-agenda-builder' },
    { id: 'meeting-minutes-builder' },
    { id: 'text-to-speech' },
    { id: 'future-tool' },
  ]

  assert.deepEqual(getHomeFeaturedTools(tools), [
    { id: 'word-counter' },
    { id: 'meeting-agenda-builder' },
  ])
  assert.equal(tools.length, 6)
})

test('speech text is split at sentence or word boundaries without breaking Unicode pairs', () => {
  const text = 'First sentence. Second sentence is longer than this chunk. Final.'
  const chunks = splitSpeechText(text, 24)

  assert.equal(chunks[0], 'First sentence.')
  assert.ok(chunks.every((chunk) => chunk.length <= 24))
  assert.equal(chunks.join(' ').replace(/\s+/gu, ' '), text)

  const emojiChunks = splitSpeechText('😀'.repeat(50), 3)
  assert.ok(emojiChunks.every((chunk) => !/[\uD800-\uDBFF]$/u.test(chunk)))
  assert.equal(emojiChunks.join(''), '😀'.repeat(50))
  assert.deepEqual(splitSpeechText('😀', 1), ['😀'])
})

test('meeting agenda builder allocates the full duration across non-empty topics', () => {
  const result = buildMeetingAgenda({
    meetingTitle: 'Weekly planning',
    objective: 'Agree on next steps',
    attendees: 'Project team',
    durationMinutes: 32,
    topicsText: 'Progress\n\nRisks\nNext steps',
  }, {
    agendaTitle: 'MEETING AGENDA',
    meetingTitle: 'Meeting title',
    meeting: 'Meeting',
    date: 'Date',
    startTime: 'Starts',
    objective: 'Objective',
    attendees: 'Attendees',
    duration: 'Duration',
    minutes: 'minutes',
    topics: 'Agenda',
    topicsPlaceholder: 'One topic per line',
    topicsHelp: 'Each non-empty line becomes an agenda item.',
    durationHint: 'Choose between 5 and 480 minutes.',
    invalidDuration: 'Choose a duration between 5 and 480 minutes.',
    tooManyTopics: 'Use no more agenda topics than meeting minutes.',
    addToCalendar: 'Add to calendar',
    calendarAdded: 'Added to calendar.',
    calendarLocalHint: 'Saved only in this browser.',
    calendarSaveError: 'Could not save calendar event.',
    calendarTimeRangeError: 'The meeting must end before midnight.',
  })

  assert.equal(result.error, null)
  assert.equal(
    result.output,
    [
      'MEETING AGENDA',
      'Meeting: Weekly planning',
      'Objective: Agree on next steps',
      'Attendees: Project team',
      'Duration: 32 minutes',
      '',
      'Agenda:',
      '00:00–00:11 · Progress',
      '00:11–00:22 · Risks',
      '00:22–00:32 · Next steps',
    ].join('\n'),
  )
})

test('meeting minutes builder omits empty sections and includes action owners and due dates', () => {
  const labels = {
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
    addAction: 'Add action',
    removeAction: 'Remove action',
    clearMinutes: 'Clear minutes',
    privacyHint: 'Processed in this browser.',
  }

  assert.equal(
    buildMeetingMinutes({
      meetingTitle: '  Weekly planning ',
      date: '2027-01-05',
      facilitator: '',
      attendees: 'Design team',
      objective: '',
      discussionNotes: 'Reviewed the launch timeline.',
      decisions: 'Move the review to Friday.',
      actionItems: [
        { action: 'Share the updated plan', owner: 'Sam', dueDate: '2027-01-07' },
        { action: '  ', owner: 'Ignored', dueDate: '' },
        { action: 'Confirm the room', owner: '', dueDate: '' },
      ],
      openQuestions: '',
    }, labels),
    [
      'MEETING MINUTES',
      'Meeting: Weekly planning',
      'Date: 2027-01-05',
      'Attendees: Design team',
      '',
      'Discussion notes:',
      'Reviewed the launch timeline.',
      '',
      'Decisions:',
      'Move the review to Friday.',
      '',
      'Action items:',
      '- Share the updated plan',
      '  Owner: Sam',
      '  Due date: 2027-01-07',
      '- Confirm the room',
    ].join('\n'),
  )

  assert.equal(
    buildMeetingMinutes({
      meetingTitle: '',
      date: '',
      facilitator: '',
      attendees: '',
      objective: '',
      discussionNotes: '',
      decisions: '',
      actionItems: [],
      openQuestions: '',
    }, labels),
    '',
  )
})

test('meeting agenda includes an optional meeting date and start time', () => {
  const result = buildMeetingAgenda({
    meetingTitle: 'Planning',
    objective: '',
    attendees: '',
    durationMinutes: 30,
    topicsText: 'Review progress',
    meetingDate: '2026-12-20',
    meetingStartTime: '09:30',
  }, {
    agendaTitle: 'Agenda',
    meetingTitle: 'Meeting title',
    meeting: 'Meeting',
    date: 'Date',
    startTime: 'Starts',
    objective: 'Objective',
    attendees: 'Attendees',
    duration: 'Duration',
    minutes: 'minutes',
    topics: 'Topics',
    topicsPlaceholder: 'One topic per line',
    topicsHelp: 'Each non-empty line becomes an agenda item.',
    durationHint: 'Choose between 5 and 480 minutes.',
    invalidDuration: 'Invalid duration.',
    tooManyTopics: 'Too many topics.',
    addToCalendar: 'Add to calendar',
    calendarAdded: 'Added to calendar.',
    calendarLocalHint: 'Saved only in this browser.',
    calendarSaveError: 'Could not save calendar event.',
    calendarTimeRangeError: 'The meeting must end before midnight.',
  })

  assert.equal(result.error, null)
  assert.match(result.output, /Date: 2026-12-20/)
  assert.match(result.output, /Starts: 09:30/)
})

test('meeting agenda builder rejects invalid durations and unallocatable topic counts', () => {
  const labels = {
    agendaTitle: 'Agenda',
    meetingTitle: 'Meeting title',
    meeting: 'Meeting',
    date: 'Date',
    startTime: 'Starts',
    objective: 'Objective',
    attendees: 'Attendees',
    duration: 'Duration',
    minutes: 'minutes',
    topics: 'Topics',
    topicsPlaceholder: 'One topic per line',
    topicsHelp: 'Each non-empty line becomes an agenda item.',
    durationHint: 'Choose between 5 and 480 minutes.',
    invalidDuration: 'Invalid duration.',
    tooManyTopics: 'Too many topics.',
    addToCalendar: 'Add to calendar',
    calendarAdded: 'Added to calendar.',
    calendarLocalHint: 'Saved only in this browser.',
    calendarSaveError: 'Could not save calendar event.',
    calendarTimeRangeError: 'The meeting must end before midnight.',
  }
  const base = {
    meetingTitle: '',
    objective: '',
    attendees: '',
    durationMinutes: 30,
    topicsText: 'One',
  }

  assert.deepEqual(buildMeetingAgenda({ ...base, durationMinutes: 4 }, labels), {
    output: '',
    error: 'Invalid duration.',
  })
  assert.deepEqual(buildMeetingAgenda({ ...base, durationMinutes: 5.5 }, labels), {
    output: '',
    error: 'Invalid duration.',
  })
  assert.deepEqual(buildMeetingAgenda({ ...base, durationMinutes: 481 }, labels), {
    output: '',
    error: 'Invalid duration.',
  })
  assert.deepEqual(
    buildMeetingAgenda({ ...base, durationMinutes: 5, topicsText: 'One\nTwo\nThree\nFour\nFive\nSix' }, labels),
    { output: '', error: 'Too many topics.' },
  )
  assert.deepEqual(buildMeetingAgenda({ ...base, topicsText: '\n  \r\n' }, labels), {
    output: '',
    error: null,
  })
})

test('word counter handles empty, whitespace, Unicode, and CJK input', () => {
  assert.equal(countWords(''), 0)
  assert.equal(countWords(' \n\t '), 0)
  assert.equal(countWords('Two words 🙂'), 3)
  assert.equal(countWords('Olá!\nTudo bem', 'pt-BR'), 3)
  assert.equal(countWords('Bonjour le monde', 'fr'), 3)
  assert.equal(countWords('你好世界', 'zh-CN'), 2)
})

test('reading-time estimates respond to the selected words-per-minute speed', () => {
  const sample = 'word '.repeat(500)

  assert.equal(computeMetrics(sample, 'en', 150).readingSeconds, 200)
  assert.equal(computeMetrics(sample, 'en', 200).readingSeconds, 150)
  assert.equal(computeMetrics(sample, 'en', 300).readingSeconds, 100)
})

test('sentence counter counts sentences rather than punctuation fragments', () => {
  assert.equal(countSentences('Hello, world!\nNew line. 🙂'), 2)
  assert.equal(countSentences('One. Two? Three!'), 3)
  assert.equal(countSentences('First line.\nSecond line.'), 2)
  assert.equal(countSentences('Unpunctuated text\ncontinues here'), 1)
  assert.equal(countSentences('Text without punctuation'), 1)
  assert.equal(countSentences('... 🙂'), 0)
  assert.equal(countSentences(' \n\t '), 0)
  assert.equal(countSentences('Uma frase. Outra!', 'pt-BR'), 2)
  assert.equal(countSentences('Bonjour. Comment allez-vous ?', 'fr'), 2)
  assert.equal(countSentences('第一句。第二句！', 'zh-CN'), 2)
})

test('character counter counts Unicode grapheme clusters consistently', () => {
  assert.equal(countGraphemes('ABC'), 3)
  assert.equal(countGraphemes('café'), 4)
  assert.equal(countGraphemes('e\u0301'), 1)
  assert.equal(countGraphemes('🙂'), 1)
  assert.equal(countGraphemes('👩🏽‍💻'), 1)
  assert.equal(countGraphemes('🇵🇹'), 1)
  assert.equal(countGraphemes('你好'), 2)
  const metrics = computeMetrics('A🙂\nB', 'en', 200)
  assert.equal(metrics.characters, 4)
  assert.equal(metrics.charactersNoSpaces, 3)
  assert.equal(computeMetrics('', 'en', 200).characters, 0)
})

test('case converter supports all formats and preserves line separation', () => {
  assert.equal(convertCase('hello WORLD', 'upper'), 'HELLO WORLD')
  assert.equal(convertCase('HELLO WORLD', 'lower'), 'hello world')
  assert.equal(convertCase('a quiet morning', 'title'), 'A Quiet Morning')
  assert.equal(convertCase('hello. WORLD!', 'sentence'), 'Hello. World!')
  assert.equal(convertCase('ação rápida', 'camel'), 'açãoRápida')
  assert.equal(convertCase('ação rápida\nsecond line', 'snake'), 'ação_rápida\nsecond_line')
  assert.equal(convertCase('', 'upper'), '')
})

test('JSON formatter preserves strings and exact number tokens while formatting', () => {
  const source = '{"id":9007199254740993,"text":"a  b \\"quoted\\"","nested":[true,{"empty":[]}]}'
  const result = formatJsonText(source, 'pretty')

  assert.equal(result.error, null)
  assert.equal(
    result.output,
    '{\n  "id": 9007199254740993,\n  "text": "a  b \\"quoted\\"",\n  "nested": [\n    true,\n    {\n      "empty": []\n    }\n  ]\n}',
  )
  assert.equal(formatJsonText(result.output, 'minify').output, source)
  assert.equal(formatJsonText('{"x":1}', 'pretty', 4).output, '{\n    "x": 1\n}')
})

test('JSON formatter reports invalid input and treats empty input separately', () => {
  const invalid = formatJsonText('{"name":}', 'pretty')
  assert.equal(invalid.output, '')
  assert.ok(invalid.error)
  assert.deepEqual(formatJsonText(' \r\n\t', 'minify'), { output: '', error: null })
  assert.equal(formatJsonText('[]', 'pretty').output, '[]')
  assert.equal(formatJsonText('{"line":"one\\ntwo"}', 'pretty').output, '{\n  "line": "one\\ntwo"\n}')
})

test('text cleaner returns the exact transformed value, including empty results', () => {
  assert.equal(cleanText('  hello  \n\tworld\t ', true, true, true), 'hello\nworld')
  assert.equal(cleanText(' \t  \n\t ', true, true, true), '')
  assert.equal(cleanText('', true, true, true), '')
  assert.equal(cleanText('a\n\n\nb', false, false, true), 'a\n\nb')
})

test('duplicate-line removal and sorting preserve meaningful empty output', () => {
  assert.equal(removeDuplicateLines('a\nb\na'), 'a\nb')
  assert.equal(removeDuplicateLines(''), '')
  assert.equal(sortLines('c\na\nb', 'az', true, false, 'en'), 'a\nb\nc')
  assert.equal(sortLines('item 10\nitem 2', 'az', true, false, 'en'), 'item 2\nitem 10')
  assert.equal(sortLines('a\n\nb', 'az', true, true, 'en'), 'a\nb')
  assert.equal(sortLines(' \n\t ', 'az', true, true, 'en'), '')
  assert.equal(sortLines('', 'reverse', true, false, 'en'), '')
})

test('notepad list formatting handles selections, blank lines, and existing markers', () => {
  const bullets = formatSelectedLinesAsList(
    'before\nfirst\n\nsecond\nafter',
    8,
    17,
    'bulleted',
  )
  assert.equal(bullets.text, 'before\n- first\n\n- second\nafter')
  assert.equal(bullets.text.slice(bullets.selectionStart, bullets.selectionEnd), '- first\n\n- second')

  assert.equal(
    formatSelectedLinesAsList('old\n3) second\n', 0, 13, 'numbered').text,
    '1. old\n2. second\n',
  )
  assert.equal(
    formatSelectedLinesAsList('one\ntwo', 5, 5, 'numbered').text,
    'one\n1. two',
  )
})

test('daily task lists validate storage and export the selected date and completion state', () => {
  const date = '2026-11-05'
  const lists = {
    [date]: [
      { id: 'a', text: 'Send the draft', completed: true },
      { id: 'b', text: 'Review the notes', completed: false },
    ],
  }

  assert.equal(getLocalDateInputValue(new Date(2026, 10, 5, 23)), date)
  assert.deepEqual(parseTodoLists(JSON.stringify(lists)), lists)
  assert.equal(
    formatTodoList(date, lists[date], { heading: 'Tasks for', empty: 'No tasks.' }),
    'Tasks for 2026-11-05\n\n[x] Send the draft\n[ ] Review the notes',
  )
  assert.equal(
    formatTodoList(date, [], { heading: 'Tasks for', empty: 'No tasks.' }),
    'Tasks for 2026-11-05\n\nNo tasks.',
  )
  assert.equal(getTodoDownloadFilename(date, 'daily task list'), 'daily task list 2026-11-05.txt')
  assert.equal(
    getTodoDownloadFilename(date, 'lista de tareas del día'),
    'lista de tareas del día 2026-11-05.txt',
  )
  assert.equal(
    getTodoDownloadFilename(date, 'lista de tarefas do dia'),
    'lista de tarefas do dia 2026-11-05.txt',
  )
  assert.equal(
    getTodoDownloadFilename(date, 'liste des tâches du jour'),
    'liste des tâches du jour 2026-11-05.txt',
  )
  assert.equal(
    getTodoDownloadFilename(date, '每日任务清单'),
    '每日任务清单 2026-11-05.txt',
  )
  assert.throws(() => parseTodoLists('null'), TypeError)
  assert.throws(() => parseTodoLists('{"2026-02-30":[]}'), TypeError)
  assert.throws(() => parseTodoLists('{"2026-11-05":[{"id":"a","text":"Task"}]}'), TypeError)
})

test('browser notes preserve multiple notes and migrate the existing single-note draft', () => {
  const timestamp = '2026-11-26T12:00:00.000Z'
  const notes = [
    { id: 'one', title: 'Meeting', text: 'Agenda', createdAt: timestamp, updatedAt: timestamp },
    { id: 'two', title: 'Ideas', text: 'A draft', createdAt: timestamp, updatedAt: timestamp },
  ]

  assert.deepEqual(parseBrowserNotes(serializeBrowserNotes(notes)), notes)
  assert.deepEqual(parseBrowserNotes('Existing draft', 'Untitled note', new Date(timestamp)), [
    {
      id: 'migrated-note',
      title: 'Untitled note',
      text: 'Existing draft',
      createdAt: timestamp,
      updatedAt: timestamp,
    },
  ])
  assert.deepEqual(parseBrowserNotes(''), [])
  assert.throws(
    () => parseBrowserNotes('{"format":"texttools-browser-notes","version":1,"notes":[{}]}'),
    /saved browser note is invalid/i,
  )
})

test('find and replace treats the search term literally and supports empty replacements', () => {
  assert.deepEqual(replaceMatches('a+b a+b', 'a+b', '', true, false), {
    text: ' ',
    count: 2,
  })
  assert.deepEqual(replaceMatches('cat scatter CAT', 'cat', 'dog', false, true), {
    text: 'dog scatter dog',
    count: 2,
  })
  assert.deepEqual(replaceMatches('unchanged', '', 'x', true, false), {
    text: 'unchanged',
    count: 0,
  })
})

test('text comparison reports ordered line additions, removals, and replacements', () => {
  assert.deepEqual(compareText('alpha\nold\nkeep\nend', 'alpha\nnew\nkeep\nextra\nend'), {
    lines: [
      { type: 'unchanged', text: 'alpha' },
      { type: 'removed', text: 'old' },
      { type: 'added', text: 'new' },
      { type: 'unchanged', text: 'keep' },
      { type: 'added', text: 'extra' },
      { type: 'unchanged', text: 'end' },
    ],
    additions: 2,
    deletions: 1,
    error: null,
  })
  assert.equal(formatTextDiff(compareText('first\nold\nlast', 'first\nnew\nlast').lines),
    '  first\n- old\n+ new\n  last')
})

test('text comparison handles empty input, line endings, and repeated lines', () => {
  assert.deepEqual(compareText('', ''), {
    lines: [],
    additions: 0,
    deletions: 0,
    error: null,
  })
  assert.deepEqual(compareText('one\r\ntwo', 'one\ntwo'), {
    lines: [
      { type: 'unchanged', text: 'one' },
      { type: 'unchanged', text: 'two' },
    ],
    additions: 0,
    deletions: 0,
    error: null,
  })
  assert.deepEqual(compareText('same\nsame\nold', 'same\nnew\nsame'), {
    lines: [
      { type: 'unchanged', text: 'same' },
      { type: 'added', text: 'new' },
      { type: 'unchanged', text: 'same' },
      { type: 'removed', text: 'old' },
    ],
    additions: 1,
    deletions: 1,
    error: null,
  })
})

test('text comparison reports when the bounded comparison size is exceeded', () => {
  const manyLines = Array.from({ length: 1414 }, (_, index) => `old-${index}`).join('\n')
  const otherLines = Array.from({ length: 1414 }, (_, index) => `new-${index}`).join('\n')
  assert.deepEqual(compareText(manyLines, otherLines), {
    lines: [],
    additions: 0,
    deletions: 0,
    error: 'too-large',
  })
})

test('Lorem Ipsum generator is deterministic and respects paragraph and sentence counts', () => {
  const generated = generateLoremText(2, 3, true)
  assert.equal(generated, generateLoremText(2, 3, true))
  assert.equal(generated.split('\n\n').length, 2)
  assert.equal((generated.match(/[.!?](?:\s|$)/g) ?? []).length, 6)
  assert.ok(generated.startsWith('Lorem ipsum dolor sit amet, consectetur adipiscing elit.'))
  assert.equal(generateLoremText(0, 3, false), '')
})

test('reading time calculations and output cover empty and non-empty text', () => {
  assert.equal(formatReadingTime(0, 0), '0 min 0 sec')
  assert.equal(formatReadingTime(1, 1), 'less than 1 min')
  assert.equal(formatReadingTime(200, 60), '1 min 0 sec')
  assert.equal(formatReadingTime(0, 0, 'es'), '0 min 0 s')
  assert.equal(formatReadingTime(1, 30, 'es'), 'menos de 1 min')
  assert.equal(formatReadingTime(200, 60, 'es'), '1 min 0 s')
  assert.equal(formatReadingTime(0, 0, 'pt-BR'), '0 min 0 s')
  assert.equal(formatReadingTime(1, 30, 'pt-BR'), 'menos de 1 min')
  assert.equal(formatReadingTime(200, 60, 'pt-BR'), '1 min 0 s')
  assert.equal(formatReadingTime(0, 0, 'fr'), '0 min 0 s')
  assert.equal(formatReadingTime(1, 30, 'fr'), 'moins d’une minute')
  assert.equal(formatReadingTime(200, 60, 'fr'), '1 min 0 s')
  assert.equal(computeMetrics('one two', 'en', 200).readingSeconds, 1)
  const portugueseMetrics = computeMetrics('Olá!\nTudo bem', 'pt-BR', 200)
  assert.equal(portugueseMetrics.words, 3)
  assert.equal(portugueseMetrics.characters, 13)
  assert.equal(portugueseMetrics.charactersNoSpaces, 11)
  assert.equal(portugueseMetrics.lines, 2)
})

test('keyword density excludes stop words and calculates frequency', () => {
  assert.deepEqual(getKeywordData('the apple apple pear', 'en'), {
    totalWords: 4,
    entries: [
      { word: 'apple', count: 2, percentage: 50 },
      { word: 'pear', count: 1, percentage: 25 },
    ],
  })
  assert.equal(getKeywordData('我们使用文本工具', 'zh-CN').totalWords, 4)
  assert.deepEqual(getKeywordData('o texto texto e texto útil', 'pt-BR'), {
    totalWords: 6,
    entries: [
      { word: 'texto', count: 3, percentage: 50 },
      { word: 'útil', count: 1, percentage: (1 / 6) * 100 },
    ],
  })
  assert.deepEqual(getKeywordData('le texte utile dans le texte', 'fr'), {
    totalWords: 6,
    entries: [
      { word: 'texte', count: 2, percentage: (2 / 6) * 100 },
      { word: 'utile', count: 1, percentage: (1 / 6) * 100 },
    ],
  })
})

test('copy/download source preserves an intentionally empty transformed result', () => {
  const metrics = computeMetrics('', 'en', 200)
  assert.equal(getToolOutputContent('text-cleaner', '', metrics, 200, 'en'), '')
  assert.equal(getToolOutputContent('text-sorter', '', metrics, 200, 'en'), '')
  assert.equal(getToolOutputContent('find-replace', '', metrics, 200, 'en'), '')
})

test('browser note download filenames include a safe title and last-modified date', () => {
  const updatedAt = '2026-11-05T23:30:00.000Z'
  assert.equal(
    getBrowserNoteDownloadFilename('Meeting: /Agenda?', updatedAt),
    'Meeting Agenda - 2026-11-05.txt',
  )
  assert.equal(
    getBrowserNoteDownloadFilename('', updatedAt, 'Nota sem título'),
    'Nota sem título - 2026-11-05.txt',
  )
  assert.throws(
    () => getBrowserNoteDownloadFilename('Meeting', 'not-a-date'),
    /invalid last-modified date/i,
  )
})

test('route resolver distinguishes valid routes from unknown paths', () => {
  const tools = ['word-counter', 'find-replace']
  const pages = ['faq', 'about']
  const posts = ['word-count-guide']
  assert.equal(resolveRouteKind('', tools, pages, posts), 'home')
  assert.equal(resolveRouteKind('all-tools/', tools, pages, posts), 'all-tools')
  assert.equal(resolveRouteKind('all-tools', tools, pages, posts), 'all-tools')
  assert.equal(resolveRouteKind('calendar/', tools, pages, posts), 'calendar')
  assert.equal(resolveRouteKind('calendar', tools, pages, posts), 'calendar')
  assert.equal(resolveRouteKind('tools/word-counter/', tools, pages, posts), 'tool')
  assert.equal(resolveRouteKind('faq', tools, pages, posts), 'information')
  assert.equal(resolveRouteKind('blog/', tools, pages, posts), 'blog-index')
  assert.equal(resolveRouteKind('blog/page/2/', tools, pages, [...posts, ...Array(10).fill('post')]), 'blog-index')
  assert.equal(resolveRouteKind('blog/page/3/', tools, pages, posts), 'not-found')
  assert.equal(resolveRouteKind('blog/page/1/', tools, pages, posts), 'not-found')
  assert.equal(resolveRouteKind('blog/word-count-guide/', tools, pages, posts), 'blog-post')
  assert.equal(resolveRouteKind('tools/unknown/', tools, pages, posts), 'not-found')
  assert.equal(resolveRouteKind('blog/not-a-post/', tools, pages, posts), 'not-found')
  assert.equal(resolveRouteKind('unknown/path', tools, pages, posts), 'not-found')
})

test('blog pagination keeps ten posts per page and collapses distant page numbers', () => {
  assert.equal(getBlogPageCount(0), 1)
  assert.equal(getBlogPageCount(10), 1)
  assert.equal(getBlogPageCount(11), 2)
  assert.equal(getBlogPageCount(56 * 10), 56)
  assert.equal(getBlogPagePath(1), 'blog/')
  assert.equal(getBlogPagePath(2), 'blog/page/2/')
  assert.deepEqual(getBlogPaginationItems(1, 5), [1, 2, 3, 4, 5])
  assert.deepEqual(getBlogPaginationItems(1, 56), [1, 2, 3, 4, 5, 'ellipsis', 56])
  assert.deepEqual(getBlogPaginationItems(5, 56), [1, 'ellipsis', 4, 5, 6, 'ellipsis', 56])
  assert.deepEqual(getBlogPaginationItems(56, 56), [1, 'ellipsis', 52, 53, 54, 55, 56])
})

test('English-only blog posts are omitted from other locale indexes', () => {
  const posts = [{ slug: 'translated' }, { slug: 'english-only', englishOnly: true }]
  assert.deepEqual(getBlogPostsForLocale(posts, 'en'), posts)
  assert.deepEqual(getBlogPostsForLocale(posts, 'fr'), [posts[0]])
})

test('locale-limited blog posts appear only in their translated locales', () => {
  const posts = [
    { slug: 'shared' },
    { slug: 'english-and-spanish', locales: ['en', 'es'] as const },
  ]
  assert.deepEqual(getBlogPostsForLocale(posts, 'en'), posts)
  assert.deepEqual(getBlogPostsForLocale(posts, 'es'), posts)
  assert.deepEqual(getBlogPostsForLocale(posts, 'fr'), [posts[0]])
})
