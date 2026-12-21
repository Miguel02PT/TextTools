import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'

type BlogSection = {
  heading: string
  paragraphs?: string[]
  bullets?: string[]
  paragraphsAfterBullets?: string[]
}

type BlogPost = {
  slug: string
  published: string
  englishOnly?: boolean
  title: string
  description: string
  image: string
  imageAlt: string
  sections: BlogSection[]
  sources: { title: string; publisher: string; url: string }[]
}

const posts = JSON.parse(
  readFileSync(new URL('../src/blog-posts.json', import.meta.url), 'utf8'),
) as BlogPost[]

test('one-on-one agenda article has a distinct intent, practical depth, and complete artwork', () => {
  const post = posts.find(({ slug }) => slug === 'one-on-one-meeting-agenda')
  assert.ok(post)
  assert.equal(post.published, '2026-12-21')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /one-on-one meeting agenda/i)
  assert.match(post.description, /manager and direct-report/i)
  assert.ok(post.sections.length >= 10)

  const articleText = post.sections.flatMap((section) => [
    section.heading,
    ...(section.paragraphs ?? []),
    ...(section.bullets ?? []),
    ...(section.paragraphsAfterBullets ?? []),
  ]).join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(articleText, /manager/i)
  assert.match(articleText, /direct report/i)

  assert.equal(post.sources.length, 2)
  assert.ok(post.sources.every(({ url }) => url.startsWith('https://handbook.gitlab.com/')))

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  const pngPath = new URL(
    `../public/${post.image.replace(/\.svg$/i, '.png')}`,
    import.meta.url,
  )
  assert.ok(existsSync(svgPath))
  const svg = readFileSync(svgPath, 'utf8')
  assert.match(svg, /<svg\b/)
  assert.match(svg, /One-on-one meeting agenda/)
  assert.match(svg, /A focused check-in, not another status meeting/)

  assert.ok(existsSync(pngPath))
  const png = readFileSync(pngPath)
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})
