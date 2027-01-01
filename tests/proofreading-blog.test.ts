import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { countWords } from '../src/tool-logic.ts'

type Article = {
  slug?: string
  locales?: string[]
  title: string
  description: string
  summary: string
  image: string
  imageAlt: string
  sections: {
    heading: string
    paragraphs: string[]
    bullets?: string[]
    paragraphsAfterBullets?: string[]
    examples?: { text: string; explanation: string; count: number; unit?: string }[]
  }[]
  sources: { title: string; publisher: string; url: string }[]
}

const posts = JSON.parse(
  readFileSync(new URL('../src/blog-posts.json', import.meta.url), 'utf8'),
) as (Article & { slug: string; locales: string[]; published: string })[]
const spanishContent = JSON.parse(
  readFileSync(new URL('../src/es.json', import.meta.url), 'utf8'),
)

function getArticleText(article: Article) {
  return [
    article.title,
    article.description,
    article.summary,
    ...article.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
      ...(section.paragraphsAfterBullets ?? []),
      ...(section.examples ?? []).flatMap(({ text, explanation }) => [text, explanation]),
    ]),
  ].join(' ')
}

test('proofreading guide has distinct English and Spanish content, practical examples, and complete previews', () => {
  const matchingPosts = posts.filter((post) => post.slug === 'how-to-proofread-your-own-writing')
  assert.equal(matchingPosts.length, 1)

  const english = matchingPosts[0]
  const spanish = spanishContent.blog.posts['how-to-proofread-your-own-writing'] as Article
  assert.ok(spanish)
  assert.deepEqual(english.locales, ['en', 'es'])
  assert.equal(english.published, '2027-01-01')
  assert.equal(english.sections.length, spanish.sections.length)
  assert.ok(countWords(getArticleText(english), 'en') >= 1200)
  assert.ok(countWords(getArticleText(spanish), 'es') >= 1200)
  assert.match(getArticleText(english), /The missing word your brain helpfully supplies/)
  assert.match(getArticleText(english), /Four passes, four different jobs/)
  assert.match(getArticleText(spanish), /La palabra que falta y tu cerebro completa por ti/)
  assert.match(getArticleText(spanish), /Cuatro pasadas, cuatro tareas diferentes/)

  for (const [article, locale] of [[english, 'en'], [spanish, 'es']] as const) {
    assert.ok(article.imageAlt)
    assert.equal(article.sections.length, 11)
    assert.deepEqual(
      article.sources.map(({ url }) => url),
      english.sources.map(({ url }) => url),
    )
    assert.ok(article.sources.some(({ url }) =>
      url === 'https://owl.purdue.edu/owl/general_writing/the_writing_process/proofreading/index.html'))
    assert.ok(article.sources.some(({ url }) =>
      url === 'https://writingcenter.gmu.edu/writing-resources/writing-as-process/editing-checklist'))

    const exampleSection = article.sections[0]
    for (const example of exampleSection.examples ?? []) {
      assert.equal(countWords(example.text, locale), example.count, `${locale} example word count`)
      assert.equal(example.unit, 'word')
    }

    const svgPath = new URL(`../public/${article.image}`, import.meta.url)
    const pngPath = new URL(
      `../public/${article.image.replace(/\.svg$/i, '.png')}`,
      import.meta.url,
    )
    assert.ok(existsSync(svgPath))
    assert.ok(existsSync(pngPath))
    assert.match(readFileSync(svgPath, 'utf8'), /<svg\b/)
    const svg = readFileSync(svgPath, 'utf8')
    assert.match(svg, locale === 'en' ? /PROOFREAD YOUR/ : /CORRIGE TU/)
    const png = readFileSync(pngPath)
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
    assert.equal(png.readUInt32BE(16), 1200)
    assert.equal(png.readUInt32BE(20), 630)
  }
})
