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

test('meeting reminder email article has distinct intent, practical depth, sources, and artwork', () => {
  const post = posts.find(({ slug }) => slug === 'how-to-write-a-meeting-reminder-email')
  assert.ok(post)
  assert.equal(post.published, '2026-12-22')
  assert.equal(post.englishOnly, true)
  assert.match(post.title, /meeting reminder email/i)
  assert.doesNotMatch(post.title, /deadline|follow-up|recap/i)
  assert.match(post.description, /timing, agenda, location/i)
  assert.ok(post.sections.length >= 10)

  const articleText = post.sections.flatMap((section) => [
    section.heading,
    ...(section.paragraphs ?? []),
    ...(section.bullets ?? []),
    ...(section.paragraphsAfterBullets ?? []),
  ]).join(' ')
  assert.ok((articleText.match(/\S+/gu) ?? []).length >= 1200)
  assert.match(articleText, /calendar invitation/i)
  assert.match(articleText, /time zone/i)

  assert.equal(post.sources.length, 2)
  assert.deepEqual(
    post.sources.map(({ url }) => url).sort(),
    [
      'https://learn.microsoft.com/en-us/microsoft-365/bookings/add-email-reminder?view=o365-worldwide',
      'https://support.google.com/calendar/answer/37242?hl=en-GB',
    ].sort(),
  )

  const svgPath = new URL(`../public/${post.image}`, import.meta.url)
  const pngPath = new URL(
    `../public/${post.image.replace(/\.svg$/i, '.png')}`,
    import.meta.url,
  )
  assert.ok(existsSync(svgPath))
  const svg = readFileSync(svgPath, 'utf8')
  assert.match(svg, /<svg\b/)
  assert.match(svg, /MEETING/)
  assert.match(svg, /Confirm the details\. Make preparation simple\./)

  assert.ok(existsSync(pngPath))
  const png = readFileSync(pngPath)
  assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
  assert.equal(png.readUInt32BE(16), 1200)
  assert.equal(png.readUInt32BE(20), 630)
})
