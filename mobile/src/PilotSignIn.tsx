import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { hasAuthorizedAttendance } from './localAttendance'
import { BookOpenCheck, Eye, EyeOff, KeyRound, LogIn, LogOut, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react'
import { NetworkStatus } from './PilotLayout'
import { PilotDashboard } from './PilotDashboard'
import { pilotAuthentication, type PilotOfflineStatus, type PilotSession } from './pilotAuthentication'

const messages = {
  signedOut: 'Inicia sesión con tu cuenta sintética.',
  credentials: 'El correo o la contraseña son incorrectos.',
  forbidden: 'Esta cuenta no tiene permisos de docente en el piloto.',
  signOutFirst: 'Cierra la sesión anterior para entrar con otra cuenta.',
  expired: 'La sesión con el servidor venció. Vuelve a iniciar sesión para renovarla.',
  revoked: 'La sesión fue revocada. Vuelve a iniciar sesión.',
  offline: 'El servidor está fuera de alcance.',
  unavailable: 'El servidor está temporalmente inaccesible o no pudo verificar la sesión.',
}

const blocked: PilotOfflineStatus = { status: 'blocked' }
const warningSeconds = 60 * 60

export function PilotSignIn({ online }: { online: boolean }) {
  const [preproduction, setPreproduction] = useState(false)
  const [session, setSession] = useState<PilotSession>({ status: 'signedOut' })
  const [permit, setPermit] = useState<PilotOfflineStatus>(blocked)
  const [busy, setBusy] = useState(true)
  const [closing, setClosing] = useState(false)
  const [recovered, setRecovered] = useState(false)
  const [notice, setNotice] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const mounted = useRef(false)
  const command = useRef(0)
  const pending = useRef<number | null>(null)
  const logout = useRef(false)
  const activeAccount = useRef(false)
  const protectedPilot = hasAuthorizedAttendance()

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let active = true
    void NativeApp.getInfo().then(info => {
      if (active) setPreproduction(info.id === 'ec.gestiondocente.piloto.aceptacion')
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  const showSession = useCallback((next: PilotSession, restored: boolean) => {
    if (next.status === 'online') {
      if (!activeAccount.current) setRecovered(restored)
      activeAccount.current = true
    } else if (next.status === 'revoked' || next.status === 'forbidden' || next.status === 'signedOut') {
      setPermit(blocked)
      activeAccount.current = false
      setRecovered(false)
    }
    setSession(next)
  }, [])

  const readPermit = useCallback(async (version: number) => {
    const current = await pilotAuthentication.offlineStatus().catch((): PilotOfflineStatus => blocked)
    if (mounted.current && command.current === version && !logout.current) setPermit(current)
  }, [])

  const run = useCallback(async (operation: () => Promise<PilotSession>, restored = false) => {
    if (pending.current !== null || logout.current) return
    const version = ++command.current
    pending.current = version
    setBusy(true)
    try {
      const next = await operation().catch((): PilotSession => ({ status: 'unavailable' }))
      if (mounted.current && version === command.current) {
        showSession(next, restored)
        await readPermit(version)
      }
    } finally {
      if (pending.current === version) {
        pending.current = null
        if (mounted.current) setBusy(false)
      }
    }
  }, [readPermit, showSession])

  useEffect(() => {
    let subscribed = true
    mounted.current = true
    const listener = pilotAuthentication.addListener('sessionValidated', next => {
      if (!subscribed || logout.current || pending.current !== null) return
      showSession(next, true)
      void readPermit(++command.current)
    }).catch(() => undefined)
    void listener.then(() => {
      if (subscribed) void run(() => pilotAuthentication.validate(), true)
    })
    const refresh = () => {
      if (!document.hidden && !logout.current && pending.current === null) void readPermit(command.current)
    }
    const timer = window.setInterval(refresh, 5_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      subscribed = false
      mounted.current = false
      command.current += 1
      pending.current = null
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      void listener.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [readPermit, run, showSession])

  function signIn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current !== null || logout.current) return
    const form = event.currentTarget
    const input = form.elements.namedItem('password') as HTMLInputElement
    const email = String(new FormData(form).get('email') ?? '').trim()
    const password = input.value
    input.value = ''
    setShowPassword(false)
    setNotice('')
    void run(() => pilotAuthentication.signIn({ email, password }))
  }

  async function requestPermit() {
    if (pending.current !== null || logout.current || session.status !== 'online') return
    const version = ++command.current
    pending.current = version
    setBusy(true)
    setNotice('')
    try {
      const issued = await pilotAuthentication.requestOfflinePermit()
      if (!mounted.current || version !== command.current) return
      if (issued.status !== 'verified') {
        const next = await pilotAuthentication.validate()
        if (!mounted.current || version !== command.current) return
        showSession(next, false)
        setNotice('No se pudo obtener la autorización sin conexión.')
      }
      await readPermit(version)
    } catch {
      if (mounted.current && version === command.current) setNotice('No se pudo comprobar la autorización.')
    } finally {
      if (pending.current === version) {
        pending.current = null
        if (mounted.current) setBusy(false)
      }
    }
  }

  async function signOut(changeAccount: boolean) {
    if (logout.current) return
    logout.current = true
    const version = ++command.current
    pending.current = null
    setClosing(true)
    setPermit(blocked)
    setRecovered(false)
    setNotice('')
    activeAccount.current = false
    try {
      const result = await pilotAuthentication.signOut()
      if (!mounted.current || version !== command.current) return
      const confirmed = result.localInvalidated && result.offlineInvalidated
      setSession({ status: confirmed ? result.status : 'unavailable' })
      setNotice(!confirmed ? 'Acceso bloqueado. Vuelve a intentar el cierre local.'
        : changeAccount ? 'Sesión cerrada. Ya puedes ingresar con otra cuenta.'
        : result.remoteClosed ? 'Sesión cerrada.' : 'Sesión local cerrada. Cierre remoto sin confirmar.')
    } catch {
      if (mounted.current && version === command.current) {
        setSession({ status: 'unavailable' })
        setNotice('Acceso bloqueado. Vuelve a intentar el cierre local.')
      }
    } finally {
      logout.current = false
      if (mounted.current && version === command.current) {
        setClosing(false)
        setBusy(false)
      }
    }
  }

  const onlineSession = session.status === 'online'
  const localPermit = permit.status === 'valid'
  const canUseLocal = localPermit && !closing && session.status !== 'signedOut' &&
    session.status !== 'revoked' && session.status !== 'forbidden'
  const showSignOut = onlineSession || canUseLocal ||
    ['offline', 'unavailable', 'signOutFirst', 'expired'].includes(session.status)
  const sessionTone = closing || busy ? 'neutral' : session.status === 'online' ? 'mint'
    : ['credentials', 'forbidden', 'revoked', 'unavailable'].includes(session.status) ? 'rose' : 'blue'

  const status = (
    <div className="session-status">
      <div className={`pill tone-${sessionTone}`}>
        {session.status === 'online' ? <ShieldCheck size={14} aria-hidden="true" /> : <ShieldAlert size={14} aria-hidden="true" />}
        <p role="status" data-testid="pilot-session">
          {closing ? 'Cerrando sesión…' : busy ? 'Verificando acceso…'
            : session.status === 'online' ? recovered ? 'Sesión recuperada y verificada.' : 'Sesión verificada en el servidor.'
              : messages[session.status]}
        </p>
      </div>
      {!closing && notice && <p className="muted" role="status">{notice}</p>}
    </div>
  )

  const permitTone = permit.status === 'valid'
    ? (permit.remainingSeconds <= warningSeconds ? 'cream' : 'mint')
    : (permit.status === 'expired' ? 'rose' : 'neutral')

  const authorization = (
    <section className="card" aria-label="Autorización sin conexión">
      <div className="section-head">
        <div className="section-head-copy">
          <h2>Acceso sin conexión</h2>
        </div>
        <span className={`pill tone-${permitTone}`}>
          <KeyRound size={13} aria-hidden="true" />
          {permit.status === 'valid' ? 'Vigente' : permit.status === 'expired' ? 'Vencido' : 'Pendiente'}
        </span>
      </div>
      <p role="status" className="muted" data-testid="pilot-permit">
        {permit.status === 'valid' ? permit.remainingSeconds <= warningSeconds
          ? 'La autorización sin conexión está próxima a vencer.'
          : 'Autorización sin conexión vigente.'
          : permit.status === 'expired' ? 'La autorización sin conexión venció. Los borradores guardados permanecen cifrados.'
          : 'Sin autorización para trabajar sin conexión.'}
      </p>
      {onlineSession && (!localPermit || permit.remainingSeconds <= warningSeconds) && (
        <button type="button" className="tonal-button" disabled={busy} onClick={() => void requestPermit()}>
          {localPermit ? 'Renovar autorización' : 'Obtener autorización sin conexión'}
        </button>
      )}
    </section>
  )

  const actions = showSignOut && (
    <div className="pilot-actions">
      <button type="button" className="secondary" onClick={() => void signOut(true)}>
        <RefreshCw size={18} aria-hidden="true" /> Cambiar de cuenta
      </button>
      <button type="button" className="secondary danger" onClick={() => void signOut(false)}>
        <LogOut size={18} aria-hidden="true" /> Cerrar sesión
      </button>
    </div>
  )

  if (!closing && (onlineSession || canUseLocal)) {
    return (
      <PilotDashboard
        online={online}
        preproduction={preproduction}
        identity={session.status === 'online' ? session.identity : undefined}
        permit={canUseLocal}
        protectedPilot={protectedPilot}
        status={status}
        authorization={authorization}
        actions={actions}
      />
    )
  }

  return (
    <main className="sign-in" aria-labelledby="screen-title">
      <header className="card hero-card sign-in-hero card-elevated">
        <span className="brand-emblem" aria-hidden="true">
          <BookOpenCheck size={28} />
        </span>
        <p className="eyebrow">Piloto Android · Cuentas de prueba</p>
        <p className="brand">{preproduction ? 'Gestión Docente — Preproducción' : 'Gestión Docente'}</p>
        <h1 id="screen-title">Iniciar sesión</h1>
      </header>
      {status}
      {!closing && (
        <>
          <form className="card form-stack" autoComplete="off" onSubmit={signIn}>
            <label>
              Correo de prueba
              <input name="email" type="email" inputMode="email" placeholder="docente@ejemplo.test" required maxLength={254} />
            </label>
            <label>
              Contraseña
              <div className="input-wrap">
                <input
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Ingresa tu contraseña"
                  required
                  maxLength={1024}
                />
                <button
                  type="button"
                  className="input-toggle"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                  onClick={() => setShowPassword(value => !value)}
                >
                  {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
            </label>
            <button type="submit" className="primary" disabled={busy}>
              <LogIn size={19} aria-hidden="true" /> Ingresar
            </button>
          </form>
          {authorization}
          {actions}
        </>
      )}
      <div className="sign-in-footer">
        <NetworkStatus online={online} />
      </div>
    </main>
  )
}
