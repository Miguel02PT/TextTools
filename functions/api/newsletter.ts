import { verifyTurnstile } from '../_shared/turnstile'

type NewsletterEnvironment = {
  ALLOWED_ORIGIN?: string
  BREVO_API_KEY?: string
  BREVO_DOI_TEMPLATE_ID?: string
  BREVO_LIST_ID?: string
  TURNSTILE_SECRET_KEY?: string
}

type NewsletterLocale = 'en' | 'zh-CN' | 'es' | 'pt-BR' | 'fr'

type NewsletterPayload = {
  consent: true
  email: string
  locale: NewsletterLocale
  turnstileToken: string
  website: string
}

function jsonResponse(body: { accepted?: boolean; error?: string }, status: number): Response {
  return Response.json(body, {
    status,
    headers: {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasControlCharacters(value: string): boolean {
  return Array.from(value).some((character) => {
    const code = character.charCodeAt(0)
    return code < 32 || code === 127
  })
}

function parsePositiveInteger(value: string | undefined): number | null {
  if (!value || !/^[1-9]\d*$/.test(value)) return null
  const parsed = Number(value)
  return Number.isSafeInteger(parsed) ? parsed : null
}

function normalizePayload(value: unknown): NewsletterPayload | null {
  if (!isRecord(value)) return null
  if (Object.keys(value).some((key) =>
    !['consent', 'email', 'locale', 'turnstileToken', 'website'].includes(key),
  )) return null

  const { consent, email, locale, turnstileToken, website } = value
  if (consent !== true) return null
  if (typeof email !== 'string' || email.length > 254 || hasControlCharacters(email)) {
    return null
  }
  const normalizedEmail = email.trim()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(normalizedEmail)) return null
  if (locale !== 'en' && locale !== 'zh-CN' && locale !== 'es' && locale !== 'pt-BR' && locale !== 'fr') {
    return null
  }
  if (typeof turnstileToken !== 'string' || turnstileToken.length < 1 || turnstileToken.length > 2048) {
    return null
  }
  if (typeof website !== 'string' || website.length > 200) return null

  return {
    consent,
    email: normalizedEmail,
    locale,
    turnstileToken,
    website,
  }
}

function getConfirmationRedirect(origin: string, locale: NewsletterLocale): string {
  const blogPath: Record<NewsletterLocale, string> = {
    en: '/blog/',
    'zh-CN': '/zh-cn/blog/',
    es: '/es/blog/',
    'pt-BR': '/pt-br/blog/',
    fr: '/fr/blog/',
  }
  const redirect = new URL(blogPath[locale], origin)
  redirect.searchParams.set('newsletter', 'confirmed')
  return redirect.toString()
}

export async function onRequestPost({
  request,
  env,
}: {
  request: Request
  env: NewsletterEnvironment
}): Promise<Response> {
  const listId = parsePositiveInteger(env.BREVO_LIST_ID)
  const templateId = parsePositiveInteger(env.BREVO_DOI_TEMPLATE_ID)
  if (
    !env.ALLOWED_ORIGIN ||
    !env.BREVO_API_KEY ||
    !env.TURNSTILE_SECRET_KEY ||
    listId === null ||
    templateId === null
  ) {
    console.error('Newsletter signup is missing required configuration.')
    return jsonResponse({ error: 'Newsletter signup is not configured.' }, 503)
  }

  let allowedOrigin: string
  try {
    allowedOrigin = new URL(env.ALLOWED_ORIGIN).origin
  } catch {
    console.error('Newsletter signup has an invalid allowed origin.')
    return jsonResponse({ error: 'Newsletter signup is not configured.' }, 503)
  }

  if (request.headers.get('Origin') !== allowedOrigin) {
    return jsonResponse({ error: 'Invalid request origin.' }, 403)
  }
  if (request.headers.get('Content-Type')?.split(';', 1)[0].trim().toLowerCase() !== 'application/json') {
    return jsonResponse({ error: 'Expected a JSON request.' }, 415)
  }

  const contentLength = Number(request.headers.get('Content-Length') ?? 0)
  if (contentLength > 8_000) return jsonResponse({ error: 'Request is too large.' }, 413)

  let rawBody: string
  try {
    rawBody = await request.text()
  } catch {
    return jsonResponse({ error: 'Invalid request body.' }, 400)
  }
  if (new TextEncoder().encode(rawBody).byteLength > 8_000) {
    return jsonResponse({ error: 'Request is too large.' }, 413)
  }

  let input: unknown
  try {
    input = JSON.parse(rawBody)
  } catch {
    return jsonResponse({ error: 'Invalid JSON.' }, 400)
  }

  const payload = normalizePayload(input)
  if (!payload) return jsonResponse({ error: 'Please check the signup form.' }, 400)
  if (payload.website.trim()) return jsonResponse({ error: 'Invalid form submission.' }, 400)

  const challengeResult = await verifyTurnstile(
    payload.turnstileToken,
    'newsletter',
    request,
    {
      ALLOWED_ORIGIN: allowedOrigin,
      TURNSTILE_SECRET_KEY: env.TURNSTILE_SECRET_KEY,
    },
  )
  if (challengeResult === 'invalid') {
    return jsonResponse({ error: 'Please complete the anti-spam check and try again.' }, 403)
  }
  if (challengeResult === 'unavailable') {
    return jsonResponse({ error: 'The anti-spam service is temporarily unavailable.' }, 502)
  }

  try {
    const response = await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: payload.email,
        includeListIds: [listId],
        redirectionUrl: getConfirmationRedirect(allowedOrigin, payload.locale),
        templateId,
        contactPixelTrackingConsent: false,
      }),
    })
    if (!response.ok) {
      console.error('Brevo rejected the newsletter signup request.', response.status)
      return jsonResponse({ error: 'We could not start your subscription. Please try again later.' }, 502)
    }
  } catch (error) {
    console.error('Unable to reach the newsletter provider.', error)
    return jsonResponse({ error: 'We could not start your subscription. Please try again later.' }, 502)
  }

  return jsonResponse({ accepted: true }, 200)
}
