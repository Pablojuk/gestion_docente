import { cargarProyectoInterdisciplinar, type ProyectoInterdisciplinar } from '../../lib/proyecto-interdisciplinar'
import { firmaDocente } from '../documentos/firmas'
import { cargarSesionesAsistencia } from '../documentos/asistencia'
import { cargarNominaAsistencia } from '../asistencia/repository'
import type { ObservacionesParciales } from '../../lib/comportamiento'
import type { VigenciaAsistencia } from '../../lib/asistencia'
import { perfilDeDesarrollo, type HojaDesarrollo } from '../../lib/cuaderno-desarrollo'
import { supabase } from '../../lib/supabase'
import { COMPORTAMIENTO, CIVICA, NOMBRE_CIVICA, cursosElementales, cursosMedia, cursosSuperior } from '../../lib/cuaderno-elemental'
import { perfilDelCuaderno, usaProyectoInterdisciplinar, type Hoja, type Perfil } from '../../lib/cuaderno-insumos'

export type Periodo = {
  id_periodo: string
  anio_inicio: number
  anio_fin: number
  estado: string
  modelo_evaluacion?: string
  porcentaje_proyecto: number | null
  fecha_inicio: string | null
  fecha_fin: string | null
}
export type Trimestre = { id_trimestre: string; numero: number; nombre: string; fecha_inicio: string | null; fecha_fin: string | null }
export type Institucion = { nombre: string; codigo_amie: string | null; rector?: string | null; jornada?: string | null }
export type Asignacion = {
  docente_id: string
  solo_tutoria?: boolean
  curso_id: string
  paralelo_id: string
  asignatura_id: string
  curso: { nombre: string }
  paralelo: { nombre: string }
  asignatura: { nombre: string }
  docente: { nombres: string; apellidos: string; titulo?: string | null }
}
type Tutoria = Pick<Asignacion, 'docente_id' | 'curso_id' | 'paralelo_id' | 'curso' | 'paralelo' | 'docente'>
export type Alumno = { nombre: string; id: string; identificacion?: string | null; vigencias?: VigenciaAsistencia[] }
export type Cierre = {
  estado: 'borrador' | 'supletorios' | 'cerrado'
  filas: Array<{
    id: string; nombre: string; t1: number | null; t2: number | null; t3: number | null
    promedio: number | null; supletorio: number | 'NR' | null; definitiva: number | null
  }>
}
type AlumnoDB = { nombres: string; apellidos: string; identificacion?: string | null; matriculas: { id_matricula: string }[] }
export type Plantilla = {
  curso_id: string; curso_nombre: string; paralelo_id: string; paralelo_nombre: string
  asignatura_id: string; asignatura_nombre: string
}
type CuadernoDesarrollo = Pick<HojaDesarrollo, 'insumos' | 'notas'> & { trimestre_id: string; asignatura_id: string }
export type DatosDesarrollo = { alumnos: Alumno[]; cuadernos: CuadernoDesarrollo[] }
export type Cuaderno = Pick<Hoja, 'insumos' | 'notas' | 'mejoras'> & { trimestre_id: string; observaciones_parciales?: ObservacionesParciales }
export type Valoracion = { trimestre_id: string; matricula_id: string; valoracion: string | null }
export type DatosReporte = {
  alumnos: Alumno[]
  cuadernos: Cuaderno[]
  valoraciones: Valoracion[]
  sesiones: Awaited<ReturnType<typeof cargarSesionesAsistencia>>
  cierre: Cierre | null
  proyectos?: Record<string, ProyectoInterdisciplinar>
}
export type TipoReporte = 'notas' | 'asistencia'
export const SIN_DOCENTE = 'sin-docente'
export const nombreDocente = (a: Asignacion) => [a.docente.apellidos, a.docente.nombres].filter(Boolean).join(', ')
export const nombreCompletoDocente = (a: Asignacion) => [a.docente.nombres, a.docente.apellidos].filter(Boolean).join(' ')
export const nombreCurso = (a: Pick<Asignacion, 'curso_id' | 'curso'>) => a.curso_id === 'CUR-PREP' ? 'Preparatoria (1.º de EGB)' : a.curso.nombre
export const nombreMateria = (a: Asignacion) => a.asignatura_id === CIVICA ? NOMBRE_CIVICA : a.asignatura.nombre
export const nombrePeriodo = (p: Periodo) => `${p.anio_inicio}–${p.anio_fin}`
export const nivelCurso = (curso: string) => cursosElementales.has(curso) ? 'EGB Elemental'
  : cursosMedia.has(curso) ? 'EGB Media' : cursosSuperior.has(curso) ? 'EGB Superior' : 'Bachillerato'

