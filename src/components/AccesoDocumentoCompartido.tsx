import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import './certificados.css'

export default function AccesoDocumentoCompartido({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Session | null>()
  const [correo, setCorreo] = useState('')
  const [clave, setClave] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    const cambio = supabase?.auth.onAuthStateChange((_evento, siguiente) => setSesion(siguiente))
    return () => cambio?.data.subscription.unsubscribe()
  }, [])

  async function ingresar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || ocupado) return
    setOcupado(true)
    setError('')
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave })
      if (error) setError('No se pudo iniciar sesión. Comprueba la cuenta verificada por la institución.')
      else setClave('')
    } catch {
      setError('No se pudo establecer la conexión. Intenta nuevamente.')
    } finally {
      setOcupado(false)
    }
  }

  async function salir() {
    const resultado = await supabase?.auth.signOut({ scope: 'local' })
    if (resultado?.error) setError('No se pudo cerrar la sesión. Intenta nuevamente.')
  }

  return <>
    <meta name="robots" content="noindex,nofollow,noarchive" />
    <meta name="referrer" content="no-referrer" />
    {sesion ? <>
      <div className="certificado-publico">
        <button type="button" className="grades-secondary-button" onClick={() => void salir()}>Cambiar de cuenta</button>
        {error && <p role="alert">{error}</p>}
      </div>
      <div key={sesion.user.id}>{children}</div>
    </> : <main className="certificado-publico">
      <title>Acceso a documentos · U.E. Emiliano Hinostroza</title>
      <h1>Consulta de documentos</h1>
      {!supabase ? <p role="alert">Conexión sin configurar.</p>
        : sesion === undefined ? <p role="status">Comprobando sesión…</p>
        : <form className="grades-directory boletines-filtros" onSubmit={ingresar}>
          <p>Ingresa con la cuenta de representante verificada por Rectorado.</p>
          <label><span>Correo electrónico</span><input className="grades-filter" type="email" autoComplete="username"
            required value={correo} onChange={e => setCorreo(e.target.value)} /></label>
          <label><span>Contraseña</span><input className="grades-filter" type="password" autoComplete="current-password"
            required value={clave} onChange={e => setClave(e.target.value)} /></label>
          <button type="submit" className="teachers-primary-button" disabled={ocupado}>Ingresar</button>
          {error && <p role="alert">{error}</p>}
        </form>}
    </main>}
  </>
}
