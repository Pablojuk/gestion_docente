import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { createPortalHandler, resetRateLimitsForTest } from './portal-core.mjs'

const [html, script, css, crest] = await Promise.all([
  readFile(new URL('./consent.html', import.meta.url), 'utf8'),
  readFile(new URL('./consent.js', import.meta.url), 'utf8'),
  readFile(new URL('./consent.css', import.meta.url), 'utf8'),
  readFile(new URL('../../app/src/main/res/drawable-nodpi/escudo_ueeh.png', import.meta.url)),
])

function makeMemoryRateLimiter(limit) {
  const counts = new Map()
  return {
    async limit({ key }) {
      const next = (counts.get(key) ?? 0) + 1
      counts.set(key, next)
      return { success: next <= limit }
    },
  }
}

function makeEnv(overrides = {}) {
  return {
    GD_AUTH_PUBLIC_ORIGIN: 'https://gd-android-auth-portal.example.workers.dev',
    GD_SUPABASE_URL: 'https://supabase-qa.example.test',
    GD_SUPABASE_PUBLIC_KEY: 'sb_publishable_fake_qa_key',
    GD_ANDROID_CLIENT_ID: '11111111-2222-3333-4444-555555555555',
    GD_ANDROID_REDIRECT_URI: 'ec.edu.ueeh.gestiondocente://auth/callback',
    GD_AUTH_LOOPBACK: '0',
    RATE_LIMITER: makeMemoryRateLimiter(15),
    START_RATE_LIMITER: makeMemoryRateLimiter(30),
    ...overrides,
  }
}

const VALID_STATE = 'a'.repeat(43)
const VALID_CHALLENGE = 'b'.repeat(43)
const VALID_AUTH_ID = 'auth_req_1234567890_abcdef'
const VALID_CALLBACK = 'ec.edu.ueeh.gestiondocente://auth/callback'
const WEB_SITE_URL = 'https://pablojuk.github.io/gestion_docente/'

function assertSecurityHeaders(res, hsts = true) {
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal(res.headers.get('referrer-policy'), 'no-referrer')
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
  assert.match(res.headers.get('content-security-policy') ?? '', /frame-ancestors 'none'/)
  assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'none'/)
  if (hsts) {
    assert.equal(res.headers.get('strict-transport-security'), 'max-age=31536000')
  }
}

test('rechaza configuración insegura o sin bindings nativos de rate limiting en producción', async () => {
  const handler = createPortalHandler({ html, script, css, crest })
  const base = makeEnv()
  for (const bad of [
    makeEnv({ GD_AUTH_PUBLIC_ORIGIN: 'http://example.workers.dev' }),
    makeEnv({ GD_SUPABASE_PUBLIC_KEY: 'sb_secret_forbidden' }),
    makeEnv({ GD_ANDROID_REDIRECT_URI: 'https://evil.example/callback' }),
    makeEnv({ GD_ANDROID_CLIENT_ID: 'not-a-uuid' }),
    makeEnv({ RATE_LIMITER: undefined }),
    makeEnv({ START_RATE_LIMITER: undefined }),
  ]) {
    const res = await handler(new Request(base.GD_AUTH_PUBLIC_ORIGIN + '/escudo.png'), bad)
    assert.equal(res.status, 500)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  }
})

