import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { consultarSesionSintetica, sesionesSinteticas } from './syntheticAttendance'
import { hasNativeAuthentication } from './pilotAuthentication'
import { markLabels } from './pilotMarks'
import { PilotLayout, useAndroidBack, type PilotTab } from './PilotLayout'
import { formatPilotDate, initialSchedule, PilotSchedule } from './PilotSchedule'
import { PilotSignIn } from './PilotSignIn'
import './styles.css'

function useConnectivity() {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const refresh = () => setOnline(navigator.onLine)
    window.addEventListener('online', refresh)
    window.addEventListener('offline', refresh)
    const listener = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (isActive) refresh()
    }).catch(() => undefined)
    return () => {
      window.removeEventListener('online', refresh)
      window.removeEventListener('offline', refresh)
      void listener.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [])
  return online
}

function MobilePilot({ online }: { online: boolean }) {
  const [tab, setTab] = useState<PilotTab>('home')
  const [schedule, setSchedule] = useState(() => initialSchedule(sesionesSinteticas[0].fecha))
  const [hash, setHash] = useState(() => window.location.hash)
  const session = sesionesSinteticas.find(item => hash === `#sesion/${item.id}`)
  const rows = session ? consultarSesionSintetica(session) : []
  const titles = { home: 'Asistencia por sesión', schedule: 'Horario', grades: 'Calificaciones', profile: 'Perfil' }

  useEffect(() => {
    const updateRoute = () => setHash(window.location.hash)
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  useEffect(() => {
    if (session) document.getElementById('screen-title')?.focus()
  }, [session])

  useAndroidBack(() => {
    if (session) window.location.hash = ''
    else if (tab !== 'home') setTab('home')
    else return false
    return true
  })

  const list = (items: typeof sesionesSinteticas) => items.length > 0
    ? <ul className="session-list">
        {items.map(item => (
          <li key={item.id}>
            <a href={`#sesion/${item.id}`} aria-label={item.tema}>
              <span className="session-text"><strong>{item.tema}</strong>
                <span>{formatPilotDate(item.fecha)} · Período {item.hora}</span></span>
              <ArrowRight aria-hidden="true" size={20} />
            </a>
          </li>
        ))}
      </ul>
    : <p className="info-note">Sin sesiones de prueba para esta fecha.</p>

  if (session) {
    return <main className="attendance-screen read-only" aria-labelledby="screen-title">
      <header className="attendance-header">
        <a className="secondary" href="#"><ArrowLeft aria-hidden="true" size={20} /> Sesiones</a>
        <h1 id="screen-title" tabIndex={-1}>{session.tema}</h1>
        <p className="muted">{formatPilotDate(session.fecha)} · Período {session.hora} · Solo lectura</p>
      </header>
      <div className="attendance-body">
        <ul className="student-list">
          {rows.map(({ id, nombre, aplicabilidad, marca }) => (
            <li key={id}><div><strong>{nombre}</strong>
              <span className="muted">
                {aplicabilidad === 'fuera' ? 'No aplica' : marca ? markLabels[marca.estado] :
                  aplicabilidad === 'sin_verificar' ? 'Vigencia sin verificar' : 'Sin marca'}
              </span></div></li>
          ))}
        </ul>
      </div>
      <footer className="attendance-actions" role="status">{online ? 'Conexión disponible' : 'Sin conexión'} · Consulta local</footer>
    </main>
  }

  return <PilotLayout title={titles[tab]} online={online} tab={tab} onTab={setTab}>
    {tab === 'home' && <>
      <p className="info-note tone-blue">Piloto móvil · Datos de prueba</p>
      {list(sesionesSinteticas)}
    </>}
    {tab === 'schedule' && <>
      <p className="info-note tone-blue">El horario institucional está pendiente. Se muestran sesiones de prueba.</p>
      <PilotSchedule selection={schedule} onSelection={setSchedule} dates={sesionesSinteticas.map(item => item.fecha)}>
        {list(sesionesSinteticas.filter(item => item.fecha === schedule.date))}
      </PilotSchedule>
    </>}
    {tab === 'grades' && <section className="card"><h2>Consulta pendiente</h2>
      <p>La fuente académica de calificaciones aún no está conectada.</p>
    </section>}
    {tab === 'profile' && <section className="card"><h2>Consulta local de prueba</h2>
      <p>Esta variante funciona sin cuenta docente.</p>
    </section>}
    <p className="muted" role="status">{online ? 'Conexión disponible' : 'Sin conexión'} · Consulta local</p>
  </PilotLayout>
}

function MobileEntry() {
  const online = useConnectivity()
  useEffect(() => {
    if (Capacitor.getPlatform() === 'android') {
      void SystemBars.setStyle({ style: SystemBarsStyle.Light }).catch(() => undefined)
    }
  }, [])
  return hasNativeAuthentication() ? <PilotSignIn online={online} /> : <MobilePilot online={online} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode><MobileEntry /></StrictMode>,
)