export async function cargarPeriodos(institucion: Institucion, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const [periodos, ficha] = await Promise.all([
    supabase.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,porcentaje_proyecto,fecha_inicio,fecha_fin,modelo_evaluacion')
      .order('anio_inicio', { ascending: false }).abortSignal(signal).overrideTypes<Periodo[], { merge: false }>(),
    supabase.from('institucion').select('rector,jornada').eq('singleton', true).abortSignal(signal).maybeSingle(),
  ])
  if (periodos.error || ficha.error) throw new Error('No se pudieron cargar los períodos lectivos y la información institucional.')
  return { periodos: periodos.data ?? [], institucion: { ...institucion, rector: ficha.data?.rector, jornada: ficha.data?.jornada } }
}

export async function cargarAsignaciones(periodo: string, canManage: boolean, signal: AbortSignal, soloDistributivo = false, incluirTutores = false) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const [asignaciones, trimestres, plantillas, tutores] = await Promise.all([
    supabase.from('asignaciones_docente').select(
      'docente_id,curso_id,paralelo_id,asignatura_id,curso:cursos!inner(nombre),paralelo:paralelos!inner(nombre),' +
      'asignatura:asignaturas!inner(nombre),docente:docentes!inner(nombres,apellidos,titulo,activo)',
    ).eq('periodo_id', periodo).eq('activo', true).eq('docente.activo', true)
      .abortSignal(signal).overrideTypes<Asignacion[], { merge: false }>(),
    supabase.from('trimestres').select('id_trimestre,numero,nombre,fecha_inicio,fecha_fin')
      .eq('periodo_id', periodo).in('numero', [1, 2, 3]).order('numero')
      .abortSignal(signal).overrideTypes<Trimestre[], { merge: false }>(),
    canManage && !soloDistributivo ? supabase.rpc('listar_plantillas_calificaciones', { p_periodo: periodo }).abortSignal(signal) : null,
    incluirTutores && !soloDistributivo ? supabase.from('tutores_curso').select(
      'docente_id,curso_id,paralelo_id,curso:cursos!inner(nombre),paralelo:paralelos!inner(nombre),docente:docentes!inner(nombres,apellidos,titulo,activo)',
    ).eq('periodo_id', periodo).eq('docente.activo', true).abortSignal(signal)
      .overrideTypes<Tutoria[], { merge: false }>() : null,
  ])
  if (asignaciones.error || trimestres.error || plantillas?.error || tutores?.error) throw new Error('No se pudieron cargar el distributivo y los trimestres.')
  const disponibles = (asignaciones.data ?? []).filter(a =>
    perfilDelCuaderno(a.curso_id, a.asignatura_id) || perfilDeDesarrollo(a.curso_id, a.asignatura_id))
  if (soloDistributivo) return { asignaciones: disponibles, trimestres: trimestres.data ?? [], plantillas: [] as Plantilla[], tutorias: [] as Tutoria[] }
  const claveMateria = (a: Pick<Asignacion, 'curso_id' | 'paralelo_id' | 'asignatura_id'>) =>
    JSON.stringify([a.curso_id, a.paralelo_id, a.asignatura_id])
  const materiasDisponibles = new Set(disponibles.map(claveMateria))
  if (Array.isArray(plantillas?.data)) {
    for (const p of plantillas.data as Plantilla[]) {
      const clave = claveMateria(p)
      if (!perfilDeDesarrollo(p.curso_id, p.asignatura_id) || materiasDisponibles.has(clave)) continue
      materiasDisponibles.add(clave)
      disponibles.push({
        docente_id: SIN_DOCENTE, docente: { apellidos: 'Sin docente asignado', nombres: '' },
        curso_id: p.curso_id, curso: { nombre: p.curso_nombre },
        paralelo_id: p.paralelo_id, paralelo: { nombre: p.paralelo_nombre },
        asignatura_id: p.asignatura_id, asignatura: { nombre: p.asignatura_nombre },
      })
    }
  }
  const claveDocente = (a: Pick<Asignacion, 'docente_id' | 'curso_id' | 'paralelo_id'>) => JSON.stringify([a.docente_id, a.curso_id, a.paralelo_id])
  const tutorias = tutores?.data ?? []
  for (const t of tutorias.filter(t => perfilDelCuaderno(t.curso_id, CIVICA))) {
    if (!disponibles.some(a => claveDocente(a) === claveDocente(t) && a.asignatura_id === CIVICA)) {
      disponibles.push({ ...t, asignatura_id: CIVICA, asignatura: { nombre: NOMBRE_CIVICA }, solo_tutoria: true })
    }
  }
  const conComportamiento = new Set(disponibles.filter(a => a.asignatura_id === COMPORTAMIENTO).map(claveDocente))
  for (const a of [...disponibles]) {
    if (a.asignatura_id !== CIVICA || conComportamiento.has(claveDocente(a))) continue
    conComportamiento.add(claveDocente(a))
    disponibles.push({ ...a, asignatura_id: COMPORTAMIENTO, asignatura: { nombre: 'Comportamiento' } })
  }
  return { asignaciones: disponibles, trimestres: trimestres.data ?? [], plantillas: (plantillas?.data ?? []) as Plantilla[], tutorias }
}

