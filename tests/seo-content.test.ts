import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import {
  buildMeetingAgenda,
  countGraphemes,
  countSentences,
  countWords,
  convertCase,
  getKeywordData,
  removeDuplicateLines,
  sortLines,
} from '../src/tool-logic'
import { createSeoMetadata, injectPrerenderedApp } from '../scripts/seo-metadata.mjs'
import { projectCommunicationPlanTemplate } from '../src/project-communication-plan-template'

const englishBlogPosts = readFileSync(new URL('../src/blog-posts.json', import.meta.url), 'utf8')
const chineseContent = readFileSync(new URL('../src/zh-CN.json', import.meta.url), 'utf8')
const spanishContent = readFileSync(new URL('../src/es.json', import.meta.url), 'utf8')
const portugueseContent = readFileSync(new URL('../src/pt-BR.json', import.meta.url), 'utf8')
const frenchContent = readFileSync(new URL('../src/fr.json', import.meta.url), 'utf8')
const responseHeaders = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')
const appHtml = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
const inlineThemeScript = appHtml.match(/<script>([\s\S]*?)<\/script>/)?.[1]
const englishToolGuides = JSON.parse(
  readFileSync(new URL('../src/tool-pages.json', import.meta.url), 'utf8'),
)
const readingTimeGuide = englishToolGuides.find(
  (guide: { id: string }) => guide.id === 'reading-time',
)
const viteConfig = readFileSync(new URL('../vite.config.ts', import.meta.url), 'utf8')
const seoGenerator = readFileSync(
  new URL('../scripts/generate-seo-pages.mjs', import.meta.url),
  'utf8',
)
const parsedEnglishBlogPosts = JSON.parse(englishBlogPosts)
const parsedChineseContent = JSON.parse(chineseContent)
const parsedSpanishContent = JSON.parse(spanishContent)
const parsedPortugueseContent = JSON.parse(portugueseContent)
const parsedFrenchContent = JSON.parse(frenchContent)
const averageSentenceLengthPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'average-sentence-length',
)
const keywordDensityGuidePost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'keyword-density-guide',
)
const taskPrioritizationPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-prioritize-tasks',
)
const meetingMinutesPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-meeting-minutes',
)
const meetingAgendaPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-a-meeting-agenda',
)
const projectStatusReportPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-project-status-report',
)
const outOfOfficeMessagePost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-out-of-office-message',
)
const thesisStatementPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-a-thesis-statement',
)
const paraphrasingGuidePost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-paraphrase-sources',
)
const followUpEmailPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-follow-up-email',
)
const professionalBioPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-a-professional-bio',
)
const clientProposalPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-write-a-client-proposal',
)
const instagramCaptionPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'instagram-caption-character-limit',
)
const dailyTodoListGuide = englishToolGuides.find(
  (guide: { id: string }) => guide.id === 'daily-todo-list',
)
const googleDocsWordCountPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'google-docs-word-count',
)
const excelCharacterCountPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-count-characters-in-excel',
)
const googleSheetsWordCountPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-count-words-in-google-sheets',
)
const fiveMinuteSpeechPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'five-minute-speech-word-count',
)
const chineseWordCountPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-count-words-in-chinese',
)
const hyphenatedWordsPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-word-counters-count-hyphenated-words',
)
const wordCountEditingPost = parsedEnglishBlogPosts.find(
  (post: { slug: string }) => post.slug === 'how-to-cut-word-count-without-losing-meaning',
)
const chineseHyphenatedWordsPost = parsedChineseContent.blog.posts[
  'how-word-counters-count-hyphenated-words'
]
const chineseWordCountEditingPost = parsedChineseContent.blog.posts[
  'how-to-cut-word-count-without-losing-meaning'
]
const spanishHyphenatedWordsPost = parsedSpanishContent.blog.posts[
  'how-word-counters-count-hyphenated-words'
]
const spanishWordCountEditingPost = parsedSpanishContent.blog.posts[
  'how-to-cut-word-count-without-losing-meaning'
]
const portugueseHyphenatedWordsPost = parsedPortugueseContent.blog.posts[
  'how-word-counters-count-hyphenated-words'
]
const portugueseWordCountEditingPost = parsedPortugueseContent.blog.posts[
  'how-to-cut-word-count-without-losing-meaning'
]

test('task prioritization article and daily task list target complementary search intents', () => {
  assert.ok(taskPrioritizationPost)
  assert.ok(dailyTodoListGuide)
  assert.match(taskPrioritizationPost.title, /prioritize tasks/i)
  assert.doesNotMatch(taskPrioritizationPost.title, /daily to-do list/i)
  assert.match(dailyTodoListGuide.title, /daily to-do list/i)
  assert.ok(taskPrioritizationPost.sections.length >= 6)
})

test('project decision log guide has distinct intent, substantive depth, and a usable template', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'project-decision-log-template',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /project decision log template/i)
  assert.doesNotMatch(post.title, /meeting minutes|status report/i)
  assert.ok(
    post.sections.some((section: { heading: string }) => /worked example/i.test(section.heading)),
  )
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.equal(post.sources.length, 2)

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /PROJECT[\s\S]*DECISION LOG/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)

  const csv = readFileSync(
    new URL('../public/downloads/project-decision-log-template.csv', import.meta.url),
    'utf8',
  )
  assert.match(csv, /Decision authority/)
  assert.match(csv, /Rationale and evidence/)
  assert.match(csv, /Action owner/)
})

test('project handover guide has a distinct intent, detailed checklist, and editable template', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) =>
      candidate.slug === 'how-to-write-project-handover-document',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /project handover document/i)
  assert.doesNotMatch(post.title, /meeting minutes|status report|decision log/i)
  assert.equal(post.sources.length, 4)
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.ok(post.sections.some((section: { heading: string }) => /worked example/i.test(section.heading)))
  assert.ok(post.sections.some((section: { heading: string }) => /checklist/i.test(section.heading)))

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /PROJECT[\s\S]*HANDOVER/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)

  const template = readFileSync(
    new URL('../public/downloads/project-handover-template.docx', import.meta.url),
  )
  assert.equal(template.subarray(0, 4).toString('hex'), '504b0304')
  assert.ok(template.length > 5000)
})

test('project risk register guide has a distinct intent, sourced example, and usable CSV', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'project-risk-register-template',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /project risk register template/i)
  assert.doesNotMatch(post.title, /decision log|status report|meeting minutes/i)
  assert.equal(post.sources.length, 3)
  assert.ok(post.sections.some((section: { heading: string }) => /worked example/i.test(section.heading)))
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /PROJECT[\s\S]*RISK REGISTER/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)

  const csv = readFileSync(
    new URL('../public/downloads/project-risk-register-template.csv', import.meta.url),
    'utf8',
  )
  assert.match(csv, /Risk statement \(cause-event-effect\)/)
  assert.match(csv, /Risk owner,Action owner,Action due date/)
  assert.match(csv, /Target residual likelihood/)
  assert.match(csv, /Fictional example/)
})

