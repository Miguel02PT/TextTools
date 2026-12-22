type PagesFunctionContext = {
  request: Request
}

const AUTH_HOST = 'auth.texttoools.com'
const FIREBASE_AUTH_ORIGIN = 'https://texttools-c31bd.firebaseapp.com'

function isAllowedPath(pathname: string): boolean {
  return pathname === '/__/auth' ||
    pathname.startsWith('/__/auth/') ||
    pathname === '/__/firebase/init.json'
}

export async function onRequest({ request }: PagesFunctionContext): Promise<Response> {
  const requestUrl = new URL(request.url)
  if (requestUrl.hostname !== AUTH_HOST || !isAllowedPath(requestUrl.pathname)) {
    return new Response('Not found.', { status: 404 })
  }

  if (!['GET', 'HEAD', 'OPTIONS', 'POST'].includes(request.method)) {
    return new Response('Method not allowed.', {
      status: 405,
      headers: { Allow: 'GET, HEAD, OPTIONS, POST' },
    })
  }

  const upstreamUrl = new URL(requestUrl.pathname + requestUrl.search, FIREBASE_AUTH_ORIGIN)
  const upstreamRequest = new Request(upstreamUrl, request)
  const upstreamResponse = await fetch(upstreamRequest, { redirect: 'manual' })
  const responseHeaders = new Headers(upstreamResponse.headers)
  const location = responseHeaders.get('Location')

  if (location) {
    const redirectUrl = new URL(location, FIREBASE_AUTH_ORIGIN)
    if (redirectUrl.origin === FIREBASE_AUTH_ORIGIN) {
      redirectUrl.host = requestUrl.host
      responseHeaders.set('Location', redirectUrl.toString())
    }
  }

  return new Response(upstreamResponse.body, {
    status: upstreamResponse.status,
    statusText: upstreamResponse.statusText,
    headers: responseHeaders,
  })
}
