import { useState } from 'react'
import { LogOut, RefreshCw, ShieldAlert } from 'lucide-react'

type AccessDeniedPageProps = {
  message: string
  onSignOut: () => Promise<void>
  onRetryRoles?: () => void
}

export function AccessDeniedPage({ message, onSignOut, onRetryRoles }: AccessDeniedPageProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleSignOut() {
    setBusy(true)
    setError('')
    try {
      await onSignOut()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cerrar la sesión.')
      setBusy(false)
    }
  }

  return (
    <main className="auth-status-screen">
      <section className="auth-status-card">
        <div className="auth-status-icon"><ShieldAlert size={25} /></div>
        <span className="eyebrow">GESTIÓN DOCENTE · UEEH</span>
        <h1>Acceso no habilitado</h1>
        <p>{message}</p>
        {error && <div className="form-alert error">{error}</div>}
        {onRetryRoles && <button className="retry-button" type="button" onClick={onRetryRoles}><RefreshCw size={15} /> Reintentar verificación</button>}
        <button className="primary-button" type="button" onClick={() => void handleSignOut()} disabled={busy}>
          <LogOut size={16} /> {busy ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      </section>
    </main>
  )
}
