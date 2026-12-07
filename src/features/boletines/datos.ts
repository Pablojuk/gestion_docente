import { supabase } from '../../lib/supabase'
import { COMPORTAMIENTO, CIVICA, NOMBRE_CIVICA, cursosElementales, cursosMedia, cursosSuperior } from '../../lib/cuaderno-elemental'
import { perfilDelCuaderno, type Hoja, type Perfil } from '../../lib/cuaderno-insumos'

export type Periodo = {
  id_periodo: string
  anio_inicio: number
  anio_fin: number
  estado: string
  porcentaje_proyecto: number | null
  fecha_inicio: string | null
  fecha_fin: string | null
}
export type Trimestre = { id_trimestre: string; numero: number; nombre: string; fecha_inicio: string | null; fecha_fin: string | null }
export type Institucion = { nombre: string; codigo_amie: string | null; rector?: string | null }
export type Asignacion = {
  docente_id: string
  curso_id: string
  paralelo_id: string
  asignatura_id: string
  curso: { nombre: string }
  paralelo: { nombre: string }
  asignatura: { nombre: string }
  docente: { nombres: string; apellidos: string }
}
export type Alumno = { nombre: string; id: string }
export type Cierre = {
  estado: 'borrador' | 'supletorios' | 'cerrado'
  filas: Array<{
    id: string; nombre: string; t1: number | null; t2: number | null; t3: number | null
    promedio: number | null; supletorio: number | 'NR' | null; definitiva: number | null
  }>
}
type AlumnoDB = { nombres: string; apellidos: string; matriculas: { id_matricula: string }[] }
type Cuaderno = Pick<Hoja, 'insumos' | 'notas' | 'mejoras'> & { trimestre_id: string }
type Valoracion = { trimestre_id: string; matricula_id: string; valoracion: string | null }
export type EstadoAsistencia = 'P' | 'AT' | 'FI' | 'FJ'
type Sesion = { trimestre_id: string; marcas_asistencia: { matricula_id: string; estado: EstadoAsistencia }[] }
export type DatosReporte = {
  alumnos: Alumno[]
  cuadernos: Cuaderno[]
  valoraciones: Valoracion[]
  sesiones: Sesion[]
  cierre: Cierre | null
}
export type TipoReporte = 'notas' | 'asistencia'
export const nombreDocente = (a: Asignacion) => `${a.docente.apellidos}, ${a.docente.nombres}`
export const nombreMateria = (a: Asignacion) => a.asignatura_id === CIVICA ? NOMBRE_CIVICA : a.asignatura.nombre
export const nombrePeriodo = (p: Periodo) => `${p.anio_inicio}–${p.anio_fin}`
export const nivelCurso = (curso: string) => cursosElementales.has(curso) ? 'EGB Elemental'
  : cursosMedia.has(curso) ? 'EGB Media' : cursosSuperior.has(curso) ? 'EGB Superior' : 'Bachillerato'

export async function cargarPeriodos(institucion: Institucion, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const [periodos, ficha] = await Promise.all([
    supabase.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,porcentaje_proyecto,fecha_inicio,fecha_fin')
      .order('anio_inicio', { ascending: false }).abortSignal(signal).overrideTypes<Periodo[], { merge: false }>(),
    supabase.from('institucion').select('rector').eq('singleton', true).abortSignal(signal).maybeSingle(),
  ])
  if (periodos.error || ficha.error) throw new Error('No se pudieron cargar los períodos lectivos y la información institucional.')
  return { periodos: periodos.data ?? [], institucion: { ...institucion, rector: ficha.data?.rector } }
}

export async function cargarAsignaciones(periodo: string, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const [asignaciones, trimestres] = await Promise.all([
    supabase.from('asignaciones_docente').select(
      'docente_id,curso_id,paralelo_id,asignatura_id,curso:cursos!inner(nombre),paralelo:paralelos!inner(nombre),' +
      'asignatura:asignaturas!inner(nombre),docente:docentes!inner(nombres,apellidos,activo)',
    ).eq('periodo_id', periodo).eq('activo', true).eq('docente.activo', true)
      .abortSignal(signal).overrideTypes<Asignacion[], { merge: false }>(),
    supabase.from('trimestres').select('id_trimestre,numero,nombre,fecha_inicio,fecha_fin')
      .eq('periodo_id', periodo).in('numero', [1, 2, 3]).order('numero')
      .abortSignal(signal).overrideTypes<Trimestre[], { merge: false }>(),
  ])
  if (asignaciones.error || trimestres.error) throw new Error('No se pudieron cargar el distributivo y los trimestres.')
  const disponibles = (asignaciones.data ?? []).filter(a => perfilDelCuaderno(a.curso_id, a.asignatura_id))
  for (const a of [...disponibles]) {
    if (a.asignatura_id !== CIVICA || disponibles.some(b => b.asignatura_id === COMPORTAMIENTO
      && b.docente_id === a.docente_id && b.curso_id === a.curso_id && b.paralelo_id === a.paralelo_id)) continue
    disponibles.push({ ...a, asignatura_id: COMPORTAMIENTO, asignatura: { nombre: 'Comportamiento' } })
  }
  return { asignaciones: disponibles, trimestres: trimestres.data ?? [] }
}

