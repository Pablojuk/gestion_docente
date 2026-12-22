import { cargarLogos, fuentesLogos, logosOriginales, urlLogoPermitida } from '../../lib/logos'
import { prefijoCertificado, prefijoCertificadoPublico } from '../../lib/rutas-compartidas'
import { supabase } from '../../lib/supabase'

export const esTokenCertificado = (token: string) => /^[0-9a-f]{64}$/.test(token)

type Enlace = { url: string; venceEn: string }
type EnlaceDB = { token?: unknown; vence_en?: unknown }

const preproduccion = import.meta.env.VITE_PREPRODUCCION === 'true'
const origen = () => new URL(import.meta.env.BASE_URL, window.location.origin)
const elementosPermitidos = new Set([
  'abbr', 'article', 'aside', 'b', 'br', 'caption', 'col', 'colgroup', 'dd', 'div', 'dl', 'dt', 'footer',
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
  plantilla.content.querySelectorAll('aside.observaciones').forEach(nodo => nodo.remove())
  for (const titulo of plantilla.content.querySelectorAll('section > h2')) {
    if (titulo.textContent?.trim() === 'Observaciones y recomendaciones de aprendizaje') titulo.parentElement?.remove()
  }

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
      const url = urlLogoPermitida(src)
      if (url) nodo.setAttribute('src', url)
      else nodo.remove()
    }
  }

  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src ${fuentesLogos}; base-uri 'none'; form-action 'none'">
    <title>Certificado compartido</title></head><body>${plantilla.innerHTML}</body></html>`
}

export type SeleccionFirmas = { tutor?: string; rector?: string }

export async function crearEnlace(matricula: string, corte: string, firmas: SeleccionFirmas): Promise<Enlace> {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const contexto = { p_matricula: matricula, p_corte: corte, p_tutor: firmas.tutor || null, p_rector: firmas.rector || null }
  const { data, error } = await (preproduccion
    ? supabase.rpc('gestionar_certificado_publico', { ...contexto, p_accion: 'crear' })
    : supabase.rpc('emitir_certificado_compartido', contexto))
  const enlace = data as EnlaceDB | null
  if (error || typeof enlace?.token !== 'string' || !esTokenCertificado(enlace.token)
    || typeof enlace.vence_en !== 'string' || !Number.isFinite(Date.parse(enlace.vence_en))) {
    throw new Error(error?.message ?? 'No se pudo generar el enlace. Intenta nuevamente.')
  }
  const url = origen()
  url.hash = (preproduccion ? prefijoCertificadoPublico : prefijoCertificado) + enlace.token
  return { url: url.href, venceEn: enlace.vence_en }
}

export async function revocarEnlace(matricula: string, corte: string) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const contexto = { p_matricula: matricula, p_corte: corte }
  const { data, error } = await (preproduccion
    ? supabase.rpc('gestionar_certificado_publico', { ...contexto, p_accion: 'revocar' })
    : supabase.rpc('revocar_enlace_certificado', contexto))
  if (error) throw new Error('No se pudo desactivar el enlace. Intenta nuevamente.')
  return data === true
}

export async function leerCertificado(token: string, signal: AbortSignal) {
  if (!esTokenCertificado(token)) return null
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('consultar_certificado_compartido', { p_token: token }).abortSignal(signal)
  if (error) throw new Error('No se pudo cargar el certificado. Intenta nuevamente.')
  if (!data || typeof data.vence_en !== 'string') return null
  if (typeof data.html === 'string') return { html: certificadoParaCompartir(data.html), venceEn: data.vence_en }
  if (data.instantanea?.esquema !== 1) return null
  const [{ renderizarInstantanea }, logos] = await Promise.all([
    import('./instantanea'), cargarLogos(signal).catch(() => logosOriginales),
  ])
  const html = await renderizarInstantanea(data.instantanea, logos)
  return { html: certificadoParaCompartir(html), venceEn: data.vence_en }
}

export async function leerCertificadoPublico(token: string, signal: AbortSignal) {
  const errores: Record<string, string> = {
    invalido: 'El enlace del certificado es inválido.',
    vencido: 'El enlace del certificado venció. Solicita uno nuevo al docente.',
    revocado: 'El enlace del certificado fue revocado.',
    limitado: 'Se alcanzó el límite de consultas. Intenta de nuevo en un minuto.',
  }
  if (!esTokenCertificado(token)) throw new Error(errores.invalido)
  const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const respuesta = await fetch(new URL('/rest/v1/rpc/leer_certificado_publico', import.meta.env.VITE_SUPABASE_URL), {
    method: 'POST',
    headers: {
      apikey: clave, 'Content-Type': 'application/json',
      ...(clave.startsWith('eyJ') ? { Authorization: `Bearer ${clave}` } : {}),
    },
    body: JSON.stringify({ p_token: token }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]),
    cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
  })
  if (!respuesta.ok) throw new Error('No se pudo comprobar el enlace. Intenta nuevamente.')
  const datos = await respuesta.json()
  if (datos.estado !== 'vigente') throw new Error(errores[datos.estado] ?? errores.invalido)
  const [{ renderizarInstantanea }, logos] = await Promise.all([
    import('./instantanea'), cargarLogos(signal).catch(() => logosOriginales),
  ])
  return { html: certificadoParaCompartir(await renderizarInstantanea(datos.instantanea, logos)), venceEn: datos.vence_en as string }
}
