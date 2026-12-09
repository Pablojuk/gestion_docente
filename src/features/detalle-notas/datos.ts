import { prefijoDetalleNotas } from '../../lib/rutas-compartidas'
import { supabase } from '../../lib/supabase'
import { perfilDeDesarrollo, type DestrezaAgregada } from '../../lib/cuaderno-desarrollo'
import { CIVICA, COMPORTAMIENTO } from '../../lib/cuaderno-elemental'
import { perfilDelCuaderno, type Insumo } from '../../lib/cuaderno-insumos'
import { alumnosDeNomina, consultarNomina, cargarAsignaciones, type Asignacion } from '../boletines/datos'

const tokenValido = (token: string) => /^[a-f0-9]{64}$/.test(token)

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
type Opcion = Grupo & Pick<Asignacion, 'asignatura_id' | 'curso' | 'paralelo' | 'asignatura'>

const soportada = (a: Opcion) => perfilDelCuaderno(a.curso_id, a.asignatura_id) || perfilDeDesarrollo(a.curso_id, a.asignatura_id)
const identidad = (a: Opcion) => [a.curso_id, a.paralelo_id, a.asignatura_id].join('/')

export async function cargarCatalogoNotas(periodo: string, canManage: boolean, signal: AbortSignal) {
  const catalogo = await cargarAsignaciones(periodo, canManage, signal)
  const opciones = new Map<string, Opcion>(catalogo.asignaciones.map(a => [identidad(a), a]))
  for (const p of catalogo.plantillas) {
    const a = {
      curso_id: p.curso_id, paralelo_id: p.paralelo_id, asignatura_id: p.asignatura_id,
      curso: { nombre: p.curso_nombre }, paralelo: { nombre: p.paralelo_nombre }, asignatura: { nombre: p.asignatura_nombre },
    }
    opciones.set(identidad(a), a)
    if (a.asignatura_id === CIVICA) {
      const comportamiento = { ...a, asignatura_id: COMPORTAMIENTO, asignatura: { nombre: 'Comportamiento' } }
      opciones.set(identidad(comportamiento), comportamiento)
    }
  }
  return { opciones: [...opciones.values()].filter(soportada), trimestres: catalogo.trimestres }
}

export async function cargarNominaNotas(periodo: string, grupo: Grupo, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await consultarNomina(supabase, periodo, grupo, signal)
  if (error) throw new Error('No se pudo consultar la nómina del grupo.')
  return alumnosDeNomina(data ?? [])
}

export async function cargarDetalleNotas(seleccion: Seleccion, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('gestionar_detalle_notas', { ...seleccion, p_accion: 'vista' }).abortSignal(signal)
  if (error || !data) throw new Error(error?.code === '42501'
    ? 'Ya no tienes acceso a esta materia y estudiante.' : 'No se pudo cargar el detalle de notas.')
  return data as Vista
}

export async function generarEnlaceNotas(seleccion: Seleccion, version: string) {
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
