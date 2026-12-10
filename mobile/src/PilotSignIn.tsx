import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { pilotAuthentication, type LocalUnlockResult, type PilotSession } from './pilotAuthentication'

const messages = {
  signedOut: 'Inicia sesión con tu cuenta sintética.',
  credentials: 'Comprueba el correo de prueba y la contraseña.',
  signOutFirst: 'Cierra la sesión para entrar con otra cuenta.',
  expired: 'La sesión venció. Vuelve a iniciar sesión.',
  revoked: 'La sesión perdió su autorización. Vuelve a iniciar sesión.',
  offline: 'El servidor está fuera de alcance. El permiso local conserva su vigencia si ya estaba autorizado.',
  unavailable: 'No se pudo validar la sesión. Comprueba la conexión o cierra la sesión para iniciar de nuevo.',
}

const unlockMessages: Record<LocalUnlockResult, string> = {
  biometric: 'Biometría fuerte disponible.',
  credential: 'Credencial del dispositivo disponible.',
  noCredential: 'Configura una credencial segura en Android.',
  unavailable: 'El dispositivo no ofrece el desbloqueo criptográfico requerido.',
  locked: 'Desbloqueo local bloqueado.',
  unlocked: 'Operación criptográfica de prueba completada.',
  noPermit: 'Solicita un permiso vigente con la sesión en línea.',
  cancelled: 'Se canceló el desbloqueo.',
  lockout: 'Android bloqueó temporalmente el método de desbloqueo.',
  busy: 'Hay una solicitud de desbloqueo en curso.',
  keyUnavailable: 'La clave requiere una recuperación autorizada.',
}

export function PilotSignIn({ online }: { online: boolean }) {
  const [session, setSession] = useState<PilotSession>({ status: 'signedOut' })
  const [busy, setBusy] = useState(false)
  const [unlockNotice, setUnlockNotice] = useState('')
  const [pendingUnlock, setPendingUnlock] = useState(false)
  const [logoutNotice, setLogoutNotice] = useState('')
  const [closing, setClosing] = useState(false)
  const inFlight = useRef(false)
  const closingRequest = useRef(false)
  const currentRequest = useRef(0)

  const run = useCallback(async (operation: () => Promise<PilotSession>) => {
    if (inFlight.current || closingRequest.current) return
    inFlight.current = true
    const request = ++currentRequest.current
    setBusy(true)
    try {
      const next = await operation()
      if (request === currentRequest.current) setSession(next)
    } catch {
      if (request === currentRequest.current) setSession({ status: 'unavailable' })
    } finally {
      inFlight.current = false
      if (!closingRequest.current) setBusy(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    const validation = pilotAuthentication.addListener('sessionValidated', next => {
      if (active && !closingRequest.current && !inFlight.current && !document.hidden) setSession(next)
    }).catch(() => undefined)
    void validation.then(() => {
      if (active && !document.hidden) void run(() => pilotAuthentication.validate())
    })
    const app = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (!active || isActive) return
      currentRequest.current += 1
      setUnlockNotice('')
      setSession(current => current.status === 'online' ? { status: 'unavailable' } : current)
    }).catch(() => undefined)
    return () => {
      active = false
      void validation.then(handle => handle?.remove()).catch(() => undefined)
      void app.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [run])

  useEffect(() => {
    if (!online) {
      currentRequest.current += 1
      setSession(current => current.status === 'online' ? { status: 'offline' } : current)
    }
  }, [online])

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!online || inFlight.current || closingRequest.current) return
    const form = event.currentTarget
    const input = form.elements.namedItem('password') as HTMLInputElement
    const email = String(new FormData(form).get('email') ?? '').trim()
    const password = input.value
    input.value = ''
    setLogoutNotice('')
    void run(() => pilotAuthentication.signIn({ email, password }))
  }

  async function signOut() {
    if (closingRequest.current) return
    closingRequest.current = true
    currentRequest.current += 1
    setClosing(true)
    setUnlockNotice('')
    try {
      const result = await pilotAuthentication.signOut()
      setSession({ status: result.status })
      setLogoutNotice(!result.localInvalidated || !result.offlineInvalidated
        ? 'Android bloqueó el acceso. No se pudo confirmar la limpieza local.'
        : result.remoteClosed ? '' : 'La sesión local se cerró. No se pudo confirmar el cierre en el servidor.')
    } catch {
      setSession({ status: 'unavailable' })
      setLogoutNotice('No se pudo confirmar el cierre de sesión.')
    } finally {
      closingRequest.current = false
      setClosing(false)
      setBusy(false)
    }
  }

  async function testUnlock(issue: boolean) {
    if (pendingUnlock) return
    setPendingUnlock(true)
    try {
      if (issue) {
        const permit = await pilotAuthentication.requestOfflinePermit()
        setUnlockNotice(permit.status === 'verified' ? 'Permiso de prueba recibido.' : unlockMessages.noPermit)
      } else {
        const result = await pilotAuthentication.requestLocalUnlock()
        const current = result.status === 'unlocked' ? await pilotAuthentication.localUnlockStatus() : result
        setUnlockNotice(unlockMessages[current.status])
      }
    } catch {
      setUnlockNotice(unlockMessages.unavailable)
    } finally {
      setPendingUnlock(false)
    }
  }

  return (
    <div className="pilot">
      <header>
        <p className="app-name">Gestión Docente</p>
        <p className="subtitle">Piloto Android · Cuentas sintéticas</p>
      </header>
      <main aria-labelledby="screen-title">
        <h1 id="screen-title">{session.status === 'online' ? 'Sesión en línea' : 'Iniciar sesión'}</h1>
        {session.status === 'online' ? (
          <>
            <p><strong>{session.identity.teacher.name}</strong></p>
            <p>{session.identity.institution.name} · Docente</p>
            <p>Asignaciones autorizadas: {session.identity.assignments.length}</p>
            <ul className="records">
              {session.identity.assignments.map(assignment => (
                <li key={assignment.id}>
                  <strong>{assignment.course} · {assignment.parallel}</strong>
                  <span>{assignment.subject} · {assignment.period}</span>
                </li>
              ))}
            </ul>
            <button type="button" onClick={signOut} disabled={closing}>Cerrar sesión</button>
          </>
        ) : (
          <>
            <p role="status">{busy ? 'Verificando sesión…' : messages[session.status]}</p>
            {logoutNotice && <p role="status">{logoutNotice}</p>}
            <form className="auth-form" autoComplete="off" onSubmit={signIn}>
              <label>Correo de prueba<input name="email" type="email" required maxLength={254} /></label>
              <label>Contraseña<input name="password" type="password" required maxLength={1024} /></label>
              <button type="submit" disabled={!online || busy || closing}>Ingresar</button>
            </form>
            {session.status === 'offline' || session.status === 'unavailable' || session.status === 'signOutFirst' ? (
              <button type="button" onClick={signOut} disabled={closing}>Cerrar sesión local</button>
            ) : null}
          </>
        )}
        <section aria-label="Prueba de desbloqueo local">
          {session.status === 'online' && (
            <button type="button" disabled={pendingUnlock} onClick={() => void testUnlock(true)}>
              Solicitar permiso de prueba
            </button>
          )}
          <button type="button" disabled={pendingUnlock} onClick={() => void testUnlock(false)}>
            Probar desbloqueo local
          </button>
          {unlockNotice && <p role="status">{unlockNotice}</p>}
        </section>
      </main>
      <footer role="status">{online ? 'Conexión disponible' : 'Sin conexión con el servidor'}</footer>
    </div>
  )
}