test('sirve activos originales (escudo PNG, JS, CSS) con cabeceras de seguridad', async () => {
  const env = makeEnv()
  const handler = createPortalHandler({ html, script, css, crest })
  const resPng = await handler(new Request(env.GD_AUTH_PUBLIC_ORIGIN + '/escudo.png'), env)
  assert.equal(resPng.status, 200)
  assert.equal(resPng.headers.get('content-type'), 'image/png')
  assertSecurityHeaders(resPng)
  const buf = new Uint8Array(await resPng.arrayBuffer())
  assert.deepEqual([...buf.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  assert.equal((await handler(new Request(env.GD_AUTH_PUBLIC_ORIGIN + '/consent.js'), env)).status, 200)
  assert.equal((await handler(new Request(env.GD_AUTH_PUBLIC_ORIGIN + '/consent.css'), env)).status, 200)
})

test('/start valida state, PKCE challenge, redirect_uri, aplica START_RATE_LIMITER e intercepta 302 sin alterar Site URL web', async () => {
  const env = makeEnv({ START_RATE_LIMITER: makeMemoryRateLimiter(4) })
  const calls = []
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), init })
    assert.equal(init.redirect, 'manual')
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${WEB_SITE_URL}android-oauth/consent?authorization_id=${VALID_AUTH_ID}`,
      },
    })
  }
  const handler = createPortalHandler({ html, script, css, crest }, mockFetch)

  for (const qs of [
    `redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=short&code_challenge=${VALID_CHALLENGE}`,
    `redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=${VALID_STATE}&code_challenge=bad`,
    `redirect_uri=${encodeURIComponent('https://evil.test/cb')}&state=${VALID_STATE}&code_challenge=${VALID_CHALLENGE}`,
  ]) {
    const bad = await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/start?${qs}`, {
      headers: { 'CF-Connecting-IP': '203.0.113.1' },
    }), env)
    assert.equal(bad.status, 400)
    assertSecurityHeaders(bad)
  }
  assert.equal(calls.length, 0)

  const ok = await handler(
    new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/start?redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=${VALID_STATE}&code_challenge=${VALID_CHALLENGE}`, {
      headers: { 'CF-Connecting-IP': '203.0.113.1' },
    }),
    env,
  )
  assert.equal(ok.status, 303)
  assert.equal(ok.headers.get('location'), '/consent')
  const setCookie = ok.headers.get('set-cookie') ?? ''
  assert.match(setCookie, /^__Host-gd_consent=/)
  assert.match(setCookie, /HttpOnly/)
  assert.match(setCookie, /Secure/)
  assert.match(setCookie, /SameSite=Lax/)
  assert.match(setCookie, /Max-Age=600/)
  assertSecurityHeaders(ok)

  // 5ta llamada supera START_RATE_LIMITER (limit=4) -> 429
  const limited = await handler(
    new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/start?redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=${VALID_STATE}&code_challenge=${VALID_CHALLENGE}`, {
      headers: { 'CF-Connecting-IP': '203.0.113.1' },
    }),
    env,
  )
  assert.equal(limited.status, 429)
  assert.equal(limited.headers.get('retry-after'), '60')
})

