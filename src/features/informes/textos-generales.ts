import { supabase } from '../../lib/supabase'
import { escalaElemental } from '../../lib/cuaderno-insumos'
import { sugerirTextos } from './sugerencias'
import type { MateriaCertificado } from '../certificados/datos'

export type TextoGeneral = { observaciones: string; recomendaciones: string; automatico: boolean; revision: number }
export type TipoTextoGeneral = 'certificado' | 'trimestral'
export type ContenidoTexto = Pick<TextoGeneral, 'observaciones' | 'recomendaciones'>

export const sugerenciaDesarrollo: ContenidoTexto = {
  observaciones: 'El documento reúne las valoraciones de las destrezas que constan en el registro.',
  recomendaciones: 'Consulta el informe con el docente y acuerda actividades de acompañamiento adecuadas para el nivel.',
}

export function sugerenciaGeneral(materias: MateriaCertificado[], trimestre: number): ContenidoTexto {
  const regulares = materias.filter(m => m.tipo === 'elemental' || m.tipo === 'numerica')
  const notas = regulares.flatMap(m => {
    const valor = m.notas[trimestre - 1]
    if (valor == null) return []
    if (m.tipo === 'elemental') {
      const indice = escalaElemental.findIndex(letra => letra === valor)
      return indice < 0 ? [] : [(indice + 1) * 100]
    }
    const nota = Number(valor.replace(',', '.'))
    return Number.isFinite(nota) ? [Math.round(nota * 100)] : []
  })
  const texto = sugerirTextos(notas.length ? Math.min(...notas) : null,
    notas.length > 0 && notas.length === regulares.length, regulares.some(m => m.tipo === 'elemental'))
  return { observaciones: texto.observacion, recomendaciones: texto.recomendacion }
}

export async function textoDocumentoGeneral(matricula: string, corte: string, tipo: TipoTextoGeneral, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('gestionar_texto_documento_general', {
    p_matricula: matricula, p_corte: corte, p_tipo: tipo, p_accion: 'consultar',
  }).abortSignal(signal)
  if (error) throw new Error(error.message)
  return data as TextoGeneral | null
}

export async function guardarTextoDocumentoGeneral(
  matricula: string, corte: string, tipo: TipoTextoGeneral, accion: 'guardar' | 'restablecer',
  revision: number, texto: ContenidoTexto,
) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { error } = await supabase.rpc('gestionar_texto_documento_general', {
    p_matricula: matricula, p_corte: corte, p_tipo: tipo, p_accion: accion, p_revision: revision,
    p_observaciones: texto.observaciones, p_recomendaciones: texto.recomendaciones,
  })
  if (error) throw new Error(error.message)
}

export function agregarTextosAlDocumento<T extends { html: string }>(documento: T, textos: ContenidoTexto): T {
  if (!textos.observaciones && !textos.recomendaciones) return documento
  const doc = new DOMParser().parseFromString(documento.html, 'text/html')
  const seccion = doc.createElement('section')
  seccion.style.breakInside = 'avoid'
  const titulo = doc.createElement('h2')
  titulo.textContent = 'Observaciones y recomendaciones de aprendizaje'
  seccion.append(titulo)
  for (const [etiqueta, valor] of [['Observaciones', textos.observaciones], ['Recomendaciones', textos.recomendaciones]]) {
    if (!valor) continue
    const parrafo = doc.createElement('p')
    parrafo.style.whiteSpace = 'pre-wrap'
    parrafo.textContent = etiqueta + '. ' + valor
    seccion.append(parrafo)
  }
  const footer = doc.querySelector('footer')
  if (footer) footer.before(seccion)
  else (doc.querySelector('main') ?? doc.body).append(seccion)
  return { ...documento, html: '<!doctype html>' + doc.documentElement.outerHTML }
}
