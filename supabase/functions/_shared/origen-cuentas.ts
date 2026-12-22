const origenProduccion = 'https://pablojuk.github.io'
const qaAnterior = 'https://gestion-docente-qa.pinkredwood32.chatgpt.site'
const qaActual = 'https://gestion-docente-qa-costa.alerthoop128.chatgpt.site'
const proyectoQa = 'https://fkogpzvwmvgaidgbwgwq.supabase.co'

export function origenCuentas(solicitud: Request) {
  const urlSupabase = Deno.env.get('SUPABASE_URL')?.replace(/\/$/, '')
  const esQa = urlSupabase === proyectoQa
  const origenes = [Deno.env.get('APP_ORIGIN') ?? (esQa ? qaAnterior : origenProduccion)]
  if (esQa) origenes.push(qaAnterior, qaActual)
  const origen = solicitud.headers.get('Origin')
  const autorizado = !origen || origenes.includes(origen)
  const headers = {
    ...(autorizado && { 'Access-Control-Allow-Origin': origen ?? origenes[0] }),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
    Vary: 'Origin',
  }
  // Conserva el callback de Auth registrado para cada entorno. El origen de una solicitud nunca define el destino.
  const recuperacion = Deno.env.get('APP_RECOVERY_URL') ?? (esQa
    ? qaAnterior + '/documentos/?auth=reset-password'
    : origenProduccion + '/gestion_docente/?auth=reset-password')
  return { autorizado, headers, recuperacion }
}
