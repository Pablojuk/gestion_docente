import type { ContenidoTexto } from './textos-generales'
import { renderizarReporteAsignatura, type ReporteAsignatura } from './reporte-asignatura'
import { supabase } from '../../lib/supabase'
import { prefijoInformeAprendizaje, prefijoInformePublico } from '../../lib/rutas-compartidas'
import { cargarLogos, type Logos } from '../../lib/logos'
import type { Parcial } from '../../lib/cuaderno-insumos'
import type { Institucion, Periodo, Trimestre } from '../boletines/datos'
import { generarInformeParcial, type AlumnoParcial, type DatosParcial } from '../boletines/parcial'
import type { GrupoCertificado } from '../certificados/datos'
import type { SeleccionFirmas } from '../certificados/enlaces'
import { prepararInstantanea, type Instantanea } from '../certificados/instantanea'
import { quitarObservacionesDeAprendizaje } from '../certificados/sin-observaciones'
import { firmaDocente, firmaRectorado, type DocenteFirmante } from '../documentos/firmas'

type InformeParcial = {
  clase: 'parcial'
  fecha: string
  definitivo: boolean
  alumno: AlumnoParcial
  grupo: GrupoCertificado
  periodo: Periodo
  trimestre: Trimestre
  parcial: Parcial
  institucion: Institucion
  tutor: DocenteFirmante | null
  rector: DocenteFirmante | null
  datos: DatosParcial
}

export type InformeAprendizaje = InformeParcial | (Instantanea & { clase: 'trimestral' | 'anual'; definitivo: boolean })
export type ContextoInforme = { matricula: string; periodo: string; trimestre: string | null; parcial: Parcial | 0 }
export type Representante = { id: string; correo: string }

function cliente() {
  if (!supabase) throw new Error('Conexión sin configurar.')
  return supabase
}

export async function nominaInformes(periodo: string, grupo: GrupoCertificado, signal: AbortSignal) {
  const { data, error } = await cliente().rpc('nomina_informes', {
    p_periodo: periodo, p_curso: grupo.curso_id, p_paralelo: grupo.paralelo_id,
  }).abortSignal(signal)
  if (error) throw new Error(error.message)
  return data as AlumnoParcial[]
}

export async function representantes(matricula: string, accion: 'listar' | 'vincular' | 'revocar',
  opciones: { correo?: string; usuario?: string; signal?: AbortSignal } = {}) {
  const consulta = cliente().rpc('gestionar_representante_documental', {
    p_matricula: matricula, p_accion: accion, p_correo: opciones.correo, p_usuario: opciones.usuario,
  })
  const { data, error } = await (opciones.signal ? consulta.abortSignal(opciones.signal) : consulta)
  if (error) throw new Error(error.message)
  return data as Representante[]
}

function operacion(contexto: ContextoInforme, accion: 'vista' | 'crear' | 'revocar', firmas: SeleccionFirmas,
  representante?: string, revision?: string) {
  return cliente().rpc('gestionar_informe_aprendizaje', {
    p_matricula: contexto.matricula, p_periodo: contexto.periodo, p_trimestre: contexto.trimestre, p_parcial: contexto.parcial,
    p_accion: accion, p_representante: representante, p_revision: revision, p_tutor: firmas.tutor, p_rector: firmas.rector,
  })
}

export async function consultarInforme(contexto: ContextoInforme, firmas: SeleccionFirmas, signal: AbortSignal) {
  const { data, error } = await operacion(contexto, 'vista', firmas).abortSignal(signal)
  if (error || !data) throw new Error(error?.message ?? 'No se pudo preparar el informe.')
  return data as { informe: InformeAprendizaje; revision: string }
}

export async function compartirInforme(contexto: ContextoInforme, firmas: SeleccionFirmas, representante: string, revision: string) {
  const { data, error } = await operacion(contexto, 'crear', firmas, representante, revision)
  if (error || !data?.token) throw new Error(error?.message ?? 'No se pudo crear el enlace.')
  const url = new URL(window.location.pathname, window.location.origin)
  url.hash = prefijoInformeAprendizaje + data.token
  return { url: url.href, venceEn: data.vence_en as string }
}

