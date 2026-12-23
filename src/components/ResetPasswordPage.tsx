import { useLogos } from './LogosProvider'
import { useState, type FormEvent } from 'react'
import { ArrowRight, CheckCircle2, Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { mensajeCambioContrasena } from '../auth/mensajes'

type ResetPasswordPageProps = {
  onBackToLogin: () => Promise<void>
  onFinish: () => Promise<void>
}

export function ResetPasswordPage({ onBackToLogin, onFinish }: ResetPasswordPageProps) {
  const { logos } = useLogos()
  const { user, passwordRecovery, passwordUpdated, updatePassword } = useAuth()
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [actionError, setActionError] = useState('')

  const canSetPassword = passwordRecovery && Boolean(user)
  const errorCode = new URLSearchParams(window.location.search).get('error_code')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    setActionError('')

    if (password.length < 10) {
      setError('La contraseña debe tener al menos 10 caracteres.')
      return
    }
    if (password !== confirmPassword) {
      setError('Las contraseñas no coinciden.')
      return
    }

    setBusy(true)
    try {
      await updatePassword(password)
    } catch (cause) {
      setError(mensajeCambioContrasena(cause))
    } finally {
      setBusy(false)
    }
  }

  async function handleBack() {
    setBusy(true)
    setActionError('')
    try {
      await onBackToLogin()
    } catch {
      setActionError('No se pudo regresar al inicio de sesión. Inténtalo nuevamente.')
    } finally {
      setBusy(false)
    }
  }

  async function handleFinish() {
    setBusy(true)
    setActionError('')
    try {
      await onFinish()
    } catch {
      setActionError('La contraseña se actualizó. No se pudo cerrar la sesión actual; inténtalo nuevamente.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-screen">
      <div className="login-decoration decoration-one" />
      <div className="login-decoration decoration-two" />
      <section className="login-layout password-layout">
        <div className="login-story">
          <div className="login-brand">
            <img className="brand-crest" src={logos.institucional} alt="Escudo de la Unidad Educativa Emiliano Hinostroza" />
            <div><strong>Gestión Docente</strong><span>PLATAFORMA ACADÉMICA</span></div>
          </div>
          <div className="story-copy">
            <span className="eyebrow light">SEGURIDAD DE LA CUENTA</span>
            <h1>Protegemos tu acceso institucional.</h1>
            <p>Establece una contraseña personal para ingresar a la plataforma académica de forma segura.</p>
          </div>
          <div className="story-foot"><ShieldCheck size={17} /> Tu contraseña se administra mediante Supabase Auth.</div>
          <img className="ministry-logo login-ministry-logo" src={logos.mineduc} alt="Ministerio de Educación, Deporte y Cultura del Ecuador" />
        </div>

        <div className="login-panel-wrap">
          {passwordUpdated ? (
            <section className="login-panel">
              <div className="login-panel-icon password-success-icon"><CheckCircle2 size={22} /></div>
              <span className="eyebrow">PROCESO COMPLETADO</span>
              <div role="status"><h2>Contraseña actualizada</h2></div>
              <p>Tu nueva contraseña quedó registrada. Cierra esta sesión y vuelve a ingresar con tus credenciales nuevas.</p>
              <div role="alert" aria-atomic="true">{actionError && <div className="form-alert error">{actionError}</div>}</div>
              <button className="primary-button login-submit" type="button" onClick={() => void handleFinish()} disabled={busy}>
                {busy ? 'Procesando…' : 'Ir al inicio de sesión'} <ArrowRight size={16} />
              </button>
            </section>
          ) : canSetPassword ? (
            <form className="login-panel" onSubmit={handleSubmit} aria-busy={busy}>
              <div className="login-panel-icon"><KeyRound size={21} /></div>
              <span className="eyebrow">PRIMER ACCESO</span>
              <h2>Crear contraseña</h2>
              <p>Elige una contraseña personal de al menos 10 caracteres. No la compartas con otras personas.</p>

              <label className="field-label" htmlFor="new-password">Nueva contraseña</label>
              <div className="input-wrap">
                <KeyRound size={17} />
                <input id="new-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Mínimo 10 caracteres" value={password} onChange={event => setPassword(event.target.value)} required minLength={10} />
                <button type="button" className="password-toggle" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button>
              </div>

              <label className="field-label" htmlFor="confirm-password">Confirmar contraseña</label>
              <div className="input-wrap">
                <KeyRound size={17} />
                <input id="confirm-password" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Repite la contraseña" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} required minLength={10} />
              </div>

              <div role="alert" aria-atomic="true">{error && <div className="form-alert error">{error}</div>}</div>
              <button className="primary-button login-submit" type="submit" disabled={busy}>
                {busy ? 'Guardando contraseña…' : 'Guardar contraseña'} {!busy && <ArrowRight size={16} />}
              </button>
              <div className="login-security"><ShieldCheck size={15} /> La contraseña no se guarda en GitHub ni en la base académica.</div>
            </form>
          ) : (
            <section className="login-panel">
              <div className="login-panel-icon"><KeyRound size={21} /></div>
              <span className="eyebrow">ENLACE DE SEGURIDAD</span>
              <h2>Enlace no válido o vencido</h2>
              <p>{errorCode === 'otp_expired' ? 'El enlace ya expiró o fue utilizado. Solicita uno nuevo desde la pantalla de inicio de sesión.' : 'No se detectó una sesión válida de recuperación. Solicita un nuevo enlace desde la pantalla de inicio de sesión.'}</p>
              <div role="alert" aria-atomic="true">{actionError && <div className="form-alert error">{actionError}</div>}</div>
              <button className="primary-button login-submit" type="button" onClick={() => void handleBack()} disabled={busy}>
                {busy ? 'Regresando…' : 'Volver al inicio de sesión'} <ArrowRight size={16} />
              </button>
              <div className="login-security"><ShieldCheck size={15} /> Nunca compartas los enlaces de recuperación.</div>
            </section>
          )}
        </div>
      </section>
    </main>
  )
}
