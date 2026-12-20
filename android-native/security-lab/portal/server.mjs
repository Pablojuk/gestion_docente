import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'

const {
  GD_AUTH_PUBLIC_ORIGIN, GD_SUPABASE_URL, GD_SUPABASE_PUBLIC_KEY, GD_ANDROID_CLIENT_ID,
  GD_ANDROID_REDIRECT_URI, GD_AUTH_PORT = '4191', GD_AUTH_LOOPBACK = '0',
} = process.env
const portal = new URL(GD_AUTH_PUBLIC_ORIGIN)
const supabase = new URL(GD_SUPABASE_URL)
const callback = new URL(GD_ANDROID_REDIRECT_URI)
const loopback = GD_AUTH_LOOPBACK === '1'
const validOrigin = url => url.href === url.origin + '/' &&
  (url.protocol === 'https:' || (loopback && url.protocol === 'http:' && url.hostname === '127.0.0.1'))
if (!validOrigin(portal) || !validOrigin(supabase) || !GD_SUPABASE_PUBLIC_KEY ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(GD_ANDROID_CLIENT_ID) ||
    !/^ec\.edu\.ueeh\.gestiondocente(?:\.pruebas)?:\/\/auth\/callback$/.test(callback.href)) {
  throw new Error('Configuración de acceso docente inválida')
}

const cookieName = loopback ? 'gd_consent' : '__Host-gd_consent'
const cookie = (value, age) => `${cookieName}=${value}; Max-Age=${age}; Path=/; SameSite=Lax; HttpOnly${loopback ? '' : '; Secure'}`
const opaque = /^[A-Za-z0-9_-]{43}$/
const authId = /^[A-Za-z0-9_-]{20,100}$/
const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'Content-Type': type })
  res.end(type === 'application/json' ? JSON.stringify(body) : body)
}
const asset = async name => readFile(new URL(name, import.meta.url))
const [html, script, css, crest] = await Promise.all([
  asset('consent.html'), asset('consent.js'), asset('consent.css'),
  asset('../../app/src/main/res/drawable-nodpi/escudo_ueeh.png'),
])
const assets = new Map([
  ['/consent.js', [script, 'text/javascript; charset=utf-8']],
  ['/consent.css', [css, 'text/css; charset=utf-8']],
  ['/escudo.png', [crest, 'image/png']],
])

async function upstream(path, token, body) {
  const headers = { apikey: GD_SUPABASE_PUBLIC_KEY, Accept: 'application/json' }
  if (token) headers.Authorization = 'Bearer ' + token
  if (body) headers['Content-Type'] = 'application/json'
  return fetch(new URL('/auth/v1/' + path, supabase), {
    headers, method: body ? 'POST' : 'GET', body: body && JSON.stringify(body),
    redirect: 'manual', signal: AbortSignal.timeout(12_000),
  })
}

async function start(url, res) {
  const { searchParams: params } = url
  const state = params.get('state')
  const challenge = params.get('code_challenge')
  if (!opaque.test(state ?? '') || !opaque.test(challenge ?? '') || params.get('redirect_uri') !== callback.href) {
    return send(res, 400, { message: 'Vuelve a iniciar el acceso desde Android.' })
  }
  const request = new URLSearchParams({
    client_id: GD_ANDROID_CLIENT_ID, response_type: 'code', redirect_uri: callback.href,
    scope: 'email', state, code_challenge: challenge, code_challenge_method: 'S256',
  })
  const reply = await upstream('oauth/authorize?' + request)
  if (reply.status !== 302 || !reply.headers.has('location')) throw new Error('OAuth no disponible')
  const id = new URL(reply.headers.get('location')).searchParams.get('authorization_id')
  if (!authId.test(id ?? '')) throw new Error('Autorización no disponible')
  res.writeHead(303, { Location: '/consent', 'Set-Cookie': cookie(id + '.' + state, 600) })
  res.end()
}

async function approve(req, res, session) {
  if (!session || req.headers.origin !== portal.origin ||
      req.headers['content-type'] !== 'application/json') {
    return send(res, 403, { message: 'Vuelve a iniciar el acceso desde Android.' })
  }
  const [id, state] = session.split('.')
  let raw = ''
  for await (const chunk of req) {
    raw += chunk
    if (raw.length > 4096) return send(res, 413, { message: 'Solicitud demasiado grande.' })
  }
  let body
  try { body = JSON.parse(raw) } catch { return send(res, 400, { message: 'Solicitud inválida.' }) }
  const { email, password } = body ?? {}
  if (typeof email !== 'string' || typeof password !== 'string' || !email || !password ||
      email.length > 254 || password.length > 1024) {
    return send(res, 400, { message: 'Completa las credenciales institucionales.' })
  }
  const reply = await upstream('token?grant_type=password', null, { email, password })
  if (reply.status === 429) return send(res, 429, { message: 'Espera unos minutos antes de volver a intentarlo.' })
  if ([400, 401, 403].includes(reply.status)) return send(res, 401, { message: 'Revisa tus credenciales institucionales.' })
  if (!reply.ok) throw new Error('Auth no disponible')
  const { access_token: token } = await reply.json()
  if (!token) throw new Error('Sesión temporal no disponible')
  try {
    const path = 'oauth/authorizations/' + id
    const details = await upstream(path, token)
    if (!details.ok) throw new Error('Autorización no disponible')
    const request = await details.json()
    if (!request.redirect_url && request.client?.id !== GD_ANDROID_CLIENT_ID) throw new Error('Cliente no autorizado')
    let destination = request.redirect_url
    if (!destination) {
      const consent = await upstream(path + '/consent', token, { action: 'approve' })
      if (!consent.ok) throw new Error('Consentimiento no disponible')
      destination = (await consent.json()).redirect_url
    }
    const redirect = new URL(destination)
    if (redirect.protocol !== callback.protocol || redirect.host !== callback.host ||
        redirect.pathname !== callback.pathname || redirect.username || redirect.password || redirect.hash ||
        redirect.searchParams.get('state') !== state || !redirect.searchParams.get('code')) {
      throw new Error('Regreso Android inválido')
    }
    res.setHeader('Set-Cookie', cookie('', 0))
    return send(res, 200, { redirect: redirect.href })
  } finally {
    await upstream('logout?scope=local', token, {}).catch(() => null)
  }
}

createServer(async (req, res) => {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'")
  if (!loopback) res.setHeader('Strict-Transport-Security', 'max-age=31536000')
  try {
    const url = new URL(req.url, portal)
    const session = req.headers.cookie?.split(/; */).find(value => value.startsWith(cookieName + '='))?.split('=')[1]
    const [id, state] = session?.split('.') ?? []
    const pending = authId.test(id ?? '') && opaque.test(state ?? '') ? session : undefined
    if (req.method === 'GET' && url.pathname === '/start') return await start(url, res)
    if (req.method === 'GET' && url.pathname === '/consent' && pending) return send(res, 200, html, 'text/html; charset=utf-8')
    if (req.method === 'GET' && assets.has(url.pathname)) {
      const [body, type] = assets.get(url.pathname)
      return send(res, 200, body, type)
    }
    if (req.method === 'POST' && url.pathname === '/consent') return await approve(req, res, pending)
    return send(res, 404, { message: 'Abre el acceso docente desde Android.' })
  } catch {
    if (!res.headersSent) send(res, 502, { message: 'No se pudo autorizar el acceso. Vuelve a iniciarlo desde Android.' })
  }
}).listen(Number(GD_AUTH_PORT), '127.0.0.1')
