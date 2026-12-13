import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { ClipboardPen, LockKeyhole, X } from 'lucide-react'
import type { MarcaAsistencia } from '../../src/features/asistencia/repository'
import { fechaLocal } from '../../src/lib/asistencia'
import type { AttendanceDraft } from './localAttendance'
import { markLabels, markOrder, nextPilotMark } from './pilotMarks'
import { NetworkStatus } from './PilotLayout'
import { formatPilotDate } from './PilotSchedule'
import type { PilotClass } from './PilotAttendance'

type EditorSheet = { student: string; name: string; mark?: MarcaAsistencia } | 'leave' | null

export function PilotAttendanceEditor({ lesson, draft, online, notice, busy, dirty, hasSaved,
  sheet, setSheet, changeMark, save, close, discard, academic }: {
  lesson: PilotClass
  draft: AttendanceDraft
  online: boolean
  notice: string
  busy: boolean
  dirty: boolean
  hasSaved: boolean
  sheet: EditorSheet
  setSheet: (sheet: EditorSheet) => void
  changeMark: (student: string, mark?: MarcaAsistencia) => void
  save: () => void
  close: () => void
  discard: () => void
  academic?: {
    rows: Record<string, { name: string; editable: boolean; official?: MarcaAsistencia; suggested: boolean }>
    state: string
    blocked: boolean
    stale: boolean
    review: () => void
    enqueue: () => void
    retry?: () => void
    resolve?: () => void
  }
}) {
  const header = useRef<HTMLHeadingElement>(null)
  const future = academic ? academic.blocked : lesson.record.fecha > fechaLocal()
  useEffect(() => { header.current?.focus() }, [])
  const status = dirty ? 'Cambios sin guardar' : academic && academic.state !== 'none' ? academic.state : hasSaved ? 'Borrador cifrado local' : 'Sin borrador local'
  return (
    <main className="attendance-screen" id="pilot-attendance" aria-labelledby="attendance-title">
      <header className="attendance-header">
        <div className="app-heading">
          <div>
            <p className="eyebrow">Gestión Docente · Piloto</p>
            <h1 id="attendance-title" ref={header} tabIndex={-1}>Asistencia</h1>
          </div>
          <button type="button" className="icon-button" aria-label="Cerrar asistencia" onClick={close}>
            <X aria-hidden="true" />
          </button>
        </div>
        <strong>{lesson.record.tema}</strong>
        {!academic && <p className="muted">Asignatura, curso y paralelo sin datos institucionales</p>}
        <p className="muted">{formatPilotDate(lesson.record.fecha)} · Período {lesson.record.hora}</p>
        <div className="attendance-status">
          <span className="pill tone-cream">{status}</span>
          <NetworkStatus online={online} />
        </div>
      </header>
      <div className="attendance-body" data-testid="pilot-academic" tabIndex={0} aria-label={academic ? 'Nómina autorizada' : 'Nómina sintética'}>
        {!academic && <p className="info-note">Sesión de prueba. El registro oficial y el Presente sugerido requieren una fuente académica autorizada.</p>}
        {academic?.stale && <button type="button" className="secondary" onClick={academic.review}>Revisé el contexto actualizado</button>}
        {future && <p className="info-note tone-cream">Registro bloqueado para una fecha futura.</p>}
        <ul className="student-list">
          {lesson.roster.students.map((student, index) => {
            const row = academic?.rows[student]
            const local = draft.marks[student]
            const mark = local ?? row?.official
            const name = row?.name ?? `Estudiante sintético ${index + 1}`
            const blocked = busy || future || (row !== undefined && !row.editable)
            return (
              <li key={student}>
                <div><strong>{name}</strong>
                  <span className="muted">{mark ? markLabels[mark.estado] : row?.suggested ? 'Presente sugerido' : 'Sin marca'}
                  {row && mark ? local && (local.estado !== row.official?.estado ||
                    (local.observacion ?? '') !== (row.official?.observacion ?? '')) ? ' · Cambio local' : ' · Oficial' : ''}</span>
                </div>
                <button type="button" className={`mark-button mark-${mark?.estado ?? 'empty'}`}
                  data-testid="pilot-quick-mark" data-mark={mark?.estado ?? ''}
                  aria-label={`Cambiar marca de ${name}. Actual: ${mark ? markLabels[mark.estado] : 'sin marca'}`}
                  disabled={blocked}
                  onClick={() => changeMark(student, { estado: nextPilotMark(mark?.estado), observacion: mark?.observacion ?? '' })}>
                  {mark?.estado ?? '—'}
                </button>
                <button type="button" className="icon-button" aria-label={`Editar estado y observación de ${name}`}
                  disabled={blocked} onClick={() => setSheet({ student, name, mark })}>
                  <ClipboardPen aria-hidden="true" size={21} />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <footer className="attendance-actions">
        <p className="muted" role="status" data-testid="pilot-storage">{notice}</p>
        {academic?.resolve && <button type="button" className="secondary" onClick={academic.resolve}>Revisar sincronización</button>}
        {academic?.retry && <button type="button" className="secondary" onClick={academic.retry}>Reintentar sincronización</button>}
        {academic && <button type="button" className="primary" disabled={busy || future || academic.stale}
          onClick={academic.enqueue}>Guardar asistencia</button>}
        <button type="button" className={academic ? 'secondary' : 'primary'}
          disabled={busy || future || academic?.stale} onClick={save}>
          <LockKeyhole aria-hidden="true" size={19} /> {academic ? 'Guardar solo como borrador' : 'Guardar borrador'}
        </button>
      </footer>
      {sheet === 'leave'
        ? <Sheet title="Cambios sin guardar" close={() => setSheet(null)}>
            <p>El último borrador guardado seguirá en el dispositivo.</p>
            <button className="primary" type="button" onClick={() => setSheet(null)}>Seguir editando</button>
            <button className="secondary" type="button" onClick={discard}>Salir sin guardar</button>
          </Sheet>
        : sheet && <MarkSheet key={sheet.student} name={sheet.name} initialMark={sheet.mark}
            close={() => setSheet(null)} apply={mark => { changeMark(sheet.student, mark); setSheet(null) }} />}
    </main>
  )
}

function Sheet({ title, close, children }: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true })
    }
  }, [])
  return <dialog ref={dialog} className="bottom-sheet" aria-labelledby="sheet-title"
    onCancel={event => { event.preventDefault(); close() }}>
    <header className="app-heading">
      <h2 id="sheet-title">{title}</h2>
      <button className="icon-button" type="button" aria-label="Cerrar selector" onClick={close}><X aria-hidden="true" /></button>
    </header>
    {children}
  </dialog>
}

function MarkSheet({ name, initialMark, close, apply }: {
  name: string
  initialMark?: MarcaAsistencia
  close: () => void
  apply: (mark?: MarcaAsistencia) => void
}) {
  const [state, setState] = useState<MarcaAsistencia['estado'] | ''>(initialMark?.estado ?? '')
  const [observation, setObservation] = useState(initialMark?.observacion ?? '')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    apply(state ? { estado: state, observacion: observation } : undefined)
  }
  return <Sheet title={name} close={close}>
    <form className="form-stack" onSubmit={submit}>
      <fieldset className="state-options">
        <legend>Marca de asistencia</legend>
        {[...markOrder, ''].map(code => (
          <label className={`mark-${code || 'empty'}`} key={code}>
            <input type="radio" name="mark" value={code} checked={code === state}
              onChange={() => setState(code as typeof state)} />
            {code ? `${code} · ${markLabels[code as keyof typeof markLabels]}` : 'Sin marca'}
          </label>
        ))}
      </fieldset>
      {state && <label>Observación<textarea value={observation} maxLength={500}
        onChange={event => setObservation(event.target.value)} /></label>}
      <button type="submit" className="primary">Aplicar a este estudiante</button>
    </form>
  </Sheet>
}

export type { EditorSheet }
