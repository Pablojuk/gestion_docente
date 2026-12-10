import { useCallback, useEffect, useRef, useState } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { PilotTimetable } from './PilotTimetable'
import type { SesionAsistencia } from '../../src/features/asistencia/repository'
import {
  onAuthorizedAttendanceClosed, openAuthorizedAttendance, type AttendanceDraft,
  type AuthorizedAttendanceConnection, type AuthorizedSession, type AuthorizedStorageResult,
} from './localAttendance'

const unlockMessages: Record<Exclude<AuthorizedStorageResult['status'], 'open'>, string> = {
  verificationRequired: 'Protección preparada. Confirma otra vez para abrir el almacenamiento.',
  noPermit: 'Se requiere una autorización vigente.',
  locked: 'Aplicación bloqueada.',
  cancelled: 'Desbloqueo cancelado.',
  lockout: 'Android bloqueó temporalmente el desbloqueo.',
  unavailable: 'El desbloqueo seguro no está disponible.',
  noCredential: 'Configura una credencial segura en Android.',
  keyUnavailable: 'Se requiere recuperación autorizada. El borrador permanece cifrado.',
  busy: 'Ya hay un desbloqueo en curso.',
  biometric: 'Verifica la biometría en Android.',
  credential: 'Verifica la credencial segura del dispositivo.',
}

type Selected = { record: SesionAsistencia; roster: AuthorizedSession }
const marks = { P: 'Presente', AT: 'Atraso', FI: 'Falta injustificada', FJ: 'Falta justificada' } as const

