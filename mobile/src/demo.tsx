import { useState, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import { PilotTimetable } from './PilotTimetable'
import { androidAttendanceStorage, type LocalAttendanceConnection } from './localAttendance'
import { demoTimetableStorage } from './demoTimetableStorage'
import './styles.css'

// Public sample credentials for this isolated, synthetic-only DEMO APK.
const emailDemo = 'docente.demo@example.test'
const passwordDemo = 'DemoDocente2026!'

function Demo() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [connection, setConnection] = useState<LocalAttendanceConnection | null>(null)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')

  async function login(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    if (email.trim().toLowerCase() !== emailDemo || password !== passwordDemo) {
      setNotice('Correo o contraseña de demostración incorrectos.')
      return
    }
    setBusy(true)
    try {
      setConnection(await androidAttendanceStorage.open({ institution: 'demo-school-a', user: 'demo-user-a' }))
      setPassword('')
      setNotice('')
    } catch {
      setNotice('No se pudo abrir el almacenamiento local de Android.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    if (!connection || busy) return
    setBusy(true)
    try {
      await connection.close()
      setConnection(null)
      setNotice('')
    } catch {
      setNotice('No se pudo cerrar el almacenamiento.')
    } finally {
      setBusy(false)
    }
  }

  return <div className="pilot">
    <header>
      <p className="app-name">Gestión Docente DEMO</p>
      <p className="subtitle">Datos ficticios · Sin servidor · Prueba local</p>
    </header>
    <main>
      {connection ? <>
        <h1>Docente de demostración</h1>
        <PilotTimetable demo online storage={demoTimetableStorage(connection)} />
        <button type="button" disabled={busy} onClick={() => void logout()}>Cerrar sesión de demostración</button>
      </> : <>
        <h1>Iniciar sesión</h1>
        <form className="auth-form" onSubmit={login}>
          <label>Correo<input type="email" required value={email} autoComplete="off"
            onChange={event => setEmail(event.currentTarget.value)} /></label>
          <label>Contraseña<input type="password" required value={password} autoComplete="off"
            onChange={event => setPassword(event.currentTarget.value)} /></label>
          <button type="submit" disabled={busy}>{busy ? 'Abriendo…' : 'Ingresar'}</button>
        </form>
      </>}
      <p role="status">{notice}</p>
    </main>
    <footer>Demostración autónoma · Asistencia guardada solo en este dispositivo</footer>
  </div>
}

createRoot(document.getElementById('root')!).render(<Demo />)
