import { useState, type FormEvent } from 'react'
import { KeyRound, ShieldCheck, AlertCircle, LoaderCircle } from 'lucide-react'

export function RequiredPasswordPage({ onSubmit, onSignOut }: { onSubmit: (password: string) => Promise<void>; onSignOut: () => Promise<void> }) {
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    if (password.length < 10) { setError('La contraseña debe tener al menos 10 caracteres.'); return }
    if (password !== confirmation) { setError('Las contraseñas no coinciden.'); return }
    setBusy(true)
    try { await onSubmit(password) } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo actualizar la contraseña.') } finally { setBusy(false) }
  }
  return <main className="required-password-screen">
    <section className="required-password-card">
      <div className="required-password-icon"><KeyRound size={24}/></div>
      <span className="eyebrow">SEGURIDAD DE LA CUENTA</span>
      <h1>Actualiza tu contraseña</h1>
      <p>El administrador te entregó una contraseña temporal. Antes de continuar, crea una contraseña personal que solo tú conozcas.</p>
      <form onSubmit={submit}>
        <label>Nueva contraseña<input type="password" autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={10} required/></label>
        <label>Confirmar nueva contraseña<input type="password" autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} minLength={10} required/></label>
        {error && <div className="required-password-error"><AlertCircle size={15}/>{error}</div>}
        <button className="teachers-primary-button" type="submit" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={14}/> Guardando…</> : 'Guardar contraseña y continuar'}</button>
      </form>
      <div className="required-password-note"><ShieldCheck size={15}/> No compartas tu contraseña con otras personas.</div>
      <button className="required-password-signout" onClick={()=>void onSignOut()} disabled={busy}>Cerrar sesión</button>
    </section>
  </main>
}
