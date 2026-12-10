import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export function CambioCorreoDocente() {
  const [correo, setCorreo] = useState<string | null>(null)
  const [estado, setEstado] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let vigente = true
    void supabase?.rpc('mi_cambio_correo_docente').then(({ data, error }) => {
      if (vigente && !error && typeof data === 'string') setCorreo(data)
    })
    return () => { vigente = false }
  }, [])

  if (!correo) return null
  return <section className="grades-directory">
    <p>Administración solicitó actualizar tu correo a <strong>{correo}</strong>.</p>
    <button className="grades-secondary-button" type="button" disabled={busy || estado === 'enviado'} onClick={async () => {
      if (!supabase) return
      setBusy(true)
      try {
        const { error } = await supabase.auth.updateUser({ email: correo }, {
          emailRedirectTo: new URL(import.meta.env.BASE_URL, window.location.origin).href,
        })
        setEstado(error ? 'error' : 'enviado')
      } catch {
        setEstado('error')
      } finally {
        setBusy(false)
      }
    }}>Iniciar confirmación de correo</button>
    {estado && <p role="status">{estado === 'enviado'
      ? 'Revisa los mensajes de confirmación de Supabase Auth.'
      : 'No se pudo confirmar el envío. Vuelve a intentarlo.'}</p>}
  </section>
}
