import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

const responseHeaders = readFileSync(new URL('../public/_headers', import.meta.url), 'utf8')

test('CSP permits Firebase Google popup authentication resources', () => {
  assert.match(responseHeaders, /script-src[^;\n]*https:\/\/apis\.google\.com/)
  assert.match(responseHeaders, /frame-src[^;\n]*https:\/\/auth\.texttoools\.com/)
  assert.match(responseHeaders, /frame-src[^;\n]*https:\/\/texttools-c31bd\.firebaseapp\.com/)
  assert.doesNotMatch(responseHeaders, /script-src[^;\n]*'unsafe-inline'/)
})
