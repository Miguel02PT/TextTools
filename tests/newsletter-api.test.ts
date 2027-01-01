import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { onRequestPost } from '../functions/api/newsletter.ts'

const originalFetch = globalThis.fetch
const env = {
  ALLOWED_ORIGIN: 'https://texttoools.com',
  BREVO_API_KEY: 'test-secret',
  BREVO_DOI_TEMPLATE_ID: '2',
  BREVO_LIST_ID: '36',
  TURNSTILE_SECRET_KEY: 'test-turnstile-secret',
}

afterEach(() => {
  globalThis.fetch = originalFetch
})

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {},
): Request {
  return new Request('https://texttoools.com/api/newsletter', {
    method: 'POST',
    headers: {
      Origin: 'https://texttoools.com',
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify(body),
  })
}

function makePayload(overrides: Record<string, unknown> = {}) {
  return {
    consent: true,
    email: 'reader@example.com',
    locale: 'pt-BR',
    turnstileToken: 'valid-token',
    website: '',
    ...overrides,
  }
}

test('requires Turnstile and consent before requesting Brevo double opt-in', async () => {
  const requests: { url: string; init?: RequestInit }[] = []
  globalThis.fetch = async (input, init) => {
    requests.push({ url: String(input), init })
    if (String(input).includes('siteverify')) {
      return Response.json({ success: true, hostname: 'texttoools.com', action: 'newsletter' })
    }
    return new Response(null, { status: 201 })
  }

  const response = await onRequestPost({ request: makeRequest(makePayload()), env })
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), { accepted: true })
  assert.equal(requests.length, 2)
  assert.equal(requests[0].url, 'https://challenges.cloudflare.com/turnstile/v0/siteverify')
  assert.equal(requests[1].url, 'https://api.brevo.com/v3/contacts/doubleOptinConfirmation')
  assert.equal(new Headers(requests[1].init?.headers).get('api-key'), 'test-secret')
  assert.deepEqual(JSON.parse(String(requests[1].init?.body)), {
    email: 'reader@example.com',
    includeListIds: [36],
    redirectionUrl: 'https://texttoools.com/pt-br/blog/?newsletter=confirmed',
    templateId: 2,
    contactPixelTrackingConsent: false,
  })
})

test('rejects cross-origin and invalid signup requests before external calls', async () => {
  let externalCalls = 0
  globalThis.fetch = async () => {
    externalCalls += 1
    return Response.json({})
  }

  const crossOrigin = await onRequestPost({
    request: makeRequest(makePayload(), { Origin: 'https://attacker.example' }),
    env,
  })
  const missingConsent = await onRequestPost({
    request: makeRequest(makePayload({ consent: false })),
    env,
  })
  const invalidEmail = await onRequestPost({
    request: makeRequest(makePayload({ email: 'not-an-email' })),
    env,
  })
  const extraData = await onRequestPost({
    request: makeRequest(makePayload({ name: 'Unexpected collected field' })),
    env,
  })

  assert.equal(crossOrigin.status, 403)
  assert.equal(missingConsent.status, 400)
  assert.equal(invalidEmail.status, 400)
  assert.equal(extraData.status, 400)
  assert.equal(externalCalls, 0)
})

test('rejects honeypot submissions without contacting Turnstile or Brevo', async () => {
  let externalCalls = 0
  globalThis.fetch = async () => {
    externalCalls += 1
    return Response.json({})
  }

  const response = await onRequestPost({
    request: makeRequest(makePayload({ website: 'https://spam.example' })),
    env,
  })

  assert.equal(response.status, 400)
  assert.equal(externalCalls, 0)
})

test('does not request confirmation when Turnstile rejects the signup', async () => {
  const requests: string[] = []
  globalThis.fetch = async (input) => {
    requests.push(String(input))
    return Response.json({ success: false })
  }

  const response = await onRequestPost({ request: makeRequest(makePayload()), env })

  assert.equal(response.status, 403)
  assert.equal(requests.length, 1)
  assert.equal(requests[0], 'https://challenges.cloudflare.com/turnstile/v0/siteverify')
})

test('surfaces Brevo errors instead of reporting a successful signup', async () => {
  globalThis.fetch = async (input) => {
    if (String(input).includes('siteverify')) {
      return Response.json({ success: true, hostname: 'texttoools.com', action: 'newsletter' })
    }
    return new Response('provider unavailable', { status: 429 })
  }

  const response = await onRequestPost({ request: makeRequest(makePayload()), env })

  assert.equal(response.status, 502)
  assert.deepEqual(await response.json(), {
    error: 'We could not start your subscription. Please try again later.',
  })
})

test('keeps signup unavailable when provider configuration is incomplete', async () => {
  let externalCalls = 0
  globalThis.fetch = async () => {
    externalCalls += 1
    return Response.json({})
  }

  const response = await onRequestPost({
    request: makeRequest(makePayload()),
    env: { ...env, BREVO_LIST_ID: '0' },
  })

  assert.equal(response.status, 503)
  assert.equal(externalCalls, 0)
})
