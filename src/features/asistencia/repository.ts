import { supabase } from '../../lib/supabase'
import type { EstadoAsistencia, VigenciaAsistencia } from '../../lib/asistencia'

export type ContextoAsistencia = {
  p_periodo: string; p_curso: string; p_paralelo: string; p_asignatura: string; p_trimestre: string
}
export type MarcaAsistencia = { estado: EstadoAsistencia; observacion: string }
export type SesionAsistencia = {
  id: string; fecha: string; hora: number; tema: string; revision: number
  marcas_asistencia: (MarcaAsistencia & { matricula_id: string })[]
}
export type AlumnoAsistencia = {
  id: string; nombre: string; editable: boolean; vigencias: VigenciaAsistencia[]
}

export async function cargarNominaAsistencia(
  periodo: string, curso: string, paralelo: string, materia: string | null, signal: AbortSignal,
) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const alumnos: AlumnoAsistencia[] = []
  const limite = 500
  for (let desde = 0; ; desde += limite) {
    const { data, error } = await supabase.rpc('listar_nomina_asistencia', {
      p_periodo: periodo, p_curso: curso, p_paralelo: paralelo, p_asignatura: materia,
    }).order('nombre').order('id').range(desde, desde + limite - 1).abortSignal(signal)
      .overrideTypes<AlumnoAsistencia[], { merge: false }>()
    if (error || !Array.isArray(data)) throw new Error('No se pudo consultar la nómina de asistencia.')
    const pagina = data
    alumnos.push(...pagina)
    if (pagina.length < limite) return alumnos
  }
}

export type FechaHoraAsistencia = Pick<SesionAsistencia, 'fecha' | 'hora'>

export async function cargarMatrizAsistencia(
  contexto: ContextoAsistencia, signal: AbortSignal, fechaHora?: FechaHoraAsistencia,
) {
  const client = supabase
  if (!client) throw new Error('Conexión sin configurar')
  const { p_periodo: periodo, p_curso: curso, p_paralelo: paralelo, p_asignatura: materia, p_trimestre: trimestre } = contexto
  const cargarSesiones = async () => {
    const sesiones: SesionAsistencia[] = []
    const limite = 500
    for (let desde = 0; ; desde += limite) {
      const consulta = client.from('sesiones_asistencia')
        .select('id,fecha,hora,tema,revision,marcas_asistencia(matricula_id,estado,observacion)')
        .eq('periodo_id', periodo).eq('trimestre_id', trimestre).eq('curso_id', curso)
        .eq('paralelo_id', paralelo).eq('asignatura_id', materia)
      if (fechaHora) consulta.eq('fecha', fechaHora.fecha).eq('hora', fechaHora.hora)
      const { data, error } = await consulta.order('fecha').order('hora').order('id')
        .range(desde, desde + limite - 1).abortSignal(signal).overrideTypes<SesionAsistencia[], { merge: false }>()
      if (error) throw new Error('No se pudieron consultar las sesiones.')
      const pagina = data ?? []
      sesiones.push(...pagina)
      if (pagina.length < limite) return sesiones
    }
  }
  const [alumnos, sesiones] = await Promise.all([cargarNominaAsistencia(periodo, curso, paralelo, materia, signal), cargarSesiones()])
  return { alumnos, sesiones }
}

export function cambiarAsistencia(
  contexto: ContextoAsistencia, accion: 'crear' | 'marcar' | 'eliminar',
  sesion: Omit<SesionAsistencia, 'marcas_asistencia'>, marcas: Record<string, MarcaAsistencia>,
) {
  if (!supabase) throw new Error('Conexión sin configurar')
  return supabase.rpc('cambiar_asistencia', {
    ...contexto, p_id: sesion.id, p_accion: accion, p_revision: sesion.revision, p_fecha: sesion.fecha,
    p_hora: sesion.hora, p_tema: sesion.tema, p_marcas: marcas,
  })
}

export function prepararMesAsistencia(contexto: ContextoAsistencia, mes: string, fechas: string[], hora: number) {
  if (!supabase) throw new Error('Conexión sin configurar')
  return supabase.rpc('gestionar_mes_asistencia', {
    ...contexto, p_accion: 'generar', p_mes: mes, p_fechas: fechas, p_hora: hora,
  })
}

export function guardarAsistenciaHorario(
  bloque: string, fecha: string, accion: 'crear' | 'marcar',
  sesion: Omit<SesionAsistencia, 'marcas_asistencia'>, marcas: Record<string, MarcaAsistencia>,
) {
  if (!supabase) throw new Error('Conexión sin configurar')
  return supabase.rpc('guardar_asistencia_horario', {
    p_bloque: bloque, p_fecha: fecha, p_id: sesion.id, p_accion: accion,
    p_revision: sesion.revision, p_marcas: marcas,
  })
}
