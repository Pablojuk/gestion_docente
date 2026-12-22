import type { Logos } from '../../lib/logos'
import { cargosDocenteRector, firmaDocente, firmaRectorado, type Cargo, type Firmas } from '../documentos/firmas'
import { sesionesDentroDelCalendario } from '../documentos/asistencia'
import { aplicabilidadAsistencia, cuentaPresentePorDefecto, fechaLocal, type EstadoAsistencia } from '../../lib/asistencia'
import { resultadoComportamientoTrimestral } from '../../lib/comportamiento'
import { resultadoSocioemocional } from '../../lib/cuaderno-elemental'
import { datosTrimestrales, valoracionEspecial } from './calculo'
import { notaVisible, perfilDelCuaderno, promedio, type Perfil } from '../../lib/cuaderno-insumos'
import { nivelCurso, nombreCompletoDocente, nombreDocente, nombreMateria, nombrePeriodo, type Asignacion, type DatosReporte,
  type Institucion, type Periodo, type TipoReporte, type Trimestre } from './datos'
import { categoriasAcademicas, categoriasAnual, categoriasElemental, celda, colores, documento, equivalencia,
  escalaPorLetra, escapar, estadisticas, filaAlumno, grupoElemental, letra, nombreDePdf, nota, pct, sinFilas } from './plantilla'

const cargosAsistencia: readonly Cargo[] = ['docente', 'tutor', 'rector']
const cargosNotas: readonly Cargo[] = ['docente', 'coordinador', 'tutor', 'rector']

export function cargosDelBoletin(asignacion: Asignacion, tipo: TipoReporte) {
  if (tipo === 'asistencia') return cargosAsistencia
  const perfil = perfilDelCuaderno(asignacion.curso_id, asignacion.asignatura_id)
  return perfil === 'elemental' || perfil === 'numerico' ? cargosNotas : cargosDocenteRector
}

type Config = {
  asignacion: Asignacion
  periodo: Periodo
  institucion: Institucion
  trimestres: Trimestre[]
  anual: boolean
  compacto: boolean
  tipo: TipoReporte
  datos: DatosReporte
  firmas?: Firmas
  logos: Logos
}

const lecturaDescripcion: Record<string, string> = {
  A: 'Gusto por la lectura avanzado', B: 'Gusto por la lectura en desarrollo intermedio',
  C: 'Gusto lector progresivo', D: 'Gusto lector exploratorio', E: 'Gusto por la lectura obstaculizado',
}
const ovpDescripcion: Record<string, string> = { 'A+': 'Siempre', 'A-': 'Frecuentemente', 'B+': 'Ocasionalmente' }
const civicaDescripcion: Record<string, string> = {
  'A+': 'Supera con excelencia las metas propuestas para las habilidades socioemocionales',
  'A-': 'Es excelente el alcance de las metas propuestas para las habilidades socioemocionales',
  'B+': 'Es destacado el alcance de las metas propuestas para las habilidades socioemocionales',
  'B-': 'Alcanza las metas propuestas para las habilidades socioemocionales',
  'C+': 'En algunas de las habilidades socioemocionales el alcance de las metas propuestas está en progreso',
  'C-': 'En la mayoría de las habilidades socioemocionales el alcance de las metas propuestas está en progreso',
  'D+': 'En algunas de las habilidades socioemocionales el alcance de las metas propuestas está en inicio',
  'D-': 'En la mayoría de las habilidades socioemocionales el alcance de las metas propuestas está en inicio',
  'E+': 'Solo en una de las habilidades socioemocionales se alcanzan las metas propuestas',
  'E-': 'Requiere acompañamiento individualizado para el desarrollo y fortalecimiento de habilidades socioemocionales.',
}
const nombresTrimestres = [1, 2, 3].map(numero => `Trimestre ${numero}`)
const fechaCorta = (fecha: string) => fecha.split('-').reverse().join('/')
const fechas = (inicio?: string | null, fin?: string | null) =>
  inicio && fin ? `${fechaCorta(inicio)} – ${fechaCorta(fin)}` : ''
const asistenciaCategorias = [
  { clave: 'P', titulo: 'Presentes', corto: 'P', color: colores[0] },
  { clave: 'AT', titulo: 'Atrasos', corto: 'AT', color: colores[2] },
  { clave: 'FI', titulo: 'Faltas injustificadas', corto: 'FI', color: colores[3] },
  { clave: 'FJ', titulo: 'Faltas justificadas', corto: 'FJ', color: colores[4] },
]

