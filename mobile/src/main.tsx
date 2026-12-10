import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App as NativeApp } from '@capacitor/app'
import type { EstadoAsistencia } from '../../src/lib/asistencia'
import { consultarSesionSintetica, sesionesSinteticas } from './syntheticAttendance'
import { hasNativeAuthentication } from './pilotAuthentication'
import { PilotSignIn } from './PilotSignIn'
import './styles.css'

const estados: Record<EstadoAsistencia, string> = {
  P: 'Presente',
  AT: 'Atraso',
  FI: 'Falta injustificada',
  FJ: 'Falta justificada',
}

function formatSession(fecha: string, hora: number) {
  const [anio, mes, dia] = fecha.split('-')
  return `${dia}/${mes}/${anio} · Hora ${hora}`
}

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
  const [hash, setHash] = useState(() => window.location.hash)
  const session = sesionesSinteticas.find(item => hash === `#sesion/${item.id}`)
  const rows = session ? consultarSesionSintetica(session) : []

  useEffect(() => {
    const updateRoute = () => setHash(window.location.hash)
    window.addEventListener('hashchange', updateRoute)
    return () => window.removeEventListener('hashchange', updateRoute)
  }, [])

  useEffect(() => {
    document.getElementById('screen-title')?.focus()
  }, [session])

  return (
    <div className="pilot">
      <header>
        <p className="app-name">Gestión Docente</p>
        <p className="subtitle">Piloto móvil · Datos de prueba</p>
      </header>
      <main aria-labelledby="screen-title">
        {session && <a className="back" href="#">← Sesiones</a>}
        <h1 id="screen-title" tabIndex={-1}>{session ? session.tema : 'Asistencia por sesión'}</h1>
        {session ? (
          <>
            <p className="subtitle">{formatSession(session.fecha, session.hora)} · Solo lectura</p>
            <ul className="records">
              {rows.map(({ id, nombre, aplicabilidad, marca }) => (
                <li key={id}>
                  <strong>{nombre}</strong>
                  <span>
                    {aplicabilidad === 'fuera' ? 'No aplica' : marca ? estados[marca.estado] :
                      aplicabilidad === 'sin_verificar' ? 'Vigencia sin verificar' : 'Sin marca'}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <ul className="sessions">
            {sesionesSinteticas.map(item => (
              <li key={item.id}>
                <a href={`#sesion/${item.id}`}>
                  <strong>{item.tema}</strong>
                  <span>{formatSession(item.fecha, item.hora)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </main>
      <footer role="status">{online ? 'Conexión disponible' : 'Sin conexión'} · Consulta local</footer>
    </div>
  )
}

function MobileEntry() {
  const online = useConnectivity()
  return hasNativeAuthentication() ? <PilotSignIn online={online} /> : <MobilePilot online={online} />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <MobileEntry />
  </StrictMode>,
)