export async function revocarInforme(contexto: ContextoInforme, representante?: string) {
  const { data, error } = await operacion(contexto, 'revocar', {}, representante)
  if (error) throw new Error(error.message)
  return data === true
}

export async function leerInforme(token: string, signal: AbortSignal) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null
  const { data, error } = await cliente().rpc('leer_informe_aprendizaje', { p_token: token }).abortSignal(signal)
  if (error) throw new Error('No se pudo consultar el informe. Inicia sesión con la cuenta autorizada e inténtalo nuevamente.')
  if (!data) return null
  const { informe, vence_en } = data as { informe: InformeAprendizaje | ReporteAsignatura; vence_en: string }
  const logos = await cargarLogos(signal)
  const documento = informe.clase === 'asignatura' ? renderizarReporteAsignatura(informe, logos) : await renderizarInformeDeCertificados(informe, logos)
  return { ...documento, vence_en }
}

export async function gestionarInformePublico(contexto: ContextoInforme, accion: 'estado' | 'crear' | 'revocar',
  firmas: SeleccionFirmas, revision: string) {
  const { data, error } = await cliente().rpc('gestionar_enlace_informe_qa', {
    p_matricula: contexto.matricula, p_periodo: contexto.periodo, p_trimestre: contexto.trimestre,
    p_parcial: contexto.parcial, p_accion: accion, p_revision: revision,
    p_tutor: firmas.tutor ?? null, p_rector: firmas.rector ?? null,
  })
  if (error) throw new Error(error.message)
  if (!data?.vence_en) return null
  const url = new URL(import.meta.env.BASE_URL, window.location.origin)
  if (data.token) url.hash = prefijoInformePublico + data.token
  return { url: data.token ? url.href : '', venceEn: data.vence_en as string }
}

export async function leerInformePublico(token: string, signal: AbortSignal) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null
  const { data, error } = await cliente().rpc('leer_enlace_informe_qa', { p_token: token }).abortSignal(signal)
  if (error) throw new Error('No se pudo consultar el informe. Intenta nuevamente.')
  if (data?.estado === 'revocado') throw new Error('El enlace del informe fue revocado.')
  if (data?.estado === 'vencido') throw new Error('El enlace del informe venció.')
  if (data?.estado === 'limitado') throw new Error('Intenta consultar el informe nuevamente en un minuto.')
  if (data?.estado !== 'vigente') return null
  const logos = await cargarLogos(signal)
  return { ...await renderizarInformeDeCertificados(data.informe, logos), vence_en: data.vence_en as string }
}

export async function renderizarInformeDeCertificados(informe: InformeAprendizaje, logos: Logos) {
  const { titulo, nombrePdf, html } = await renderizarInforme(informe, logos)
  const documento = new DOMParser().parseFromString(html, 'text/html')
  quitarObservacionesDeAprendizaje(documento)
  return { titulo, nombrePdf, html: '<!doctype html>' + documento.documentElement.outerHTML }
}

export async function renderizarInforme(informe: InformeAprendizaje, logos: Logos):
Promise<{ html: string; nombrePdf: string; titulo: string; sugerencia?: ContenidoTexto }> {
  if (informe.clase !== 'parcial') return prepararInstantanea(informe, logos, informe.clase, informe.definitivo)
  const { alumno, periodo, trimestre, parcial, institucion, grupo, datos } = informe
  return generarInformeParcial({
    alumno, periodo, trimestre, parcial,
    grupo: { curso_id: grupo.curso_id, paralelo_id: grupo.paralelo_id,
      curso: { nombre: grupo.curso_nombre }, paralelo: { nombre: grupo.paralelo_nombre } },
  }, institucion, datos, {
    tutor: firmaDocente(informe.tutor),
    rector: informe.rector ? firmaDocente(informe.rector) : firmaRectorado(institucion.rector),
  }, logos, !informe.definitivo, new Date(informe.fecha + 'T12:00:00-05:00'))
}
