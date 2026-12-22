import { cargarSesionesAsistencia, diasDeAsistencia, sesionesDentroDelCalendario, asistenciaDelEstudiante, type TotalesAsistencia } from '../documentos/asistencia'
import { cargarNominaAsistencia } from '../asistencia/repository'
import { supabase } from '../../lib/supabase'
import { CIVICA, COMPORTAMIENTO, NOMBRE_CIVICA, cursosBachillerato, cursosElementales, cursosMedia, cursosSuperior } from '../../lib/cuaderno-elemental'
import { esCursoDeDesarrollo } from '../../lib/cuaderno-desarrollo'
import { aLetra, notaVisible, perfilDelCuaderno, promedio, usaProyectoInterdisciplinar } from '../../lib/cuaderno-insumos'
import { datosTrimestrales, valoracionEspecial } from '../boletines/calculo'
import { alumnosDeNomina, cargarProyectosDelGrupo, consultarNomina, type Alumno, type Cierre, type Cuaderno, type Periodo, type Plantilla, type Trimestre, type Valoracion } from '../boletines/datos'

export type GrupoCertificado = Pick<Plantilla, 'curso_id' | 'curso_nombre' | 'paralelo_id' | 'paralelo_nombre'>
export type MateriaCertificado = {
  id: string
  nombre: string
  tipo: 'numerica' | 'elemental' | 'cualitativa' | 'optativa'
  notas: (string | null)[]
  promedioAnual: string | null
  supletorio: string | null
  final: string | null
}

type Libro = Cuaderno & { asignatura_id: string }
export const esCursoCertificado = (curso: string) => esCursoDeDesarrollo(curso)
  || cursosElementales.has(curso) || cursosMedia.has(curso) || cursosSuperior.has(curso) || cursosBachillerato.has(curso)

const optativas = ['ASIG-CYT', 'ASIG-RC', 'ASIG-PSI', 'ASIG-QUIS', 'ASIG-MATS']
const admiteSupletorio = (materia: string) => /^ASIG-(00[1-9]|01[0-3]|EPC)$/.test(materia)
const notaFormateada = (n: number | null) => n === null ? null : notaVisible(n)
const claveGrupo = (g: GrupoCertificado) => JSON.stringify([g.curso_id, g.paralelo_id])

export function gruposDisponibles(plantillas: GrupoCertificado[]) {
  return [...new Map(plantillas.filter(p => esCursoCertificado(p.curso_id)).map(p => [claveGrupo(p), {
    curso_id: p.curso_id, curso_nombre: p.curso_id === 'CUR-PREP' ? 'Preparatoria (1.º de EGB)' : p.curso_nombre,
    paralelo_id: p.paralelo_id, paralelo_nombre: p.paralelo_nombre,
  }])).values()]
}

export async function cargarAlumnosCertificado(periodo: string, grupo: GrupoCertificado, incluirIdentificacion: boolean, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const { data, error } = await consultarNomina(supabase, periodo, grupo, signal, incluirIdentificacion)
  if (error) throw new Error('No se pudo cargar la nómina del grupo.')
  return alumnosDeNomina(data ?? [])
}

