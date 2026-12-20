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

const BASE_ENV = {
  GD_AUTH_PUBLIC_ORIGIN: 'https://gd-android-auth-portal.example.workers.dev',
  GD_SUPABASE_URL: 'https://supabase-qa.example.test',
  GD_SUPABASE_PUBLIC_KEY: 'sb_publishable_fake_qa_key',
  GD_ANDROID_CLIENT_ID: '11111111-2222-3333-4444-555555555555',
  GD_ANDROID_REDIRECT_URI: 'ec.edu.ueeh.gestiondocente://auth/callback',
  GD_AUTH_LOOPBACK: '0',
}

const VALID_STATE = 'a'.repeat(43)
const VALID_CHALLENGE = 'b'.repeat(43)
const VALID_AUTH_ID = 'auth_req_1234567890_abcdef'
const VALID_CALLBACK = BASE_ENV.GD_ANDROID_REDIRECT_URI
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

test('rechaza configuración insegura (HTTP no loopback, sb_secret_, redirect inválido)', async () => {
  const handler = createPortalHandler({ html, script, css, crest })
  for (const bad of [
    { ...BASE_ENV, GD_AUTH_PUBLIC_ORIGIN: 'http://example.workers.dev' },
    { ...BASE_ENV, GD_SUPABASE_PUBLIC_KEY: 'sb_secret_forbidden' },
    { ...BASE_ENV, GD_ANDROID_REDIRECT_URI: 'https://evil.example/callback' },
    { ...BASE_ENV, GD_ANDROID_CLIENT_ID: 'not-a-uuid' },
  ]) {
    const res = await handler(new Request('https://gd-android-auth-portal.example.workers.dev/escudo.png'), bad)
    assert.equal(res.status, 500)
    assert.equal(res.headers.get('cache-control'), 'no-store')
  }
})

