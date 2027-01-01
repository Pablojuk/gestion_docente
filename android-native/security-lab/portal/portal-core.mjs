/**
 * Portal OAuth docente adaptado al modelo Fetch API (Cloudflare Workers Free y Node.js 22+).
 * Conserva todas las protecciones de server.mjs sin requerir service_role ni secretos administrativos.
 * En despliegue HTTPS (!loopback), exige bindings nativos RATE_LIMITER y START_RATE_LIMITER
 * de Cloudflare Workers Free (fail-closed si faltan).
 */

const OPAQUE = /^[A-Za-z0-9_-]{43}$/
const AUTH_ID = /^[A-Za-z0-9_-]{20,100}$/
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const CALLBACK_PATTERN = /^ec\.edu\.ueeh\.gestiondocente(?:\.pruebas)?:\/\/auth\/callback$/
const MAX_BODY_BYTES = 4096
const COOKIE_MAX_AGE_SECONDS = 600
const RATE_WINDOW_MS = 60_000
const RATE_MAX_POSTS = 15
const RATE_MAX_STARTS = 30

const SECURITY_CSP =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'"

// Respaldo exclusivo para entorno loopback/pruebas locales cuando GD_AUTH_LOOPBACK === '1'.
const isolateBuckets = new Map()

function pruneBuckets(now) {
  if (isolateBuckets.size < 256) return
  for (const [k, entry] of isolateBuckets) {
    if (now - entry.start >= RATE_WINDOW_MS) isolateBuckets.delete(k)
  }
}

async function hashClientKey(raw) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))
  return Array.from(new Uint8Array(digest).slice(0, 12), b => b.toString(16).padStart(2, '0')).join('')
}

async function allowAttempt(request, cfg, binding, prefix, maxInLoopback, now = Date.now()) {
  const rawIp = request.headers.get('cf-connecting-ip') || request.headers.get('x-real-ip') || 'unknown'
  const key = prefix + ':' + await hashClientKey(rawIp)
  if (binding && typeof binding.limit === 'function') {
    const result = await binding.limit({ key })
    return Boolean(result?.success)
  }
  if (!cfg.loopback) {
    throw new Error('Limitador de solicitudes no configurado')
  }
  pruneBuckets(now)
  const entry = isolateBuckets.get(key)
  if (!entry || now - entry.start >= RATE_WINDOW_MS) {
    isolateBuckets.set(key, { start: now, count: 1 })
    return true
  }
  if (entry.count >= maxInLoopback) return false
  entry.count += 1
  return true
}

export function resetRateLimitsForTest() {
  isolateBuckets.clear()
}

function parseConfig(env) {
  const {
    GD_AUTH_PUBLIC_ORIGIN,
    GD_SUPABASE_URL,
    GD_SUPABASE_PUBLIC_KEY,
    GD_ANDROID_CLIENT_ID,
    GD_ANDROID_REDIRECT_URI,
    GD_AUTH_LOOPBACK = '0',
    RATE_LIMITER,
    START_RATE_LIMITER,
  } = env ?? {}

  let portal, supabase, callback
  try {
    portal = new URL(GD_AUTH_PUBLIC_ORIGIN)
    supabase = new URL(GD_SUPABASE_URL)
    callback = new URL(GD_ANDROID_REDIRECT_URI)
  } catch {
    throw new Error('Configuración de acceso docente inválida')
  }

  const loopback = GD_AUTH_LOOPBACK === '1'
  const validOrigin = url =>
    url.href === url.origin + '/' &&
    (url.protocol === 'https:' || (loopback && url.protocol === 'http:' && url.hostname === '127.0.0.1'))

  const hasRateBindings =
    typeof RATE_LIMITER?.limit === 'function' &&
    typeof START_RATE_LIMITER?.limit === 'function'

  if (
    !validOrigin(portal) ||
    !validOrigin(supabase) ||
    typeof GD_SUPABASE_PUBLIC_KEY !== 'string' ||
    !GD_SUPABASE_PUBLIC_KEY ||
    /^sb_secret_/i.test(GD_SUPABASE_PUBLIC_KEY) ||
    typeof GD_ANDROID_CLIENT_ID !== 'string' ||
    !UUID.test(GD_ANDROID_CLIENT_ID) ||
    !CALLBACK_PATTERN.test(callback.href) ||
    (!loopback && !hasRateBindings)
  ) {
    throw new Error('Configuración de acceso docente inválida')
  }

  return {
    portal,
    supabase,
    callback,
    loopback,
    publicKey: GD_SUPABASE_PUBLIC_KEY,
    clientId: GD_ANDROID_CLIENT_ID,
    cookieName: loopback ? 'gd_consent' : '__Host-gd_consent',
    rateLimiter: RATE_LIMITER,
    startRateLimiter: START_RATE_LIMITER,
  }
}

