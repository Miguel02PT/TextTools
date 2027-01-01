export type TurnstileAction = 'contact' | 'bug' | 'newsletter'

type TurnstileEnvironment = {
  ALLOWED_ORIGIN: string
  TURNSTILE_SECRET_KEY: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function verifyTurnstile(
  token: string,
  action: TurnstileAction,
  request: Request,
  env: TurnstileEnvironment,
): Promise<'valid' | 'invalid' | 'unavailable'> {
  const form = new FormData()
  form.set('secret', env.TURNSTILE_SECRET_KEY)
  form.set('response', token)
  const remoteAddress = request.headers.get('CF-Connecting-IP')
  if (remoteAddress) form.set('remoteip', remoteAddress)

  try {
    const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body: form,
    })
    if (!response.ok) {
      console.error('Turnstile verification service returned an error.', response.status)
      return 'unavailable'
    }

    const result: unknown = await response.json()
    const expectedHostname = new URL(env.ALLOWED_ORIGIN).hostname
    if (!isRecord(result)) return 'unavailable'
    return result.success === true &&
      result.hostname === expectedHostname &&
      result.action === action
      ? 'valid'
      : 'invalid'
  } catch (error) {
    console.error('Unable to verify the form challenge.', error)
    return 'unavailable'
  }
}
