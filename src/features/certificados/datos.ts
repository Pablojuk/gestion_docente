import { cargarSesionesAsistencia, diasDeAsistencia, sesionesDentroDelCalendario, asistenciaDelEstudiante } from '../documentos/asistencia'
import { supabase } from '../../lib/supabase'
import { CIVICA, COMPORTAMIENTO, NOMBRE_CIVICA, cursosBachillerato, cursosMedia, cursosSuperior } from '../../lib/cuaderno-elemental'
import { esCursoDeDesarrollo } from '../../lib/cuaderno-desarrollo'
import { aLetra, notaVisible, perfilDelCuaderno, promedio, usaProyectoInterdisciplinar } from '../../lib/cuaderno-insumos'
import { datosTrimestrales, valoracionEspecial } from '../boletines/calculo'
import { alumnosDeNomina, cargarProyectosDelGrupo, consultarNomina, type Alumno, type Cierre, type Cuaderno, type Periodo, type Plantilla, type Trimestre } from '../boletines/datos'

export type GrupoCertificado = Pick<Plantilla, 'curso_id' | 'curso_nombre' | 'paralelo_id' | 'paralelo_nombre'>
export type MateriaCertificado = {
  id: string
  nombre: string
  tipo: 'numerica' | 'cualitativa' | 'optativa'
  notas: (string | null)[]
  promedioAnual: string | null
  supletorio: string | null
  final: string | null
}

type Libro = Cuaderno & { asignatura_id: string }
export const esCursoCertificado = (curso: string) => esCursoDeDesarrollo(curso)
  || cursosMedia.has(curso) || cursosSuperior.has(curso) || cursosBachillerato.has(curso)

const optativas = ['ASIG-CYT', 'ASIG-RC', 'ASIG-PSI', 'ASIG-QUIS', 'ASIG-MATS']
const admiteSupletorio = (materia: string) => /^ASIG-(00[1-9]|01[0-3]|EPC)$/.test(materia)
const notaFormateada = (n: number | null) => n === null ? null : notaVisible(n)
const claveGrupo = (g: GrupoCertificado) => JSON.stringify([g.curso_id, g.paralelo_id])

export function gruposDisponibles(plantillas: Plantilla[]) {
  return [...new Map(plantillas.filter(p => esCursoCertificado(p.curso_id)).map(p => [claveGrupo(p), {
    curso_id: p.curso_id, curso_nombre: p.curso_id === 'CUR-PREP' ? 'Preparatoria (1.º de EGB)' : p.curso_nombre,
    paralelo_id: p.paralelo_id, paralelo_nombre: p.paralelo_nombre,
  }])).values()]
}

export async function cargarAlumnosCertificado(periodo: string, grupo: GrupoCertificado, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const { data, error } = await consultarNomina(supabase, periodo, grupo, signal, true)
  if (error) throw new Error('No se pudo cargar la nómina del grupo.')
  return alumnosDeNomina(data ?? [])
}