test('sirve activos originales (escudo PNG, JS, CSS) con cabeceras de seguridad', async () => {
  const handler = createPortalHandler({ html, script, css, crest })
  const resPng = await handler(new Request(BASE_ENV.GD_AUTH_PUBLIC_ORIGIN + '/escudo.png'), BASE_ENV)
  assert.equal(resPng.status, 200)
  assert.equal(resPng.headers.get('content-type'), 'image/png')
  assertSecurityHeaders(resPng)
  const buf = new Uint8Array(await resPng.arrayBuffer())
  assert.deepEqual([...buf.slice(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

  const resJs = await handler(new Request(BASE_ENV.GD_AUTH_PUBLIC_ORIGIN + '/consent.js'), BASE_ENV)
  assert.equal(resJs.status, 200)
  assertSecurityHeaders(resJs)

  const resCss = await handler(new Request(BASE_ENV.GD_AUTH_PUBLIC_ORIGIN + '/consent.css'), BASE_ENV)
  assert.equal(resCss.status, 200)
  assertSecurityHeaders(resCss)
})

test('/start valida state, PKCE challenge, redirect_uri e intercepta 302 de Site URL web sin alterarla', async () => {
  const calls = []
  const mockFetch = async (url, init) => {
    calls.push({ url: String(url), init })
    const parsed = new URL(url)
    assert.equal(parsed.pathname, '/auth/v1/oauth/authorize')
    assert.equal(parsed.searchParams.get('client_id'), BASE_ENV.GD_ANDROID_CLIENT_ID)
    assert.equal(parsed.searchParams.get('code_challenge_method'), 'S256')
    assert.equal(parsed.searchParams.get('code_challenge'), VALID_CHALLENGE)
    assert.equal(parsed.searchParams.get('state'), VALID_STATE)
    assert.equal(parsed.searchParams.get('redirect_uri'), VALID_CALLBACK)
    assert.equal(init.redirect, 'manual')
    // Simula Supabase devolviendo Site URL web + Authorization Path (sin modificar la web)
    return new Response(null, {
      status: 302,
      headers: {
        Location: `${WEB_SITE_URL}android-oauth/consent?authorization_id=${VALID_AUTH_ID}`,
      },
    })
  }
  const handler = createPortalHandler({ html, script, css, crest }, mockFetch)

  // Fallo por state corto / challenge inválido / redirect ajeno
  for (const qs of [
    `redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=short&code_challenge=${VALID_CHALLENGE}`,
    `redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=${VALID_STATE}&code_challenge=bad`,
    `redirect_uri=${encodeURIComponent('https://evil.test/cb')}&state=${VALID_STATE}&code_challenge=${VALID_CHALLENGE}`,
  ]) {
    const bad = await handler(new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/start?${qs}`), BASE_ENV)
    assert.equal(bad.status, 400)
    assertSecurityHeaders(bad)
  }
  assert.equal(calls.length, 0)

  // Caso válido -> 303 /consent con cookie __Host-gd_consent HttpOnly Secure SameSite=Lax
  const ok = await handler(
    new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/start?redirect_uri=${encodeURIComponent(VALID_CALLBACK)}&state=${VALID_STATE}&code_challenge=${VALID_CHALLENGE}`),
    BASE_ENV,
  )
  assert.equal(ok.status, 303)
  assert.equal(ok.headers.get('location'), '/consent')
  const setCookie = ok.headers.get('set-cookie') ?? ''
  assert.match(setCookie, /^__Host-gd_consent=/)
  assert.match(setCookie, /HttpOnly/)
  assert.match(setCookie, /Secure/)
  assert.match(setCookie, /SameSite=Lax/)
  assert.match(setCookie, /Path=\//)
  assert.match(setCookie, /Max-Age=600/)
  assertSecurityHeaders(ok)
  assert.equal(calls.length, 1)
})

test('GET /consent exige cookie válida y POST /consent bloquea terceros, Origin inválido, tamaño >4096 y cliente distinto', async () => {
  resetRateLimitsForTest()
  const cookieHeader = `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`
  const handler = createPortalHandler({ html, script, css, crest }, async () => {
    throw new Error('No debe contactar upstream')
  })

  // GET /consent sin cookie -> 404
  assert.equal((await handler(new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`), BASE_ENV)).status, 404)

  // GET /consent con cookie válida -> 200 HTML
  const page = await handler(
    new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, { headers: { Cookie: cookieHeader } }),
    BASE_ENV,
  )
  assert.equal(page.status, 200)
  assert.match(page.headers.get('content-type') ?? '', /^text\/html/)
  assertSecurityHeaders(page)

  // POST con Origin de terceros -> 403
  assert.equal(
    (await handler(
      new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
        method: 'POST',
        headers: { Cookie: cookieHeader, Origin: 'https://attacker.example', 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.test', password: 'secret' }),
      }),
      BASE_ENV,
    )).status,
    403,
  )

  // POST con Sec-Fetch-Site cross-site -> 403
  assert.equal(
    (await handler(
      new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
        method: 'POST',
        headers: {
          Cookie: cookieHeader,
          Origin: BASE_ENV.GD_AUTH_PUBLIC_ORIGIN,
          'Sec-Fetch-Site': 'cross-site',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: 'a@b.test', password: 'secret' }),
      }),
      BASE_ENV,
    )).status,
    403,
  )

  // POST demasiado grande -> 413
  assert.equal(
    (await handler(
      new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
        method: 'POST',
        headers: { Cookie: cookieHeader, Origin: BASE_ENV.GD_AUTH_PUBLIC_ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'a@b.test', password: 'x'.repeat(5000) }),
      }),
      BASE_ENV,
    )).status,
    413,
  )
})

test('flujo POST /consent completo aprueba, valida state/client/redirect, limpia cookie y cierra solo sesión local', async () => {
  resetRateLimitsForTest()
  const cookieHeader = `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`
  const log = []
  const mockFetch = async (url, init) => {
    const u = new URL(url)
    log.push(`${init.method} ${u.pathname}${u.search}`)
    if (u.pathname === '/auth/v1/token') {
      return new Response(JSON.stringify({ access_token: 'temp-user-token' }), { status: 200 })
    }
    if (u.pathname === `/auth/v1/oauth/authorizations/${VALID_AUTH_ID}` && init.method === 'GET') {
      assert.equal(init.headers.Authorization, 'Bearer temp-user-token')
      return new Response(JSON.stringify({ client: { id: BASE_ENV.GD_ANDROID_CLIENT_ID } }), { status: 200 })
    }
    if (u.pathname === `/auth/v1/oauth/authorizations/${VALID_AUTH_ID}/consent` && init.method === 'POST') {
      assert.deepEqual(JSON.parse(init.body), { action: 'approve' })
      return new Response(
        JSON.stringify({ redirect_url: `${VALID_CALLBACK}?code=oauth-one-time-code&state=${VALID_STATE}` }),
        { status: 200 },
      )
    }
    if (u.pathname === '/auth/v1/logout' && u.search === '?scope=local') {
      assert.equal(init.headers.Authorization, 'Bearer temp-user-token')
      return new Response(null, { status: 204 })
    }
    throw new Error('Unexpected upstream call: ' + u.href)
  }

  const handler = createPortalHandler({ html, script, css, crest }, mockFetch)
  const res = await handler(
    new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST',
      headers: {
        Cookie: cookieHeader,
        Origin: BASE_ENV.GD_AUTH_PUBLIC_ORIGIN,
        'Sec-Fetch-Site': 'same-origin',
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify({ email: 'docente@example.test', password: 'synthetic-password' }),
    }),
    BASE_ENV,
  )
  assert.equal(res.status, 200)
  const payload = await res.json()
  assert.equal(payload.redirect, `${VALID_CALLBACK}?code=oauth-one-time-code&state=${VALID_STATE}`)
  assert.match(res.headers.get('set-cookie') ?? '', /__Host-gd_consent=; Max-Age=0/)
  assertSecurityHeaders(res)
  assert.deepEqual(log, [
    'POST /auth/v1/token?grant_type=password',
    `GET /auth/v1/oauth/authorizations/${VALID_AUTH_ID}`,
    `POST /auth/v1/oauth/authorizations/${VALID_AUTH_ID}/consent`,
    'POST /auth/v1/logout?scope=local',
  ])
})

test('rechaza cliente distinto y cierra igualmente la sesión temporal', async () => {
  resetRateLimitsForTest()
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
  const res = await handler(
    new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
      method: 'POST',
      headers: { Cookie: cookieHeader, Origin: BASE_ENV.GD_AUTH_PUBLIC_ORIGIN, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'd@e.test', password: 'pw' }),
    }),
    BASE_ENV,
  )
  assert.equal(res.status, 502)
  assert.equal(loggedOut, true)
})

test('rate limiting de respaldo bloquea intentos excesivos con 429', async () => {
  resetRateLimitsForTest()
  const cookieHeader = `__Host-gd_consent=${VALID_AUTH_ID}.${VALID_STATE}`
  const handler = createPortalHandler({ html, script, css, crest }, async () => {
    return new Response(JSON.stringify({}), { status: 401 })
  })
  let lastStatus = 0
  for (let i = 0; i < 16; i++) {
    const res = await handler(
      new Request(`${BASE_ENV.GD_AUTH_PUBLIC_ORIGIN}/consent`, {
        method: 'POST',
        headers: {
          Cookie: cookieHeader,
          Origin: BASE_ENV.GD_AUTH_PUBLIC_ORIGIN,
          'Content-Type': 'application/json',
          'CF-Connecting-IP': '203.0.113.10',
        },
        body: JSON.stringify({ email: 'd@e.test', password: 'wrong' }),
      }),
      BASE_ENV,
    )
    lastStatus = res.status
  }
  assert.equal(lastStatus, 429)
})
