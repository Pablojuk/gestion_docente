import { useLogos } from './LogosProvider'
import { useState, type FormEvent } from 'react'
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { mensajeInicioSesion, mensajeRecuperacion } from '../auth/mensajes'

export function LoginPage() {
  const { logos } = useLogos()
  const { signIn, sendPasswordReset } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [recoverMode, setRecoverMode] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setSuccess('')

    try {
      if (recoverMode) {
        await sendPasswordReset(email.trim())
        setSuccess(mensajeRecuperacion)
      } else {
        await signIn(email.trim(), password)
      }
    } catch (cause) {
      // La respuesta de recuperación no debe distinguir cuentas existentes,
      // no confirmadas ni direcciones para las que el envío haya fallado.
      if (recoverMode) setSuccess(mensajeRecuperacion)
      else setError(mensajeInicioSesion(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="login-screen">
      <div className="login-decoration decoration-one" />
      <div className="login-decoration decoration-two" />
      <section className="login-layout">
        <div className="login-story">
          <div className="login-brand">
            <img className="brand-crest" src={logos.institucional} alt="Escudo de la Unidad Educativa Emiliano Hinostroza" />
            <div><strong>Gestión Docente</strong><span>PLATAFORMA ACADÉMICA</span></div>
          </div>
          <div className="story-copy">
            <span className="eyebrow light">UEEH + CERTI_UEEH</span>
            <h1>La gestión académica, en un solo lugar.</h1>
            <p>Una plataforma integrada para organizar procesos educativos, acompañar el aprendizaje y gestionar documentos institucionales.</p>
          </div>
          <div className="story-foot"><ShieldCheck size={17} /> Acceso protegido para usuarios autorizados</div><img className="ministry-logo login-ministry-logo" src={logos.mineduc} alt="Ministerio de Educación, Deporte y Cultura del Ecuador" />
        </div>

        <div className="login-panel-wrap">
          <form className="login-panel" onSubmit={handleSubmit} aria-busy={busy}>
            <div className="login-panel-icon"><LockKeyhole size={21} /></div>
            <span className="eyebrow">BIENVENIDO</span>
            {import.meta.env.PROD && import.meta.env.VITE_PREPRODUCCION !== 'true' &&
              <a href="https://github.com/Pablojuk/gestion_docente/releases/latest">Descargar Android institucional</a>}
            <h2>{recoverMode ? 'Recuperar acceso' : 'Iniciar sesión'}</h2>
            <p>{recoverMode ? 'Si es la primera vez que ingresas o necesitas recuperar el acceso, te enviaremos un enlace seguro para crear una contraseña.' : 'Ingresa tus credenciales institucionales para continuar.'}</p>

            <label className="field-label" htmlFor="email">Correo electrónico</label>
            <div className="input-wrap"><Mail size={17} /><input id="email" type="email" autoComplete="email" placeholder="nombre@institucion.edu" value={email} onChange={event => setEmail(event.target.value)} required /></div>

            {!recoverMode && <>
              <label className="field-label" htmlFor="password">Contraseña</label>
              <div className="input-wrap"><LockKeyhole size={17} /><input id="password" type={showPassword ? 'text' : 'password'} autoComplete="current-password" placeholder="Ingresa tu contraseña" value={password} onChange={event => setPassword(event.target.value)} required minLength={6} /><button type="button" className="password-toggle" aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShowPassword(value => !value)}>{showPassword ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>
            </>}

            <div role="alert" aria-atomic="true">{error && <div className="form-alert error">{error}</div>}</div>
            <div role="status" aria-atomic="true">{success && <div className="form-alert success">{success}</div>}</div>

            <button className="primary-button login-submit" type="submit" disabled={busy}>
              {busy ? 'Procesando…' : recoverMode ? 'Enviar enlace' : 'Ingresar'}
              {!busy && <ArrowRight size={16} />}
            </button>
            <button className="text-button" type="button" onClick={() => { setRecoverMode(value => !value); setError(''); setSuccess('') }}>
              {recoverMode ? 'Volver al inicio de sesión' : '¿Primera vez o olvidaste tu contraseña?'}
            </button>
            <div className="login-security"><ShieldCheck size={15} /> Tus credenciales se gestionan mediante Supabase Auth.</div>
          </form>
        </div>
      </section>
    </main>
  )
}