export async function cargarNotasCertificados(
  periodo: Periodo, grupo: GrupoCertificado, trimestres: Trimestre[], corte: Trimestre | undefined,
  malla: Plantilla[], alumno: Alumno | undefined, oficial: boolean, signal: AbortSignal,
) {
  const client = supabase
  if (!client) throw new Error('Conexión sin configurar')
  const numero = corte?.numero ?? 3
  const incluidos = trimestres.filter(t => t.numero <= numero)
  const ids = incluidos.map(t => t.id_trimestre)
  const materiasGrupo = new Map(malla.filter(p => p.curso_id === grupo.curso_id && p.paralelo_id === grupo.paralelo_id
    && perfilDelCuaderno(grupo.curso_id, p.asignatura_id)).map(m => [m.asignatura_id, m.asignatura_nombre]))
  if (oficial && materiasGrupo.has(CIVICA)) materiasGrupo.set(COMPORTAMIENTO, 'Evaluación comportamental')
  const cursadas = [...new Set([...materiasGrupo.keys()].map(id => id === COMPORTAMIENTO ? CIVICA : id))]
  const materiaProyecto = cursadas.find(id => usaProyectoInterdisciplinar(grupo.curso_id, id))
  const elemental = cursosElementales.has(grupo.curso_id)
  const cargarCierres = async () => {
    const idsCierre = cursadas.filter(admiteSupletorio)
    if (numero !== 3 || elemental || !idsCierre.length) return []
    const { data: mallaReal, error } = await client.from('asignaturas_por_curso').select('asignatura_id')
      .eq('curso_id', grupo.curso_id).in('asignatura_id', idsCierre).abortSignal(signal)
    if (error) throw new Error('No se pudo consultar la malla para el cierre anual.')
    return Promise.all((mallaReal ?? []).map(async ({ asignatura_id: id }) => {
      const { data, error } = await client.rpc('gestionar_cierre_anual', {
        p_periodo: periodo.id_periodo, p_curso: grupo.curso_id, p_paralelo: grupo.paralelo_id, p_asignatura: id, p_accion: 'consultar',
      }).abortSignal(signal)
      if (error) throw new Error('No se pudo consultar el cierre anual de las asignaturas.')
      return [id, new Map((data as Cierre | null)?.filas.map(fila => [fila.id, fila]))] as const
    }))
  }
  const cargarValoraciones = async () => {
    const porMateria = new Map<string, Valoracion[]>()
    if (!elemental) return porMateria
    const { data: libros, error } = await client.from('cuadernos_cualitativos').select('id_cuaderno,asignatura_id')
      .eq('periodo_id', periodo.id_periodo).eq('curso_id', grupo.curso_id).eq('paralelo_id', grupo.paralelo_id)
      .in('asignatura_id', cursadas).abortSignal(signal)
    if (error) throw new Error('No se pudieron consultar los cuadernos cualitativos.')
    if (!libros?.length) return porMateria
    const materiasPorLibro = new Map(libros.map(l => [l.id_cuaderno, l.asignatura_id]))
    const limite = 500
    for (let inicio = 0; ; inicio += limite) {
      let consulta = client.from('calificaciones_cualitativas').select('cuaderno_id,trimestre_id,matricula_id,valoracion')
        .in('cuaderno_id', [...materiasPorLibro.keys()]).in('trimestre_id', ids)
      if (alumno) consulta = consulta.eq('matricula_id', alumno.id)
      const { data, error: errorValoraciones } = await consulta.order('cuaderno_id').order('trimestre_id').order('matricula_id')
        .range(inicio, inicio + limite - 1).abortSignal(signal)
      if (errorValoraciones) throw new Error('No se pudieron consultar las valoraciones directas.')
      for (const valoracion of data ?? []) {
        const materia = materiasPorLibro.get(valoracion.cuaderno_id)
        if (!materia) continue
        const valores = porMateria.get(materia) ?? []
        valores.push(valoracion)
        porMateria.set(materia, valores)
      }
      if (!data || data.length < limite) break
    }
    return porMateria
  }
  const [registros, cierres, sesiones, proyectos, valoracionesPorMateria, nominaAsistencia] = await Promise.all([
    client.from('cuadernos_por_insumos').select('asignatura_id,trimestre_id,insumos,notas,mejoras')
      .eq('periodo_id', periodo.id_periodo).eq('curso_id', grupo.curso_id).eq('paralelo_id', grupo.paralelo_id)
      .in('trimestre_id', ids).in('asignatura_id', cursadas).abortSignal(signal)
      .overrideTypes<Libro[], { merge: false }>(),
    cargarCierres(),
    oficial ? cargarSesionesAsistencia(periodo.id_periodo, grupo, incluidos, signal) : [],
    materiaProyecto ? cargarProyectosDelGrupo(periodo.id_periodo, grupo, materiaProyecto, ids, signal) : undefined,
    cargarValoraciones(),
    oficial ? cargarNominaAsistencia(periodo.id_periodo, grupo.curso_id, grupo.paralelo_id, null, signal) : [],
  ])
  if (registros.error) throw new Error('No se pudieron consultar los datos académicos del estudiante.')

  const librosPorMateria = new Map<string, Libro[]>()
  for (const libro of registros.data ?? []) {
    const libros = librosPorMateria.get(libro.asignatura_id) ?? []
    libros.push(libro)
    librosPorMateria.set(libro.asignatura_id, libros)
  }
  return { librosPorMateria, cierrePorMateria: new Map(cierres), materiasGrupo, valoracionesPorMateria,
    proyectos, vigenciasAsistencia: nominaAsistencia.find(a => a.id === alumno?.id)?.vigencias ?? [],
    dias: diasDeAsistencia(sesionesDentroDelCalendario(sesiones, periodo, incluidos)), incluidos }
}

