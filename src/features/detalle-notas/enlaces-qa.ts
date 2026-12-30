import { supabase } from '../../lib/supabase'
import { prefijoNotasPublicas } from '../../lib/rutas-compartidas'
import type { InformeNotas } from './datos'

export type ContextoNotasPublicas = {
  p_matricula: string
  p_asignatura: string
  p_trimestre: string | null
  p_tipo: 'detalle' | 'reporte'
}

type RespuestaPublica = {
  estado: 'vigente'
  tipo: ContextoNotasPublicas['p_tipo']
  documento: { informes: InformeNotas[]; anual: boolean }
  creado_en: string
  vence_en: string
}

const esToken = (valor: unknown): valor is string => typeof valor === 'string' && /^[0-9a-f]{64}$/.test(valor)
const mensajes = {
  invalido: 'El enlace no es válido.',
  revocado: 'El docente revocó el enlace o la matrícula cambió.',
  vencido: 'El enlace venció. Solicita uno nuevo al docente.',
  limitado: 'Se alcanzó el límite de consultas. Intenta nuevamente en un minuto.',
}

export async function gestionarNotasPublicas(
  contexto: ContextoNotasPublicas, accion: 'estado' | 'crear' | 'revocar', revisiones?: string[],
) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('gestionar_enlace_notas_qa', {
    ...contexto, p_accion: accion, p_revisiones: revisiones ?? null,
  })
  if (error) throw new Error(error.code === 'PT409' || error.code === 'PT412' ? error.message
    : error.code === '42501' ? 'Tu cuenta no puede compartir las notas de esta asignatura y estudiante.'
      : 'No se pudo realizar la operación del enlace.')
  if (accion === 'revocar' || !data) return null
  if (!Number.isFinite(Date.parse(data.vence_en))) throw new Error('No se pudo confirmar la vigencia del enlace.')
  if (accion === 'estado') return { url: '', vence_en: data.vence_en as string }
  if (!esToken(data.token)) throw new Error('El servidor no confirmó el enlace.')
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)
  url.hash = prefijoNotasPublicas + data.token
  return { url: url.href, vence_en: data.vence_en as string }
}

export async function leerNotasPublicas(token: string, signal: AbortSignal): Promise<RespuestaPublica> {
  if (!esToken(token)) throw new Error(mensajes.invalido)
  const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const respuesta = await fetch(new URL('/rest/v1/rpc/leer_enlace_notas_qa', import.meta.env.VITE_SUPABASE_URL), {
    method: 'POST',
    headers: { apikey: clave, 'Content-Type': 'application/json',
      ...(clave.startsWith('eyJ') ? { Authorization: `Bearer ${clave}` } : {}) },
    body: JSON.stringify({ p_token: token }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  })
  if (!respuesta.ok) throw new Error('No se pudo comprobar el enlace. Intenta nuevamente.')
  const datos = await respuesta.json() as RespuestaPublica | { estado: keyof typeof mensajes }
  if (datos.estado !== 'vigente') throw new Error(mensajes[datos.estado] ?? mensajes.invalido)
  if (!['detalle', 'reporte'].includes(datos.tipo) || !Array.isArray(datos.documento?.informes)
    || datos.documento.informes.length !== (datos.tipo === 'reporte' && datos.documento.anual ? 3 : 1)
    || !Number.isFinite(Date.parse(datos.vence_en))) throw new Error(mensajes.invalido)
  return datos
}