export async function cargarNotasCertificados(
  periodo: Periodo, grupo: GrupoCertificado, trimestres: Trimestre[], corte: Trimestre | undefined,
  malla: Plantilla[], signal: AbortSignal,
) {
  const client = supabase
  if (!client) throw new Error('Conexión sin configurar')
  const numero = corte?.numero ?? 3
  const incluidos = trimestres.filter(t => t.numero <= numero)
  const ids = incluidos.map(t => t.id_trimestre)
  const materiasGrupo = new Map(malla.filter(p => p.curso_id === grupo.curso_id && p.paralelo_id === grupo.paralelo_id
    && perfilDelCuaderno(grupo.curso_id, p.asignatura_id)).map(m => [m.asignatura_id, m.asignatura_nombre]))
  if (materiasGrupo.has(CIVICA)) materiasGrupo.set(COMPORTAMIENTO, 'Evaluación comportamental')
  const cursadas = [...materiasGrupo.keys()].filter(id => id !== COMPORTAMIENTO)
  const materiaProyecto = cursadas.find(id => usaProyectoInterdisciplinar(grupo.curso_id, id))
  const [registros, cierres, sesiones, proyectos] = await Promise.all([
    client.from('cuadernos_por_insumos').select('asignatura_id,trimestre_id,insumos,notas,mejoras')
      .eq('periodo_id', periodo.id_periodo).eq('curso_id', grupo.curso_id).eq('paralelo_id', grupo.paralelo_id)
      .in('trimestre_id', ids).in('asignatura_id', cursadas).abortSignal(signal)
      .overrideTypes<Libro[], { merge: false }>(),
    numero === 3 ? Promise.all(cursadas.filter(admiteSupletorio).map(async id => {
      const { data, error } = await client.rpc('gestionar_cierre_anual', {
        p_periodo: periodo.id_periodo, p_curso: grupo.curso_id, p_paralelo: grupo.paralelo_id, p_asignatura: id, p_accion: 'consultar',
      }).abortSignal(signal)
      if (error) throw new Error('No se pudo consultar el cierre anual de las asignaturas.')
      return [id, new Map((data as Cierre | null)?.filas.map(fila => [fila.id, fila]))] as const
    })) : [],
    cargarSesionesAsistencia(periodo.id_periodo, grupo, incluidos, signal),
    materiaProyecto ? cargarProyectosDelGrupo(periodo.id_periodo, grupo, materiaProyecto, ids, signal) : undefined,
  ])
  if (registros.error) throw new Error('No se pudieron consultar los datos académicos del estudiante.')

  const librosPorMateria = new Map<string, Libro[]>()
  for (const libro of registros.data ?? []) {
    const libros = librosPorMateria.get(libro.asignatura_id) ?? []
    libros.push(libro)
    librosPorMateria.set(libro.asignatura_id, libros)
  }
  return { librosPorMateria, cierrePorMateria: new Map(cierres), materiasGrupo,
    proyectos, dias: diasDeAsistencia(sesionesDentroDelCalendario(sesiones, periodo, incluidos)), incluidos }
}

export function notasDelCertificado(
  datos: Awaited<ReturnType<typeof cargarNotasCertificados>>, periodo: Periodo, grupo: GrupoCertificado,
  alumno: Alumno, trimestres: Trimestre[], corte: Trimestre | undefined, ofrecidas: Set<string>,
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
    if (esOptativa && !ofrecidas.has(id) && !cuadernos.some(h => Object.keys(h.notas[alumno.id] ?? {}).length)) continue
    const cierre = cierrePorMateria.get(id)?.get(alumno.id)
    const numeros = [1, 2, 3].map(n => {
      if (n > numero) return null
      const t = trimestres.find(t => t.numero === n)
      if (cierre) return [cierre.t1, cierre.t2, cierre.t3][n - 1]
      return datosTrimestrales({ cuadernos, valoraciones: [], proyectos: usaProyectoInterdisciplinar(grupo.curso_id, id) ? datos.proyectos : undefined }, perfil, alumno, t, periodo.porcentaje_proyecto).n
    })
    const numerica = perfil === 'numerico' && !esOptativa
    const anuales = numeros.filter(n => n !== null)
    const promedioAnual = numerica && numero === 3
      ? cierre?.promedio ?? (anuales.length === 3 ? promedio(anuales) : null) : null
    const final = cierre ? cierre.definitiva : promedioAnual
    if (numerica) {
      pendientes += numeros.slice(0, numero).filter(n => n === null).length
      notasAnuales.push(promedioAnual)
    }
    materias.push({
      id, nombre: id === CIVICA ? NOMBRE_CIVICA : nombre, tipo: esOptativa ? 'optativa' : numerica ? 'numerica' : 'cualitativa',
      notas: numeros.map(n => numerica ? notaFormateada(n) : n === null ? null : esOptativa ? aLetra(n) : valoracionEspecial(perfil, n)),
      promedioAnual: notaFormateada(promedioAnual),
      supletorio: cierre?.supletorio === 'NR' ? 'NR' : notaFormateada(cierre?.supletorio ?? null),
      final: notaFormateada(final),
    })
  }
  const general = notasAnuales.every(n => n !== null) ? promedio(notasAnuales.filter(n => n !== null)) : null
  return { identificacion: alumno.identificacion ?? null, materias, promedio: notaFormateada(general), pendientes,
    asistencia: asistenciaDelEstudiante(datos.dias, datos.incluidos, alumno.id) }
}
