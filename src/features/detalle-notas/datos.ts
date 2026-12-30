import { prefijoDetalleNotas } from '../../lib/rutas-compartidas'
import { supabase } from '../../lib/supabase'
import { type DestrezaAgregada } from '../../lib/cuaderno-desarrollo'
import { type Insumo } from '../../lib/cuaderno-insumos'
import { alumnosDeNomina, consultarNomina, cargarAsignaciones, type Asignacion } from '../boletines/datos'
import { gestionarNotasPublicas } from './enlaces-qa'

const tokenValido = (token: string) => /^[a-f0-9]{64}$/.test(token)
export const notasPublicasQa = import.meta.env.VITE_PREPRODUCCION === 'true'

export type InformeNotas = {
  estudiante: string
  curso: string
  paralelo: string
  periodo: string
  trimestre: string
  materia: string
  curso_id: string
  asignatura_id: string
  peso: number | null
  proyecto_consolidado?: number
  insumos: Insumo[] | DestrezaAgregada[]
  notas: Record<string, number | string>
  mejoras: Record<string, number>
  valoracion: string | null
}

type Seleccion = { p_matricula: string; p_trimestre: string; p_asignatura: string }
type Vista = { informe: InformeNotas; version: string; vence_en: string | null }
type Enlace = { token: string; vence_en: string }
type Compartido = { informe: InformeNotas; creado_en: string; vence_en: string }
type Grupo = Pick<Asignacion, 'curso_id' | 'paralelo_id'>
export async function cargarCatalogoNotas(periodo: string, signal: AbortSignal) {
  const { asignaciones, trimestres } = await cargarAsignaciones(periodo, false, signal, true)
  return { opciones: asignaciones, trimestres }
}

export async function cargarNominaNotas(periodo: string, grupo: Grupo, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await consultarNomina(supabase, periodo, grupo, signal)
  if (error) throw new Error('No se pudo consultar la nómina del grupo.')
  return alumnosDeNomina(data ?? [])
}

export async function cargarDetalleNotas(seleccion: Seleccion, signal: AbortSignal, consultarEnlace = false) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('gestionar_detalle_notas', { ...seleccion, p_accion: 'vista' }).abortSignal(signal)
  if (error || !data) throw new Error(error?.code === '42501'
    ? 'Ya no tienes acceso a esta materia y estudiante.' : 'No se pudo cargar el detalle de notas.')
  const vista = data as Vista
  if (notasPublicasQa && consultarEnlace) {
    const estado = await gestionarNotasPublicas({ ...seleccion, p_tipo: 'detalle' }, 'estado').catch(() => null)
    return { ...vista, vence_en: estado?.vence_en ?? null }
  }
  return vista
}

export async function generarEnlaceNotas(seleccion: Seleccion, version: string) {
  if (notasPublicasQa) {
    const enlace = await gestionarNotasPublicas({ ...seleccion, p_tipo: 'detalle' }, 'crear', [version])
    if (!enlace?.url) throw new Error('El servidor no confirmó el enlace.')
    return enlace
  }
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('gestionar_detalle_notas', {
    ...seleccion, p_accion: 'crear', p_version: version,
  })
  const enlace = data as Enlace | null
  if (error || !enlace || !tokenValido(enlace.token)) throw new Error(error?.code === '40001'
    ? 'Las notas cambiaron. Actualiza la vista previa antes de compartir.' : 'No se pudo generar el enlace.')
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)
  url.hash = prefijoDetalleNotas + enlace.token
  return { url: url.href, vence_en: enlace.vence_en }
}

export async function revocarEnlaceNotas(seleccion: Seleccion) {
  if (notasPublicasQa) {
    await gestionarNotasPublicas({ ...seleccion, p_tipo: 'detalle' }, 'revocar')
    return
  }
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { error } = await supabase.rpc('gestionar_detalle_notas', { ...seleccion, p_accion: 'revocar' })
  if (error) throw new Error('No se pudo desactivar el enlace.')
}

export async function leerDetalleNotas(token: string, signal: AbortSignal) {
  if (!tokenValido(token)) return null
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('leer_detalle_notas', { p_token: token }).abortSignal(signal)
  if (error) throw new Error('No se pudo consultar el enlace.')
  return data as Compartido | null
}