export function consultarNomina(client: NonNullable<typeof supabase>, periodo: string, a: Pick<Asignacion, 'curso_id' | 'paralelo_id'>, signal: AbortSignal, incluirIdentificacion = false) {
  const campos = 'apellidos,nombres,matriculas!inner(id_matricula)' + (incluirIdentificacion ? ',identificacion' : '')
  return client.from('estudiantes').select(campos)
    .eq('activo', true).eq('matriculas.estado', 'activa').eq('matriculas.periodo_id', periodo)
    .eq('matriculas.curso_id', a.curso_id).eq('matriculas.paralelo_id', a.paralelo_id)
    .order('apellidos').order('nombres').order('id_estudiante').abortSignal(signal)
    .overrideTypes<AlumnoDB[], { merge: false }>()
}

export const alumnosDeNomina = (filas: AlumnoDB[]) => filas.flatMap(a =>
  a.matriculas.map(m => ({ id: m.id_matricula, nombre: `${a.apellidos}, ${a.nombres}`, identificacion: a.identificacion })))

export async function cargarDesarrollo(
  periodo: string, asignaciones: Asignacion[], trimestres: Trimestre[], signal: AbortSignal,
): Promise<DatosDesarrollo> {
  if (!supabase) throw new Error('Conexión sin configurar')
  const grupo = asignaciones[0]
  const [nomina, hojas] = await Promise.all([
    consultarNomina(supabase, periodo, grupo, signal),
    supabase.from('cuadernos_por_insumos').select('trimestre_id,asignatura_id,insumos,notas')
      .eq('periodo_id', periodo).eq('curso_id', grupo.curso_id).eq('paralelo_id', grupo.paralelo_id)
      .in('asignatura_id', [...new Set(asignaciones.map(a => a.asignatura_id))])
      .in('trimestre_id', trimestres.map(t => t.id_trimestre)).abortSignal(signal)
      .overrideTypes<CuadernoDesarrollo[], { merge: false }>(),
  ])
  if (nomina?.error || hojas.error) throw new Error('No se pudieron consultar las valoraciones del grupo.')
  return { alumnos: alumnosDeNomina(nomina.data ?? []), cuadernos: hojas.data ?? [] }
}

export async function cargarTutorDelCurso(periodo: string, grupo: Pick<Asignacion, 'curso_id' | 'paralelo_id'>, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const { data, error } = await supabase.from('tutores_curso').select('docente:docentes(nombres,apellidos,titulo)')
    .eq('periodo_id', periodo).eq('curso_id', grupo.curso_id).eq('paralelo_id', grupo.paralelo_id)
    .abortSignal(signal).maybeSingle().overrideTypes<{ docente: Asignacion['docente'] | null }, { merge: false }>()
  if (error) throw new Error('No se pudo consultar el tutor del curso.')
  return firmaDocente(data?.docente) || null
}

export async function cargarProyectosDelGrupo(
  periodo: string, grupo: Pick<Asignacion, 'curso_id' | 'paralelo_id'>, materia: string, ids: string[], signal: AbortSignal,
) {
  return Object.fromEntries(await Promise.all(ids.map(async id =>
    [id, await cargarProyectoInterdisciplinar(periodo, id, grupo.curso_id, grupo.paralelo_id, materia, signal)] as const)))
}

