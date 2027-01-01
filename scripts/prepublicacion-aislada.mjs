import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

const config = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const base = config.API_URL
const portal = 'http://127.0.0.1:4191'
const callback = 'ec.edu.ueeh.gestiondocente://auth/callback'
assert.equal(base, 'http://127.0.0.1:54321')
assert.equal(process.env.GITHUB_ACTIONS, 'true')
const { ANON_KEY: publicKey, SERVICE_ROLE_KEY: serviceKey } = config
assert.ok(publicKey && serviceKey)

function nonce() { return randomBytes(32).toString('base64url') }
function sql(query) {
  return execFileSync('docker', ['exec', '-i', 'supabase_db_gd-cierre-fixture',
    'psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'postgres'], { input: query, encoding: 'utf8' })
}
async function request(path, { token, method, body, headers = {} } = {}) {
  const structured = body != null && !(body instanceof URLSearchParams) && !Buffer.isBuffer(body)
  return fetch(base + path, {
    method: method ?? (body ? 'POST' : 'GET'),
    headers: {
      apikey: token === serviceKey ? serviceKey : publicKey,
      ...(structured ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...headers,
    },
    body: structured ? JSON.stringify(body) : body,
    redirect: 'manual',
    signal: AbortSignal.timeout(12_000),
  })
}
async function json(path, options, status = [200]) {
  const reply = await request(path, options)
  assert.ok(status.includes(reply.status), `${path.split('?')[0]}: HTTP ${reply.status}`)
  return reply.json()
}
async function account(email, role) {
  const credentials = { email, password: nonce() }
  const user = await json('/auth/v1/admin/users', { token: serviceKey,
    body: { ...credentials, email_confirm: true } }, [200, 201])
  assert.match(user.id, /^[0-9a-f-]{36}$/)
  sql(`insert into private.user_roles (user_id,role) values ('${user.id}','${role}');`)
  return { credentials, id: user.id }
}
async function login(account) {
  return (await json('/auth/v1/token?grant_type=password', { body: account.credentials })).access_token
}
function claims(token) { return JSON.parse(Buffer.from(token.split('.')[1], 'base64url')) }

const rector = await account('cierre-rector@example.test', 'admin_institucional')
const teacher = await account('cierre-docente@example.test', 'docente')
sql(`insert into public.docentes (id_docente,nombres,apellidos,identificacion,user_id)
 values ('cierre-docente-fixture','Personal','Sintético','1700000001','${teacher.id}');`)
const rectorToken = await login(rector)
assert.equal(claims(rectorToken).role, 'authenticated')
assert.deepEqual((await json('/rest/v1/rpc/roles_de_sesion', { token: rectorToken, body: {} }))
  .map(row => row.role), ['admin_institucional'])
console.log('OK: GoTrue y PostgREST conservan el rol web de Rectorado')

const client = await json('/auth/v1/admin/oauth/clients', {
  token: serviceKey, body: { client_name: 'Cierre institucional aislado', client_type: 'public',
    token_endpoint_auth_method: 'none', redirect_uris: [callback], grant_types: ['authorization_code', 'refresh_token'] },
}, [201])
const clientId = client.client_id ?? client.id
assert.match(clientId, /^[a-f0-9-]{36}$/)
assert.ok(!client.client_secret)
sql(`insert into private.android_oauth_client (singleton,client_id) values (true,'${clientId}');`)
const childEnv = { ...process.env, GD_AUTH_PUBLIC_ORIGIN: portal, GD_AUTH_LOOPBACK: '1',
  GD_SUPABASE_URL: base, GD_SUPABASE_PUBLIC_KEY: publicKey,
  GD_ANDROID_CLIENT_ID: clientId, GD_ANDROID_REDIRECT_URI: callback }
const child = spawn(process.execPath, ['android-native/security-lab/portal/server.mjs'], {
  stdio: ['ignore', 'inherit', 'inherit'], env: childEnv,
})
try {
  let ready = false
  for (let i = 0; i < 40 && !ready; i += 1) {
    ready = await fetch(portal + '/escudo.png').then(r => r.ok, () => false)
    if (!ready) await wait(250)
  }
  assert.ok(ready, 'Abre el portal de autorización local')
  const verifier = nonce()
  const state = nonce()
  const challenge = createHash('sha256').update(verifier).digest('base64url')
  const link = new URL('/start', portal)
  link.search = new URLSearchParams({ redirect_uri: callback, state, code_challenge: challenge })
  const start = await fetch(link, { redirect: 'manual' })
  assert.equal(start.status, 303)
  const cookie = start.headers.get('set-cookie')?.split(';')[0]
  assert.ok(cookie)
  const consent = await fetch(portal + '/consent', { method: 'POST',
    headers: { cookie, origin: portal, 'Content-Type': 'application/json' },
    body: JSON.stringify(teacher.credentials),
  })
  assert.equal(consent.status, 200)
  const redirect = new URL((await consent.json()).redirect)
  assert.equal(`${redirect.protocol}//${redirect.host}${redirect.pathname}`, callback)
  assert.equal(redirect.searchParams.get('state'), state)
  const android = (await json('/auth/v1/oauth/token', {
    body: new URLSearchParams({ client_id: clientId, grant_type: 'authorization_code',
      redirect_uri: callback, code: redirect.searchParams.get('code'), code_verifier: verifier }),
  })).access_token
  assert.equal(claims(android).role, 'android_docente')
  await json('/rest/v1/rpc/identificar_sesion_android', { token: android, body: {} })
  const forbidden = await request('/rest/v1/rpc/roles_de_sesion', { token: android, body: {} })
  const data = await forbidden.json()
  assert.ok(!forbidden.ok || (Array.isArray(data) && data.every(row => row.role === 'docente')))
  console.log('OK: OAuth PKCE S256 del paquete institucional y alcance docente en PostgREST')

  const web = await login(teacher)
  const path = `/fotografias-perfil/${teacher.id}/avatar.jpg`
  const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgNDRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjL/wAARCAAwADADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDxyiiiv3E8wKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigD/9k=', 'base64')
  const write = token => request('/storage/v1/object' + path, {
    token, method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true', 'Cache-Control': 'max-age=0' }, body: jpeg,
  })
  assert.ok((await write(web)).ok, 'Storage permite al propietario web escribir')
  const read = token => request('/storage/v1/object/authenticated' + path + '?v=' + randomBytes(4).toString('hex'), { token })
  const first = await read(android)
  assert.ok(first.ok, 'Storage permite al propietario Android leer')
  assert.deepEqual(Buffer.from(await first.arrayBuffer()), jpeg)
  assert.ok((await write(android)).ok, 'Storage permite al propietario Android actualizar')
  assert.ok(!(await read(rectorToken)).ok, 'Storage deniega la fotografía a otra cuenta')
  assert.ok(!(await write(rectorToken)).ok, 'Storage deniega reemplazar la fotografía ajena')
  const removed = await request('/storage/v1/object/fotografias-perfil', {
    token: android, method: 'DELETE', body: { prefixes: [teacher.id + '/avatar.jpg'] },
  })
  assert.ok(removed.ok)
  assert.ok(!(await read(web)).ok, 'La foto ya no existe tras borrar desde Android')
  console.log('OK: Storage privado permite cambios propios web/Android y deniega acceso ajeno')

  const recovery = await request('/auth/v1/recover', { body: { email: rector.credentials.email } })
  assert.ok(recovery.ok, `Auth acepta la recuperación: HTTP ${recovery.status}`)
  let recoveryFound = false
  for (let i = 0; i < 24 && !recoveryFound; i += 1) {
    const mail = await fetch('http://127.0.0.1:54324/api/v1/search?query=to%3Acierre-rector%40example.test')
      .then(r => r.ok ? r.json() : null).catch(() => null)
    recoveryFound = (mail?.messages ?? []).some(m => /reset|recover|password/i.test(m.Subject ?? m.subject ?? ''))
    if (!recoveryFound) await wait(500)
  }
  assert.ok(recoveryFound, 'El correo de recuperación sintético llega al buzón local')
  console.log('OK: Auth entrega recuperación en el buzón sintético local')
} finally {
  if (child.exitCode === null && child.signalCode === null) {
    await new Promise(resolve => {
      child.once('exit', resolve)
      child.kill()
    })
  }
}
