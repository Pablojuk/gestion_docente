import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import type { TipoLogo } from '../lib/logos'
import { useLogos } from './LogosProvider'

export function EditorLogo({ tipo, nombre }: { tipo: TipoLogo; nombre: string }) {
  const { logos, cambiarLogo } = useLogos()
  const archivo = useRef<HTMLInputElement>(null)
  const [subiendo, setSubiendo] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')

  async function seleccionar(imagen?: File) {
    if (!imagen) return
    setSubiendo(true)
    setMensaje('')
    setError('')
    try {
      await cambiarLogo(tipo, imagen)
      setMensaje('Logo actualizado.')
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo actualizar el logo. Intenta nuevamente.')
    } finally {
      setSubiendo(false)
    }
  }

  return <div className="settings-brand-asset">
    <div className="settings-logo-frame"><img src={logos[tipo]} alt={nombre} /></div>
    <div>
      <strong>{nombre}</strong>
      <input type="file" ref={archivo} hidden accept="image/png,image/jpeg,image/webp"
        onChange={event => {
          const imagen = event.currentTarget.files?.[0]
          event.currentTarget.value = ''
          void seleccionar(imagen)
        }} />
      <button type="button" className="settings-logo-button" onClick={() => archivo.current?.click()}
        aria-label={`Cargar imagen de ${nombre}`} disabled={subiendo}>
        <Upload size={15} aria-hidden="true" /> {subiendo ? 'Cargando…' : 'Cargar imagen'}
      </button>
      <span role="status">{mensaje}</span>
      {error && <span role="alert">{error}</span>}
    </div>
  </div>
}