test('meeting cancellation guide distinguishes cancelling, rescheduling, and declining', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-cancel-a-meeting',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /cancel a meeting professionally/i)
  assert.doesNotMatch(post.title, /decline a meeting|meeting request|meeting recap/i)
  assert.ok(post.sections.some((section: { heading: string }) => /email templates/i.test(section.heading)))
  assert.ok(post.sections.some((section: { heading: string }) => /recurring meeting/i.test(section.heading)))
  assert.equal(post.sources.length, 3)

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /organizer or person responsible/i)
  assert.match(articleText, /not always the same as cancelling the event for every attendee/i)

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /CANCEL A MEETING[\s\S]*CLEARLY/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('feedback email guide gives focused workplace templates and social images', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-ask-for-feedback-in-an-email',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /ask for feedback in an email/i)
  assert.doesNotMatch(post.title, /meeting recap|meeting cancellation|deadline reminder/i)
  assert.ok(post.sections.some((section: { heading: string }) => /email template/i.test(section.heading)))
  assert.ok(post.sections.some((section: { heading: string }) => /respond when feedback arrives/i.test(section.heading)))
  assert.equal(post.sources.length, 3)

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /one to three focused questions/i)
  assert.match(articleText, /silence means approval/i)

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /ASK FOR FEEDBACK[\s\S]*USEFUL ANSWERS/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('meeting decline guide targets invitees and includes respectful, actionable templates', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-decline-a-meeting',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /politely decline a meeting invitation/i)
  assert.doesNotMatch(post.title, /meeting request|meeting recap|meeting minutes|action items/i)
  assert.ok(post.sections.some((section: { heading: string }) => /email templates/i.test(section.heading)))
  assert.ok(post.sections.some((section: { heading: string }) => /asynchronous alternative/i.test(section.heading)))
  assert.ok(post.sections.some((section: { heading: string }) => /common mistakes/i.test(section.heading)))
  assert.equal(post.sources.length, 4)

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /invitation is a request for your time/i)
  assert.match(articleText, /visible to all invitees/i)

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /POLITELY DECLINE[\s\S]*MEETING/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('deadline reminder email guide has a distinct intent, usable templates, and social images', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-write-deadline-reminder-email',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /polite deadline reminder email/i)
  assert.doesNotMatch(post.title, /follow-up email|meeting recap|meeting minutes|action items/i)
  assert.ok(post.sections.some((section: { heading: string }) => /templates/i.test(section.heading)))
  assert.ok(post.sections.some((section: { heading: string }) => /checklist/i.test(section.heading)))
  assert.equal(post.sources.length, 2)

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /different from a general follow-up email/i)

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /POLITE DEADLINE[\s\S]*REMINDER EMAIL/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('meeting minutes guide has a distinct intent, usable template, and complete translations', () => {
  const localizedPosts = [
    meetingMinutesPost,
    parsedSpanishContent.blog.posts['how-to-write-meeting-minutes'],
    parsedPortugueseContent.blog.posts['how-to-write-meeting-minutes'],
    parsedFrenchContent.blog.posts['how-to-write-meeting-minutes'],
    parsedChineseContent.blog.posts['how-to-write-meeting-minutes'],
  ]
  const sourceUrls = [
    'https://acadgov.msu.edu/about/writing-minutes',
    'https://www.lboro.ac.uk/committees/handbook/19-minutes-guidance/',
    'https://www.staffnet.manchester.ac.uk/governance/handbook/minutes-actions/',
  ].sort()

  assert.ok(meetingMinutesPost)
  assert.equal(meetingMinutesPost.modified, '2026-12-20')
  assert.match(meetingMinutesPost.title, /Free Template \+ Examples/)
  assert.match(meetingMinutesPost.description, /free editable templates/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-meeting-minutes',
    ).length,
    1,
  )
  assert.match(meetingMinutesPost.title, /meeting minutes/i)
  assert.doesNotMatch(meetingMinutesPost.title, /prioritize tasks|daily to-do list/i)
  assert.match(meetingMinutesPost.sections[0].paragraphs.join(' '), /not.*transcript/i)
  assert.match(meetingMinutesPost.sections[2].paragraphs.join(' '), /owner and a target date/i)
  assert.match(meetingMinutesPost.sections[3].heading, /meeting minutes as a secretary/i)
  assert.match(meetingMinutesPost.sections[3].paragraphs.join(' '), /not to invent missing owners/i)
  assert.match(meetingMinutesPost.sections[4].heading, /format and template/i)
  const recordingSection = meetingMinutesPost.sections.find(
    (section: { heading: string }) => /recordings and confidential items/i.test(section.heading),
  )
  assert.ok(recordingSection)
  assert.match(recordingSection.paragraphs.join(' '), /consent/i)
  assert.equal(meetingMinutesPost.sections[4].bullets.length, 9)
  const completedExample = meetingMinutesPost.sections.find(
    (section: { heading: string }) => /completed meeting minutes example/i.test(section.heading),
  )
  assert.ok(completedExample)
  assert.match(completedExample.paragraphs.join(' '), /fictional/i)
  assert.equal(completedExample.bullets.length, 10)
  assert.match(
    completedExample.paragraphsAfterBullets.join(' '),
    /Due date: to be confirmed/,
  )
  for (const file of [
    '../public/downloads/meeting-minutes-template.docx',
    '../public/downloads/meeting-action-tracker-template.docx',
  ]) {
    const template = readFileSync(new URL(file, import.meta.url))
    assert.equal(template.subarray(0, 4).toString('hex'), '504b0304')
  }
  const articleText = [
    meetingMinutesPost.title,
    meetingMinutesPost.description,
    meetingMinutesPost.summary,
    ...meetingMinutesPost.sections.flatMap(
      (section: { heading: string; paragraphs: string[]; bullets?: string[] }) => [
        section.heading,
        ...section.paragraphs,
        ...(section.bullets ?? []),
      ],
    ),
  ].join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, meetingMinutesPost.sections.length)
    assert.equal(post.sections[4].bullets.length, 9)
    assert.ok(post.sections.at(-1).heading)
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
    const svgPath = new URL(`../public/${post.image}`, import.meta.url)
    const pngPath = new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url)
    assert.ok(existsSync(svgPath), `${post.image} exists`)
    assert.ok(existsSync(pngPath), `${post.image} has a social preview`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('meeting agenda guide focuses on preparation and has complete localized previews', () => {
  const localizedPosts = [
    meetingAgendaPost,
    parsedSpanishContent.blog.posts['how-to-write-a-meeting-agenda'],
    parsedPortugueseContent.blog.posts['how-to-write-a-meeting-agenda'],
    parsedFrenchContent.blog.posts['how-to-write-a-meeting-agenda'],
    parsedChineseContent.blog.posts['how-to-write-a-meeting-agenda'],
  ]
  const sourceUrls = [
    'https://extension.umn.edu/community/community-development/leadership-skill-building/planning-an-effective-meeting-agenda',
    'https://www.lboro.ac.uk/committees/handbook/11-agendas-planning/',
    'https://www.atlassian.com/software/confluence/resources/guides/how-to/meeting-agenda',
  ].sort()

  assert.ok(meetingAgendaPost)
  assert.ok(meetingMinutesPost)
  assert.equal(meetingAgendaPost.published, '2026-11-20')
  assert.equal(meetingAgendaPost.modified, '2026-12-03')
  assert.match(meetingAgendaPost.title, /Free Template \+ Example/)
  assert.match(meetingAgendaPost.description, /free printable template/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-a-meeting-agenda',
    ).length,
    1,
  )
  assert.match(meetingAgendaPost.title, /meeting agenda/i)
  assert.doesNotMatch(meetingAgendaPost.title, /meeting minutes/i)
  assert.match(meetingAgendaPost.sections[0].paragraphs.join(' '), /prepare/i)
  assert.match(meetingMinutesPost.sections[0].paragraphs.join(' '), /record/i)

  const articleText = meetingAgendaPost.sections.flatMap(
    (section: {
      paragraphs: string[]
      bullets?: string[]
      example?: { input: string; output: string }
    }) => [
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.example ? [section.example.input, section.example.output] : []),
    ],
  ).join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, meetingAgendaPost.sections.length)
    assert.ok(post.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
    const svgPath = new URL(`../public/${post.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${post.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath), `${post.image} exists`)
    assert.match(readFileSync(svgPath, 'utf8'), /<svg\b/)
    assert.ok(existsSync(pngPath), `${post.image} has a social preview`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('project status report guide is distinct, actionable, and complete in all locales', () => {
  const localizedPosts = [
    projectStatusReportPost,
    parsedSpanishContent.blog.posts['how-to-write-project-status-report'],
    parsedPortugueseContent.blog.posts['how-to-write-project-status-report'],
    parsedFrenchContent.blog.posts['how-to-write-project-status-report'],
    parsedChineseContent.blog.posts['how-to-write-project-status-report'],
  ]
  const sourceUrls = [
    'https://www.atlassian.com/agile/project-management/status-report',
    'https://asana.com/resources/how-project-status-reports',
  ].sort()

  assert.ok(projectStatusReportPost)
  assert.equal(projectStatusReportPost.published, '2026-11-11')
  assert.equal(projectStatusReportPost.modified, '2026-12-03')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-project-status-report',
    ).length,
    1,
  )
  assert.match(projectStatusReportPost.title, /project status report/i)
  assert.match(projectStatusReportPost.title, /Free Template \+ Example/)
  assert.doesNotMatch(projectStatusReportPost.title, /meeting minutes|prioritize tasks|daily to-do list/i)
  assert.equal(projectStatusReportPost.sections.length, 10)
  assert.equal(projectStatusReportPost.sections[5].bullets.length, 8)
  const reviewChecklist = projectStatusReportPost.sections.find(
    (section: { heading: string }) => /check the report before sharing it/i.test(section.heading),
  )
  assert.ok(reviewChecklist)
  assert.equal(reviewChecklist.bullets.length, 8)
  assert.match(projectStatusReportPost.sections[2].paragraphs.join(' '), /on track, at risk, or off track/)
  assert.match(projectStatusReportPost.sections[4].paragraphs.join(' '), /owner.*target date/i)
  const completedExample = projectStatusReportPost.sections.find(
    (section: { heading: string }) => /filled fictional project status report example/i.test(section.heading),
  )
  assert.ok(completedExample)
  assert.match(completedExample.paragraphs.join(' '), /fictional/i)
  assert.ok(completedExample.bullets.length >= 8)
  const articleText = [
    projectStatusReportPost.title,
    projectStatusReportPost.description,
    projectStatusReportPost.summary,
    ...projectStatusReportPost.sections.flatMap(
      (section: { heading: string; paragraphs: string[]; bullets?: string[] }) => [
        section.heading,
        ...section.paragraphs,
        ...(section.bullets ?? []),
      ],
    ),
  ].join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.ok(
    !englishToolGuides.some((guide: { id: string }) => guide.id === 'project-status-report'),
  )

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, projectStatusReportPost.sections.length)
    assert.equal(post.sections[5].bullets.length, 8)
    assert.ok(post.sections.at(-1).heading)
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }

  assert.equal(
    parsedFrenchContent.blog.posts['how-to-write-project-status-report'].image,
    projectStatusReportPost.image,
  )
  for (const localizedPost of [
    projectStatusReportPost,
    parsedSpanishContent.blog.posts['how-to-write-project-status-report'],
    parsedPortugueseContent.blog.posts['how-to-write-project-status-report'],
    parsedChineseContent.blog.posts['how-to-write-project-status-report'],
  ]) {
    const svgPath = new URL(`../public/${localizedPost.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${localizedPost.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath), `${localizedPost.image} exists`)
    assert.ok(existsSync(pngPath), `${localizedPost.image} has a social preview`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('out-of-office message guide is distinct, privacy-aware, and complete in all locales', () => {
  const localizedPosts = [
    outOfOfficeMessagePost,
    parsedSpanishContent.blog.posts['how-to-write-out-of-office-message'],
    parsedPortugueseContent.blog.posts['how-to-write-out-of-office-message'],
    parsedFrenchContent.blog.posts['how-to-write-out-of-office-message'],
    parsedChineseContent.blog.posts['how-to-write-out-of-office-message'],
  ]
  const sourceUrls = [
    'https://support.google.com/mail/answer/25922?hl=en',
    'https://support.microsoft.com/en-us/outlook/mail/how-to-set-up-out-of-office-automatic-replies-in-outlook',
  ].sort()

  assert.ok(outOfOfficeMessagePost)
  assert.equal(outOfOfficeMessagePost.published, '2026-11-14')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-out-of-office-message',
    ).length,
    1,
  )
  assert.match(outOfOfficeMessagePost.title, /out-of-office message/i)
  assert.doesNotMatch(
    outOfOfficeMessagePost.title,
    /email word count|meeting minutes|project status report/i,
  )
  assert.equal(outOfOfficeMessagePost.sections.length, 9)
  assert.equal(outOfOfficeMessagePost.sections[5].bullets.length, 4)
  assert.match(outOfOfficeMessagePost.sections[2].paragraphs.join(' '), /if there is no cover, do not invent one/i)
  assert.match(outOfOfficeMessagePost.sections[3].paragraphs.join(' '), /privacy|sensitive details/i)
  assert.match(outOfOfficeMessagePost.sections[6].paragraphs.join(' '), /start and end date/i)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, outOfOfficeMessagePost.sections.length)
    assert.equal(post.sections[5].bullets.length, 4)
    assert.ok(post.sections.at(-1).heading)
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }

  assert.equal(
    parsedFrenchContent.blog.posts['how-to-write-out-of-office-message'].image,
    outOfOfficeMessagePost.image,
  )
  for (const localizedPost of [
    outOfOfficeMessagePost,
    parsedSpanishContent.blog.posts['how-to-write-out-of-office-message'],
    parsedPortugueseContent.blog.posts['how-to-write-out-of-office-message'],
    parsedChineseContent.blog.posts['how-to-write-out-of-office-message'],
  ]) {
    const svgPath = new URL(`../public/${localizedPost.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${localizedPost.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath), `${localizedPost.image} exists`)
    assert.ok(existsSync(pngPath), `${localizedPost.image} has a social preview`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('thesis statement guide is distinct, sourced, and complete in all locales', () => {
  const localizedPosts = [
    thesisStatementPost,
    parsedSpanishContent.blog.posts['how-to-write-a-thesis-statement'],
    parsedPortugueseContent.blog.posts['how-to-write-a-thesis-statement'],
    parsedFrenchContent.blog.posts['how-to-write-a-thesis-statement'],
    parsedChineseContent.blog.posts['how-to-write-a-thesis-statement'],
  ]
  const sourceUrls = [
    'https://writingcenter.unc.edu/tips-and-tools/thesis-statements/',
    'https://owl.purdue.edu/owl/general_writing/the_writing_process/thesis_statement_tips.html',
  ].sort()

  assert.ok(thesisStatementPost)
  assert.equal(
    parsedEnglishBlogPosts.filter((post: { slug: string }) =>
      post.slug === 'how-to-write-a-thesis-statement',
    ).length,
    1,
  )
  assert.match(thesisStatementPost.title, /thesis statement/i)
  assert.ok(thesisStatementPost.sections.some((section: { heading: string }) =>
    /revise/i.test(section.heading),
  ))

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, thesisStatementPost.sections.length)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
    assert.ok(post.sections.at(-1).heading)
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
  }
})

test('paraphrasing guide has a distinct intent and localized citation guidance', () => {
  const localizedPosts = [
    paraphrasingGuidePost,
    parsedSpanishContent.blog.posts['how-to-paraphrase-sources'],
    parsedPortugueseContent.blog.posts['how-to-paraphrase-sources'],
    parsedFrenchContent.blog.posts['how-to-paraphrase-sources'],
    parsedChineseContent.blog.posts['how-to-paraphrase-sources'],
  ]
  const sourceUrls = [
    'https://owl.purdue.edu/owl/research_and_citation/using_research/quoting_paraphrasing_and_summarizing/paraphrasing.html',
    'https://owl.purdue.edu/owl/research_and_citation/using_research/quoting_paraphrasing_and_summarizing/index.html',
  ].sort()

  assert.ok(paraphrasingGuidePost)
  assert.match(paraphrasingGuidePost.title, /paraphrase/i)
  assert.doesNotMatch(paraphrasingGuidePost.title, /thesis statement/i)
  assert.match(paraphrasingGuidePost.sections[4].heading, /cite|citer|citar|citer|引用/i)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, paraphrasingGuidePost.sections.length)
    assert.ok(post.sections.flatMap(({ paragraphs }: { paragraphs: string[] }) => paragraphs)
      .some((paragraph: string) => /cite|citation|citar|cita|citer|引用/i.test(paragraph)))
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }
})

test('follow-up email guide has a distinct intent and complete localized examples', () => {
  const localizedPosts = [
    followUpEmailPost,
    parsedSpanishContent.blog.posts['how-to-write-follow-up-email'],
    parsedPortugueseContent.blog.posts['how-to-write-follow-up-email'],
    parsedFrenchContent.blog.posts['how-to-write-follow-up-email'],
    parsedChineseContent.blog.posts['how-to-write-follow-up-email'],
  ]
  const sourceUrls = [
    'https://www.case.org/resources/superpower-follow-email',
    'https://writingcommons.org/article/e-mail-guidelines-for-students/',
  ].sort()

  assert.ok(followUpEmailPost)
  assert.equal(followUpEmailPost.published, '2026-11-16')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-follow-up-email',
    ).length,
    1,
  )
  assert.match(followUpEmailPost.title, /follow-up email/i)
  assert.doesNotMatch(followUpEmailPost.title, /out of office|word count/i)
  assert.equal(followUpEmailPost.sections.length, 9)
  assert.equal(followUpEmailPost.sections[4].bullets.length, 4)
  assert.match(followUpEmailPost.sections[5].paragraphs.join(' '), /universal rule/i)
  assert.match(followUpEmailPost.sections[6].heading, /stop following up/i)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, followUpEmailPost.sections.length)
    assert.equal(post.sections[4].bullets.length, 4)
    assert.ok(post.sections.at(-1).heading)
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }

  assert.equal(
    parsedFrenchContent.blog.posts['how-to-write-follow-up-email'].image,
    followUpEmailPost.image,
  )
})

test('professional bio guide targets a distinct intent and has localized examples and previews', () => {
  const localizedPosts = [
    professionalBioPost,
    parsedSpanishContent.blog.posts['how-to-write-a-professional-bio'],
    parsedPortugueseContent.blog.posts['how-to-write-a-professional-bio'],
    parsedFrenchContent.blog.posts['how-to-write-a-professional-bio'],
    parsedChineseContent.blog.posts['how-to-write-a-professional-bio'],
  ]
  const sourceUrls = [
    'https://www.boisestate.edu/writingcenter/professional-bio-guide/',
    'https://mitcommlab.mit.edu/cheme/commkit/professional-bio/',
  ].sort()

  assert.ok(professionalBioPost)
  assert.equal(professionalBioPost.published, '2026-11-18')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-a-professional-bio',
    ).length,
    1,
  )
  assert.equal(
    parsedFrenchContent.blog.posts['how-to-write-a-professional-bio'].image,
    professionalBioPost.image,
  )
  assert.match(professionalBioPost.title, /professional bio/i)
  assert.doesNotMatch(professionalBioPost.title, /follow-up email|word count|thesis statement/i)
  assert.match(professionalBioPost.sections[4].example.input, /Fictional example/i)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, professionalBioPost.sections.length)
    assert.ok(post.sections.at(-1).heading)
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
    const svgPath = new URL(`../public/${post.image}`, import.meta.url)
    const pngPath = new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url)
    assert.ok(existsSync(svgPath), `${post.image} exists`)
    assert.ok(existsSync(pngPath), `${post.image} has a social preview`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('client proposal guide has distinct intent, at least 1,200 words, and complete translations', () => {
  const localizedPosts = [
    clientProposalPost,
    parsedSpanishContent.blog.posts['how-to-write-a-client-proposal'],
    parsedPortugueseContent.blog.posts['how-to-write-a-client-proposal'],
    parsedFrenchContent.blog.posts['how-to-write-a-client-proposal'],
    parsedChineseContent.blog.posts['how-to-write-a-client-proposal'],
  ]
  const sourceUrls = [
    'https://www.score.org/articles/8-ways-make-your-business-proposal-stand-out/',
    'https://asana.com/resources/project-proposal',
  ].sort()
  const articleText = clientProposalPost.sections.flatMap(
    (section: {
      paragraphs: string[]
      bullets?: string[]
      example?: { input: string; output: string }
    }) => [
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.example ? [section.example.input, section.example.output] : []),
    ],
  ).join(' ')

  assert.ok(clientProposalPost)
  assert.equal(clientProposalPost.published, '2026-11-19')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'how-to-write-a-client-proposal',
    ).length,
    1,
  )
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(clientProposalPost.title, /client proposal/i)
  assert.doesNotMatch(clientProposalPost.title, /project status report|meeting minutes|professional bio/i)
  assert.match(articleText, /assumptions|assumptions/i)
  assert.match(articleText, /exclusions/i)
  assert.match(articleText, /fictional example/i)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, clientProposalPost.sections.length)
    assert.ok(post.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }
})

test('Instagram caption guide has distinct intent, sourced limits, and complete translations', () => {
  const localizedPosts = [
    instagramCaptionPost,
    parsedSpanishContent.blog.posts['instagram-caption-character-limit'],
    parsedPortugueseContent.blog.posts['instagram-caption-character-limit'],
    parsedFrenchContent.blog.posts['instagram-caption-character-limit'],
    parsedChineseContent.blog.posts['instagram-caption-character-limit'],
  ]
  const sourceUrls = [
    'https://developers.facebook.com/documentation/instagram-platform/instagram-graph-api/reference/ig-user/media',
    'https://www.unicode.org/reports/tr29/',
  ].sort()
  const articleText = instagramCaptionPost.sections.flatMap(
    (section: {
      paragraphs: string[]
      bullets?: string[]
      example?: { input: string; output: string }
    }) => [
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.example ? [section.example.input, section.example.output] : []),
    ],
  ).join(' ')

  assert.ok(instagramCaptionPost)
  assert.equal(instagramCaptionPost.published, '2026-11-20')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (post: { slug: string }) => post.slug === 'instagram-caption-character-limit',
    ).length,
    1,
  )
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(instagramCaptionPost.title, /Instagram caption character limit/i)
  assert.doesNotMatch(instagramCaptionPost.title, /word count|meeting agenda|client proposal/i)
  assert.match(articleText, /2,200 characters/i)
  assert.match(articleText, /API publishing/i)
  assert.match(articleText, /grapheme clusters/i)

  for (const post of localizedPosts) {
    assert.ok(post)
    assert.ok(post.imageAlt)
    assert.equal(post.sections.length, instagramCaptionPost.sections.length)
    assert.ok(post.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
    assert.match(post.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }
})

test('JSON syntax-error guide targets troubleshooting intent and includes complete translations', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'fix-json-syntax-errors',
  )
  const localizedPosts = [
    post,
    parsedSpanishContent.blog.posts['fix-json-syntax-errors'],
    parsedPortugueseContent.blog.posts['fix-json-syntax-errors'],
    parsedFrenchContent.blog.posts['fix-json-syntax-errors'],
    parsedChineseContent.blog.posts['fix-json-syntax-errors'],
  ]
  const sourceUrls = [
    'https://www.rfc-editor.org/rfc/rfc8259.html',
    'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Errors/JSON_bad_parse',
  ].sort()

  assert.ok(post)
  assert.equal(post.published, '2026-11-25')
  assert.match(post.title, /common JSON syntax errors/i)
  assert.doesNotMatch(post.title, /free JSON formatter|online JSON validator/i)
  assert.match(post.sections[1].paragraphs.join(' '), /trailing comma/i)
  assert.match(post.sections[7].paragraphs.join(' '), /schema|API/i)
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: { heading: string; paragraphs: string[] }) => [
      section.heading,
      ...section.paragraphs,
    ]),
  ].join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)

  for (const localizedPost of localizedPosts) {
    assert.ok(localizedPost)
    assert.equal(localizedPost.sections.length, post.sections.length)
    assert.ok(localizedPost.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
    assert.match(localizedPost.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      localizedPost.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }
})

test('YouTube description limit guide has distinct intent, official sources, and complete translations', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'youtube-description-character-limit',
  )
  const localizedPosts = [
    post,
    parsedSpanishContent.blog.posts['youtube-description-character-limit'],
    parsedPortugueseContent.blog.posts['youtube-description-character-limit'],
    parsedFrenchContent.blog.posts['youtube-description-character-limit'],
    parsedChineseContent.blog.posts['youtube-description-character-limit'],
  ]
  const sourceUrls = [
    'https://support.google.com/youtube/answer/12948449?hl=en',
    'https://support.google.com/youtube/answer/57404?hl=en',
  ].sort()

  assert.ok(post)
  assert.equal(post.published, '2026-11-27')
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (article: { slug: string }) => article.slug === 'youtube-description-character-limit',
    ).length,
    1,
  )
  assert.match(post.title, /YouTube description character limit/i)
  assert.doesNotMatch(post.title, /Instagram caption|JSON syntax/i)
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap(
      (section: { heading: string; paragraphs: string[] }) => [
        section.heading,
        ...section.paragraphs,
      ],
    ),
  ].join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(articleText, /5,000 characters/i)
  assert.match(articleText, /100 characters/i)
  assert.match(articleText, /YouTube Studio/)
  assert.match(articleText, /grapheme clusters/i)

  for (const localizedPost of localizedPosts) {
    assert.ok(localizedPost)
    assert.ok(localizedPost.imageAlt)
    assert.equal(localizedPost.sections.length, post.sections.length)
    assert.ok(localizedPost.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
    assert.match(localizedPost.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      localizedPost.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }
})

test('daily task list download filename prefix is localized in every supported language', () => {
  const prefixes = [
    dailyTodoListGuide.filenamePrefix,
    parsedSpanishContent.tools['daily-todo-list'].filenamePrefix,
    parsedPortugueseContent.tools['daily-todo-list'].filenamePrefix,
    parsedFrenchContent.tools['daily-todo-list'].filenamePrefix,
    parsedChineseContent.tools['daily-todo-list'].filenamePrefix,
  ]

  assert.deepEqual(prefixes, [
    'daily task list',
    'lista de tareas del día',
    'lista de tarefas do dia',
    'liste des tâches du jour',
    '每日任务清单',
  ])
})

test('duplicate-line guide examples match exact, order-preserving deduplication', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'remove-duplicate-lines-from-text',
  )

  assert.ok(post)
  assert.equal(
    removeDuplicateLines('pear\napple\npear\nApple'),
    'pear\napple\nApple',
  )
  assert.equal(
    removeDuplicateLines('Name\nname\nName \nName'),
    'Name\nname\nName ',
  )
  assert.equal(
    removeDuplicateLines('first\n\nsecond\n\n'),
    'first\n\nsecond',
  )
  for (const localePost of [
    parsedChineseContent.blog.posts[post.slug],
    parsedSpanishContent.blog.posts[post.slug],
    parsedPortugueseContent.blog.posts[post.slug],
  ]) {
    assert.ok(localePost, `${post.slug} is localized`)
    assert.equal(localePost.sections.length, post.sections.length)
  }
})

test('Google Docs character-count guide matches the grapheme counter and official help', () => {
  const slug = 'google-docs-character-count'
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === slug,
  )

  assert.ok(post)
  assert.equal(countGraphemes('Hello, world!'), 13)
  assert.equal(countGraphemes('Hello, world!'.replaceAll(' ', '')), 12)
  assert.ok(post.sources.some(
    (source: { url: string }) => source.url === 'https://support.google.com/docs/answer/39003?hl=en',
  ))
  assert.match(post.sections[1].heading, /selected passage/i)
  assert.match(post.sections[3].paragraphs.join(' '), /headers, footers, and footnotes/)

  for (const localePost of [
    parsedChineseContent.blog.posts[slug],
    parsedSpanishContent.blog.posts[slug],
    parsedPortugueseContent.blog.posts[slug],
  ]) {
    assert.ok(localePost, `${slug} is localized`)
    assert.equal(localePost.sections.length, post.sections.length)
    assert.ok(localePost.sources.some(
      (source: { url: string }) => source.url === 'https://support.google.com/docs/answer/39003?hl=en',
    ))
  }
})

test('Microsoft Word character-count guide matches the counter and official help', () => {
  const slug = 'microsoft-word-character-count'
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === slug,
  )

  assert.ok(post)
  assert.equal(countGraphemes('Hello, world!'), 13)
  assert.equal(countGraphemes('Hello, world!'.replace(/\s/gu, '')), 12)
  assert.ok(post.sources.some(
    (source: { url: string }) =>
      source.url === 'https://support.microsoft.com/en-us/word/training/show-word-count',
  ))
  assert.match(post.sections[1].heading, /selection/i)
  assert.match(post.sections[3].paragraphs.join(' '), /tabs and line breaks/i)

  for (const localePost of [
    parsedChineseContent.blog.posts[slug],
    parsedSpanishContent.blog.posts[slug],
    parsedPortugueseContent.blog.posts[slug],
  ]) {
    assert.ok(localePost, `${slug} is localized`)
    assert.equal(localePost.sections.length, post.sections.length)
    assert.ok(localePost.sources.some(
      (source: { url: string }) =>
        source.url === 'https://support.microsoft.com/en-us/word/training/show-word-count',
    ))
  }
})

test('Lorem Ipsum guide answers the meaning query and stays distinct from the generator page', () => {
  const slug = 'what-does-lorem-ipsum-mean'
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === slug,
  )

  assert.ok(post)
  assert.match(post.title, /^What Does Lorem Ipsum Mean\?/)
  assert.doesNotMatch(post.title, /generator/i)
  assert.ok(post.sections.some(
    (section: { heading: string }) => /does lorem ipsum have a meaning/i.test(section.heading),
  ))
  assert.ok(post.sections.some(
    (section: { heading: string }) => /where did the text come from/i.test(section.heading),
  ))
  assert.ok(post.sources.some(
    (source: { url: string }) => source.url === 'https://www.britannica.com/topic/Lorem-ipsum',
  ))
  assert.ok(post.sources.some(
    (source: { url: string }) => source.url === 'https://www.nngroup.com/articles/promptframes/',
  ))
  assert.ok(post.sources.some(
    (source: { url: string }) =>
      source.url === 'https://www.w3.org/WAI/WCAG22/Understanding/labels-or-instructions.html',
  ))
  assert.match(post.sections[1].paragraphs.join(' '), /not a coherent Latin sentence/i)
  assert.match(post.sections[2].paragraphs.join(' '), /not a verbatim excerpt/i)

  const loremGenerator = JSON.parse(
    readFileSync(new URL('../src/tool-pages.json', import.meta.url), 'utf8'),
  ).find((tool: { id: string }) => tool.id === 'lorem-ipsum')
  assert.ok(loremGenerator)
  assert.match(loremGenerator.title, /Lorem Ipsum Generator/)
  assert.doesNotMatch(loremGenerator.title, /what does lorem ipsum mean/i)

  for (const localePost of [
    parsedChineseContent.blog.posts[slug],
    parsedSpanishContent.blog.posts[slug],
    parsedPortugueseContent.blog.posts[slug],
  ]) {
    assert.ok(localePost, `${slug} is localized`)
    assert.equal(localePost.sections.length, post.sections.length)
    assert.deepEqual(
      localePost.sources.map(({ url }: { url: string }) => url).sort(),
      post.sources.map(({ url }: { url: string }) => url).sort(),
    )
  }
})

test('case-converter guide examples match all six formats and line behavior', () => {
  const slug = 'how-to-change-text-case'
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === slug,
  )

  assert.ok(post)
  assert.equal(convertCase('a quiet morning', 'upper'), 'A QUIET MORNING')
  assert.equal(convertCase('a quiet morning', 'lower'), 'a quiet morning')
  assert.equal(convertCase('a quiet morning', 'title'), 'A Quiet Morning')
  assert.equal(convertCase('hELLO. wORLD!', 'sentence'), 'Hello. World!')
  assert.equal(convertCase('quick task name', 'camel'), 'quickTaskName')
  assert.equal(convertCase('quick task name', 'snake'), 'quick_task_name')
  assert.equal(convertCase('ação rápida\nsecond line', 'camel'), 'açãoRápida\nsecondLine')
  assert.equal(convertCase('a  quiet\nmorning', 'title'), 'A  Quiet\nMorning')
  assert.ok(post.sections[2].paragraphs.join(' ').includes('does not apply a publication’s style guide'))
  assert.ok(post.sections[5].paragraphs.join(' ').includes('preserve the original spacing and line breaks'))

  for (const localePost of [
    parsedChineseContent.blog.posts[slug],
    parsedSpanishContent.blog.posts[slug],
    parsedPortugueseContent.blog.posts[slug],
  ]) {
    assert.ok(localePost, `${slug} is localized`)
    assert.equal(localePost.sections.length, post.sections.length)
  }
})

test('default production URL uses the live custom domain for assets and SEO', () => {
  const liveSiteUrl = 'https://texttoools.com/'
  assert.ok(viteConfig.includes(`const defaultSiteUrl = '${liveSiteUrl}'`))
  assert.ok(seoGenerator.includes(`const defaultSiteUrl = '${liveSiteUrl}'`))
})

test('content security policy permits Cloudflare Web Analytics', () => {
  assert.match(responseHeaders, /script-src[^;\n]*https:\/\/static\.cloudflareinsights\.com/)
  assert.ok(inlineThemeScript)
  const themeScriptHash = createHash('sha256').update(inlineThemeScript).digest('base64')
  assert.ok(
    responseHeaders.includes(`'sha256-${themeScriptHash}'`),
    'CSP allows the exact source inline theme bootstrap',
  )
  assert.ok(
    responseHeaders.includes("'sha256-JyHczjbXa0R1PKMKPRlgyxYARRC+jc6332mdjG0n08g='"),
    'CSP allows the exact Cloudflare-minified theme bootstrap',
  )
  assert.match(responseHeaders, /connect-src[^;\n]*https:\/\/cloudflareinsights\.com/)
})

test('fingerprinted assets use long-lived immutable browser caching', () => {
  assert.match(
    responseHeaders,
    /^\/assets\/\*\r?\n\s+Cache-Control: public, max-age=31556952, immutable$/m,
  )
})

test('blog SEO metadata emits escaped Open Graph and Twitter image previews', () => {
  const html = createSeoMetadata({
    title: 'A guide',
    description: 'Useful guide',
    canonicalUrl: 'https://texttoools.com/blog/guide/',
    structuredData: {},
    alternates: [{ language: 'en', url: 'https://texttoools.com/blog/guide/' }],
    image: 'https://texttoools.com/blog-images/guide.png',
    imageAlt: 'A "useful" & <clear> example',
  })

  assert.match(html, /property="og:image" content="https:\/\/texttoools\.com\/blog-images\/guide\.png"/)
  assert.match(html, /property="og:image:type" content="image\/png"/)
  assert.match(html, /property="og:image:width" content="1200"/)
  assert.match(html, /property="og:image:height" content="630"/)
  assert.match(html, /property="og:image:alt" content="A &quot;useful&quot; &amp; &lt;clear&gt; example"/)
  assert.match(html, /name="twitter:card" content="summary_large_image"/)
  assert.match(html, /name="twitter:image" content="https:\/\/texttoools\.com\/blog-images\/guide\.png"/)
  assert.match(html, /name="twitter:image:alt" content="A &quot;useful&quot; &amp; &lt;clear&gt; example"/)
})

test('pre-rendered app injection preserves literal replacement markers', () => {
  const html = injectPrerenderedApp(
    '<div id="root"></div>',
    'Replacement markers $&, $1, and $$ stay literal.',
  )

  assert.equal(
    html,
    '<div id="root" data-prerendered="true">Replacement markers $&, $1, and $$ stay literal.</div>',
  )
})

test('character-count guidance matches the Unicode grapheme counter in all locales', () => {
  assert.match(englishBlogPosts, /TextToools counts Unicode grapheme clusters/)
  assert.doesNotMatch(englishBlogPosts, /JavaScript string length/)
  assert.match(chineseContent, /TextToools 按 Unicode 字素簇计数/)
  assert.match(spanishContent, /TextToools cuenta grupos de grafemas Unicode/)
  assert.match(portugueseContent, /O TextToools conta grupos de grafemas Unicode/)
  assert.equal(countGraphemes('e\u0301👨‍👩‍👧‍👦'), 2)
})

test('hyphenated-word examples in all locales match the whitespace word counter', () => {
  const englishExamples = hyphenatedWordsPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )
  const chineseExamples = chineseHyphenatedWordsPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )
  const spanishExamples = spanishHyphenatedWordsPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )
  const portugueseExamples = portugueseHyphenatedWordsPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )

  assert.ok(englishExamples.length >= 5)
  assert.equal(chineseExamples.length, englishExamples.length)
  assert.equal(spanishExamples.length, englishExamples.length)
  assert.equal(portugueseExamples.length, englishExamples.length)
  for (const example of [...englishExamples, ...chineseExamples, ...spanishExamples]) {
    assert.equal(countWords(example.text, 'en'), example.count, example.text)
  }
  for (const example of portugueseExamples) {
    assert.equal(countWords(example.text, 'pt-BR'), example.count, example.text)
  }
})

test('word-count editing examples match their locale word counters', () => {
  const englishExamples = wordCountEditingPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )
  const chineseExamples = chineseWordCountEditingPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )
  const spanishExamples = spanishWordCountEditingPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )
  const portugueseExamples = portugueseWordCountEditingPost.sections.flatMap(
    (section: { examples?: { text: string; count: number }[] }) => section.examples ?? [],
  )

  assert.equal(englishExamples.length, 4)
  assert.equal(portugueseExamples.length, 4)
  assert.deepEqual(
    chineseExamples.map(({ text, count }: { text: string; count: number }) => ({ text, count })),
    englishExamples.map(({ text, count }: { text: string; count: number }) => ({ text, count })),
  )
  assert.deepEqual(
    spanishExamples.map(({ text, count }: { text: string; count: number }) => ({ text, count })),
    englishExamples.map(({ text, count }: { text: string; count: number }) => ({ text, count })),
  )
  for (const example of [...englishExamples, ...chineseExamples, ...spanishExamples]) {
    assert.equal(countWords(example.text, 'en'), example.count, example.text)
  }
  for (const example of portugueseExamples) {
    assert.equal(countWords(example.text, 'pt-BR'), example.count, example.text)
  }
})

test('every translated tool guide has complete Spanish sections and FAQs', () => {
  assert.deepEqual(
    Object.keys(parsedSpanishContent.tools).sort(),
    Object.keys(parsedChineseContent.tools).sort(),
  )

  for (const guide of englishToolGuides) {
    const localizedGuide = parsedSpanishContent.tools[guide.id]
    assert.ok(localizedGuide, `${guide.id} has Spanish content`)
    assert.ok(localizedGuide.name && localizedGuide.title && localizedGuide.meta)
    assert.equal(localizedGuide.sections.length, guide.sections.length, `${guide.id} sections`)
    assert.equal(localizedGuide.faqs.length, guide.faqs.length, `${guide.id} FAQs`)
    assert.ok(localizedGuide.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
  }
})

test('every translated tool guide has complete Portuguese sections and FAQs', () => {
  assert.deepEqual(
    Object.keys(parsedPortugueseContent.tools).sort(),
    Object.keys(parsedChineseContent.tools).sort(),
  )

  for (const guide of englishToolGuides) {
    const localizedGuide = parsedPortugueseContent.tools[guide.id]
    assert.ok(localizedGuide, `${guide.id} has Portuguese content`)
    assert.ok(localizedGuide.name && localizedGuide.title && localizedGuide.meta)
    assert.equal(localizedGuide.sections.length, guide.sections.length, `${guide.id} sections`)
    assert.equal(localizedGuide.faqs.length, guide.faqs.length, `${guide.id} FAQs`)
    assert.ok(localizedGuide.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
  }
})

test('meeting agenda builder is fully localized across supported languages', () => {
  const englishGuide = englishToolGuides.find(
    (guide: { id: string }) => guide.id === 'meeting-agenda-builder',
  )
  assert.ok(englishGuide)
  const localizedGuides = [
    parsedChineseContent.tools['meeting-agenda-builder'],
    parsedSpanishContent.tools['meeting-agenda-builder'],
    parsedPortugueseContent.tools['meeting-agenda-builder'],
    parsedFrenchContent.tools['meeting-agenda-builder'],
  ]

  assert.equal(englishGuide.sections.length, 4)
  assert.equal(englishGuide.faqs.length, 4)
  for (const guide of [englishGuide, ...localizedGuides]) {
    const labels = guide.agendaLabels
    assert.ok(labels, 'Agenda builder labels are present')
    for (const key of [
      'agendaTitle',
      'meetingTitle',
      'meeting',
      'date',
      'startTime',
      'objective',
      'attendees',
      'duration',
      'minutes',
      'topics',
      'topicsPlaceholder',
      'topicsHelp',
      'durationHint',
      'invalidDuration',
      'tooManyTopics',
      'addToCalendar',
      'calendarAdded',
      'calendarLocalHint',
      'calendarSaveError',
      'calendarTimeRangeError',
    ]) {
      assert.ok(labels[key], `${key} is localized`)
    }
    assert.equal(guide.sections.length, englishGuide.sections.length)
    assert.equal(guide.faqs.length, englishGuide.faqs.length)

    const result = buildMeetingAgenda({
      meetingTitle: 'Planning',
      objective: 'Agree on next steps',
      attendees: '',
      durationMinutes: 15,
      topicsText: 'Review progress',
    }, labels)
    assert.equal(result.error, null)
    assert.match(result.output, /00:00–00:15/)
    assert.ok(result.output.includes(labels.agendaTitle))
    assert.ok(result.output.includes(`${labels.objective}:`))
  }
})

test('JSON formatter explains local processing and is complete in every locale', () => {
  const guide = englishToolGuides.find(
    (tool: { id: string }) => tool.id === 'json-formatter',
  )
  const localizedGuides = [
    parsedSpanishContent.tools['json-formatter'],
    parsedPortugueseContent.tools['json-formatter'],
    parsedFrenchContent.tools['json-formatter'],
    parsedChineseContent.tools['json-formatter'],
  ]

  assert.ok(guide)
  assert.equal(englishToolGuides.filter((tool: { id: string }) => tool.id === 'json-formatter').length, 1)
  assert.match(guide.intro, /not uploaded/i)
  assert.match(
    guide.sections.flatMap((section: { paragraphs: string[] }) => section.paragraphs).join(' '),
    /large integer.*not.*rounded/i,
  )
  assert.equal(guide.sections.length, 4)
  assert.equal(guide.faqs.length, 4)

  for (const localizedGuide of localizedGuides) {
    assert.ok(localizedGuide)
    assert.ok(localizedGuide.name && localizedGuide.title && localizedGuide.meta)
    assert.equal(localizedGuide.sections.length, guide.sections.length)
    assert.equal(localizedGuide.faqs.length, guide.faqs.length)
    assert.deepEqual(
      Object.keys(localizedGuide.formatterLabels).sort(),
      Object.keys(guide.formatterLabels).sort(),
    )
    assert.ok(localizedGuide.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
  }
})

test('Portuguese blog posts include a founder insight and author bio', () => {
  for (const [slug, post] of Object.entries(parsedPortugueseContent.blog.posts)) {
    const authorSection = post.sections.at(-1)
    assert.equal(authorSection.heading, 'Sobre o autor', `${slug} has a final author section`)
    assert.match(authorSection.paragraphs.join(' '), /fundador do TextToools/)
    assert.match(
      post.sections.flatMap(({ paragraphs }) => paragraphs).join(' '),
      /\b(?:percebi|quis|considero|prefiro)\b/i,
      `${slug} has a first-person founder insight`,
    )
  }
})

test('Spanish keyword analysis filters common Spanish words', () => {
  const keywords = getKeywordData('Las herramientas de texto y privacidad', 'es')
  assert.deepEqual(
    keywords.entries.map(({ word }) => word).sort(),
    ['herramientas', 'privacidad', 'texto'],
  )
})

test('Portuguese keyword analysis filters common Portuguese words', () => {
  const keywords = getKeywordData('As ferramentas de texto e privacidade', 'pt-BR')
  assert.deepEqual(
    keywords.entries.map(({ word }) => word).sort(),
    ['ferramentas', 'privacidade', 'texto'],
  )
})

test('Spanish editing illustration uses correctly counted Spanish examples', () => {
  const post = parsedSpanishContent.blog.posts['how-to-cut-word-count-without-losing-meaning']
  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /9 PALABRAS/)
  assert.match(svg, /6 PALABRAS/)
  assert.equal(countWords('En este momento el equipo revisa el borrador actualmente.', 'es'), 9)
  assert.equal(countWords('El equipo revisa el borrador ahora.', 'es'), 6)
})

test('every English article has image assets for the locales where it is published', () => {
  assert.ok(parsedEnglishBlogPosts.length > 0)

  for (const post of parsedEnglishBlogPosts) {
    const localizedPosts = {
      en: post,
      'zh-CN': parsedChineseContent.blog.posts[post.slug],
      es: parsedSpanishContent.blog.posts[post.slug],
      'pt-BR': parsedPortugueseContent.blog.posts[post.slug],
      fr: parsedFrenchContent.blog.posts[post.slug],
    }
    const locales = post.locales ??
      (post.englishOnly ? ['en'] : ['en', 'zh-CN', 'es', 'pt-BR', 'fr'])

    for (const locale of locales) {
      const localizedPost = localizedPosts[locale]
      assert.ok(localizedPost, `${post.slug} has ${locale} content`)
      assert.ok(localizedPost.imageAlt, `${post.slug} has ${locale} alt text`)
      const imageUrl = new URL(`../public/${localizedPost.image}`, import.meta.url)
      assert.ok(existsSync(imageUrl), `${localizedPost.image} exists`)
      assert.match(readFileSync(imageUrl, 'utf8'), /<svg\b/)
      const pngPath = new URL(
        `../public/${localizedPost.image.replace(/\.svg$/i, '.png')}`,
        import.meta.url,
      )
      assert.ok(existsSync(pngPath), `${localizedPost.image} has a PNG social preview`)
      const png = readFileSync(pngPath)
      assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
      assert.equal(png.readUInt32BE(16), 1200)
      assert.equal(png.readUInt32BE(20), 630)
    }
  }
})

test('recent blog illustrations have prominent localized headlines', () => {
  const englishPosts = [
    ['how-to-write-an-email-newsletter', 'Write a newsletter people want to read'],
    ['how-to-create-content-calendar', 'Build a content calendar'],
    ['how-to-paraphrase-sources', 'Understand, rephrase, and cite'],
    ['how-to-write-a-thesis-statement', 'Turn a topic into a clear thesis'],
    ['how-to-write-a-research-paper-abstract', 'Write a research abstract'],
    ['how-to-write-meeting-minutes', 'Meeting minutes: decisions and actions'],
    ['how-to-write-project-status-report', 'Project updates that move work forward'],
    ['how-to-write-out-of-office-message', 'A helpful reply while you’re away'],
    ['instagram-caption-character-limit', 'Instagram caption limit'],
    ['sms-character-limit-explained', "SMS limit: 160 isn't always 160"],
  ]
  const localizedHeadlines = [
    [
      parsedSpanishContent.blog.posts['how-to-write-an-email-newsletter'].image,
      'Escribe una newsletter que quieran leer',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-create-content-calendar'].image,
      'Planifica contenidos con claridad',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-paraphrase-sources'].image,
      'Comprende, reformula y cita',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-write-a-thesis-statement'].image,
      'De tema amplio a tesis clara',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-write-a-research-paper-abstract'].image,
      'Cómo escribir un resumen de investigación',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-write-meeting-minutes'].image,
      'Actas: acuerdos y tareas claras',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-write-project-status-report'].image,
      'Actualizaciones que impulsan el trabajo',
    ],
    [
      parsedSpanishContent.blog.posts['how-to-write-out-of-office-message'].image,
      'Una respuesta útil mientras no estás',
    ],
    [
      parsedSpanishContent.blog.posts['instagram-caption-character-limit'].image,
      'Límite de caracteres en Instagram',
    ],
    [
      parsedSpanishContent.blog.posts['sms-character-limit-explained'].image,
      'Límite SMS: 160 no siempre son 160',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-create-content-calendar'].image,
      'Planeje conteúdo com clareza',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-paraphrase-sources'].image,
      'Entenda, reformule e cite',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-write-a-thesis-statement'].image,
      'De tema amplo a tese clara',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-write-a-research-paper-abstract'].image,
      'Como escrever um resumo de pesquisa',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-write-meeting-minutes'].image,
      'Atas de reunião: decisões e tarefas',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-write-project-status-report'].image,
      'Status claro, próximos passos à vista',
    ],
    [
      parsedPortugueseContent.blog.posts['how-to-write-out-of-office-message'].image,
      'Uma resposta útil enquanto você está fora',
    ],
    [
      parsedPortugueseContent.blog.posts['instagram-caption-character-limit'].image,
      'Limite de caracteres no Instagram',
    ],
    [
      parsedPortugueseContent.blog.posts['sms-character-limit-explained'].image,
      'Limite SMS: 160 nem sempre são 160',
    ],
    [
      parsedChineseContent.blog.posts['how-to-create-content-calendar'].image,
      '创建实用的内容日历',
    ],
    [
      parsedChineseContent.blog.posts['how-to-paraphrase-sources'].image,
      '理解原意，改写并注明来源',
    ],
    [
      parsedChineseContent.blog.posts['how-to-write-a-thesis-statement'].image,
      '把宽泛主题变成清晰论点',
    ],
    [
      parsedChineseContent.blog.posts['how-to-write-a-research-paper-abstract'].image,
      '如何写好研究论文摘要',
    ],
    [
      parsedChineseContent.blog.posts['how-to-write-meeting-minutes'].image,
      '会议纪要：记录决议与行动',
    ],
    [
      parsedChineseContent.blog.posts['how-to-write-project-status-report'].image,
      '让项目进展和下一步一目了然',
    ],
    [
      parsedChineseContent.blog.posts['how-to-write-out-of-office-message'].image,
      '离开时，也能给出清晰回复',
    ],
    [
      parsedChineseContent.blog.posts['instagram-caption-character-limit'].image,
      'Instagram 文案字符上限',
    ],
    [
      parsedChineseContent.blog.posts['sms-character-limit-explained'].image,
      '短信限制：160 不总是 160',
    ],
  ]

  for (const [slug, headline] of englishPosts) {
    const post = parsedEnglishBlogPosts.find((candidate) => candidate.slug === slug)
    assert.ok(post, `${slug} exists`)
    const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
    assert.ok(svg.includes(headline), `${post.image} displays its headline`)
  }

  for (const [image, headline] of localizedHeadlines) {
    const svg = readFileSync(new URL(`../public/${image}`, import.meta.url), 'utf8')
    assert.ok(svg.includes(headline), `${image} displays its localized headline`)
  }
})

test('research abstract guide has distinct intent, editorial depth, and complete translations', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'how-to-write-a-research-paper-abstract',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-01')
  assert.match(post.title, /research abstract/i)
  assert.doesNotMatch(post.title, /thesis statement|keyword density|word counter/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (article: { slug: string }) => article.slug === 'how-to-write-a-research-paper-abstract',
    ).length,
    1,
  )
  assert.ok(
    !parsedEnglishBlogPosts.some(
      (article: { slug: string; title: string }) =>
        article.slug !== post.slug && /research abstract/i.test(article.title),
    ),
  )
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      examples?: { text: string; explanation: string }[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.examples ?? []).flatMap(({ text, explanation }) => [text, explanation]),
    ]),
  ].join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(articleText, /fictional classroom study/i)
  assert.match(articleText, /word limit/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://writing.wisc.edu/handbook/academicwriting/writing-an-abstract-for-your-research-paper/'))
  assert.ok(post.sources.some(({ url, publisher }: { url: string; publisher: string }) =>
    url === 'https://owl.purdue.edu/owl/graduate_writing/graduate_writing_genres/graduate_writing_genres_abstracts_new.html' &&
    publisher === 'Purdue Online Writing Lab'))

  const allPosts = [
    { post, locale: 'en' as const },
    {
      post: parsedSpanishContent.blog.posts['how-to-write-a-research-paper-abstract'],
      locale: 'es' as const,
    },
    {
      post: parsedFrenchContent.blog.posts['how-to-write-a-research-paper-abstract'],
      locale: 'fr' as const,
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-write-a-research-paper-abstract'],
      locale: 'pt-BR' as const,
    },
    {
      post: parsedChineseContent.blog.posts['how-to-write-a-research-paper-abstract'],
      locale: 'zh-CN' as const,
    },
  ]

  for (const { post: localizedPost, locale } of allPosts) {
    assert.ok(localizedPost, `${locale} translation exists`)
    assert.ok(localizedPost.imageAlt, `${locale} image has alt text`)
    assert.equal(localizedPost.sections.length, post.sections.length, `${locale} sections align`)
    assert.ok(localizedPost.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0,
    ), `${locale} sections have content`)
    assert.equal(localizedPost.sources.length, post.sources.length, `${locale} sources are complete`)
    assert.deepEqual(
      localizedPost.sources.map(({ url }: { url: string }) => url).sort(),
      post.sources.map(({ url }: { url: string }) => url).sort(),
      `${locale} sources match the English guide`,
    )
    const example = localizedPost.sections[4].examples[0]
    assert.equal(example.unit, 'word', `${locale} example count uses words`)
    assert.equal(countWords(example.text, locale), example.count, `${locale} example word count`)
    const svgPath = new URL(`../public/${localizedPost.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${localizedPost.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath), `${locale} SVG exists`)
    assert.ok(existsSync(pngPath), `${locale} PNG preview exists`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('SMS character-limit guide explains encoding limits with complete localized articles and previews', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'sms-character-limit-explained',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-02')
  assert.match(post.title, /SMS character limits/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (article: { slug: string }) => article.slug === 'sms-character-limit-explained',
    ).length,
    1,
  )
  assert.ok(
    !parsedEnglishBlogPosts.some(
      (article: { slug: string; title: string }) =>
        article.slug !== post.slug && /SMS character limits?/i.test(article.title),
    ),
  )

  const allPosts = [
    { post, locale: 'en' as const },
    {
      post: parsedSpanishContent.blog.posts['sms-character-limit-explained'],
      locale: 'es' as const,
    },
    {
      post: parsedFrenchContent.blog.posts['sms-character-limit-explained'],
      locale: 'fr' as const,
    },
    {
      post: parsedPortugueseContent.blog.posts['sms-character-limit-explained'],
      locale: 'pt-BR' as const,
    },
    {
      post: parsedChineseContent.blog.posts['sms-character-limit-explained'],
      locale: 'zh-CN' as const,
    },
  ]
  const sourceUrls = post.sources.map(({ url }: { url: string }) => url).sort()

  for (const { post: localizedPost, locale } of allPosts) {
    assert.ok(localizedPost, `${locale} translation exists`)
    assert.ok(localizedPost.description, `${locale} description exists`)
    assert.ok(localizedPost.summary, `${locale} summary exists`)
    assert.ok(localizedPost.imageAlt, `${locale} image alt text exists`)
    assert.equal(localizedPost.sections.length, post.sections.length, `${locale} sections align`)
    assert.ok(localizedPost.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ), `${locale} sections have content`)
    assert.deepEqual(
      localizedPost.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
      `${locale} source links are complete`,
    )
    const articleText = [
      localizedPost.title,
      localizedPost.description,
      localizedPost.summary,
      ...localizedPost.sections.flatMap((section: {
        heading: string
        paragraphs: string[]
        bullets?: string[]
      }) => [section.heading, ...section.paragraphs, ...(section.bullets ?? [])]),
    ].join(' ')
    assert.ok(countWords(articleText, locale) >= 1200, `${locale} guide has substantive depth`)

    const svgPath = new URL(`../public/${localizedPost.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${localizedPost.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath), `${locale} SVG exists`)
    assert.ok(existsSync(pngPath), `${locale} social preview exists`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
    }) => [section.heading, ...section.paragraphs, ...(section.bullets ?? [])]),
  ].join(' ')
  assert.match(articleText, /160 GSM-7 units or 70 Unicode units/)
  assert.match(articleText, /153 GSM-7 septets or 67 Unicode units in each segment/)
  assert.equal(countGraphemes('Use {name}'), 10)
  assert.ok(articleText.includes('`Use {name}` has ten grapheme characters'))
  assert.match(articleText, /does not determine the message's encoding/)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://docs.aws.amazon.com/sms-voice/latest/userguide/sms-limitations-character.html'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.twilio.com/docs/glossary/what-is-gsm-7-character-encoding'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://developer.vonage.com/en/messages/guides/sms/concatenation-and-encoding'))
})

test('content calendar guide has distinct intent, practical planning guidance, and complete translations', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'how-to-create-content-calendar',
  )
  const localizedPosts = [
    post,
    parsedSpanishContent.blog.posts['how-to-create-content-calendar'],
    parsedPortugueseContent.blog.posts['how-to-create-content-calendar'],
    parsedFrenchContent.blog.posts['how-to-create-content-calendar'],
    parsedChineseContent.blog.posts['how-to-create-content-calendar'],
  ]
  const sourceUrls = [
    'https://contentmarketinginstitute.com/content-optimization/7-steps-to-a-more-strategic-editorial-calendar',
    'https://buffer.com/resources/social-media-calendar-template/',
  ].sort()

  assert.ok(post)
  assert.equal(post.published, '2026-12-01')
  assert.match(post.title, /how to create a content calendar/i)
  assert.doesNotMatch(post.title, /task prioritization|instagram caption|youtube description/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (article: { slug: string }) => article.slug === 'how-to-create-content-calendar',
    ).length,
    1,
  )
  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: { heading: string; paragraphs: string[] }) => [
      section.heading,
      ...section.paragraphs,
    ]),
  ].join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(articleText, /two-to-four-week working calendar/i)
  assert.match(articleText, /Publish date \| Working title \| Reader question/)
  assert.match(articleText, /Daily To-Do List/)
  assert.match(articleText, /do not automatically publish content or synchronize with Google Calendar/i)

  for (const localizedPost of localizedPosts) {
    assert.ok(localizedPost)
    assert.ok(localizedPost.imageAlt)
    assert.equal(localizedPost.sections.length, post.sections.length)
    assert.ok(localizedPost.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0 && section.paragraphs.every(Boolean),
    ))
    assert.match(localizedPost.sections.at(-1).paragraphs.join(' '), /TextToools/)
    assert.deepEqual(
      localizedPost.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
    )
  }
})

test('find-and-replace guide is sourced and has localized author notes', () => {
  const posts = [
    {
      post: parsedEnglishBlogPosts.find(
        (article: { slug: string }) => article.slug === 'find-replace-text-safely',
      ),
      authorHeading: 'About the author',
      authorText: 'Written by the founder of TextToools.',
    },
    {
      post: parsedSpanishContent.blog.posts['find-replace-text-safely'],
      authorHeading: 'Sobre el autor',
      authorText: 'Escrito por el fundador de TextToools.',
    },
    {
      post: parsedChineseContent.blog.posts['find-replace-text-safely'],
      authorHeading: '关于作者',
      authorText: 'TextToools 创始人',
    },
    {
      post: parsedPortugueseContent.blog.posts['find-replace-text-safely'],
      authorHeading: 'Sobre o autor',
      authorText: 'Escrito pelo fundador do TextToools.',
    },
  ]

  for (const { post, authorHeading, authorText } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    assert.ok(post.sections.at(-1).paragraphs.join(' ').includes(authorText))
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      [
        'https://support.google.com/docs/answer/62754?hl=en',
        'https://support.microsoft.com/en-us/word/training/find-and-replace-text-in-word',
      ].sort(),
    )
  }
})

test('alphabetical sorting guide matches the tool and is localized with a source', () => {
  const posts = [
    {
      post: parsedEnglishBlogPosts.find(
        (article: { slug: string }) => article.slug === 'sort-list-alphabetically',
      ),
      authorHeading: 'About the author',
      authorText: 'Written by the founder of TextToools.',
    },
    {
      post: parsedSpanishContent.blog.posts['sort-list-alphabetically'],
      authorHeading: 'Sobre el autor',
      authorText: 'Escrito por el fundador de TextToools.',
    },
    {
      post: parsedChineseContent.blog.posts['sort-list-alphabetically'],
      authorHeading: '关于作者',
      authorText: 'TextToools 创始人',
    },
    {
      post: parsedPortugueseContent.blog.posts['sort-list-alphabetically'],
      authorHeading: 'Sobre o autor',
      authorText: 'Escrito pelo fundador do TextToools.',
    },
  ]

  for (const { post, authorHeading, authorText } of posts) {
    assert.ok(post)
    assert.ok(post.sections.length >= 5)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    assert.ok(post.sections.at(-1).paragraphs.join(' ').includes(authorText))
    assert.ok(post.sources.some(({ url }: { url: string }) => url ===
      'https://support.google.com/docs/answer/3540681?hl=en'))
  }

  assert.equal(
    sortLines('item 10\napple\nitem 2', 'az', true, false, 'en'),
    'apple\nitem 2\nitem 10',
  )
})

test('sentence-count guide examples match each locale and include localized author notes', () => {
  const posts = [
    {
      post: parsedEnglishBlogPosts.find(
        (article: { slug: string }) => article.slug === 'how-to-count-sentences-in-a-paragraph',
      ),
      locale: 'en' as const,
      authorHeading: 'About the author',
      authorText: 'Written by the founder of TextToools.',
    },
    {
      post: parsedSpanishContent.blog.posts['how-to-count-sentences-in-a-paragraph'],
      locale: 'es' as const,
      authorHeading: 'Sobre el autor',
      authorText: 'Escrito por el fundador de TextToools.',
    },
    {
      post: parsedChineseContent.blog.posts['how-to-count-sentences-in-a-paragraph'],
      locale: 'zh-CN' as const,
      authorHeading: '关于作者',
      authorText: 'TextToools 创始人',
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-count-sentences-in-a-paragraph'],
      locale: 'pt-BR' as const,
      authorHeading: 'Sobre o autor',
      authorText: 'Escrito pelo fundador do TextToools.',
    },
  ]

  for (const { post, locale, authorHeading, authorText } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    assert.ok(post.sections.at(-1).paragraphs.join(' ').includes(authorText))
    assert.ok(post.sections.some((section: { heading: string }) =>
      section.heading.toLowerCase().includes(
        locale === 'en'
          ? 'founder'
          : locale === 'es'
            ? 'fundador'
            : locale === 'pt-BR'
              ? 'fundador'
              : '创始人',
      ),
    ))
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number; unit?: string }[] }) =>
        section.examples ?? [],
    )
    assert.ok(examples.length >= 4)
    for (const example of examples) {
      assert.equal(example.unit, 'sentence')
      assert.equal(countSentences(example.text, locale), example.count, example.text)
    }
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      [
        'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter',
        'https://www.unicode.org/reports/tr29/',
      ].sort(),
    )
  }
})

test('average sentence length examples match each locale word and sentence counter', () => {
  const posts = [
    {
      post: averageSentenceLengthPost,
      locale: 'en' as const,
      words: 21,
      average: 10.5,
      explanation: '21 words ÷ 2 sentences = 10.5 words per sentence.',
    },
    {
      post: parsedSpanishContent.blog.posts['average-sentence-length'],
      locale: 'es' as const,
      words: 24,
      average: 12,
      explanation: '24 palabras ÷ 2 oraciones = 12 palabras por oración.',
    },
    {
      post: parsedPortugueseContent.blog.posts['average-sentence-length'],
      locale: 'pt-BR' as const,
      words: 22,
      average: 11,
      explanation: '22 palavras ÷ 2 frases = 11 palavras por frase.',
    },
    {
      post: parsedChineseContent.blog.posts['average-sentence-length'],
      locale: 'zh-CN' as const,
      words: 24,
      average: 12,
      explanation: '24 个词语 ÷ 2 句 = 平均每句 12 个词语。',
    },
  ]

  for (const { post, locale, words, average, explanation } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, locale === 'en'
      ? 'About the author'
      : locale === 'es'
        ? 'Sobre el autor'
        : locale === 'pt-BR'
          ? 'Sobre o autor'
          : '关于作者')
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number; explanation: string }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 1)
    assert.equal(countWords(examples[0].text, locale), words, locale)
    assert.equal(countSentences(examples[0].text, locale), 2, locale)
    assert.equal(words / countSentences(examples[0].text, locale), average, locale)
    assert.equal(examples[0].count, words, locale)
    assert.equal(examples[0].explanation, explanation, locale)
    assert.ok(post.sources.some(({ url }: { url: string }) =>
      url === 'https://www.opm.gov/information-management/plain-language/'))
  }
})

test('keyword density guide meets the editorial depth standard for its calculation intent', () => {
  assert.ok(keywordDensityGuidePost)
  assert.equal(keywordDensityGuidePost.modified, '2026-12-03')
  const articleText = [
    keywordDensityGuidePost.title,
    keywordDensityGuidePost.description,
    keywordDensityGuidePost.summary,
    ...keywordDensityGuidePost.sections.flatMap(
      (section: {
        heading: string
        paragraphs: string[]
        bullets?: string[]
        examples?: { text: string; explanation: string }[]
      }) => [
        section.heading,
        ...section.paragraphs,
        ...(section.bullets ?? []),
        ...(section.examples ?? []).flatMap(({ text, explanation }) => [text, explanation]),
      ],
    ),
  ].join(' ')

  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  const headings = keywordDensityGuidePost.sections.map(
    (section: { heading: string }) => section.heading,
  )
  assert.ok(headings.includes('Worked example: compare drafts consistently'))
  assert.ok(headings.includes('Define what counts as an occurrence'))
  assert.ok(headings.includes('Turn a percentage into a useful edit'))
  const idealDensitySection = keywordDensityGuidePost.sections.find(
    (section: { heading: string }) => section.heading === 'Is there an ideal keyword density?',
  )
  assert.ok(idealDensitySection)
  assert.match(idealDensitySection.paragraphs.join(' '), /Checked on December 3, 2026/)
  assert.ok(keywordDensityGuidePost.sources.some(
    ({ url }: { url: string }) =>
      url === 'https://developers.google.com/search/docs/fundamentals/seo-starter-guide',
  ))
  assert.match(
    keywordDensityGuidePost.sections.find(
      (section: { heading: string }) => section.heading === 'Is there an ideal keyword density?',
    ).paragraphs.join(' '),
    /does not give writers a keyword-density percentage to target/i,
  )
})

test('reading time guide explains the selectable estimates without promising an exact pace', () => {
  assert.ok(readingTimeGuide)
  const speedSection = readingTimeGuide.sections.find(
    (section: { heading: string }) => section.heading === 'Choose a reading speed',
  )
  assert.ok(speedSection)
  assert.match(speedSection.paragraphs.join(' '), /150, 200, and 300 words per minute/)
  assert.match(speedSection.paragraphs.join(' '), /3 minutes 20 seconds/)
  assert.match(speedSection.paragraphs.join(' '), /not claims about every reader/)
  assert.match(
    readingTimeGuide.faqs.find(
      ({ question }: { question: string }) => question === 'What is the default reading speed?',
    ).answer,
    /Use a slower estimate for dense material/,
  )
})

test('English meeting and project guides link to useful downloadable templates', () => {
  assert.ok(existsSync(new URL('../public/downloads/meeting-agenda-template.pdf', import.meta.url)))
  assert.ok(existsSync(new URL('../public/downloads/project-status-report-template.docx', import.meta.url)))

  const agendaPdf = readFileSync(new URL('../public/downloads/meeting-agenda-template.pdf', import.meta.url))
  assert.equal(agendaPdf.subarray(0, 5).toString('ascii'), '%PDF-')
  assert.ok(agendaPdf.subarray(-20).includes(Buffer.from('%%EOF')))

  const statusTemplate = readFileSync(
    new URL('../public/downloads/project-status-report-template.docx', import.meta.url),
  )
  assert.equal(statusTemplate.subarray(0, 4).toString('hex'), '504b0304')

  const video = readFileSync(
    new URL('../public/videos/meeting-minutes-workflow.webm', import.meta.url),
  )
  assert.equal(video.subarray(0, 4).toString('hex'), '1a45dfa3')
  assert.ok(existsSync(new URL('../public/videos/meeting-minutes-workflow-poster.png', import.meta.url)))
  assert.match(
    readFileSync(new URL('../public/videos/meeting-minutes-workflow-en.vtt', import.meta.url), 'utf8'),
    /^WEBVTT/m,
  )
})

test('keyword density examples match the localized checker and explain its limits', () => {
  const posts = [
    {
      post: keywordDensityGuidePost,
      locale: 'en' as const,
      term: 'clear',
      words: 25,
      percentage: 8,
      explanation: 'The word “clear” appears 2 times: 2 ÷ 25 × 100 = 8.0%.',
      authorHeading: 'About the author',
    },
    {
      post: parsedSpanishContent.blog.posts['keyword-density-guide'],
      locale: 'es' as const,
      term: 'clara',
      words: 16,
      percentage: 12.5,
      explanation: 'La palabra «clara» aparece 2 veces: 2 ÷ 16 × 100 = 12,5 %.',
      authorHeading: 'Sobre el autor',
    },
    {
      post: parsedPortugueseContent.blog.posts['keyword-density-guide'],
      locale: 'pt-BR' as const,
      term: 'clara',
      words: 15,
      percentage: 13.3,
      explanation: 'A palavra “clara” aparece 2 vezes: 2 ÷ 15 × 100 = 13,3%.',
      authorHeading: 'Sobre o autor',
    },
    {
      post: parsedChineseContent.blog.posts['keyword-density-guide'],
      locale: 'zh-CN' as const,
      term: '清晰',
      words: 15,
      percentage: 13.3,
      explanation: '“清晰”出现 2 次：2 ÷ 15 × 100 = 13.3%。',
      authorHeading: '关于作者',
    },
  ]

  for (const { post, locale, term, words, percentage, explanation, authorHeading } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number; explanation: string }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 1)
    const keywordData = getKeywordData(examples[0].text, locale)
    assert.equal(keywordData.totalWords, words, locale)
    assert.equal(examples[0].count, words, locale)
    assert.equal(examples[0].explanation, explanation, locale)
    const keywordEntry = keywordData.entries.find(({ word }) => word === term)
    assert.ok(keywordEntry, `${locale} ranks ${term}`)
    assert.equal(keywordEntry.count, 2, locale)
    assert.equal(Math.round(keywordEntry.percentage * 10) / 10, percentage, locale)
    assert.ok(post.sources.some(({ url }: { url: string }) =>
      url === 'https://developers.google.com/search/docs/essentials/spam-policies#keyword-stuffing'))
    const articleText = post.sections.flatMap(
      (section: { paragraphs: string[] }) => section.paragraphs,
    ).join(' ')
    assert.match(articleText, /founder|fundador|创始人/i)
    assert.match(articleText, /checker|contador|统计工具/i)
  }
})

test('Google Docs word-count examples match each locale counter and source its exclusions', () => {
  const posts = [
    {
      post: googleDocsWordCountPost,
      locale: 'en' as const,
      words: 11,
      authorHeading: 'About the author',
      exclusions: /headers, footers, and footnotes/,
    },
    {
      post: parsedSpanishContent.blog.posts['google-docs-word-count'],
      locale: 'es' as const,
      words: 10,
      authorHeading: 'Sobre el autor',
      exclusions: /encabezados, pies de página y notas al pie/,
    },
    {
      post: parsedPortugueseContent.blog.posts['google-docs-word-count'],
      locale: 'pt-BR' as const,
      words: 10,
      authorHeading: 'Sobre o autor',
      exclusions: /cabeçalhos, rodapés e notas de rodapé/,
    },
    {
      post: parsedChineseContent.blog.posts['google-docs-word-count'],
      locale: 'zh-CN' as const,
      words: 11,
      authorHeading: '关于作者',
      exclusions: /页眉、页脚和脚注/,
    },
  ]

  for (const { post, locale, words, authorHeading, exclusions } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 1)
    assert.equal(countWords(examples[0].text, locale), words, locale)
    assert.equal(examples[0].count, words, locale)
    assert.match(post.sections.flatMap(
      (section: { paragraphs: string[] }) => section.paragraphs,
    ).join(' '), exclusions)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url),
      ['https://support.google.com/docs/answer/39003?hl=en'],
    )
  }
})

test('Google Sheets word-count formulas are localized, scoped, and sourced', () => {
  const posts = [
    {
      post: googleSheetsWordCountPost,
      authorHeading: 'About the author',
      founderHeading: 'A note from the founder',
    },
    {
      post: parsedSpanishContent.blog.posts['how-to-count-words-in-google-sheets'],
      authorHeading: 'Sobre el autor',
      founderHeading: 'Una nota del fundador',
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-count-words-in-google-sheets'],
      authorHeading: 'Sobre o autor',
      founderHeading: 'Uma observação do fundador',
    },
    {
      post: parsedChineseContent.blog.posts['how-to-count-words-in-google-sheets'],
      authorHeading: '关于作者',
      founderHeading: '创始人的一点想法',
    },
  ]
  const sourceUrls = [
    'https://support.google.com/docs/answer/3094136?hl=en',
    'https://support.google.com/docs/answer/3098245?hl=en',
    'https://support.google.com/docs/answer/3094140?hl=en',
    'https://support.google.com/docs/answer/7013992?hl=en',
    'https://github.com/google/re2/blob/main/doc/syntax.txt',
  ]
  const expectedSample = 'The quick brown fox jumps over the lazy dog.'
  let expectedFormulas: string[] | undefined

  for (const { post, authorHeading, founderHeading } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number; explanation: string }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 2)
    assert.deepEqual(examples.map(({ count }: { count: number }) => count), [9, 9])
    assert.equal(countWords(expectedSample, 'en'), 9)
    assert.ok(examples[0].explanation.includes(expectedSample))
    assert.ok(examples[1].explanation.includes('The quick brown fox'))
    assert.ok(examples[1].explanation.includes('jumps over the lazy dog.'))
    assert.ok(examples[0].text.includes('REGEXREPLACE'))
    assert.ok(examples[0].text.includes('\\s+'))
    assert.ok(examples[0].text.includes('SPLIT'))
    assert.ok(examples[0].text.includes('COUNTA'))
    assert.ok(examples[0].text.includes('LEN'))
    assert.ok(examples[1].text.includes('TEXTJOIN'))
    assert.ok(examples[1].text.includes('A1:A10'))
    assert.ok(examples.every(({ text }: { text: string }) => text.includes('COUNTA')))
    assert.deepEqual(post.sources.map(({ url }: { url: string }) => url), sourceUrls)

    const headings = post.sections.map(({ heading }: { heading: string }) => heading)
    assert.ok(headings.includes(founderHeading))
    const articleText = post.sections.flatMap(
      ({ paragraphs }: { paragraphs: string[] }) => paragraphs,
    ).join(' ')
    assert.match(articleText, /founder|fundador|创始人/i)
    const formulas = examples.map(({ text }: { text: string }) => text)
    if (expectedFormulas) {
      assert.deepEqual(formulas, expectedFormulas)
    } else {
      expectedFormulas = formulas
    }
  }
})

test('Excel character-count examples match LEN rules in every locale', () => {
  const posts = [
    {
      post: excelCharacterCountPost,
      authorHeading: 'About the author',
      founderHeading: 'A note from the founder',
    },
    {
      post: parsedSpanishContent.blog.posts['how-to-count-characters-in-excel'],
      authorHeading: 'Sobre el autor',
      founderHeading: 'Una nota del fundador',
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-count-characters-in-excel'],
      authorHeading: 'Sobre o autor',
      founderHeading: 'Uma observação do fundador',
    },
    {
      post: parsedChineseContent.blog.posts['how-to-count-characters-in-excel'],
      authorHeading: '关于作者',
      founderHeading: '创始人的一点想法',
    },
  ]
  const sourceUrls = [
    'https://support.microsoft.com/en-us/excel/functions/len-function',
    'https://support.microsoft.com/en-us/excel/count-characters-in-cells-in-excel',
    'https://support.microsoft.com/en-us/excel/compatibility-versions',
  ]
  const sampleLengths = [20, 19]
  let expectedFormulas: string[] | undefined

  for (const { post, authorHeading, founderHeading } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 2)
    assert.deepEqual(
      examples.map(({ count }: { count: number }) => count),
      sampleLengths,
    )
    assert.equal(countGraphemes('The quick brown fox.'), 20)
    assert.equal(countGraphemes('The quick brown') + countGraphemes('fox.'), 19)
    assert.equal(examples[0].text, '=LEN(A1)')
    assert.equal(examples[1].text, '=SUM(LEN(A1),LEN(A2))')
    assert.deepEqual(post.sources.map(({ url }: { url: string }) => url), sourceUrls)

    const headings = post.sections.map(({ heading }: { heading: string }) => heading)
    assert.ok(headings.includes(founderHeading))
    const articleText = post.sections.flatMap(
      ({ paragraphs }: { paragraphs: string[] }) => paragraphs,
    ).join(' ')
    assert.match(articleText, /spaces|espacios|espaços|空格/i)
    assert.match(articleText, /variation selectors|selectores de variación|seletores de variação|变体选择符/i)
    const formulas = examples.map(({ text }: { text: string }) => text)
    if (expectedFormulas) {
      assert.deepEqual(formulas, expectedFormulas)
    } else {
      expectedFormulas = formulas
    }
  }
})

test('PDF word-count guide is accurate, localized, and linked to its text counter', () => {
  const posts = [
    {
      post: parsedEnglishBlogPosts.find(
        (article: { slug: string }) => article.slug === 'how-to-count-words-in-a-pdf',
      ),
      authorHeading: 'About the author',
      authorText: 'Written by the founder of TextToools.',
      founderHeading: 'A note from the founder',
    },
    {
      post: parsedSpanishContent.blog.posts['how-to-count-words-in-a-pdf'],
      authorHeading: 'Sobre el autor',
      authorText: 'Escrito por el fundador de TextToools.',
      founderHeading: 'Una nota del fundador',
    },
    {
      post: parsedChineseContent.blog.posts['how-to-count-words-in-a-pdf'],
      authorHeading: '关于作者',
      authorText: 'TextToools 创始人',
      founderHeading: '创始人的一点想法',
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-count-words-in-a-pdf'],
      authorHeading: 'Sobre o autor',
      authorText: 'Escrito pelo fundador do TextToools.',
      founderHeading: 'Uma observação do fundador',
    },
  ]

  for (const { post, authorHeading, authorText, founderHeading } of posts) {
    assert.ok(post)
    assert.ok(post.sections.length >= 7)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    assert.ok(post.sections.at(-1).paragraphs.join(' ').includes(authorText))
    assert.ok(post.sections.some((section: { heading: string }) => section.heading === founderHeading))
    const articleText = post.sections.flatMap(
      (section: { paragraphs: string[] }) => section.paragraphs,
    ).join(' ')
    assert.match(articleText, /OCR|reconocimiento óptico|reconhecimento óptico|光学字符识别/i)
    assert.match(articleText, /PDF/)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      [
        'https://support.google.com/drive/answer/176692?hl=en',
        'https://support.microsoft.com/en-us/word/opening-pdfs-in-word',
      ].sort(),
    )
  }
  assert.deepEqual(
    parsedFrenchContent.blog.posts['how-to-count-words-in-a-pdf'].sources
      .map(({ url }: { url: string }) => url).sort(),
    [
      'https://support.google.com/drive/answer/176692?hl=en',
      'https://support.microsoft.com/en-us/word/opening-pdfs-in-word',
    ].sort(),
  )
})

test('five-minute speech estimates are accurate, localized, and distinguish rehearsal from word count', () => {
  const posts = [
    {
      post: fiveMinuteSpeechPost,
      locale: 'en',
      authorHeading: 'About the author',
      authorText: 'Written by the founder of TextToools.',
      founderHeading: 'A note from the founder',
    },
    {
      post: parsedSpanishContent.blog.posts['five-minute-speech-word-count'],
      locale: 'es',
      authorHeading: 'Sobre el autor',
      authorText: 'Escrito por el fundador de TextToools.',
      founderHeading: 'Una nota del fundador',
    },
    {
      post: parsedPortugueseContent.blog.posts['five-minute-speech-word-count'],
      locale: 'pt-BR',
      authorHeading: 'Sobre o autor',
      authorText: 'Escrito pelo fundador do TextToools.',
      founderHeading: 'Uma observação do fundador',
    },
    {
      post: parsedChineseContent.blog.posts['five-minute-speech-word-count'],
      locale: 'zh-CN',
      authorHeading: '关于作者',
      authorText: 'TextToools 创始人',
      founderHeading: '创始人的一点想法',
    },
  ]

  assert.equal(5 * 120, 600)
  assert.equal(5 * 140, 700)
  assert.equal(5 * 160, 800)

  for (const { post, locale, authorHeading, authorText, founderHeading } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    assert.ok(post.sections.at(-1).paragraphs.join(' ').includes(authorText))
    assert.ok(post.sections.some((section: { heading: string }) =>
      section.heading === founderHeading,
    ))
    const articleText = post.sections.flatMap(
      (section: { paragraphs: string[] }) => section.paragraphs,
    ).join(' ')
    assert.match(articleText, /600/)
    assert.match(articleText, /800/)
    assert.match(articleText, /Toastmasters/)
    assert.match(articleText, /rehears|ensay|ensai|排练/i)
    assert.match(articleText, /pause|pausa|停顿/i)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      [
        'https://ccdn.toastmasters.org/medias/files/department-documents/education-documents/199-your-speaking-voice.pdf',
        'https://toastmasters.org/magazine/magazine-issues/2025/feb/manage-your-speaking-time',
      ].sort(),
      locale,
    )
  }
})

test('Chinese word-count examples match the localized segmenter and distinguish words from characters', () => {
  const posts = [
    {
      post: chineseWordCountPost,
      authorHeading: 'About the author',
      authorText: 'Written by the founder of TextToools.',
      founderHeading: 'A note from the founder',
    },
    {
      post: parsedSpanishContent.blog.posts['how-to-count-words-in-chinese'],
      authorHeading: 'Sobre el autor',
      authorText: 'Escrito por el fundador de TextToools.',
      founderHeading: 'Una nota del fundador',
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-count-words-in-chinese'],
      authorHeading: 'Sobre o autor',
      authorText: 'Escrito pelo fundador do TextToools.',
      founderHeading: 'Uma observação do fundador',
    },
    {
      post: parsedChineseContent.blog.posts['how-to-count-words-in-chinese'],
      authorHeading: '关于作者',
      authorText: 'TextToools 创始人',
      founderHeading: '创始人的一点想法',
    },
  ]

  for (const { post, authorHeading, authorText, founderHeading } of posts) {
    assert.ok(post)
    assert.equal(post.sections.at(-1).heading, authorHeading)
    assert.ok(post.sections.at(-1).paragraphs.join(' ').includes(authorText))
    assert.ok(post.sections.some((section: { heading: string }) =>
      section.heading === founderHeading,
    ))
    const examples = post.sections.flatMap(
      (section: { examples?: { text: string; count: number; explanation: string }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 1)
    assert.equal(examples[0].count, 8)
    assert.equal(countWords(examples[0].text, 'zh-CN'), examples[0].count)
    assert.equal(examples[0].text, '\u4eca\u5929\u7684\u5929\u6c14\u5f88\u597d\uff0c\u6211\u4eec\u53bb\u516c\u56ed\u6563\u6b65\u3002')
    const articleText = post.sections.flatMap(
      (section: { paragraphs: string[] }) => section.paragraphs,
    ).join(' ')
    assert.match(articleText, /segmentation|segmentación|segmentação|分词/i)
    assert.match(articleText, /character|caracter|汉字|字符/i)
    assert.deepEqual(
      post.sources.map(({ url }: { url: string }) => url).sort(),
      [
        'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/Segmenter',
        'https://www.unicode.org/reports/tr29/',
      ].sort(),
    )
  }
})

test('topic sentence guide has distinct intent, substantial translations, and accurate examples', () => {
  const post = parsedEnglishBlogPosts.find(
    (article: { slug: string }) => article.slug === 'how-to-write-a-topic-sentence',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-02')
  assert.match(post.title, /topic sentence/i)
  assert.doesNotMatch(post.title, /thesis statement|research abstract|word counter/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (article: { slug: string }) => article.slug === 'how-to-write-a-topic-sentence',
    ).length,
    1,
  )
  assert.ok(
    !parsedEnglishBlogPosts.some(
      (article: { slug: string; title: string }) =>
        article.slug !== post.slug && /topic sentence/i.test(article.title),
    ),
  )
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://writingcenter.unc.edu/tips-and-tools/paragraphs/'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://writing.wisc.edu/handbook/processandstructure/paragraphing/'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://owl.purdue.edu/owl/general_writing/academic_writing/paragraphs_and_paragraphing/index.html'))

  const localizedPosts = [
    { post, locale: 'en' as const, image: 'blog-images/topic-sentence.svg', headline: 'Write a better topic sentence' },
    {
      post: parsedSpanishContent.blog.posts['how-to-write-a-topic-sentence'],
      locale: 'es' as const,
      image: 'blog-images/es/topic-sentence.svg',
      headline: 'Escribe una oración temática clara',
    },
    {
      post: parsedFrenchContent.blog.posts['how-to-write-a-topic-sentence'],
      locale: 'fr' as const,
      image: 'blog-images/topic-sentence.svg',
      headline: 'Write a better topic sentence',
    },
    {
      post: parsedPortugueseContent.blog.posts['how-to-write-a-topic-sentence'],
      locale: 'pt-BR' as const,
      image: 'blog-images/pt-br/topic-sentence.svg',
      headline: 'Escreva uma frase tópica clara',
    },
    {
      post: parsedChineseContent.blog.posts['how-to-write-a-topic-sentence'],
      locale: 'zh-CN' as const,
      image: 'blog-images/zh-cn/topic-sentence.svg',
      headline: '写好主题句',
    },
  ]
  const sourceUrls = post.sources.map(({ url }: { url: string }) => url).sort()

  for (const { post: localizedPost, locale, image, headline } of localizedPosts) {
    assert.ok(localizedPost, `${locale} translation exists`)
    assert.ok(localizedPost.description, `${locale} description exists`)
    assert.ok(localizedPost.summary, `${locale} summary exists`)
    assert.ok(localizedPost.imageAlt, `${locale} image alt text exists`)
    assert.equal(localizedPost.image, image, `${locale} artwork path`)
    assert.equal(localizedPost.sections.length, post.sections.length, `${locale} sections align`)
    assert.ok(localizedPost.sections.every(
      (section: { heading: string; paragraphs: string[] }) =>
        section.heading && section.paragraphs.length > 0,
    ), `${locale} sections have content`)
    assert.deepEqual(
      localizedPost.sources.map(({ url }: { url: string }) => url).sort(),
      sourceUrls,
      `${locale} source links are complete`,
    )
    const articleText = [
      localizedPost.title,
      localizedPost.description,
      localizedPost.summary,
      ...localizedPost.sections.flatMap((section: {
        heading: string
        paragraphs: string[]
        bullets?: string[]
        paragraphsAfterBullets?: string[]
        examples?: { text: string; explanation: string }[]
      }) => [
        section.heading,
        ...section.paragraphs,
        ...(section.bullets ?? []),
        ...(section.paragraphsAfterBullets ?? []),
        ...(section.examples ?? []).flatMap(({ text, explanation }) => [text, explanation]),
      ]),
    ].join(' ')
    assert.ok(countWords(articleText, locale) >= 1200, `${locale} guide has substantive depth`)
    const examples = localizedPost.sections.flatMap(
      (section: { examples?: { text: string; count: number; unit: string }[] }) =>
        section.examples ?? [],
    )
    assert.equal(examples.length, 2, `${locale} includes both before-and-after examples`)
    assert.ok(examples.every(
      (example: { count: number; unit: string; text: string }) =>
        example.unit === 'sentence' && countSentences(example.text, locale) === example.count,
    ), `${locale} example sentence counts are accurate`)

    const svgPath = new URL(`../public/${localizedPost.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${localizedPost.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath), `${locale} SVG exists`)
    assert.match(readFileSync(svgPath, 'utf8'), new RegExp(headline))
    assert.ok(existsSync(pngPath), `${locale} social preview exists`)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})

test('meeting request email guide has a distinct intent, useful templates, and complete artwork', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) =>
      candidate.slug === 'how-to-write-a-meeting-request-email',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-11')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /meeting request email/i)
  assert.doesNotMatch(post.title, /meeting agenda|meeting minutes|follow-up email/i)
  assert.equal(post.sources.length, 2)

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /two or three realistic options/i)
  assert.match(articleText, /time zone/i)
  assert.match(articleText, /meeting request email templates/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://uk.indeed.com/career-advice/career-development/meeting-request-email'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://business.purdue.edu/daniels-insights/posts/2025/three-key-ingredients-for-writing-emails-that-get-read-and-results.php'))

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  assert.ok(existsSync(svgPath))
  assert.match(readFileSync(svgPath, 'utf8'), /MEETING[\s\S]*REQUEST EMAIL/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('meeting action items guide provides actionable follow-up without duplicating meeting minutes', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-write-meeting-action-items',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /meeting action items/i)
  assert.doesNotMatch(post.title, /meeting minutes|meeting agenda/i)
  assert.equal(
    parsedEnglishBlogPosts.filter((candidate: { slug: string }) => candidate.slug === post.slug).length,
    1,
  )
  const articleText = post.sections.flatMap((section: {
    heading: string
    paragraphs: string[]
    bullets?: string[]
    paragraphsAfterBullets?: string[]
  }) => [
    section.heading,
    ...section.paragraphs,
    ...(section.bullets ?? []),
    ...(section.paragraphsAfterBullets ?? []),
  ]).join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /Copyable action item format/i)
  assert.match(articleText, /awaiting confirmation/i)
  assert.match(articleText, /does not assign tasks to colleagues, sync between devices/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.atlassian.com/work-management/project-collaboration/team-meetings/action-items'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://asana.com/resources/action-items'))

  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /MEETING[\s\S]*ACTION ITEMS/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('meeting recap email guide offers distinct, usable examples and a social preview', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-write-a-meeting-recap-email',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.equal(parsedEnglishBlogPosts.filter(
    (candidate: { slug: string }) => candidate.slug === post.slug,
  ).length, 1)
  const text = post.sections.flatMap((section: {
    heading: string
    paragraphs: string[]
    bullets?: string[]
    paragraphsAfterBullets?: string[]
  }) => [
    section.heading,
    ...section.paragraphs,
    ...(section.bullets ?? []),
    ...(section.paragraphsAfterBullets ?? []),
  ]).join(' ')
  assert.ok(countWords(text, 'en') >= 1200)
  assert.match(text, /Copyable meeting recap email template/)
  assert.match(text, /awaiting confirmation/)
  assert.match(text, /does not automatically replace/)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.lboro.ac.uk/committees/handbook/19-minutes-guidance/'))
  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /Meeting recap email/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
  const template = readFileSync(new URL('../public/downloads/meeting-recap-email-template.txt', import.meta.url), 'utf8')
  assert.match(template, /Decisions:[\s\S]*Next steps:[\s\S]*Open questions:[\s\S]*Reference:/)
  assert.match(template, /\[agreed date\]/)
})