test('GET /consent exige cookie válida y POST /consent bloquea terceros, Origin inválido y tamaño >4096', async () => {
  const env = makeEnv()
  const cookieHeader = `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`
  const handler = createPortalHandler({ html, script, css, crest }, async () => {
    throw new Error('No debe contactar upstream')
  })

  assert.equal((await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`), env)).status, 404)
  assert.equal((await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, { headers: { Cookie: cookieHeader } }), env)).status, 200)
  assert.equal(
    (await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.test', password: 'secret' }),
    }), env)).status,
    403,
  )
  assert.equal(
    (await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: env.GD_AUTH_PUBLIC_ORIGIN, 'Sec-Fetch-Site': 'cross-site', 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.test', password: 'secret' }),
    }), env)).status,
    403,
  )
  assert.equal(
    (await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: env.GD_AUTH_PUBLIC_ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'a@b.test', password: 'x'.repeat(5000) }),
    }), env)).status,
    413,
  )
})

test('POST /consent completo aprueba, valida state/client/redirect, limpia cookie y cierra solo sesión local', async () => {
  const env = makeEnv()
  const userId = '22222222-3333-4444-5555-666666666666'
  const cookieHeader = `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`
  const log = []
  const mockFetch = async (url, init) => {
    const u = new URL(url)
    log.push(`${init.method} ${u.pathname}${u.search}`)
    if (u.pathname === '/auth/v1/token') return Response.json({ access_token: 'temp-user-token', user: { id: userId } })
    if (u.pathname === '/rest/v1/rpc/roles_de_sesion') return Response.json([{ role: 'admin_institucional' }, { role: 'docente' }])
    if (u.pathname === '/rest/v1/docentes') return Response.json([{ id_docente: 'qa-tutor' }])
    if (u.pathname === `/auth/v1/oauth/authorizations/${VALID_AUTH_ID}` && init.method === 'GET') {
      return new Response(JSON.stringify({ client: { id: env.GD_ANDROID_CLIENT_ID } }), { status: 200 })
    }
    if (u.pathname === `/auth/v1/oauth/authorizations/${VALID_AUTH_ID}/consent` && init.method === 'POST') {
      return new Response(JSON.stringify({ redirect_url: `${VALID_CALLBACK}?code=oauth-one-time-code&state=${VALID_STATE}` }), { status: 200 })
    }
    if (u.pathname === '/auth/v1/logout' && u.search === '?scope=local') {
      return new Response(null, { status: 204 })
    }
    throw new Error('Unexpected upstream call: ' + u.href)
  }

  const handler = createPortalHandler({ html, script, css, crest, requireTeacherProfile: true }, mockFetch)
  const res = await handler(
    new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        Origin: env.GD_AUTH_PUBLIC_ORIGIN,
        'Sec-Fetch-Site': 'same-origin',
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({ email: 'docente@example.test', password: 'synthetic-password' }),
    }),
    env,
  )
  assert.equal(res.status, 200)
  assert.equal((await res.json()).redirect, `${VALID_CALLBACK}?code=oauth-one-time-code&state=${VALID_STATE}`)
  assert.match(res.headers.get('set-cookie') ?? '', /__Host-gd_consent=; Max-Age=0/)
  assertSecurityHeaders(res)
  assert.deepEqual(log, [
    'POST /auth/v1/token?grant_type=password',
    'POST /rest/v1/rpc/roles_de_sesion',
    `GET /rest/v1/docentes?select=id_docente&user_id=eq.${userId}&activo=eq.true&limit=1`,
    `GET /auth/v1/oauth/authorizations/${VALID_AUTH_ID}`,
    `POST /auth/v1/oauth/authorizations/${VALID_AUTH_ID}/consent`,
    'POST /auth/v1/logout?scope=local',
  ])
})

test('QA no emite callback para Rectorado sin docencia ni para docente sin ficha activa', async () => {
  for (const role of ['admin_institucional', 'docente']) {
    const env = makeEnv()
    const visited = []
    const handler = createPortalHandler({ html, script, css, crest, requireTeacherProfile: true }, async url => {
      visited.push(url.pathname)
      switch (url.pathname) {
        case '/auth/v1/token': return Response.json({ access_token: 'temp', user: { id: env.GD_ANDROID_CLIENT_ID } })
        case '/rest/v1/rpc/roles_de_sesion': return Response.json([{ role }])
        case '/rest/v1/docentes': return Response.json([])
        case '/auth/v1/logout': return new Response(null, { status: 204 })
        default: throw new Error('La cuenta no puede aprobar OAuth')
      }
    })
    const res = await handler(new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST', headers: { Cookie: `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`,
        Origin: env.GD_AUTH_PUBLIC_ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'cuenta@example.test', password: 'sintetica' }),
    }), env)
    assert.equal(res.status, 403)
    const body = await res.json()
    assert.match(body.message, /Rectorado.*web de QA/)
    assert.equal(body.redirect, undefined)
    assert.equal(visited.at(-1), '/auth/v1/logout')
    assert.equal(visited.includes('/rest/v1/docentes'), role === 'docente')
  }
})

test('binding nativo RATE_LIMITER bloquea POST /consent excesivos y rechaza cliente distinto cerrando sesión temporal', async () => {
  resetRateLimitsForTest()
  const env = makeEnv({ RATE_LIMITER: makeMemoryRateLimiter(2) })
  const cookieHeader = `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`
  let loggedOut = false
  const mockFetch = async url => {
    const u = new URL(url)
    if (u.pathname === '/auth/v1/token') return new Response(JSON.stringify({ access_token: 'tok' }), { status: 200 })
    if (u.pathname === `/auth/v1/oauth/authorizations/${VALID_AUTH_ID}`) {
      return new Response(JSON.stringify({ client: { id: '99999999-9999-9999-9999-999999999999' } }), { status: 200 })
    }
    if (u.pathname === '/auth/v1/logout' && u.search === '?scope=local') {
      loggedOut = true
      return new Response(null, { status: 204 })
    }
    throw new Error('Unexpected: ' + u.href)
  }
  const handler = createPortalHandler({ html, script, css, crest }, mockFetch)
  const makeReq = () => new Request(`${env.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
    method: 'POST',
    headers: { Cookie: cookieHeader, Origin: env.GD_AUTH_PUBLIC_ORIGIN, 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10' },
    body: JSON.stringify({ email: 'd@e.test', password: 'pw' }),
  })
  assert.equal((await handler(makeReq(), env)).status, 502)
  assert.equal(loggedOut, true)
  assert.equal((await handler(makeReq(), env)).status, 502)
  const blocked = await handler(makeReq(), env)
  assert.equal(blocked.status, 429)
  assert.equal(blocked.headers.get('retry-after'), '60')
})
