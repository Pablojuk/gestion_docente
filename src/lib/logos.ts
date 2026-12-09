import { supabase } from './supabase'

const bucket = 'identidad-grafica'
const formatos = ['image/png', 'image/jpeg', 'image/webp']
const maxBytes = 5 * 1024 * 1024
const patronRuta = /^(institucional|mineduc)\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\.png$/

export const archivosLogo = { institucional: 'ueeh-logo.webp', mineduc: 'ministerio-logo.png' } as const
export type TipoLogo = keyof typeof archivosLogo
export type Logos = Record<TipoLogo, string>

const campos = { institucional: 'logo_path', mineduc: 'logo_ministerio_path' } as const
const carpetaActivos = new URL(`${import.meta.env.BASE_URL}assets/`, window.location.origin)
const baseStorage = supabase?.storage.from(bucket).getPublicUrl('').data.publicUrl

export const logosOriginales: Logos = {
  institucional: new URL(archivosLogo.institucional, carpetaActivos).href,
  mineduc: new URL(archivosLogo.mineduc, carpetaActivos).href,
}

export const fuentesLogos = [carpetaActivos.href, baseStorage].filter(Boolean).join(' ')

export function urlLogoPermitida(src: string | null) {
  if (!src) return undefined
  const original = Object.values(logosOriginales).find(url => src === url || src === new URL(url).pathname)
  if (original) return original
  if (baseStorage && src.startsWith(baseStorage) && patronRuta.test(src.slice(baseStorage.length))) return src
}

function urlLogo(tipo: TipoLogo, ruta: unknown) {
  return baseStorage && typeof ruta === 'string' && ruta.startsWith(tipo + '/') && patronRuta.test(ruta)
    ? baseStorage + ruta : logosOriginales[tipo]
}

export async function cargarLogos(signal: AbortSignal): Promise<Logos> {
  const resultado = await supabase?.rpc('identidad_grafica_publica').abortSignal(signal)
  if (resultado?.error) throw resultado.error
  return {
    institucional: urlLogo('institucional', resultado?.data?.logo_path),
    mineduc: urlLogo('mineduc', resultado?.data?.logo_ministerio_path),
  }
}

async function prepararImagen(archivo: File) {
  if (!formatos.includes(archivo.type) || archivo.size === 0 || archivo.size > maxBytes) {
    throw new Error('Elige una imagen PNG, JPG o WebP de hasta 5 MB.')
  }

  const imagen = await createImageBitmap(archivo).catch(() => {
    throw new Error('No se pudo abrir la imagen. Prueba con otro archivo.')
  })

  try {
    const escala = Math.min(1, 1024 / Math.max(imagen.width, imagen.height))
    const lienzo = document.createElement('canvas')
    lienzo.width = Math.max(1, Math.round(imagen.width * escala))
    lienzo.height = Math.max(1, Math.round(imagen.height * escala))
    const contexto = lienzo.getContext('2d')
    contexto?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height)
    const png = contexto && await new Promise<Blob | null>(resolve => lienzo.toBlob(resolve, 'image/png'))
    if (!png || png.size > maxBytes) throw new Error('No se pudo preparar la imagen. Prueba con otro archivo.')
    return png
  } finally {
    imagen.close()
  }
}

export async function guardarLogo(tipo: TipoLogo, archivo: File) {
  if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
  const imagen = await prepararImagen(archivo)
  const ruta = `${tipo}/${crypto.randomUUID()}.png`

  const { error: errorSubida } = await supabase.storage.from(bucket).upload(ruta, imagen, {
    contentType: 'image/png', cacheControl: '31536000',
  })
  if (errorSubida) throw new Error('No se pudo subir la imagen. Intenta nuevamente.')

  const campo = campos[tipo]
  const { error } = await supabase.from('institucion').update({ [campo]: ruta })
    .eq('singleton', true).select(campo).single()
  if (error) throw new Error('No se pudo actualizar el logo. Intenta nuevamente.')
  return urlLogo(tipo, ruta)
}
