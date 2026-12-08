import { prefijoCertificado } from '../../lib/rutas-compartidas'
import { supabase } from '../../lib/supabase'

export const esTokenCertificado = (token: string) => /^[0-9a-f]{64}$/.test(token)

type Enlace = { url: string; venceEn: string }
type EnlaceDB = { token?: unknown; vence_en?: unknown }

const origen = () => new URL(import.meta.env.BASE_URL, window.location.origin)
const carpetaLogos = () => new URL('assets/', origen())
const elementosPermitidos = new Set([
  'abbr', 'article', 'aside', 'b', 'br', 'caption', 'col', 'colgroup', 'div', 'footer',
  'h1', 'h2', 'h3', 'h4', 'header', 'hr', 'i', 'img', 'li', 'main', 'ol', 'p', 'section',
  'small', 'span', 'strong', 'style', 'table', 'tbody', 'td', 'tfoot', 'th', 'thead', 'tr', 'ul',
])
const atributosPermitidos = new Set([
  'alt', 'aria-label', 'class', 'colspan', 'height', 'id', 'lang', 'rowspan', 'scope', 'style', 'title', 'width',
])

export function certificadoParaCompartir(html: string) {
  const plantilla = document.createElement('template')
  plantilla.innerHTML = html
  plantilla.content.querySelectorAll('[data-cert-field="student-id"]').forEach(nodo => nodo.parentElement?.remove())

  const logos = new Map(['ueeh-logo.webp', 'ministerio-logo.png'].flatMap(archivo => {
    const url = new URL(archivo, carpetaLogos())
    return [[url.href, url.href], [url.pathname, url.href]]
  }))
  for (const nodo of plantilla.content.querySelectorAll('*')) {
    if (!elementosPermitidos.has(nodo.localName) || nodo.namespaceURI !== 'http://www.w3.org/1999/xhtml') {
      nodo.remove()
      continue
    }
    const src = nodo.getAttribute('src')
    for (const atributo of [...nodo.attributes]) {
      if (!atributosPermitidos.has(atributo.name)) nodo.removeAttribute(atributo.name)
    }
    if (nodo.localName === 'img') {
      const url = logos.get(src ?? '')
      if (url) nodo.setAttribute('src', url)
      else nodo.remove()
    }
  }

  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src ${carpetaLogos().href}; base-uri 'none'; form-action 'none'">
    <title>Certificado compartido</title></head><body>${plantilla.innerHTML}</body></html>`
}

export async function crearEnlace(matricula: string, corte: string, html: string): Promise<Enlace> {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('crear_enlace_certificado', {
    p_matricula: matricula, p_corte: corte, p_html: certificadoParaCompartir(html),
  })
  const enlace = data as EnlaceDB | null
  if (error || typeof enlace?.token !== 'string' || !esTokenCertificado(enlace.token)
    || typeof enlace.vence_en !== 'string' || !Number.isFinite(Date.parse(enlace.vence_en))) {
    throw new Error('No se pudo generar el enlace. Intenta nuevamente.')
  }
  const url = origen()
  url.hash = prefijoCertificado + enlace.token
  return { url: url.href, venceEn: enlace.vence_en }
}

export async function revocarEnlace(matricula: string, corte: string) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('revocar_enlace_certificado', { p_matricula: matricula, p_corte: corte })
  if (error) throw new Error('No se pudo desactivar el enlace. Intenta nuevamente.')
  return data === true
}

export async function leerCertificado(token: string, signal: AbortSignal) {
  if (!esTokenCertificado(token)) return null
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('leer_certificado_compartido', { p_token: token }).abortSignal(signal)
  if (error) throw new Error('No se pudo cargar el certificado. Intenta nuevamente.')
  return typeof data === 'string' ? certificadoParaCompartir(data) : null
}