function reporteNotas(config: Config, perfil: 'numerico' | 'elemental') {
  const { datos, anual, compacto, periodo, trimestres } = config
  const elemental = perfil === 'elemental'
  const promedioFinal: number[] = []
  const valores: (string | null | undefined)[] = []
  const porNumero = [1, 2, 3].map(i => trimestres.find(t => t.numero === i))
  const cierre = new Map(datos.cierre?.filas.map(f => [f.id, f]))
  const alumnos = anual && datos.cierre && datos.cierre.estado !== 'borrador'
    ? datos.cierre.filas.map(({ id, nombre }) => ({ id, nombre })) : datos.alumnos
  const filas = alumnos.map((alumno, i) => {
    if (!anual) {
      const { n, oficial, calculo } = datosTrimestrales(datos, perfil, alumno, trimestres[0], periodo.porcentaje_proyecto)
      if (n !== null) promedioFinal.push(n)
      const logro = elemental ? grupoElemental(oficial)?.clave : equivalencia(n)
      valores.push(logro)
      const ponderacion = 'ponderacion' in calculo ? calculo.ponderacion : undefined
      const formativa = ponderacion?.formativa ?? null
      const sumativa = ponderacion?.sumativa ?? null
      const detalle = elemental ? [] : [
        nota(formativa === null ? null : calculo.promAportes), nota(formativa),
        nota(calculo.promSumativas ?? null), nota(sumativa),
      ]
      const observado = n === null ? null : n >= 700 ? 'Alcanza' : 'Requiere refuerzo'
      const clase = n === null ? '' : n >= 700 ? 'aprobado' : 'reprobado'
      return filaAlumno(i, alumno.nombre, [...detalle, nota(n, 'prom-bold'), celda(oficial),
        celda(elemental ? grupoElemental(oficial)?.titulo : logro, 'celda-equivalencia'),
        ...elemental ? [] : [celda(observado, clase)]])
    }

    const guardado = cierre.get(alumno.id)
    const trimestrales = guardado ? [guardado.t1, guardado.t2, guardado.t3].map(n => ({ n, oficial: letra(n) }))
      : porNumero.map(t => datosTrimestrales(datos, perfil, alumno, t, periodo.porcentaje_proyecto))
    const cuentas = trimestrales.flatMap(t => t.n === null ? [] : [t.n])
    const media = guardado ? guardado.promedio : cuentas.length === 3 ? promedio(cuentas) : null
    const definitiva = guardado ? guardado.definitiva : media
    const oficial = letra(media)
    const grupo = grupoElemental(oficial)
    const valorGeneral = elemental ? media : definitiva
    if (valorGeneral !== null) promedioFinal.push(valorGeneral)
    valores.push(elemental ? grupo?.clave : definitiva === null ? null : definitiva >= 700 ? 'aprobado' : 'reprobado')
    const notas = trimestrales.flatMap(t => [nota(t.n), celda(t.oficial)])
    const observacion = media === null ? 'Trimestres pendientes'
      : definitiva === null ? 'Supletorio pendiente' : definitiva >= 700 ? 'Aprobado' : 'Reprobado'
    const notaSupl = guardado?.supletorio
    const cierreExtra = elemental ? [
      celda(grupo?.titulo, 'celda-equivalencia'),
      ...compacto ? [celda(media === null ? 'Trimestres pendientes' : null)] : [],
    ] : [
      notaSupl === 'NR' ? celda('NR') : nota(notaSupl ?? null),
      nota(definitiva, 'prom-bold'), celda(equivalencia(definitiva)),
      celda(observacion, definitiva === null ? '' : definitiva >= 700 ? 'aprobado' : 'reprobado'),
    ]
    return filaAlumno(i, alumno.nombre, [...notas, nota(media, 'prom-bold'), celda(oficial), ...cierreExtra])
  })
  const estadistica = elemental ? estadisticas(categoriasElemental, valores)
    : anual ? estadisticas(categoriasAnual, valores, 'anual') : estadisticas(categoriasAcademicas, valores, 'academico')
  const columnas = anual ? elemental ? compacto ? 12 : 11 : 14 : elemental ? 5 : 10
  const archivo = anual
    ? elemental ? compacto ? 'reporte_anual_simplificado' : 'reporte_anual_simplificado_egb' : 'reporte_anual'
    : elemental ? 'reporte_trimestral_simplificado' : 'reporte_trimestral'
  const general = promedio(promedioFinal)
  return { archivo, hojas: [{
    rows_html: filas.join('') || sinFilas(columnas), logros_rows_html: estadistica.filas,
    estadistica_rows_html: estadistica.filas, chart_svg: estadistica.grafico,
    promedio_general: general === null ? '—' : notaVisible(general),
    ...!anual && { trimestre: `${trimestres[0].nombre} · ${nombrePeriodo(periodo)}` },
  }] }
}

