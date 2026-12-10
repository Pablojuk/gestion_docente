import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { pilotAuthentication, type LocalUnlockResult, type PilotSession } from './pilotAuthentication'

const messages = {
  signedOut: 'Inicia sesión con tu cuenta sintética.',
  credentials: 'Comprueba el correo de prueba y la contraseña.',
  signOutFirst: 'Cierra la sesión para entrar con otra cuenta.',
  expired: 'La sesión venció. Vuelve a iniciar sesión.',
  revoked: 'La sesión perdió su autorización. Vuelve a iniciar sesión.',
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
  const inFlight = useRef(false)
  const currentRequest = useRef(0)

  const run = useCallback(async (operation: () => Promise<PilotSession>) => {
    if (inFlight.current) return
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
      setBusy(false)
    }
  }, [])

  useEffect(() => {
    if (!online) {
      currentRequest.current += 1
      setSession(current => current.status === 'online' ? { status: 'unavailable' } : current)
      return
    }
    const refresh = () => {
      if (!document.hidden) void run(() => pilotAuthentication.validate())
    }
    refresh()
    const timer = window.setInterval(refresh, 30_000)
    const listener = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) refresh()
      else {
        currentRequest.current += 1
        setSession(current => current.status === 'online' ? { status: 'unavailable' } : current)
      }
    }).catch(() => undefined)
    return () => {
      window.clearInterval(timer)
      void listener.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [online, run])

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!online || inFlight.current) return
    const form = event.currentTarget
    const input = form.elements.namedItem('password') as HTMLInputElement
    const email = String(new FormData(form).get('email') ?? '').trim()
    const password = input.value
    input.value = ''
    setLogoutNotice('')
    void run(() => pilotAuthentication.signIn({ email, password }))
  }

  function signOut() {
    setUnlockNotice('')
    void run(async () => {
      const result = await pilotAuthentication.signOut()
      setLogoutNotice(result.remoteClosed ? '' : 'La sesión local se cerró. No se pudo confirmar el cierre en el servidor.')
      return result
    })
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
            <button type="button" onClick={signOut} disabled={busy}>Cerrar sesión</button>
          </>
        ) : (
          <>
            <p role="status">{busy ? 'Verificando sesión…' : messages[session.status]}</p>
            {logoutNotice && <p role="status">{logoutNotice}</p>}
            <form className="auth-form" autoComplete="off" onSubmit={signIn}>
              <label>Correo de prueba<input name="email" type="email" required maxLength={254} /></label>
              <label>Contraseña<input name="password" type="password" required maxLength={1024} /></label>
              <button type="submit" disabled={!online || busy}>Ingresar</button>
            </form>
            {session.status === 'unavailable' || session.status === 'signOutFirst' ? (
              <button type="button" onClick={signOut} disabled={busy}>Cerrar sesión local</button>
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
      <footer role="status">{online ? 'Conexión disponible' : 'Sin conexión · Acceso bloqueado'}</footer>
    </div>
  )
}