test('project kickoff guide has a substantive template and a distinct project-start intent', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'project-kickoff-meeting-template',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.equal(parsedEnglishBlogPosts.filter(
    (candidate: { slug: string }) => candidate.slug === post.slug,
  ).length, 1)
  const text = post.sections.flatMap((section: {
    heading: string
    paragraphs: string[]
    bullets?: string[]
    paragraphsAfterBullets?: string[]
  }) => [
    section.heading,
    ...section.paragraphs,
    ...(section.bullets ?? []),
    ...(section.paragraphsAfterBullets ?? []),
  ]).join(' ')
  assert.ok(countWords(text, 'en') >= 1200)
  assert.match(text, /Copyable project kickoff meeting template/)
  assert.match(text, /worked example: an onboarding guide/i)
  assert.match(text, /publication decision remains with Sam/i)
  assert.match(text, /do not assign work to teammates, sync across devices/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.atlassian.com/team-playbook/plays/project-kickoff'))
  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /Project kickoff meeting/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('project communication plan guide has a distinct audience-and-channel intent and usable template', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'project-communication-plan-template',
  )
  assert.ok(post)
  assert.equal(post.englishOnly, true)
  assert.equal(parsedEnglishBlogPosts.filter(
    (candidate: { slug: string }) => candidate.slug === post.slug,
  ).length, 1)
  const text = post.sections.flatMap((section: {
    heading: string
    paragraphs: string[]
    bullets?: string[]
    paragraphsAfterBullets?: string[]
  }) => [
    section.heading,
    ...section.paragraphs,
    ...(section.bullets ?? []),
    ...(section.paragraphsAfterBullets ?? []),
  ]).join(' ')
  assert.ok(countWords(text, 'en') >= 1200)
  assert.match(post.title, /project communication plan/i)
  assert.doesNotMatch(post.title, /project status report|project kickoff/i)
  assert.match(text, /communication plan, status report, and meeting minutes/i)
  assert.match(text, /Worked example: a fictional website launch/)
  assert.match(text, /silence is not treated as approval/)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.atlassian.com/work-management/project-collaboration/communication-plan'))
  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /Project communication plan/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
  const template = readFileSync(
    new URL('../public/downloads/project-communication-plan-template.txt', import.meta.url),
    'utf8',
  )
  assert.equal(template, projectCommunicationPlanTemplate)
  assert.match(template, /COMMUNICATIONS MATRIX[\s\S]*Cadence or trigger:[\s\S]*Escalation trigger/)
})