function reporteEspecial(config: Config, perfil: Perfil) {
  const { datos, anual, trimestres, periodo } = config
  const lectura = perfil === 'lectura'
  const ovp = perfil === 'ovp'
  const comportamiento = perfil === 'comportamiento'
  const archivo = lectura ? 'reporte_animacion_lectura' : ovp ? 'reporte_orientacion_vocacional' : 'reporte_cualitativo_anual'
  const terminos = anual ? [1, 2, 3].map(i => trimestres.find(t => t.numero === i)) : trimestres
  const categorias = lectura ? Object.keys(lecturaDescripcion).map(clave => ({ clave, titulo: clave }))
    : ovp ? Object.keys(ovpDescripcion).map(clave => ({ clave, titulo: clave }))
    : comportamiento ? [16, 14, 13, 6, 4].map((p, i) => {
      const clave = resultadoSocioemocional(p, true)
      return { clave, titulo: clave, corto: `Nivel ${i + 1}` }
    }) : escalaPorLetra

  return { archivo, hojas: terminos.map((t, pos) => {
    const valores: (string | null | undefined)[] = []
    const cuaderno = comportamiento && periodo.modelo_evaluacion === 'costa_2027'
      ? datos.cuadernos.find(h => h.trimestre_id === t?.id_trimestre) : undefined
    const filas = datos.alumnos.map((alumno, i) => {
      const n = comportamiento && periodo.modelo_evaluacion === 'costa_2027'
        ? cuaderno ? resultadoComportamientoTrimestral(cuaderno.insumos, cuaderno.observaciones_parciales, alumno.id).resultado : null
        : datosTrimestrales(datos, perfil, alumno, t, periodo.porcentaje_proyecto).n
      if (lectura) {
        const cual = letra(n)
        const escala = cual?.slice(0, 1)
        valores.push(escala)
        return filaAlumno(i, alumno.nombre, [nota(n), celda(cual), celda(escala), celda(escala ? lecturaDescripcion[escala] : null, 'text-desc')])
      }
      const cual = valoracionEspecial(perfil, n)
      const descripcion = cual ? comportamiento ? cual : (ovp ? ovpDescripcion : civicaDescripcion)[cual] : null
      valores.push(cual)
      return filaAlumno(i, alumno.nombre, [...comportamiento ? [] : [celda(cual)], celda(descripcion, 'text-desc')])
    })
    const stats = estadisticas(categorias, valores, 'especial')
    const trimestre = t?.nombre || nombresTrimestres[pos]
    return {
      trimestre, reporte_titulo: `${nombreMateria(config.asignacion)} · ${trimestre}`,
      estudiantes_rows_html: filas.join('') || sinFilas(lectura ? 6 : comportamiento ? 3 : 4),
      stats_rows_html: stats.filas, stats_total_n: stats.total, stats_total_p: stats.porcentaje, chart_svg: stats.grafico,
    }
  }) }
}

const fechasTrimestre = (t?: Trimestre) => fechas(t?.fecha_inicio, t?.fecha_fin)