export async function cargarReporte(
  periodo: string, a: Asignacion, tipo: TipoReporte, anual: boolean, trimestres: Trimestre[], signal: AbortSignal, costa = false,
): Promise<DatosReporte> {
  if (!supabase) throw new Error('Conexión sin configurar')
  const ids = trimestres.map(t => t.id_trimestre)
  const materia = a.asignatura_id === COMPORTAMIENTO ? CIVICA : a.asignatura_id
  const perfil = perfilDelCuaderno(a.curso_id, a.asignatura_id) as Perfil
  const comportamientoCosta = costa && perfil === 'comportamiento'
  const socioemocionalCosta = costa && (perfil === 'comportamiento' || perfil === 'civica')
  const reportaNotas = tipo === 'notas'
  const roster = reportaNotas && !socioemocionalCosta ? consultarNomina(supabase, periodo, a, signal) : null
  const rosterCosta = reportaNotas && socioemocionalCosta ? supabase.rpc('nomina_civica_costa', {
    p_periodo: periodo, p_curso: a.curso_id, p_paralelo: a.paralelo_id,
  }).order('apellidos').order('nombres').order('id_estudiante').abortSignal(signal) : null
  const rosterAsistencia = tipo === 'asistencia' ? cargarNominaAsistencia(periodo, a.curso_id, a.paralelo_id, a.asignatura_id, signal) : null
  const camposHoja = 'trimestre_id,insumos,notas,mejoras' + (comportamientoCosta ? ',observaciones_parciales' : '')
  const libros = reportaNotas ? supabase.from('cuadernos_por_insumos').select(camposHoja)
    .eq('periodo_id', periodo).eq('curso_id', a.curso_id).eq('paralelo_id', a.paralelo_id)
    .eq('asignatura_id', materia).in('trimestre_id', ids).abortSignal(signal)
    .overrideTypes<Cuaderno[], { merge: false }>() : null
  const sesiones = tipo === 'asistencia' ? cargarSesionesAsistencia(periodo, a, trimestres, signal, a.asignatura_id) : []
  const cierre = tipo === 'notas' && anual && perfil === 'numerico' && /^ASIG-(00[1-9]|01[0-3]|EPC)$/.test(materia)
    ? supabase.rpc('gestionar_cierre_anual', {
      p_periodo: periodo, p_curso: a.curso_id, p_paralelo: a.paralelo_id, p_asignatura: materia, p_accion: 'consultar',
    }).abortSignal(signal) : null
  const registroDirecto = tipo === 'notas' && perfil === 'elemental'
    ? supabase.from('cuadernos_cualitativos').select('id_cuaderno')
      .eq('periodo_id', periodo).eq('curso_id', a.curso_id).eq('paralelo_id', a.paralelo_id)
      .eq('asignatura_id', materia).abortSignal(signal).maybeSingle() : null
  const proyectosDelGrupo = tipo === 'notas' && usaProyectoInterdisciplinar(a.curso_id, materia)
    ? cargarProyectosDelGrupo(periodo, a, materia, ids, signal) : undefined
  const [nomina, hojas, asistencia, resultado, cuadernoDirecto, proyectos, alumnosAsistencia, nominaCosta] =
    await Promise.all([roster, libros, sesiones, cierre, registroDirecto, proyectosDelGrupo, rosterAsistencia, rosterCosta])
  if (nomina?.error || nominaCosta?.error || hojas?.error || resultado?.error) {
    throw new Error('No se pudieron consultar los registros del reporte.')
  }

  if (cuadernoDirecto?.error) throw new Error('No se pudo consultar el cuaderno de valoraciones directas.')
  let valoraciones: Valoracion[] = []
  if (cuadernoDirecto?.data && nomina?.data?.length) {
    const seleccion = await supabase.from('calificaciones_cualitativas').select('trimestre_id,matricula_id,valoracion')
      .eq('cuaderno_id', cuadernoDirecto.data.id_cuaderno).in('trimestre_id', ids)
      .in('matricula_id', nomina.data.flatMap(a => a.matriculas.map(m => m.id_matricula))).abortSignal(signal)
      .overrideTypes<Valoracion[], { merge: false }>()
    if (seleccion.error) throw new Error('No se pudieron consultar las valoraciones directas.')
    valoraciones = seleccion.data ?? []
  }
  const conMarca = new Set(asistencia.flatMap(s => s.marcas_asistencia.map(m => m.matricula_id)))
  return {
    alumnos: alumnosAsistencia?.filter(a => a.editable || a.vigencias.length > 0
      || conMarca.has(a.id)) ?? alumnosDeNomina((Array.isArray(nominaCosta?.data) ? nominaCosta.data as AlumnoDB[] : nomina?.data) ?? []),
    cuadernos: hojas?.data ?? [], proyectos, sesiones: asistencia, cierre: (resultado?.data as Cierre | undefined) ?? null, valoraciones,
  }
}