export type PuntajePublicado = { id: string; id_trimestre: string; n: number | null; registrada: boolean; oficial_directa?: string | null }
type NotasPublicadas = { puntajes: PuntajePublicado[]; asistencia: Record<string, TotalesAsistencia> }

export function notasDelCertificado(
  datos: Awaited<ReturnType<typeof cargarNotasCertificados>>, periodo: Periodo, grupo: GrupoCertificado,
  alumno: Alumno, trimestres: Trimestre[], corte: Trimestre | undefined, ofrecidas: Set<string>, publicadas?: NotasPublicadas,
) {
  const { librosPorMateria, cierrePorMateria, materiasGrupo } = datos
  const numero = corte?.numero ?? 3
  const notasAnuales: (number | null)[] = []
  let pendientes = 0
  const materias: MateriaCertificado[] = []
  for (const [id, nombre] of materiasGrupo) {
    const perfil = perfilDelCuaderno(grupo.curso_id, id)!
    const cuadernos = librosPorMateria.get(id === COMPORTAMIENTO ? CIVICA : id) ?? []
    const esOptativa = optativas.includes(id)
    const registrada = publicadas ? publicadas.puntajes.some(p => p.id === id && p.registrada)
      : cuadernos.some(h => Object.keys(h.notas[alumno.id] ?? {}).length)
    if (esOptativa && !ofrecidas.has(id) && !registrada) continue
    const cierre = cierrePorMateria.get(id)?.get(alumno.id)
    const esElemental = perfil === 'elemental'
    const resultados = [1, 2, 3].map(n => {
      if (n > numero) return null
      const t = trimestres.find(t => t.numero === n)
      if (publicadas) {
        const publicada = publicadas.puntajes.find(p => p.id === id && p.id_trimestre === t?.id_trimestre)
        const n = publicada?.n ?? null
        return { n, oficial: esElemental ? ((n === null ? null : aLetra(n)) ?? publicada?.oficial_directa ?? null) : null }
      }
      return datosTrimestrales({
        cuadernos,
        valoraciones: datos.valoracionesPorMateria.get(id) ?? [],
        proyectos: usaProyectoInterdisciplinar(grupo.curso_id, id) ? datos.proyectos : undefined,
      }, perfil, alumno, t, periodo.porcentaje_proyecto)
    })
    const numeros = cierre ? [cierre.t1, cierre.t2, cierre.t3] : resultados.map(r => r?.n ?? null)
    const numerica = perfil === 'numerico' && !esOptativa
    const anuales = numeros.filter(n => n !== null)
    const promedioAnual = numerica && numero === 3
      ? cierre?.promedio ?? (anuales.length === 3 ? promedio(anuales) : null) : null
    const final = cierre ? cierre.definitiva : promedioAnual
    if (numerica) {
      pendientes += numeros.slice(0, numero).filter(n => n === null).length
      notasAnuales.push(promedioAnual)
    } else if (esElemental) {
      pendientes += resultados.slice(0, numero).filter(r => !r?.oficial).length
    }
    materias.push({
      id, nombre: id === CIVICA ? NOMBRE_CIVICA : nombre, tipo: esOptativa ? 'optativa' : numerica ? 'numerica' : esElemental ? 'elemental' : 'cualitativa',
      notas: esElemental ? resultados.map(r => r?.oficial ?? null) : numeros.map(n => numerica ? notaFormateada(n) : n === null ? null : esOptativa ? aLetra(n) : valoracionEspecial(perfil, n)),
      promedioAnual: notaFormateada(promedioAnual),
      supletorio: cierre?.supletorio === 'NR' ? 'NR' : notaFormateada(cierre?.supletorio ?? null),
      final: notaFormateada(final),
    })
  }
  const general = notasAnuales.every(n => n !== null) ? promedio(notasAnuales.filter(n => n !== null)) : null
  return { identificacion: alumno.identificacion ?? null, materias, promedio: notaFormateada(general), pendientes,
    asistencia: publicadas?.asistencia ?? asistenciaDelEstudiante(datos.dias, datos.incluidos, alumno.id, datos.vigenciasAsistencia) }
}