export function PilotAttendance({ online }: { online: boolean }) {
  const [sessions, setSessions] = useState<AuthorizedSession[] | null>(null)
  const [selected, setSelected] = useState<Selected | null>(null)
  const [draft, setDraft] = useState<AttendanceDraft | null>(null)
  const [notice, setNotice] = useState(unlockMessages.locked)
  const [ready, setReady] = useState(false)
  const [busy, setBusy] = useState(false)
  const connection = useRef<AuthorizedAttendanceConnection | null>(null)
  const mounted = useRef(false)
  const generation = useRef(0)
  const pending = useRef<number | null>(null)

  const clear = useCallback((message: string = unlockMessages.locked) => {
    const previous = connection.current
    connection.current = null
    generation.current += 1
    pending.current = null
    setSessions(null)
    setSelected(null)
    setDraft(null)
    setBusy(false)
    setNotice(message)
    return previous
  }, [])

  useEffect(() => {
    let active = true
    mounted.current = true
    const closeVisible = () => {
      if (!active || connection.current === null) return
      void clear()?.close().catch(() => undefined)
    }
    const storage = onAuthorizedAttendanceClosed(event => {
      if (active && connection.current?.matchesClosure(event)) clear()
    }).then(handle => {
      if (active) setReady(true)
      return handle
    }).catch(() => {
      if (active) setNotice('No se pudo verificar el bloqueo de Android.')
      return undefined
    })
    const app = NativeApp.addListener('appStateChange', ({ isActive }) => {
      if (!isActive) closeVisible()
    }).catch(() => undefined)
    const visibility = () => { if (document.hidden) closeVisible() }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      active = false
      mounted.current = false
      generation.current += 1
      pending.current = null
      const previous = connection.current
      connection.current = null
      void previous?.close().catch(() => undefined)
      document.removeEventListener('visibilitychange', visibility)
      void storage.then(handle => handle?.remove()).catch(() => undefined)
      void app.then(handle => handle?.remove()).catch(() => undefined)
    }
  }, [clear])

  function current(version: number) {
    return mounted.current && !document.hidden && generation.current === version
  }

  function begin() {
    const version = ++generation.current
    pending.current = version
    setBusy(true)
    return version
  }

  function finish(version: number) {
    if (mounted.current && pending.current === version) {
      pending.current = null
      setBusy(false)
    }
  }

  async function unlock() {
    if (!ready || pending.current !== null || connection.current !== null) return
    const version = begin()
    setNotice('Confirma el desbloqueo seguro en Android.')
    try {
      const result = await openAuthorizedAttendance()
      if (!current(version)) {
        if (result.status === 'open') void result.storage.close().catch(() => undefined)
        return
      }
      if (result.status !== 'open') {
        setNotice(unlockMessages[result.status])
        return
      }
      connection.current = result.storage
      const allowed = await result.storage.listSessions()
      if (!current(version)) return
      setSessions(allowed)
      setNotice('Almacenamiento autorizado.')
    } catch {
      if (current(version)) void clear('Aplicación bloqueada. Vuelve a desbloquear para continuar.')?.close().catch(() => undefined)
    } finally {
      finish(version)
    }
  }

  async function consult(roster: AuthorizedSession) {
    const storage = connection.current
    if (!storage || pending.current !== null) return
    const version = begin()
    setSelected(null)
    setDraft(null)
    setNotice('Consultando asistencia…')
    try {
      const [record, saved] = await Promise.all([storage.readSession(roster.id), storage.readDraft(roster.id)])
      if (!current(version)) return
      if (!record) {
        setNotice('La sesión de asistencia no está disponible.')
        return
      }
      setSelected({ record, roster })
      setDraft(saved ?? { sessionId: roster.id, marks: {} })
      setNotice(saved ? 'Borrador recuperado.' : 'Sesión de asistencia abierta.')
    } catch {
      if (current(version)) void clear()?.close().catch(() => undefined)
    } finally {
      finish(version)
    }
  }

  async function save() {
    const storage = connection.current
    if (!storage || !draft || pending.current !== null) return
    const version = begin()
    try {
      await storage.saveDraft(draft)
      if (current(version)) setNotice('Borrador guardado en este dispositivo.')
    } catch {
      if (current(version)) void clear('No se confirmó el guardado. Vuelve a desbloquear y revisa el borrador.')?.close().catch(() => undefined)
    } finally {
      finish(version)
    }
  }

  return (
    <section className="pilot-panel" aria-label="Asistencia local">
      <p role="status" data-testid="pilot-storage">{notice}</p>
      {sessions === null ? (
        <button type="button" disabled={!ready || busy} onClick={() => void unlock()}>Desbloquear con Android</button>
      ) : (
        <div data-testid="pilot-academic">
          <p>Almacenamiento autorizado</p>
          {connection.current && <PilotTimetable storage={connection.current} online={online} />}
          {sessions.map(item => (
            <button type="button" key={item.id} onClick={() => void consult(item)} disabled={busy}>{item.title}</button>
          ))}
          {selected && draft && (
            <form className="auth-form" onSubmit={event => { event.preventDefault(); void save() }}>
              <h2>{selected.record.tema}</h2>
              <p>{selected.record.fecha} · Hora {selected.record.hora}</p>
              {selected.roster.students.map((student, index) => {
                const mark = draft.marks[student]
                return (
                  <fieldset key={student} disabled={busy}>
                    <legend>Estudiante sintético {index + 1}</legend>
                    <label>Marca de asistencia
                      <select value={mark?.estado ?? ''} onChange={event => {
                        const state = event.currentTarget.value
                        const next = { ...draft.marks }
                        if (state in marks) next[student] = { estado: state as keyof typeof marks, observacion: mark?.observacion ?? '' }
                        else delete next[student]
                        setDraft({ ...draft, marks: next })
                      }}>
                        <option value="">Sin marca</option>
                        {Object.entries(marks).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
                      </select>
                    </label>
                    {mark && <label>Observación
                      <textarea maxLength={500} value={mark.observacion} onChange={event => {
                        setDraft({ ...draft, marks: { ...draft.marks, [student]: { ...mark, observacion: event.currentTarget.value } } })
                      }} />
                    </label>}
                  </fieldset>
                )
              })}
              <button type="submit" disabled={busy}>Guardar borrador</button>
            </form>
          )}
          <button type="button" onClick={() => void clear()?.close().catch(() => undefined)}>Bloquear aplicación</button>
        </div>
      )}
    </section>
  )
}
