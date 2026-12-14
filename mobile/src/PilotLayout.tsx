import { useEffect, useRef, type ReactNode } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { ArrowLeft, BarChart3, CalendarDays, Home, ShieldCheck, UserRound, Wifi, WifiOff } from 'lucide-react'

export type PilotTab = 'home' | 'schedule' | 'grades' | 'profile'

const tabs = [
  { id: 'home', label: 'Inicio', Icon: Home },
  { id: 'schedule', label: 'Horario', Icon: CalendarDays },
  { id: 'grades', label: 'Notas', Icon: BarChart3 },
  { id: 'profile', label: 'Perfil', Icon: UserRound },
] as const

export function NetworkStatus({ online }: { online: boolean }) {
  const Icon = online ? Wifi : WifiOff
  return (
    <span className={`connection ${online ? 'is-online' : 'is-offline'}`}>
      <Icon aria-hidden="true" size={14} />
      {online ? 'Conexión de red disponible' : 'Sin conexión de red'}
    </span>
  )
}

export function PilotLayout({ title, online, tab, onTab, onBack, preproduction, scheduleAlert, children }: {
  title: string
  online: boolean
  tab: PilotTab
  onTab: (tab: PilotTab) => void
  onBack?: () => void
  preproduction?: boolean
  scheduleAlert?: boolean
  children: ReactNode
}) {
  return (
    <div className="pilot">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="app-heading">
            {onBack && (
              <button type="button" className="icon-button" aria-label="Atrás" onClick={onBack}>
                <ArrowLeft aria-hidden="true" size={20} />
              </button>
            )}
            <div>
              <p className="eyebrow">
                <ShieldCheck size={13} aria-hidden="true" />
                {preproduction ? 'Gestión Docente — Preproducción' : 'Gestión Docente · Piloto'}
              </p>
              <h1 id="screen-title" tabIndex={-1}>{title}</h1>
            </div>
          </div>
          <div className="app-header-meta">
            <NetworkStatus online={online} />
          </div>
        </div>
      </header>
      <main aria-labelledby="screen-title" className="app-content">{children}</main>
      <nav className="bottom-nav" aria-label="Navegación principal">
        <div>
          {tabs.map(({ id, label, Icon }) => (
            <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => onTab(id)}>
              <span className="nav-icon">
                <Icon size={21} aria-hidden="true" />
                {id === 'schedule' && scheduleAlert && <span className="nav-dot" aria-hidden="true" />}
              </span>
              {label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  )
}

export function useAndroidBack(handler: () => boolean) {
  const latest = useRef(handler)
  useEffect(() => { latest.current = handler }, [handler])
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return
    let active = true
    const listener = NativeApp.addListener('backButton', () => {
      if (active && !latest.current()) void NativeApp.minimizeApp().catch(() => undefined)
    }).catch(() => undefined)
    return () => {
      active = false
      void listener.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [])
}
