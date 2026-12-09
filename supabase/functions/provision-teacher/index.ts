import { createClient } from 'npm:@supabase/supabase-js@2.89.0'

const appUrl = 'https://pablojuk.github.io/gestion_docente/?auth=reset-password'
const headers = {
  'Access-Control-Allow-Origin': new URL(appUrl).origin,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  'Content-Type': 'application/json; charset=utf-8',
}
const reply = (status: number, body: Record<string, unknown>) => new Response(JSON.stringify(body), { status, headers })
const validUuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i

Deno.serve(async (request: Request) => {
  const origin = request.headers.get('Origin')
  if (origin && origin !== headers['Access-Control-Allow-Origin']) {
    return reply(403, { error: 'Origen no autorizado.' })
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  if (request.method !== 'POST') return reply(405, { error: 'Método no permitido.' })
  const token = request.headers.get('Authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if (!token) return reply(401, { error: 'Ingresa nuevamente para continuar.' })

  const url = Deno.env.get('SUPABASE_URL')
  const publicKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !publicKey || !serviceKey) return reply(503, { error: 'El servicio de cuentas no está disponible.' })

  try {
    const options = { auth: { autoRefreshToken: false, persistSession: false } }
    const caller = createClient(url, publicKey, options)
    const [{ data: identity, error: identityError }, { data: claims, error: claimsError }] = await Promise.all([
      caller.auth.getUser(token),
      caller.auth.getClaims(token),
    ])
    const sessionId = claims?.claims.session_id
    if (identityError || claimsError || !identity.user || typeof sessionId !== 'string' || !validUuid.test(sessionId)) {
      return reply(401, { error: 'Ingresa nuevamente para continuar.' })
    }

    const body = await request.json().catch(() => null)
    const teacher = typeof body?.docente === 'string' ? body.docente.trim() : ''
    const email = typeof body?.correo === 'string' ? body.correo.trim().toLowerCase() : ''
    if (!teacher || teacher.length > 100 || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return reply(400, { error: 'Selecciona un docente e ingresa un correo válido.' })
    }

    const admin = createClient(url, serviceKey, options)
    const args = { p_actor: identity.user.id, p_sesion: sessionId, p_docente: teacher, p_correo: email }
    const { data: before, error: beforeError } = await admin.rpc('habilitar_acceso_docente', { ...args, p_confirmar: false })
    if (beforeError) throw beforeError

    if (before?.crear) {
      const { error } = await admin.auth.admin.createUser({
        email,
        email_confirm: true,
        app_metadata: { ueeh_docente_alta: teacher },
      })
      // Otro reintento puede haber creado ya la misma cuenta.
      if (error && !['email_exists', 'user_already_exists'].includes(error.code ?? '')) {
        return reply(502, { error: 'No se pudo crear la cuenta. Revisa el correo e inténtalo nuevamente.' })
      }
    }

    const { data: linked, error: linkError } = await admin.rpc('habilitar_acceso_docente', { ...args, p_confirmar: true })
    if (linkError) throw linkError
    if (linked?.habilitada !== true) return reply(502, { error: 'No se pudo confirmar la cuenta docente.' })
    if (!linked.primer_ingreso) return reply(200, { estado: 'existente', correo: email })

    const { data: setup, error: setupError } = await admin.auth.admin.generateLink({
      type: 'recovery', email, options: { redirectTo: appUrl },
    })
    if (setupError || !setup.properties?.action_link) return reply(200, { estado: 'sin_enlace', correo: email })
    return reply(200, { estado: 'enlace', correo: email, enlace: setup.properties.action_link })
  } catch (error) {
    const db = error as { code?: string; message?: string } | null
    if (db?.code === '42501') return reply(403, { error: 'Solo Rectorado puede habilitar cuentas docentes.' })
    if (db?.code === 'P0001') return reply(409, { error: db.message ?? 'Revisa el correo y el estado de la ficha.' })
    if (db?.code === '23505') return reply(409, { error: 'La cuenta ya se vinculó. Actualiza el directorio.' })
    return reply(500, { error: 'No se pudo completar el alta. Puedes volver a intentarlo.' })
  }
})
