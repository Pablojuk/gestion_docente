import type { Logos } from '../../lib/logos'
import { esCursoDeDesarrollo, perfilDeDesarrollo } from '../../lib/cuaderno-desarrollo'
import { CIVICA, COMPORTAMIENTO } from '../../lib/cuaderno-elemental'
import { perfilDelCuaderno } from '../../lib/cuaderno-insumos'
import { type Alumno, type Asignacion, type Cierre, type DatosDesarrollo, type Institucion,
  type Periodo, type Trimestre, SIN_DOCENTE } from '../boletines/datos'
import { generarBoletinDesarrollo } from '../boletines/desarrollo'
import { firmaDocente, firmaRectorado, type DocenteFirmante } from '../documentos/firmas'
import type { TotalesAsistencia } from '../documentos/asistencia'
import { notasDelCertificado, type GrupoCertificado, type PuntajePublicado } from './datos'
import { agregarTextosAlDocumento, sugerenciaDesarrollo, sugerenciaGeneral, type ContenidoTexto, type TextoGeneral } from '../informes/textos-generales'
import { generarCertificado } from './documento'

export type Instantanea = {
  esquema: 1
  fecha: string
  alumno: Alumno
  grupo: GrupoCertificado
  periodo: Periodo
  institucion: Institucion
  tutor: DocenteFirmante | null
  rector: DocenteFirmante | null
  corte: string
  trimestres: Trimestre[]
  asignaciones: { asignatura_id: string; nombre: string; docente: DocenteFirmante }[]
  materias: Record<string, string>
  insumosDesarrollo: DatosDesarrollo['cuadernos']
  puntajes: PuntajePublicado[]
  cierres: Record<string, Omit<Cierre['filas'][number], 'id' | 'nombre'>>
  asistencia: Record<string, TotalesAsistencia>
  texto_general?: TextoGeneral | null
  textos?: { parcial: number; observaciones: string; recomendaciones: string }[]
}

export async function renderizarInstantanea(datos: Instantanea, logos: Logos) {
  return (await prepararInstantanea(datos, logos)).html
}

export async function prepararInstantanea(datos: Instantanea, logos: Logos, informe?: 'trimestral' | 'anual', definitivo = true):
Promise<{ html: string; nombrePdf: string; titulo: string; sugerencia?: ContenidoTexto }> {
  const { alumno, grupo, periodo, institucion, trimestres } = datos
  const corte = trimestres.find(t => t.id_trimestre === datos.corte)
  const firmas = {
    tutor: firmaDocente(datos.tutor),
    rector: datos.rector ? firmaDocente(datos.rector) : firmaRectorado(institucion.rector),
  }
  if (esCursoDeDesarrollo(grupo.curso_id)) {
    const asignaciones: Asignacion[] = datos.asignaciones
      .filter(a => perfilDeDesarrollo(grupo.curso_id, a.asignatura_id))
      .map(a => ({ ...grupo, asignatura_id: a.asignatura_id, asignatura: { nombre: a.nombre }, curso: { nombre: grupo.curso_nombre },
        paralelo: { nombre: grupo.paralelo_nombre }, docente_id: 'asignado', docente: a.docente }))
    for (const [id, nombre] of Object.entries(datos.materias)) {
      if (!perfilDeDesarrollo(grupo.curso_id, id) || asignaciones.some(a => a.asignatura_id === id)) continue
      asignaciones.push({ ...grupo, asignatura_id: id, asignatura: { nombre }, curso: { nombre: grupo.curso_nombre },
        paralelo: { nombre: grupo.paralelo_nombre }, docente_id: SIN_DOCENTE, docente: { nombres: '', apellidos: '' } })
    }
    if (!asignaciones.length) throw new Error('El certificado no tiene asignaturas disponibles.')
    const documento = await generarBoletinDesarrollo(asignaciones, institucion, periodo, corte ? [corte] : trimestres,
      !corte, { alumnos: [alumno], cuadernos: datos.insumosDesarrollo }, alumno, firmas, logos, informe ? 'boletin' : 'certificado',
      new Date(datos.fecha + 'T12:00:00-05:00'), !definitivo)
    const texto = datos.texto_general
    return informe !== 'trimestral' ? documento : {
      ...agregarTextosAlDocumento(documento, texto && !texto.automatico ? texto : sugerenciaDesarrollo),
      sugerencia: sugerenciaDesarrollo,
    }
  }

  if (!corte) throw new Error('El certificado no tiene corte configurado.')
  const materiasGrupo = new Map(Object.entries(datos.materias).filter(([id]) => perfilDelCuaderno(grupo.curso_id, id)))
  if (materiasGrupo.has(CIVICA)) materiasGrupo.set(COMPORTAMIENTO, 'Evaluación comportamental')
  const cierrePorMateria = new Map(Object.entries(datos.cierres).map(([id, fila]) => [
    id, new Map([[alumno.id, { ...fila, id: alumno.id, nombre: alumno.nombre }]]),
  ]))
  const notas = notasDelCertificado({
    materiasGrupo, cierrePorMateria, librosPorMateria: new Map(), valoracionesPorMateria: new Map(), proyectos: undefined, vigenciasAsistencia: [], dias: new Map(), incluidos: trimestres,
  }, periodo, grupo, alumno, trimestres, corte, new Set(datos.asignaciones.map(a => a.asignatura_id)), datos)
  const documento = await generarCertificado(grupo, alumno, institucion, periodo, corte, notas, firmas, logos, false, informe, definitivo, datos.textos)
  if (informe !== 'trimestral') return documento
  const sugerencia = sugerenciaGeneral(notas.materias, corte.numero)
  const texto = datos.texto_general
  return { ...agregarTextosAlDocumento(documento, texto && !texto.automatico ? texto : sugerencia), sugerencia }
}