function reporteAsistencia(config: Config) {
  const { datos, anual, trimestres, periodo } = config
  const hoy = fechaLocal()
  const sesiones = sesionesDentroDelCalendario(datos.sesiones, periodo, trimestres).map(s => ({ trimestre: s.trimestre_id, fecha: s.fecha, presentePorDefecto: cuentaPresentePorDefecto(s.fecha, hoy),
    marcas: new Map(s.marcas_asistencia.map(m => [m.matricula_id, m.estado])) }))
  const valores: EstadoAsistencia[] = []
  const grupos = (anual ? [1, 2, 3] : trimestres.map(t => t.numero)).map(n => {
    const id = trimestres.find(t => t.numero === n)?.id_trimestre
    return sesiones.filter(s => s.trimestre === id)
  })
  let asistencias = 0
  const filas = datos.alumnos.map((alumno, i) => {
    const total = { P: 0, AT: 0, FI: 0, FJ: 0 }
    const porTermino = grupos.map(grupo => {
      let faltas = 0
      let registros = 0
      for (const sesion of grupo) {
        const aplicabilidad = aplicabilidadAsistencia(alumno.vigencias ?? [], sesion.fecha)
        if (aplicabilidad === 'fuera') continue
        const estado = sesion.marcas.get(alumno.id) ?? (aplicabilidad === 'vigente' && sesion.presentePorDefecto ? 'P' : undefined)
        if (!estado) continue
        registros++
        total[estado]++
        valores.push(estado)
        if (estado === 'FI' || estado === 'FJ') faltas++
      }
      return registros ? [celda(registros), celda(faltas), celda(pct(registros - faltas, registros))]
        : [celda(null), celda(null), celda(null)]
    })
    const registros = total.P + total.AT + total.FI + total.FJ
    const asistidas = total.P + total.AT
    asistencias += asistidas
    const alerta = registros > 0 && total.FI / registros > 0.10
    return filaAlumno(i, alumno.nombre, [...(anual ? porTermino.flat() : []), celda(registros || null),
      ...asistenciaCategorias.map(c => celda(registros ? total[c.clave as EstadoAsistencia] : null)),
      celda(pct(asistidas, registros), 'bold'), celda(registros ? alerta ? 'Seguimiento' : 'Normal' : null,
        alerta ? 'obs-seguimiento' : 'obs-normal')])
  })
  const stats = estadisticas(asistenciaCategorias, valores, 'asistencia')
  const porcentaje = pct(asistencias, valores.length)
  return { archivo: anual ? 'reporte_asistencia_anual' : 'reporte_asistencia_trimestral', hojas: [{
    rows_html: filas.join('') || sinFilas(anual ? 18 : 9), stats_rows_html: stats.filas, chart_svg: stats.grafico,
    porcentaje_general_asistencia: porcentaje, porcentaje_general_anual_asistencia: porcentaje,
    periodo: fechasTrimestre(trimestres[0]), periodo_anual: fechas(periodo.fecha_inicio, periodo.fecha_fin),
    periodo_t1: fechasTrimestre(trimestres.find(t => t.numero === 1)),
    periodo_t2: fechasTrimestre(trimestres.find(t => t.numero === 2)),
    periodo_t3: fechasTrimestre(trimestres.find(t => t.numero === 3)),
  }] }
}

export async function generarReporte(config: Config) {
  const { asignacion: a, periodo, institucion, trimestres, anual, tipo, datos } = config
  const perfil = perfilDelCuaderno(a.curso_id, a.asignatura_id) as Perfil
  const resultado = tipo === 'asistencia' ? reporteAsistencia(config)
    : perfil === 'elemental' || perfil === 'numerico' ? reporteNotas(config, perfil) : reporteEspecial(config, perfil)
  const docente = nombreDocente(a)
  const firmas = config.firmas ?? {}
  const rector = firmas.rector ?? firmaRectorado(institucion.rector)
  const asignatura = nombreMateria(a)
  const curso = a.curso.nombre
  const paralelo = a.paralelo.nombre
  const anio = nombrePeriodo(periodo)
  const fecha = new Intl.DateTimeFormat('es-EC', { dateStyle: 'short', timeZone: 'America/Guayaquil' }).format(new Date())
  const trimestre = anual ? 'Anual' : trimestres[0]?.nombre
  const titulo = `${tipo === 'asistencia' ? 'Asistencia' : asignatura} · ${curso} ${paralelo} · ${trimestre} · ${anio}`
  const nombrePdf = nombreDePdf(asignatura, `${curso} ${paralelo}`, nombreCompletoDocente(a))
  const { institucional: logoInst, mineduc: logoMin } = config.logos
  const img = (src: string, alt: string) => `<img src="${escapar(src)}" class="logo-img" alt="${alt}">`
  const campos = {
    institucion_nombre: institucion.nombre, institucion_subtitulo: institucion.codigo_amie ? `AMIE ${institucion.codigo_amie}` : '',
    docente, docente_nombre: docente, asignatura, asignatura_nombre: asignatura, curso, curso_nombre: curso, paralelo,
    paralelo_nombre: paralelo, nivel: nivelCurso(a.curso_id), fecha, fecha_emision: fecha, trimestre,
    anio_lectivo: anio, periodo_lectivo: anio, rector, firma_rector: rector,
    firma_docente: firmas.docente ?? firmaDocente(a.docente), firma_coordinador: firmas.coordinador,
    tutor: firmas.tutor, firma_tutor: firmas.tutor, reporte_titulo: titulo, logo_inst_src: logoInst, logo_institucion: logoInst,
    logo_mineduc_src: logoMin, logo_ministerio: logoMin, logo_inst_html: img(logoInst, 'Escudo institucional'),
    logo_mineduc_html: img(logoMin, 'Ministerio de Educación'),
  }
  const html = await documento(resultado.archivo, resultado.hojas.map(h => ({ ...campos, ...h })), nombrePdf, {
    comportamiento: perfil === 'comportamiento',
    provisional: tipo === 'notas' && (!anual || datos.cierre?.estado !== 'cerrado'),
  })
  return { html, titulo, nombrePdf, cerrado: datos.cierre?.estado === 'cerrado' }
}