function securityHeaders(cfg, extra = {}) {
  const headers = new Headers(extra)
  headers.set('Cache-Control', 'no-store')
  headers.set('Referrer-Policy', 'no-referrer')
  headers.set('X-Content-Type-Options', 'nosniff')
  headers.set('Content-Security-Policy', SECURITY_CSP)
  if (!cfg.loopback) {
    headers.set('Strict-Transport-Security', 'max-age=31536000')
  }
  return headers
}

function send(cfg, status, body, type = 'application/json', extraHeaders = {}) {
  const headers = securityHeaders(cfg, extraHeaders)
  headers.set('Content-Type', type)
  const payload = type === 'application/json' ? JSON.stringify(body) : body
  return new Response(payload, { status, headers })
}

function makeCookie(cfg, value, age) {
  return `${cfg.cookieName}=${value}; Max-Age=${age}; Path=/; SameSite=Lax; HttpOnly${cfg.loopback ? '' : '; Secure'}`
}

function readPendingCookie(request, cfg) {
  const header = request.headers.get('cookie')
  if (!header) return undefined
  const entry = header.split(/;\s*/).find(part => part.startsWith(cfg.cookieName + '='))
  if (!entry) return undefined
  const rawValue = entry.slice(cfg.cookieName.length + 1)
  const parts = rawValue.split('.')
  if (parts.length !== 2) return undefined
  const [id, state] = parts
  return AUTH_ID.test(id) && OPAQUE.test(state) ? rawValue : undefined
}

function isJsonContentType(value) {
  if (!value) return false
  const mediaType = value.split(';', 1)[0].trim().toLowerCase()
  return mediaType === 'application/json'
}

async function readBoundedText(request, maxBytes) {
  const contentLength = request.headers.get('content-length')
  if (contentLength && Number(contentLength) > maxBytes) {
    return { tooLarge: true, text: '' }
  }
  if (!request.body) return { tooLarge: false, text: '' }
  const reader = request.body.getReader()
  const chunks = []
  let total = 0
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) {
      await reader.cancel().catch(() => null)
      return { tooLarge: true, text: '' }
    }
    chunks.push(value)
  }
  const merged = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    merged.set(chunk, offset)
    offset += chunk.byteLength
  }
  return { tooLarge: false, text: new TextDecoder().decode(merged) }
}

