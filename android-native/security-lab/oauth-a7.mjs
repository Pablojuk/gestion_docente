// Ejecutar exclusivamente contra el Supabase desechable de A7.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'

const { A7_SERVICE_KEY: serviceKey, A7_PUBLIC_KEY: publicKey, A7_OAUTH_CLIENT: client } = process.env
const base = 'http://127.0.0.1:54321'
const portal = 'http://127.0.0.1:4191'
const callback = 'ec.edu.ueeh.gestiondocente.pruebas://auth/callback'
const tutor = { teacher: 'costa-qa-doc', email: 'android-tutor-a7@example.test', dual: true }
const subject = { teacher: 'costa-qa-otro', email: 'android-asignatura-a7@example.test' }
assert.ok(serviceKey && publicKey)
assert.match(client, /^[0-9a-f-]{36}$/)
const nonce = () => randomBytes(32).toString('base64url')

async function api(path, { body, token, method, statuses = [200] } = {}) {
  const headers = { apikey: token === serviceKey ? serviceKey : publicKey }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = body instanceof URLSearchParams
    ? 'application/x-www-form-urlencoded' : 'application/json'
  const response = await fetch(base + path, {
    headers,
    method: method ?? (body ? 'POST' : 'GET'),
    body: body instanceof URLSearchParams ? body : body && JSON.stringify(body),
    redirect: 'manual',
    signal: AbortSignal.timeout(15_000),
  })
  assert.ok(statuses.includes(response.status), `${path.split('?')[0]} respondió ${response.status}`)
  if (response.status !== 204) return response.json()
}

const rpc = (name, token, body = {}, statuses) => api('/rest/v1/rpc/' + name, { token, body, statuses })
const signIn = ({ email, password }) => api('/auth/v1/token?grant_type=password', { body: { email, password } })
const token = (body, statuses = [200, 201]) => api('/auth/v1/oauth/token', { body: new URLSearchParams(body), statuses })
const roles = async access => (await rpc('roles_de_sesion', access)).map(row => row.role).sort()

async function authorize({ email, password }) {
  const verifier = nonce()
  const state = nonce()
  const query = new URLSearchParams({ redirect_uri: callback, state,
    code_challenge: createHash('sha256').update(verifier).digest('base64url') })
  const begin = await fetch(`${portal}/start?${query}`, { redirect: 'manual', signal: AbortSignal.timeout(15_000) })
  assert.equal(begin.status, 303)
  assert.equal(begin.headers.get('location'), '/consent')
  const cookie = begin.headers.get('set-cookie')?.split(';')[0]
  assert.ok(cookie)
  const consent = await fetch(`${portal}/consent`, {
    method: 'POST', headers: { cookie, origin: portal, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }), signal: AbortSignal.timeout(15_000),
  })
  assert.equal(consent.status, 200, 'El portal confirma el consentimiento')
  const redirect = new URL((await consent.json()).redirect)
  assert.equal(`${redirect.protocol}//${redirect.host}${redirect.pathname}`, callback)
  assert.equal(redirect.searchParams.get('state'), state)
  return { client_id: client, redirect_uri: callback, code: redirect.searchParams.get('code'),
    code_verifier: verifier, grant_type: 'authorization_code' }
}

for (const person of [tutor, subject]) {
  person.password = nonce()
  const created = await api('/auth/v1/admin/users', {
    token: serviceKey, statuses: [200, 201],
    body: { email: person.email, password: person.password, email_confirm: true },
  })
  assert.match(created.id, /^[0-9a-f-]{36}$/)
  const admin = person.dual ? `,('${created.id}','admin_institucional')` : ''
  execFileSync('docker', ['exec', '-i', 'supabase_db_gd-android-a7', 'psql', '-X', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres'], {
    input: `insert into private.user_roles(user_id,role) values ('${created.id}','docente')${admin};
      update public.docentes set user_id='${created.id}', correo_contacto='${person.email}'
      where id_docente='${person.teacher}';`,
  })
}
const child = spawn(process.execPath, ['android-native/security-lab/portal/worker-loopback-adapter.mjs'], {
  stdio: 'inherit', env: { ...process.env, GD_AUTH_PUBLIC_ORIGIN: portal, GD_AUTH_LOOPBACK: '1',
    GD_SUPABASE_URL: base, GD_SUPABASE_PUBLIC_KEY: publicKey, GD_ANDROID_CLIENT_ID: client,
    GD_ANDROID_REDIRECT_URI: callback },
})
try {
  let ready = false
  for (let attempt = 0; attempt < 25 && !ready; attempt += 1) {
    ready = await fetch(`${portal}/escudo.png`).then(result => result.ok).catch(() => false)
    if (!ready) await wait(200)
  }
  assert.ok(ready, 'Inicia el portal de consentimiento en loopback')
  const web = (await signIn(tutor)).access_token
  assert.deepEqual(await roles(web), ['admin_institucional', 'docente'])
  const grant = await authorize(tutor)
  const androidTutor = await token(grant)
  const androidSubject = await token(await authorize(subject))
  assert.deepEqual(await roles(androidTutor.access_token), ['docente'])
  assert.deepEqual(await roles(androidSubject.access_token), ['docente'])
  assert.equal((await rpc('identificar_sesion_android', androidTutor.access_token)).teacher_id, 'costa-qa-doc')
  assert.equal((await rpc('identificar_sesion_android', androidSubject.access_token)).teacher_id, 'costa-qa-otro')
  const group = { p_periodo: 'costa-qa', p_curso: 'CUR-001', p_paralelo: 'costa-qa-a' }
  assert.ok((await rpc('nomina_informes', androidTutor.access_token, group)).length > 0)
  await rpc('nomina_informes', androidSubject.access_token, group, [403])
  console.log('OK OAuth real: tutor, docente de asignatura, cuenta dual y alcance web separado')

  const refreshed = await token({ client_id: client, grant_type: 'refresh_token', refresh_token: androidTutor.refresh_token })
  assert.deepEqual(await roles(refreshed.access_token), ['docente'])
  await rpc('revocar_sesion_android', refreshed.access_token, {}, [200, 204])
  await rpc('identificar_sesion_android', refreshed.access_token, {}, [403])
  assert.deepEqual(await roles(web), ['admin_institucional', 'docente'])
  console.log('OK renovación, cierre Android y persistencia de la sesión web')

  const recovery = await api('/auth/v1/admin/generate_link', {
    token: serviceKey, body: { type: 'recovery', email: subject.email },
  })
  const recovered = await api('/auth/v1/verify', { body: { token_hash: recovery.hashed_token, type: 'recovery' } })
  subject.password = nonce()
  await api('/auth/v1/user', { method: 'PUT', token: recovered.access_token, body: { password: subject.password } })
  assert.deepEqual(await roles((await signIn(subject)).access_token), ['docente'])
  console.log('OK recuperación de contraseña de Auth y reingreso web con el hook activo')
} finally {
  child.kill()
}
