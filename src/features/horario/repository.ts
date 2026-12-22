import { supabase } from '../../lib/supabase'
import type { ConfiguracionJornada, Jornada } from './jornadas'

function cliente() {
  if (!supabase) throw new Error('La conexión no está configurada.')
  return supabase
}

export async function listarJornadas(periodo: string) {
  const { data, error } = await cliente().from('jornadas_horario').select('*').eq('periodo_id', periodo)
    .order('desde', { ascending: false }).overrideTypes<Jornada[], { merge: false }>()
  if (error) throw error
  return data ?? []
}

export async function guardarJornada(input: {
  id: string | null; revision: number | null; periodo: string; serie: string | null
  nombre: string; desde: string; hasta: string | null; configuracion: ConfiguracionJornada
}) {
  const { data, error } = await cliente().rpc('guardar_jornada_horario', {
    p_id: input.id, p_revision: input.revision, p_periodo: input.periodo, p_serie: input.serie,
    p_nombre: input.nombre, p_desde: input.desde, p_hasta: input.hasta, p_configuracion: input.configuracion,
  })
  if (error) throw error
  return data as Jornada
}

export async function activarJornada(jornada: Jornada) {
  const { error } = await cliente().rpc('activar_jornada_horario', { p_id: jornada.id, p_revision: jornada.revision })
  if (error) throw error
}

export type BloqueDocente = {
  id: string; jornada_id: string; asignacion_id: string; dia: number; ordinal: number; desde: string; hasta: string
}
export type AsignacionHorario = {
  id_asignacion: string; docente_id: string; curso_id: string; paralelo_id: string; activo: boolean
  docente: { nombres: string; apellidos: string; activo: boolean }; curso: { nombre: string }
  paralelo: { nombre: string }; asignatura: { nombre: string }
}

export async function cargarPlanificacion(periodo: string, jornada: string) {
  const sup = cliente()
  const [bloques, asignaciones, excepciones] = await Promise.all([
    sup.from('horarios_docentes').select('id,jornada_id,asignacion_id,dia,ordinal,desde,hasta').eq('jornada_id', jornada)
      .order('dia').order('ordinal').order('desde').overrideTypes<BloqueDocente[], { merge: false }>(),
    sup.from('asignaciones_docente').select('id_asignacion,docente_id,curso_id,paralelo_id,activo,docente:docentes(nombres,apellidos,activo),curso:cursos(nombre),paralelo:paralelos(nombre),asignatura:asignaturas(nombre)')
      .eq('periodo_id', periodo).order('id_asignacion').overrideTypes<AsignacionHorario[], { merge: false }>(),
    sup.from('excepciones_horario').select('fecha,motivo,plan').eq('jornada_id', jornada).order('fecha'),
  ])
  if (bloques.error || asignaciones.error || excepciones.error) throw bloques.error ?? asignaciones.error ?? excepciones.error
  return { bloques: bloques.data ?? [], asignaciones: asignaciones.data ?? [], excepciones: excepciones.data ?? [] }
}

export async function preverActivacion(id: string) {
  const { data, error } = await cliente().rpc('prever_activacion_jornada', { p_id: id })
  if (error) throw error
  return data as { afectados: number; incompatibles: number; con_asistencia: number }
}

export async function ejecutarPlanificacion(
  accion: 'guardar_bloques_horario' | 'finalizar_bloque_horario' | 'configurar_excepcion_horario' | 'copiar_semana_horario',
  parametros: Record<string, unknown>,
) {
  const { data, error } = await cliente().rpc(accion, parametros)
  if (error) throw error
  return data
}

export type ClaseHorario = {
  bloque_id: string; fecha: string; ordinal: number; inicio: number; fin: number; motivo: string | null
  suspendida: boolean; habilitada: boolean; curso_id: string; curso_nombre: string; paralelo_id: string; paralelo_nombre: string
  asignatura_id: string; asignatura_nombre: string; docente_nombre: string
  trimestre_id: string | null; trimestre_nombre: string | null
  trimestre_inicio: string | null; trimestre_fin: string | null
  sesion_id: string | null; estado_asistencia: 'sin_sesion' | 'sesion_creada' | 'con_marcas'
  pausas: { tipo: string; nombre: string; inicio: number; fin: number }[]
}

export async function consultarHorario(periodo: string, desde: string, hasta: string, signal: AbortSignal, docente?: string) {
  const clases: ClaseHorario[] = []
  const limite = 500
  for (let pagina = 0; ; pagina += limite) {
    const contexto = { p_periodo: periodo, p_desde: desde, p_hasta: hasta }
    const { data, error } = await (docente
      ? cliente().rpc('consultar_horario_docente', { ...contexto, p_docente: docente })
      : cliente().rpc('consultar_horario', contexto)).range(pagina, pagina + limite - 1).abortSignal(signal)
    if (error || !Array.isArray(data)) throw error ?? new Error('Respuesta de horario inválida.')
    clases.push(...data as ClaseHorario[])
    if (data.length < limite) return clases
  }
}
