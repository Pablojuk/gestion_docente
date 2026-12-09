import { aplicabilidadAsistencia, fechaLocal, cuentaPresentePorDefecto, rangoTrimestre, type EstadoAsistencia, type FechasLectivas, type VigenciaAsistencia } from '../../lib/asistencia'
import { supabase } from '../../lib/supabase'

type Trimestre = FechasLectivas & { id_trimestre: string; numero: number }
type Sesion = {
  trimestre_id: string
  fecha: string
  marcas_asistencia: { matricula_id: string; estado: EstadoAsistencia }[]
}

export async function cargarSesionesAsistencia(
  periodoId: string, grupo: { curso_id: string; paralelo_id: string }, trimestres: Trimestre[],
  signal: AbortSignal, asignatura?: string,
) {
  if (!supabase) throw new Error('Conexión sin configurar')
  if (!trimestres.length) return []
  const sesiones: Sesion[] = []
  const limite = 500
  for (let desde = 0; ; desde += limite) {
    let consulta = supabase.from('sesiones_asistencia').select('trimestre_id,fecha,marcas_asistencia(matricula_id,estado)')
      .eq('periodo_id', periodoId).eq('curso_id', grupo.curso_id).eq('paralelo_id', grupo.paralelo_id)
      .in('trimestre_id', trimestres.map(t => t.id_trimestre))
    if (asignatura) consulta = consulta.eq('asignatura_id', asignatura)
    const { data, error } = await consulta.order('fecha').order('id').range(desde, desde + limite - 1)
      .abortSignal(signal).overrideTypes<Sesion[], { merge: false }>()
    if (error) throw new Error('No se pudo cargar la asistencia guardada.')
    const pagina = data ?? []
    sesiones.push(...pagina)
    if (pagina.length < limite) return sesiones
  }
}

export function sesionesDentroDelCalendario(sesiones: Sesion[], periodo: FechasLectivas, trimestres: Trimestre[]) {
  const rangos = new Map(trimestres.map(t => [t.id_trimestre, rangoTrimestre(periodo, t)]))
  return sesiones.filter(s => {
    if (!rangos.has(s.trimestre_id)) return false
    const rango = rangos.get(s.trimestre_id)
    return !rango || (s.fecha >= rango.inicio && s.fecha <= rango.fin)
  })
}

const prioridad: Record<EstadoAsistencia, number> = { P: 4, AT: 3, FI: 2, FJ: 1 }

export function diasDeAsistencia(sesiones: Sesion[]) {
  const dias = new Map<string, Map<string, Map<string, EstadoAsistencia>>>()
  for (const sesion of sesiones) {
    const trimestre = dias.get(sesion.trimestre_id) ?? new Map<string, Map<string, EstadoAsistencia>>()
    const estados = trimestre.get(sesion.fecha) ?? new Map<string, EstadoAsistencia>()
    for (const marca of sesion.marcas_asistencia) {
      const anterior = estados.get(marca.matricula_id)
      if (!anterior || prioridad[marca.estado] > prioridad[anterior]) estados.set(marca.matricula_id, marca.estado)
    }
    trimestre.set(sesion.fecha, estados)
    dias.set(sesion.trimestre_id, trimestre)
  }
  return dias
}

export type TotalesAsistencia = { registro: number; justificacion: number; injustificado: number; total: number }
const sinRegistros = (): TotalesAsistencia => ({ registro: 0, justificacion: 0, injustificado: 0, total: 0 })

export function asistenciaDelEstudiante(
  dias: ReturnType<typeof diasDeAsistencia>, trimestres: Trimestre[], matricula: string,
  vigencias: readonly VigenciaAsistencia[], hoy = fechaLocal(),
) {
  const resumen: Record<string, TotalesAsistencia> = {}
  const anual = sinRegistros()
  for (const trimestre of trimestres) {
    const totales = sinRegistros()
    for (const [fecha, estados] of dias.get(trimestre.id_trimestre) ?? []) {
      const aplicabilidad = aplicabilidadAsistencia(vigencias, fecha)
      if (aplicabilidad === 'fuera') continue
      const estado = estados.get(matricula) ?? (aplicabilidad === 'vigente' && cuentaPresentePorDefecto(fecha, hoy) ? 'P' : null)
      if (!estado) continue
      totales.registro++
      if (estado === 'FJ') totales.justificacion++
      else if (estado === 'FI') totales.injustificado++
      else totales.total++
    }
    if (!totales.registro) continue
    resumen['T' + trimestre.numero] = totales
    for (const campo of ['registro', 'justificacion', 'injustificado', 'total'] as const) anual[campo] += totales[campo]
  }
  if (anual.registro) resumen.ANUAL = anual
  return resumen
}