export async function cargarReporte(
  periodo: string, a: Asignacion, tipo: TipoReporte, anual: boolean, trimestres: Trimestre[], signal: AbortSignal,
): Promise<DatosReporte> {
  if (!supabase) throw new Error('Conexión sin configurar')
  const ids = trimestres.map(t => t.id_trimestre)
  const materia = a.asignatura_id === COMPORTAMIENTO ? CIVICA : a.asignatura_id
  const perfil = perfilDelCuaderno(a.curso_id, a.asignatura_id) as Perfil
  const roster = supabase.from('estudiantes').select('apellidos,nombres,matriculas!inner(id_matricula)')
    .eq('activo', true).eq('matriculas.estado', 'activa').eq('matriculas.periodo_id', periodo)
    .eq('matriculas.curso_id', a.curso_id).eq('matriculas.paralelo_id', a.paralelo_id)
    .order('apellidos').order('nombres').order('id_estudiante').abortSignal(signal)
    .overrideTypes<AlumnoDB[], { merge: false }>()
  const libros = tipo === 'notas' ? supabase.from('cuadernos_por_insumos').select('trimestre_id,insumos,notas,mejoras')
    .eq('periodo_id', periodo).eq('curso_id', a.curso_id).eq('paralelo_id', a.paralelo_id)
    .eq('asignatura_id', materia).in('trimestre_id', ids).abortSignal(signal)
    .overrideTypes<Cuaderno[], { merge: false }>() : null
  const sesiones = tipo === 'asistencia' ? supabase.from('sesiones_asistencia').select('trimestre_id,marcas_asistencia(matricula_id,estado)')
    .eq('periodo_id', periodo).eq('curso_id', a.curso_id).eq('paralelo_id', a.paralelo_id)
    .eq('asignatura_id', a.asignatura_id).in('trimestre_id', ids).abortSignal(signal)
    .overrideTypes<Sesion[], { merge: false }>() : null
  const cierre = tipo === 'notas' && anual && perfil === 'numerico' && /^ASIG-(00[1-9]|01[0-3]|EPC)$/.test(materia)
    ? supabase.rpc('gestionar_cierre_anual', {
      p_periodo: periodo, p_curso: a.curso_id, p_paralelo: a.paralelo_id, p_asignatura: materia, p_accion: 'consultar',
    }).abortSignal(signal) : null
  const [nomina, hojas, asistencia, resultado] = await Promise.all([roster, libros, sesiones, cierre])
  if (nomina.error || hojas?.error || asistencia?.error || resultado?.error) {
    throw new Error('No se pudieron consultar los registros del reporte.')
  }

  let valoraciones: Valoracion[] = []
  if (tipo === 'notas' && perfil === 'elemental') {
    const { data: cuaderno, error } = await supabase.from('cuadernos_cualitativos').select('id_cuaderno')
      .eq('periodo_id', periodo).eq('curso_id', a.curso_id).eq('paralelo_id', a.paralelo_id)
      .eq('asignatura_id', materia).abortSignal(signal).maybeSingle()
    if (error) throw new Error('No se pudo consultar el cuaderno de valoraciones directas.')
    if (cuaderno && nomina.data?.length) {
      const seleccion = await supabase.from('calificaciones_cualitativas').select('trimestre_id,matricula_id,valoracion')
        .eq('cuaderno_id', cuaderno.id_cuaderno).in('trimestre_id', ids)
        .in('matricula_id', nomina.data.flatMap(a => a.matriculas.map(m => m.id_matricula))).abortSignal(signal)
        .overrideTypes<Valoracion[], { merge: false }>()
      if (seleccion.error) throw new Error('No se pudieron consultar las valoraciones directas.')
      valoraciones = seleccion.data ?? []
    }
  }
  return {
    alumnos: (nomina.data ?? []).flatMap(a => a.matriculas.map(m => ({ id: m.id_matricula, nombre: `${a.apellidos}, ${a.nombres}` }))),
    cuadernos: hojas?.data ?? [], sesiones: asistencia?.data ?? [], cierre: (resultado?.data as Cierre | undefined) ?? null, valoraciones,
  }
}
