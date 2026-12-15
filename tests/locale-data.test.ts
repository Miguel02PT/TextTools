import assert from 'node:assert/strict'
import test from 'node:test'
import { loadBlogPosts, loadLocalizedContent } from '../src/locale-data'

test('loads only the locale selected by the route and respects the deployment base', async () => {
  const [english, chinese, spanish, portuguese, french, unknown] = await Promise.all([
    loadLocalizedContent('/', '/'),
    loadLocalizedContent('/zh-cn/tools/word-counter/', '/'),
    loadLocalizedContent('/app/es/tools/word-counter/', '/app/'),
    loadLocalizedContent('/pt-br/blog/', '/'),
    loadLocalizedContent('/fr/about/', '/'),
    loadLocalizedContent('/de/tools/word-counter/', '/'),
  ])

  assert.equal(english, undefined)
  assert.equal(unknown, undefined)
  assert.equal(chinese?.site.language, '简体中文')
  assert.equal(spanish?.site.language, 'Español')
  assert.equal(portuguese?.site.language, 'Português')
  assert.equal(french?.site.switchToDarkMode, 'Activer le mode sombre')
  for (const content of [chinese, spanish, portuguese, french]) {
    assert.ok(content?.site.allToolsPageTitle)
    assert.ok(content?.site.allToolsPageIntro)
    assert.ok(content?.site.allToolsCardIntro)
  }
})

test('loads blog posts only on blog routes, including localized and base-prefixed routes', async () => {
  for (const pathname of ['/', '/calendar/', '/blogroll/', '/tools/word-counter/', '/app/pt-br/tools/word-counter/']) {
    assert.deepEqual(await loadBlogPosts(pathname, pathname.startsWith('/app/') ? '/app/' : '/'), [])
  }
  for (const pathname of ['/blog/', '/blog/page/2/', '/app/pt-br/blog/example/']) {
    const posts = await loadBlogPosts(pathname, pathname.startsWith('/app/') ? '/app/' : '/')
    assert.ok(posts.some((post) => post.slug === 'how-to-write-meeting-minutes'))
  }
})
