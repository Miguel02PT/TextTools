import type { Locale } from './tool-logic'
import type { BlogPost, LocalizedContent } from './App'

type TranslatedLocale = Exclude<Locale, 'en'>

function isLocale(locale: string): locale is Locale {
  return locale === 'en'
    || locale === 'zh-CN'
    || locale === 'es'
    || locale === 'pt-BR'
    || locale === 'fr'
}

const localeLoaders: Record<TranslatedLocale, () => Promise<LocalizedContent>> = {
  'zh-CN': async () => (await import('./zh-CN.json')).default,
  es: async () => (await import('./es.json')).default,
  'pt-BR': async () => (await import('./pt-BR.json')).default,
  fr: async () => (await import('./fr.json')).default,
}

export async function loadLocalizedContent(
  pathname: string,
  basePath: string,
): Promise<LocalizedContent | undefined> {
  const pathWithinBase = pathname.startsWith(basePath)
    ? pathname.slice(basePath.length)
    : pathname.replace(/^\/+/, '')
  const localePrefix = pathWithinBase.split('/')[0]
  switch (localePrefix) {
    case 'zh-cn':
      return localeLoaders['zh-CN']()
    case 'es':
      return localeLoaders.es()
    case 'pt-br':
      return localeLoaders['pt-BR']()
    case 'fr':
      return localeLoaders.fr()
    default:
      return undefined
  }
}

export async function loadBlogPosts(pathname: string, basePath: string): Promise<BlogPost[]> {
  const pathWithinBase = pathname.startsWith(basePath)
    ? pathname.slice(basePath.length)
    : pathname.replace(/^\/+/, '')
  const relativePath = pathWithinBase.replace(/^(?:zh-cn|es|pt-br|fr)(?:\/|$)/, '')
  if (!/^blog(?:\/|$)/.test(relativePath)) return []
  const posts = (await import('./blog-posts.json')).default
  return posts.map((post) => {
    if (!post.locales) return post
    const locales = post.locales.filter(isLocale)
    if (locales.length !== post.locales.length) {
      throw new Error(`Blog post "${post.slug}" has an unsupported locale`)
    }
    return { ...post, locales }
  })
}
