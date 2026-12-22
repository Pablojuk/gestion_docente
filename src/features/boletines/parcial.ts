import { NOMBRE_CIVICA, cursosElementales, resultadoSocioemocional } from '../../lib/cuaderno-elemental'
import { aLetra, equivalenciaAcademica, notasAplicadas, notaVisible, promedioDelParcial, resultadoDeFila,
  type Insumo, type Parcial } from '../../lib/cuaderno-insumos'
import type { Logos } from '../../lib/logos'
import { supabase } from '../../lib/supabase'
import { firmaRectorado, type Firmas } from '../documentos/firmas'
import { nombreCurso, nombrePeriodo, nivelCurso, type Asignacion, type Institucion, type Periodo, type Trimestre } from './datos'
import { categoriasAcademicas, categoriasElemental, celda, documento, escapar, fila, grupoElemental, nombreDePdf } from './plantilla'

export type AlumnoParcial = { id: string; nombre: string; codigo: string }
type Marcas = { insumos: Insumo[]; notas: Record<string, number> }
type MateriaParcial = Marcas & { id: string; nombre: string; mejoras: Record<string, number> }
export type TextoParcial = { observaciones: string; recomendaciones: string; revision: number }
export type DatosParcial = { materias: MateriaParcial[]; civica: Marcas | null; texto: TextoParcial }
type ContextoParcial = { periodo: Periodo; trimestre: Trimestre; grupo: Asignacion; alumno: AlumnoParcial; parcial: Parcial }

const optativas = new Set(['ASIG-CYT', 'ASIG-RC', 'ASIG-PSI', 'ASIG-QUIS', 'ASIG-MATS'])

export async function cargarNominaParcial(periodo: string, grupo: Asignacion, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('nomina_civica_costa', {
    p_periodo: periodo, p_curso: grupo.curso_id, p_paralelo: grupo.paralelo_id,
  }).order('apellidos').order('nombres').order('id_estudiante').abortSignal(signal)
  if (error || !Array.isArray(data)) throw new Error('No se pudo consultar la nómina del grupo.')
  const filas: { apellidos: string; nombres: string; codigo: string; matriculas: { id_matricula: string }[] }[] = data
  return filas.flatMap(a => a.matriculas.map(m => ({ id: m.id_matricula, nombre: `${a.apellidos}, ${a.nombres}`, codigo: a.codigo })))
}

const argumentos = ({ periodo, trimestre, grupo, alumno, parcial }: ContextoParcial) => ({
  p_periodo: periodo.id_periodo, p_trimestre: trimestre.id_trimestre, p_curso: grupo.curso_id,
  p_paralelo: grupo.paralelo_id, p_matricula: alumno.id, p_parcial: parcial,
})

export async function cargarDatosParcial(contexto: ContextoParcial, signal: AbortSignal): Promise<DatosParcial> {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('consultar_informe_parcial_costa', argumentos(contexto)).abortSignal(signal)
  if (error || !data) throw new Error(error?.message ?? 'No se pudo consultar el parcial.')
  return data as DatosParcial
}

export async function guardarTextoParcial(contexto: ContextoParcial, texto: TextoParcial) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const nuevo = { ...texto, observaciones: texto.observaciones.trim(), recomendaciones: texto.recomendaciones.trim() }
  const { data, error } = await supabase.rpc('guardar_recomendaciones_parcial_costa', {
    ...argumentos(contexto), p_revision: texto.revision, p_observaciones: nuevo.observaciones, p_recomendaciones: nuevo.recomendaciones,
  })
  if (error || typeof data !== 'number') throw new Error(error?.code === 'PT409'
    ? 'Otra sesión guardó cambios. Recarga el informe antes de volver a guardar.'
    : error?.message ?? 'No se pudieron guardar las recomendaciones.')
  return { ...nuevo, revision: data }
}

function filasDeMaterias(datos: DatosParcial, elemental: boolean, parcial: Parcial) {
  return datos.materias.map(materia => {
    const notas = elemental ? materia.notas : notasAplicadas(materia.insumos, materia.notas, materia.mejoras)
    const n = promedioDelParcial(materia.insumos, notas, parcial)
    const cualitativa = elemental || optativas.has(materia.id)
    const letra = n === null ? null : aLetra(n)
    const requiereRefuerzo = n !== null && (elemental ? n < 650 : !cualitativa && n < 700)
    const alcance = cualitativa ? grupoElemental(letra)?.titulo : n === null ? undefined : equivalenciaAcademica(n)?.descripcion
    return {
      nombre: materia.nombre, valoracion: n === null ? 'Pendiente' : cualitativa ? letra : notaVisible(n), alcance,
      pendientes: materia.insumos.length - Object.keys(notas).length,
      requiereRefuerzo,
    }
  })
}

