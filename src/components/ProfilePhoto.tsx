import { useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase'

const BUCKET = 'fotografias-perfil'
const MAX_INPUT = 12 * 1024 * 1024
const MAX_UPLOAD = 256 * 1024
const FORMATS = ['image/jpeg', 'image/png', 'image/webp']

async function optimizePhoto(file: File) {
  if (!FORMATS.includes(file.type) || !file.size || file.size > MAX_INPUT) {
    throw new Error('Selecciona una imagen JPEG, PNG o WebP de hasta 12 MB.')
  }
  const header = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const ascii = (start: number, length: number) => String.fromCharCode(...header.slice(start, start + length))
  const matchingFormat = file.type === 'image/jpeg' ? header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff
    : file.type === 'image/png' ? [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => header[i] === b)
      : ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP'
  if (!matchingFormat) throw new Error('El contenido del archivo no coincide con el formato elegido.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('No se pudo leer la imagen elegida.')
  })
  try {
    if (bitmap.width * bitmap.height > 40_000_000) throw new Error('La imagen tiene demasiados píxeles.')
    const ratio = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio))
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw new Error('Este navegador no pudo preparar la imagen.')
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const quality of [0.82, 0.65, 0.5]) {
      const result = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (result?.type === 'image/jpeg' && result.size <= MAX_UPLOAD) return result
    }
    throw new Error('No se pudo reducir la imagen al tamaño permitido.')
  } finally {
    bitmap.close()
  }
}

export function useProfilePhoto(owner: string) {
  const [photo, setPhoto] = useState<{ owner: string; blob: Blob | null }>()
  const [url, setUrl] = useState<{ owner: string; value: string }>()
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const request = useRef(0)
  const changing = useRef(false)
  const revision = useRef<string | null>(null)
  const path = owner + '/avatar.jpg'

  useEffect(() => {
    revision.current = null
    changing.current = false
    setBusy(false)
    setMessage('')
    const refresh = async () => {
      if (document.visibilityState === 'hidden' || changing.current || !supabase) return
      const id = ++request.current
      try {
        const { data: { session } } = await supabase.auth.getSession()
        if (session?.user.id !== owner || id !== request.current) return
        const fetchPhoto = (operation: 'info' | 'authenticated') => fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/storage/v1/object/${operation}/${BUCKET}/${path}?v=${Date.now()}`,
          { cache: 'no-store', headers: {
            apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
            Authorization: `Bearer ${session.access_token}`,
          } },
        )
        const response = await fetchPhoto('info')
        if (id !== request.current) return
        if (!response.ok) {
          const error = await response.json().catch(() => ({}))
          if (id === request.current && (response.status === 404 || String(error.statusCode) === '404')) {
            revision.current = null
            setPhoto({ owner, blob: null })
          }
          return
        }
        const metadata = await response.json()
        const version = metadata.etag ?? metadata.updated_at ?? metadata.last_modified
        if (id !== request.current || (version && version === revision.current)) return
        const image = await fetchPhoto('authenticated')
        if (!image.ok || Number(image.headers.get('Content-Length')) > MAX_UPLOAD) return
        const blob = await image.blob()
        if (id === request.current && blob.type === 'image/jpeg' && blob.size <= MAX_UPLOAD) {
          revision.current = version ?? null
          setPhoto({ owner, blob })
        }
      } catch {
        // Retain the last confirmed photograph until connectivity returns.
      }
    }
    void refresh()
    const timer = window.setInterval(() => void refresh(), 60_000)
    window.addEventListener('focus', refresh)
    window.addEventListener('online', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      request.current++
      window.clearInterval(timer)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('online', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [owner, path])

  useEffect(() => {
    if (!photo?.blob || photo.owner !== owner) return
    const value = URL.createObjectURL(photo.blob)
    setUrl({ owner, value })
    return () => URL.revokeObjectURL(value)
  }, [photo, owner])

  async function change(file: File | null) {
    if (changing.current || !supabase) return
    const id = ++request.current
    changing.current = true
    setBusy(true)
    setMessage('')
    try {
      const blob = file ? await optimizePhoto(file) : null
      if (id !== request.current) return
      const storage = supabase.storage.from(BUCKET)
      const { error } = blob
        ? await storage.upload(path, blob, { upsert: true, contentType: 'image/jpeg', cacheControl: '0' })
        : await storage.remove([path])
      if (error) {
        if (id === request.current) setMessage('No se pudo guardar el cambio de fotografía. Verifica la conexión.')
        return
      }
      if (id === request.current) {
        revision.current = null
        setPhoto({ owner, blob })
        setMessage(blob ? 'Fotografía actualizada.' : 'Fotografía eliminada.')
      }
    } catch (error) {
      if (id === request.current) setMessage(error instanceof Error ? error.message : 'No se pudo preparar la fotografía.')
    } finally {
      if (id === request.current) {
        changing.current = false
        setBusy(false)
      }
    }
  }

  return { photoUrl: photo?.owner === owner && photo.blob && url?.owner === owner ? url.value : undefined, busy, message, change }
}