test('deadline extension email guide has a distinct intent, practical templates, and complete artwork', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) =>
      candidate.slug === 'how-to-ask-for-a-deadline-extension-email',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-20')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /deadline extension by email/i)
  assert.doesNotMatch(post.title, /deadline reminder|meeting recap/i)
  assert.equal(
    parsedEnglishBlogPosts.filter((candidate: { slug: string }) => candidate.slug === post.slug).length,
    1,
  )

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /an extension is a request, not an approval/i)
  assert.match(articleText, /specific new date/i)
  assert.match(articleText, /if the deadline has already passed/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.pcc.edu/online/students/knowledge-nook/communication/how-to-ask-for-an-extension/'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://owl.purdue.edu/owl/general_writing/academic_writing/email_etiquette.html'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.indeed.com/career-advice/career-development/how-to-ask-for-a-deadline-extension'))

  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /Ask for more time/i)
  assert.match(svg, /Propose a new date/i)
})

test('standard operating procedure guide covers a distinct SOP-writing intent and usable outline', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) =>
      candidate.slug === 'how-to-write-a-standard-operating-procedure',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-23')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /standard operating procedure \(SOP\)/i)
  assert.doesNotMatch(post.title, /project handover|communication plan|meeting minutes/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (candidate: { slug: string }) => candidate.slug === post.slug,
    ).length,
    1,
  )

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /There is no single layout that fits every organization or task/i)
  assert.match(articleText, /Test the draft with someone who did not write it/i)
  assert.match(articleText, /a check fails, or a risk appears/i)
  assert.match(articleText, /do not invent deadlines, permissions, retention periods/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.epa.gov/quality/guidance-preparing-standard-operating-procedures'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.researchgo.ucla.edu/basic-sop-guidelines-writers'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.auckland.ac.nz/en/about-us/about-the-university/policy-hub/policy-development-review/document-templates/procedures-template.html'))

  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /WRITE A CLEAR/)
  assert.match(svg, /Turn recurring work into clear steps/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('project retrospective guide has a distinct meeting-improvement intent and complete agenda artwork', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) =>
      candidate.slug === 'how-to-run-a-project-retrospective',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-24')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /project retrospective/i)
  assert.doesNotMatch(post.title, /meeting minutes|status report|meeting agenda/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (candidate: { slug: string }) => candidate.slug === post.slug,
    ).length,
    1,
  )

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /A copyable 60-minute project retrospective agenda/i)
  assert.match(articleText, /one owner, decide when it will be tried/i)
  assert.match(articleText, /conditions before people/i)
  assert.match(articleText, /keep, adjust, or stop/i)
  assert.match(articleText, /does not replace formal approvals, incident reporting/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://scrumguides.org/scrum-guide.html'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.atlassian.com/agile/scrum/retrospectives'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://sre.google/sre-book/postmortem-culture/'))

  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /PROJECT/)
  assert.match(svg, /RETROSPECTIVE/)
  assert.match(svg, /one owned experiment/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('release notes guide has a distinct software-change intent, practical examples, and complete artwork', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-write-release-notes',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-27')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /how to write release notes/i)
  assert.doesNotMatch(post.title, /status report|meeting minutes|project communication plan/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (candidate: { slug: string }) => candidate.slug === post.slug,
    ).length,
    1,
  )

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /A copyable release notes template/i)
  assert.match(articleText, /what should the reader understand or do after reading/i)
  assert.match(articleText, /Treat generated notes as source material to review/i)
  assert.match(articleText, /old and new behavior/i)
  assert.match(articleText, /commits, a pull request archive/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://docs.github.com/en/contributing/style-guide-and-content-model/release-note-content-type'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://docs.github.com/en/repositories/releasing-projects-on-github/automatically-generated-release-notes'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://keepachangelog.com/en/1.1.0/'))

  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /WRITE RELEASE/)
  assert.match(svg, /NOTES THAT HELP/)
  assert.match(svg, /Who is affected\? What happens next\?/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('project brief guide has a distinct early-alignment intent, a usable template, and complete artwork', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) => candidate.slug === 'how-to-write-a-project-brief',
  )
  assert.ok(post)
  assert.equal(post.published, '2026-12-28')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /how to write a project brief/i)
  assert.doesNotMatch(post.title, /project proposal|kickoff meeting|status report|communication plan/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (candidate: { slug: string }) => candidate.slug === post.slug,
    ).length,
    1,
  )

  const articleText = [
    post.title,
    post.description,
    post.summary,
    ...post.sections.flatMap((section: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  assert.ok(countWords(articleText, 'en') >= 1200)
  assert.match(articleText, /A copyable project brief template/i)
  assert.match(articleText, /An objective should describe a meaningful outcome/i)
  assert.match(articleText, /both what the project includes and what it excludes/i)
  assert.match(articleText, /label it as an estimate or open question/i)
  assert.match(articleText, /Do not imply that a brief authorizes spending, staffing, or delivery/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.prince2.com/uk/blog/a-guide-to-project-briefs-2'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://asana.com/resources/project-brief'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://instituteprojectmanagement.com/blog/what-is-a-project-brief/'))

  const svg = readFileSync(new URL(`../public/${post.image}`, import.meta.url), 'utf8')
  assert.match(svg, /WRITE A CLEAR/)
  assert.match(svg, /PROJECT BRIEF/)
  assert.match(svg, /Objective \| scope \| deliverables/)
  const png = readFileSync(new URL(`../public/${post.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})

test('email newsletter guide is engaging and substantive in English and Spanish', () => {
  const post = parsedEnglishBlogPosts.find(
    (candidate: { slug: string }) =>
      candidate.slug === 'how-to-write-an-email-newsletter',
  )
  const translated = parsedSpanishContent.blog.posts['how-to-write-an-email-newsletter']
  assert.ok(post)
  assert.ok(translated)
  assert.deepEqual(post.locales, ['en', 'es'])
  assert.equal(post.published, '2027-01-01')
  assert.match(post.title, /email newsletter people want to read/i)
  assert.match(translated.title, /newsletter que la gente quiera leer/i)
  assert.equal(
    parsedEnglishBlogPosts.filter(
      (candidate: { slug: string }) => candidate.slug === post.slug,
    ).length,
    1,
  )
  assert.equal(translated.sections.length, post.sections.length)

  const getArticleText = (article: {
    title: string
    description: string
    summary: string
    sections: {
      heading: string
      paragraphs: string[]
      bullets?: string[]
      paragraphsAfterBullets?: string[]
    }[]
  }) => [
    article.title,
    article.description,
    article.summary,
    ...article.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
    ]),
  ].join(' ')
  const englishText = getArticleText(post)
  const spanishText = getArticleText(translated)
  assert.ok(countWords(englishText, 'en') >= 1200)
  assert.ok(countWords(spanishText, 'es') >= 1200)
  assert.match(englishText, /The inbox test: would you open this on a busy day/i)
  assert.match(englishText, /Complete example: a first TextToools-style issue/i)
  assert.match(englishText, /A reader’s inbox is not an empty content calendar/i)
  assert.match(spanishText, /La prueba de la bandeja de entrada/i)
  assert.match(spanishText, /Ejemplo completo: un primer número al estilo de TextToools/i)
  assert.match(spanishText, /La bandeja de entrada de un lector no es un calendario de contenidos vacío/i)
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://styleguide.mailchimp.com/writing-email-newsletters/'))
  assert.ok(post.sources.some(({ url }: { url: string }) =>
    url === 'https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business'))
  assert.deepEqual(
    translated.sources.map(({ url }: { url: string }) => url),
    post.sources.map(({ url }: { url: string }) => url),
  )

  for (const article of [post, translated]) {
    const svg = readFileSync(new URL(`../public/${article.image}`, import.meta.url), 'utf8')
    assert.match(svg, /NEWSLETTER|NEWSLETTER ÚTIL/)
    const png = readFileSync(new URL(`../public/${article.image.replace(/\.svg$/i, '.png')}`, import.meta.url))
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})
