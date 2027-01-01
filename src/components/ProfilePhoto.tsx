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
      const storage = supabase.storage.from(BUCKET)
      const { data, error } = await storage.info(path)
      if (id !== request.current) return
      if (error) {
        if ('statusCode' in error && ['404', 'NoSuchKey'].includes(String(error.statusCode))) {
          revision.current = null
          setPhoto({ owner, blob: null })
        }
        return
      }
      const version = data.etag || data.updatedAt || data.lastModified
      if (version && version === revision.current) return
      const image = await storage.download(path)
      if (id === request.current && image.data?.type === 'image/jpeg' && image.data.size <= MAX_UPLOAD) {
        revision.current = version ?? null
        setPhoto({ owner, blob: image.data })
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