export function sugerenciaParcial(datos: DatosParcial, curso: string, parcial: Parcial) {
  const materias = filasDeMaterias(datos, cursosElementales.has(curso), parcial)
    .filter(m => m.requiereRefuerzo && m.pendientes === 0).map(m => m.nombre)
  return materias.length ? 'Revisar con el equipo docente los resultados formativos y acordar actividades de refuerzo en '
    + materias.join(', ') + '.' : ''
}

export async function generarInformeParcial(contexto: ContextoParcial, institucion: Institucion, datos: DatosParcial,
  firmas: Firmas, logos: Logos) {
  const { alumno, grupo, periodo, trimestre, parcial } = contexto
  const elemental = cursosElementales.has(grupo.curso_id)
  const filas = filasDeMaterias(datos, elemental, parcial)
  const civica = datos.civica
  const puntajeCivica = civica ? resultadoDeFila('civica', civica.insumos, civica.notas).resultado : null
  if (civica) filas.push({
    nombre: NOMBRE_CIVICA, valoracion: puntajeCivica === null ? 'Pendiente' : resultadoSocioemocional(puntajeCivica, false),
    alcance: undefined, pendientes: 0, requiereRefuerzo: false,
  })
  const comportamiento = civica ? resultadoDeFila('comportamiento', civica.insumos, civica.notas).resultado : null
  const nombreParcial = `Parcial ${parcial}`
  const anio = nombrePeriodo(periodo)
  const titulo = `Informe de aprendizaje · ${alumno.nombre} · ${trimestre.nombre} · ${nombreParcial}`
  const nombrePdf = nombreDePdf('Informe de aprendizaje', alumno.nombre, trimestre.nombre, nombreParcial, anio)
  const escala = elemental
    ? categoriasElemental.map(e => ({ clave: e.letras.join(', '), titulo: e.titulo, rango: '' }))
    : categoriasAcademicas
  const html = await documento('informe_aprendizaje_parcial', [{
    institucion_nombre: institucion.nombre, institucion_subtitulo: institucion.codigo_amie ? `AMIE ${institucion.codigo_amie}` : '',
    logo_inst_src: logos.institucional, logo_mineduc_src: logos.mineduc,
    doc_badge_periodo: `${nombreParcial} · ${trimestre.nombre} · Año lectivo ${anio}`,
    doc_estudiante: alumno.nombre, doc_codigo: alumno.codigo, doc_curso: nombreCurso(grupo),
    doc_paralelo_jornada: [grupo.paralelo.nombre, institucion.jornada].filter(Boolean).join(' · '),
    doc_anio: anio, doc_trimestre: trimestre.nombre, doc_parcial: nombreParcial,
    doc_fecha: new Intl.DateTimeFormat('es-EC', { dateStyle: 'short', timeZone: 'America/Guayaquil' }).format(new Date()),
    doc_titulo_tabla: '2. Resultados de aprendizaje del parcial',
    doc_subtitulo_tabla: nivelCurso(grupo.curso_id),
    doc_aviso_alcance: 'Resultados de las actividades formativas registradas para el parcial. Las valoraciones pueden estar pendientes o incompletas.',
    valoracion: elemental ? 'Valoración cualitativa' : 'Valoración del parcial',
    rows_html: filas.length ? filas.map((m, i) => fila([
      celda(i + 1), celda(m.nombre), celda(m.valoracion, 'celda-nota'),
      celda(m.alcance ? m.alcance + (m.pendientes ? ' · Incompleta' : '') : undefined),
    ])).join('') : '<tr><td colspan="4">No hay asignaturas formativas disponibles para el grupo.</td></tr>',
    comportamiento: comportamiento === null ? 'Pendiente de observaciones consensuadas.' : resultadoSocioemocional(comportamiento, true),
    doc_titulo_escala: '4. Escala de valoración de referencia',
    doc_fuente_escala: elemental ? 'Art. 7 · Acuerdo 2026-00082-A' : 'Escala institucional · Art. 8 · Acuerdo 2026-00082-A',
    escala_html: `<div class="escala-grid cols-${escala.length}">${escala.map(e => `<div class="escala-item">
      <strong>${escapar(e.clave)}${e.rango ? ' · ' + escapar(e.rango) : ''}</strong>${escapar(e.titulo)}</div>`).join('')}</div>`,
    observaciones: datos.texto.observaciones || 'Pendiente de revisión del tutor.',
    recomendaciones: datos.texto.recomendaciones || 'Pendiente de revisión del tutor.',
    doc_firma_tutor: firmas.tutor || 'DOCENTE TUTOR/A', firma_rector: firmas.rector || firmaRectorado(institucion.rector) || 'RECTORADO',
    doc_footer_derecho: `Año lectivo ${anio} · Informe individual del parcial`,
  }], nombrePdf)
  return { html, titulo, nombrePdf }
}