export function createPortalHandler({ html, script, css, crest, requireTeacherProfile = false }, fetchImpl = fetch) {
  const assets = new Map([
    ['/consent.js', [script, 'text/javascript; charset=utf-8']],
    ['/consent.css', [css, 'text/css; charset=utf-8']],
    ['/escudo.png', [crest, 'image/png']],
  ])

  async function upstream(cfg, path, token, body) {
    const headers = { apikey: cfg.publicKey, Accept: 'application/json' }
    if (token) headers.Authorization = 'Bearer ' + token
    if (body) headers['Content-Type'] = 'application/json'
    return fetchImpl(new URL('/auth/v1/' + path, cfg.supabase), {
      headers,
      method: body ? 'POST' : 'GET',
      body: body ? JSON.stringify(body) : undefined,
      redirect: 'manual',
      signal: AbortSignal.timeout(12_000),
    })
  }

  async function canUseAndroid(cfg, token, userId) {
    if (!UUID.test(userId ?? '')) throw new Error('Identidad no disponible')
    const headers = { apikey: cfg.publicKey, Authorization: 'Bearer ' + token, Accept: 'application/json' }
    const roles = await fetchImpl(new URL('/rest/v1/rpc/roles_de_sesion', cfg.supabase), {
      method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: '{}',
      redirect: 'error', signal: AbortSignal.timeout(12_000),
    })
    if (!roles.ok) throw new Error('Roles no disponibles')
    if (!(await roles.json()).some(({ role }) => role === 'docente')) return false
    const query = new URLSearchParams({ select: 'id_docente', user_id: 'eq.' + userId, activo: 'eq.true', limit: '1' })
    const directory = await fetchImpl(new URL('/rest/v1/docentes?' + query, cfg.supabase), {
      method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(12_000),
    })
    if (!directory.ok) throw new Error('Perfil docente no disponible')
    return (await directory.json()).length === 1
  }

  async function handleStart(cfg, request, url) {
    if (!(await allowAttempt(request, cfg, cfg.startRateLimiter, 'start', RATE_MAX_STARTS))) {
      return send(
        cfg,
        429,
        { message: 'Espera unos minutos antes de volver a intentarlo.' },
        'application/json',
        { 'Retry-After': '60' },
      )
    }
    const params = url.searchParams
    const state = params.get('state')
    const challenge = params.get('code_challenge')
    if (
      !OPAQUE.test(state ?? '') ||
      !OPAQUE.test(challenge ?? '') ||
      params.get('redirect_uri') !== cfg.callback.href
    ) {
      return send(cfg, 400, { message: 'Vuelve a iniciar el acceso desde Android.' })
    }
    const query = new URLSearchParams({
      client_id: cfg.clientId,
      response_type: 'code',
      redirect_uri: cfg.callback.href,
      scope: 'email',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    })
    const reply = await upstream(cfg, 'oauth/authorize?' + query)
    const location = reply.headers.get('location')
    if (reply.status !== 302 || !location) {
      throw new Error('OAuth no disponible')
    }
    // Intercepta el 302 server-side (<Site URL><Authorization Path>?authorization_id=...)
    // sin redirigir el navegador a la Site URL de la plataforma web.
    const id = new URL(location, cfg.supabase).searchParams.get('authorization_id')
    if (!AUTH_ID.test(id ?? '')) {
      throw new Error('Autorización no disponible')
    }
    return new Response(null, {
      status: 303,
      headers: securityHeaders(cfg, {
        Location: '/consent',
        'Set-Cookie': makeCookie(cfg, id + '.' + state, COOKIE_MAX_AGE_SECONDS),
      }),
    })
  }

  async function handleApprove(cfg, request, pending) {
    const fetchSite = request.headers.get('sec-fetch-site')
    if (
      !pending ||
      request.headers.get('origin') !== cfg.portal.origin ||
      (fetchSite && fetchSite !== 'same-origin') ||
      !isJsonContentType(request.headers.get('content-type'))
    ) {
      return send(cfg, 403, { message: 'Vuelve a iniciar el acceso desde Android.' })
    }

    if (!(await allowAttempt(request, cfg, cfg.rateLimiter, 'consent', RATE_MAX_POSTS))) {
      return send(
        cfg,
        429,
        { message: 'Espera unos minutos antes de volver a intentarlo.' },
        'application/json',
        { 'Retry-After': '60' },
      )
    }

    const [id, state] = pending.split('.')
    const { tooLarge, text } = await readBoundedText(request, MAX_BODY_BYTES)
    if (tooLarge) {
      return send(cfg, 413, { message: 'Solicitud demasiado grande.' })
    }
    let body
    try {
      body = JSON.parse(text)
    } catch {
      return send(cfg, 400, { message: 'Solicitud inválida.' })
    }
    const { email, password } = body ?? {}
    if (
      typeof email !== 'string' ||
      typeof password !== 'string' ||
      !email ||
      !password ||
      email.length > 254 ||
      password.length > 1024
    ) {
      return send(cfg, 400, { message: 'Completa las credenciales institucionales.' })
    }

    const reply = await upstream(cfg, 'token?grant_type=password', null, { email, password })
    if (reply.status === 429) {
      return send(cfg, 429, { message: 'Espera unos minutos antes de volver a intentarlo.' })
    }
    if ([400, 401, 403].includes(reply.status)) {
      return send(cfg, 401, { message: 'Revisa tus credenciales institucionales.' })
    }
    if (!reply.ok) {
      throw new Error('Auth no disponible')
    }
    const { access_token: token, user } = await reply.json()
    if (!token || typeof token !== 'string') {
      throw new Error('Sesión temporal no disponible')
    }

    try {
      if (requireTeacherProfile && !(await canUseAndroid(cfg, token, user?.id))) {
        return send(cfg, 403, {
          message: 'Android requiere un perfil docente activo. Si usas una cuenta de Rectorado, ingresa desde la plataforma web de QA.',
        })
      }
      const path = 'oauth/authorizations/' + id
      const details = await upstream(cfg, path, token)
      if (!details.ok) {
        throw new Error('Autorización no disponible')
      }
      const authRequest = await details.json()
      if (authRequest.client?.id && authRequest.client.id !== cfg.clientId) {
        throw new Error('Cliente no autorizado')
      }
      if (!authRequest.redirect_url && authRequest.client?.id !== cfg.clientId) {
        throw new Error('Cliente no autorizado')
      }
      let destination = authRequest.redirect_url
      if (!destination) {
        const consent = await upstream(cfg, path + '/consent', token, { action: 'approve' })
        if (!consent.ok) {
          throw new Error('Consentimiento no disponible')
        }
        destination = (await consent.json()).redirect_url
      }
      const redirect = new URL(destination)
      if (
        redirect.protocol !== cfg.callback.protocol ||
        redirect.host !== cfg.callback.host ||
        redirect.pathname !== cfg.callback.pathname ||
        redirect.username ||
        redirect.password ||
        redirect.hash ||
        redirect.searchParams.get('state') !== state ||
        !redirect.searchParams.get('code')
      ) {
        throw new Error('Regreso Android inválido')
      }
      return send(
        cfg,
        200,
        { redirect: redirect.href },
        'application/json',
        { 'Set-Cookie': makeCookie(cfg, '', 0) },
      )
    } finally {
      // Cierra exclusivamente la sesión temporal creada en este portal (scope=local).
      await upstream(cfg, 'logout?scope=local', token, {}).catch(() => null)
    }
  }

  return async function handleRequest(request, env) {
    let cfg
    try {
      cfg = parseConfig(env)
    } catch {
      return new Response(JSON.stringify({ message: 'Servicio no configurado.' }), {
        status: 500,
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
          'X-Content-Type-Options': 'nosniff',
          'Content-Security-Policy': SECURITY_CSP,
        },
      })
    }

    try {
      const url = new URL(request.url)
      const pending = readPendingCookie(request, cfg)
      if (request.method === 'GET' && url.pathname === '/start') {
        return await handleStart(cfg, request, url)
      }
      if (request.method === 'GET' && url.pathname === '/consent' && pending) {
        return send(cfg, 200, html, 'text/html; charset=utf-8')
      }
      if (request.method === 'GET' && assets.has(url.pathname)) {
        const [body, type] = assets.get(url.pathname)
        return send(cfg, 200, body, type)
      }
      if (request.method === 'POST' && url.pathname === '/consent') {
        return await handleApprove(cfg, request, pending)
      }
      return send(cfg, 404, { message: 'Abre el acceso docente desde Android.' })
    } catch {
      return send(cfg, 502, {
        message: 'No se pudo autorizar el acceso. Vuelve a iniciarlo desde Android.',
      })
    }
  }
}
