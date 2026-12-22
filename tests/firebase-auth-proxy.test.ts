import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { onRequest } from '../functions/__/[[path]].ts'

const originalFetch = globalThis.fetch

afterEach(() => {
  globalThis.fetch = originalFetch
})

test('proxies Firebase auth helper requests without redirecting the browser', async () => {
  let upstreamRequest: Request | undefined
  globalThis.fetch = async (input) => {
    upstreamRequest = input as Request
    return new Response('auth helper', { status: 200 })
  }

  const response = await onRequest({
    request: new Request('https://auth.texttoools.com/__/auth/handler?apiKey=public-key'),
  })

  assert.equal(response.status, 200)
  assert.equal(await response.text(), 'auth helper')
  assert.equal(
    upstreamRequest?.url,
    'https://texttools-c31bd.firebaseapp.com/__/auth/handler?apiKey=public-key',
  )
})

test('proxies Firebase init config and rewrites redirects to the custom auth host', async () => {
  globalThis.fetch = async () => new Response(null, {
    status: 302,
    headers: { Location: 'https://texttools-c31bd.firebaseapp.com/__/auth/handler?state=test' },
  })

  const response = await onRequest({
    request: new Request('https://auth.texttoools.com/__/firebase/init.json'),
  })

  assert.equal(response.headers.get('Location'), 'https://auth.texttoools.com/__/auth/handler?state=test')
})

test('forwards OAuth callback method and body to Firebase', async () => {
  let upstreamRequest: Request | undefined
  globalThis.fetch = async (input) => {
    upstreamRequest = input as Request
    return new Response('callback')
  }

  const response = await onRequest({
    request: new Request('https://auth.texttoools.com/__/auth/handler', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'code=oauth-code&state=oauth-state',
    }),
  })

  assert.equal(response.status, 200)
  assert.equal(upstreamRequest?.method, 'POST')
  assert.equal(await upstreamRequest?.text(), 'code=oauth-code&state=oauth-state')
})

test('does not proxy unrelated hosts, paths, or methods', async () => {
  let upstreamCalls = 0
  globalThis.fetch = async () => {
    upstreamCalls += 1
    return new Response('unexpected')
  }

  const wrongHost = await onRequest({
    request: new Request('https://texttoools.com/__/auth/handler'),
  })
  const wrongPath = await onRequest({
    request: new Request('https://auth.texttoools.com/__/other'),
  })
  const wrongMethod = await onRequest({
    request: new Request('https://auth.texttoools.com/__/auth/handler', { method: 'DELETE' }),
  })

  assert.equal(wrongHost.status, 404)
  assert.equal(wrongPath.status, 404)
  assert.equal(wrongMethod.status, 405)
  assert.equal(upstreamCalls, 0)
})
