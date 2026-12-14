import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CheckCircle2, ClipboardPen, LockKeyhole, MessageSquareText, RefreshCw, ShieldCheck, X } from 'lucide-react'
import type { MarcaAsistencia } from '../../src/features/asistencia/repository'
import { fechaLocal } from '../../src/lib/asistencia'
import type { AttendanceDraft } from './localAttendance'
import { markLabels, markOrder, nextPilotMark } from './pilotMarks'
import { NetworkStatus } from './PilotLayout'
import { formatPilotDate } from './PilotSchedule'
import type { PilotClass } from './PilotAttendance'
import { Pill } from './PilotUi'

type EditorSheet = { student: string; name: string; mark?: MarcaAsistencia } | 'leave' | null

export function PilotAttendanceEditor({ lesson, draft, online, notice, busy, dirty, hasSaved,
  sheet, setSheet, changeMark, save, close, discard, academic, preproduction }: {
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
  preproduction?: boolean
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
  const statusTone = dirty ? 'cream' : academic?.state === 'confirmed' ? 'mint'
    : academic?.state === 'conflict' || academic?.state === 'rejected' ? 'rose' : 'teal'

  const counts = { P: 0, FI: 0, AT: 0, FJ: 0 }
  for (const student of lesson.roster.students) {
    const mark = draft.marks[student] ?? academic?.rows[student]?.official
    if (mark && mark.estado in counts) counts[mark.estado as keyof typeof counts] += 1
  }

  return (
    <main className="attendance-screen" id="pilot-attendance" aria-labelledby="attendance-title">
      <header className="attendance-header">
        <div className="attendance-header-inner">
          <div className="app-heading app-heading-between">
            <div>
              <p className="eyebrow">
                <ShieldCheck size={13} aria-hidden="true" />
                {preproduction ? 'Gestión Docente — Preproducción' : 'Gestión Docente · Piloto'}
              </p>
              <h1 id="attendance-title" ref={header} tabIndex={-1}>Asistencia</h1>
            </div>
            <button type="button" className="icon-button" aria-label="Cerrar asistencia" onClick={close}>
              <X aria-hidden="true" size={20} />
            </button>
          </div>
          <strong>{lesson.record.tema}</strong>
          {!academic && <p className="muted">Asignatura, curso y paralelo sin datos institucionales</p>}
          <p className="muted tabular">{formatPilotDate(lesson.record.fecha)} · Período {lesson.record.hora}</p>
          <div className="attendance-status">
            <Pill tone={statusTone}>{status}</Pill>
            <NetworkStatus online={online} />
            <Pill tone="mint">P {counts.P}</Pill>
            <Pill tone="cream">AT {counts.AT}</Pill>
            <Pill tone="rose">FI {counts.FI}</Pill>
            <Pill tone="blue">FJ {counts.FJ}</Pill>
          </div>
        </div>
      </header>
      <div className="attendance-body" data-testid="pilot-academic" tabIndex={0} aria-label={academic ? 'Nómina autorizada' : 'Nómina sintética'}>
        {!academic && <p className="info-note tone-blue">Sesión de prueba. El registro oficial y el Presente sugerido requieren una fuente académica autorizada.</p>}
        {academic?.stale && <button type="button" className="tonal-button" onClick={academic.review}>Revisé el contexto actualizado</button>}
        {future && <p className="info-note tone-cream">Registro bloqueado para una fecha futura.</p>}
        <ul className="student-list">
          {lesson.roster.students.map((student, index) => {
            const row = academic?.rows[student]
            const local = draft.marks[student]
            const mark = local ?? row?.official
            const name = row?.name ?? `Estudiante sintético ${index + 1}`
            const blocked = busy || future || (row !== undefined && !row.editable)
            const hasObs = Boolean(mark?.observacion?.trim())
            return (
              <li key={student}>
                <div>
                  <strong>{name}</strong>
                  <span className="muted">
                    {mark ? markLabels[mark.estado] : row?.suggested ? 'Presente sugerido' : 'Sin marca'}
                    {row && mark ? local && (local.estado !== row.official?.estado ||
                      (local.observacion ?? '') !== (row.official?.observacion ?? '')) ? ' · Cambio local' : ' · Oficial' : ''}
                  </span>
                  {hasObs && (
                    <span className="student-note-preview">
                      <MessageSquareText size={12} aria-hidden="true" /> {mark?.observacion}
                    </span>
                  )}
                </div>
                <button type="button" className={`mark-button mark-${mark?.estado ?? 'empty'}`}
                  data-testid="pilot-quick-mark" data-mark={mark?.estado ?? ''}
                  aria-label={`Cambiar marca de ${name}. Actual: ${mark ? markLabels[mark.estado] : 'sin marca'}`}
                  disabled={blocked}
                  onClick={() => changeMark(student, { estado: nextPilotMark(mark?.estado), observacion: mark?.observacion ?? '' })}>
                  {mark?.estado ?? '—'}
                </button>
                <button type="button" className={`icon-button ${hasObs ? 'tone-teal' : ''}`}
                  aria-label={`Editar estado y observación de ${name}`}
                  disabled={blocked} onClick={() => setSheet({ student, name, mark })}>
                  <ClipboardPen aria-hidden="true" size={20} />
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <footer className="attendance-actions">
        <div className="attendance-actions-inner">
          <p className="muted" role="status" data-testid="pilot-storage">{notice}</p>
          {academic?.resolve && (
            <button type="button" className="tonal-button" onClick={academic.resolve}>Revisar sincronización</button>
          )}
          {academic?.retry && (
            <button type="button" className="secondary" onClick={academic.retry}>
              <RefreshCw size={18} aria-hidden="true" /> Reintentar sincronización
            </button>
          )}
          {academic && (
            <button type="button" className="primary" disabled={busy || future || academic.stale}
              onClick={academic.enqueue}>
              <CheckCircle2 size={18} aria-hidden="true" /> Guardar asistencia
            </button>
          )}
          <button type="button" className={academic ? 'secondary' : 'primary'}
            disabled={busy || future || academic?.stale} onClick={save}>
            <LockKeyhole aria-hidden="true" size={18} /> {academic ? 'Guardar solo como borrador' : 'Guardar borrador'}
          </button>
        </div>
      </footer>
      {sheet === 'leave'
        ? <Sheet title="Cambios sin guardar" close={() => setSheet(null)}>
            <p className="muted">El último borrador guardado seguirá protegido en el dispositivo.</p>
            <button className="primary" type="button" onClick={() => setSheet(null)}>Seguir editando</button>
            <button className="secondary danger" type="button" onClick={discard}>Salir sin guardar</button>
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
  return (
    <dialog ref={dialog} className="bottom-sheet" aria-labelledby="sheet-title"
      onCancel={event => { event.preventDefault(); close() }}>
      <div className="sheet-handle" aria-hidden="true" />
      <header className="app-heading">
        <h2 id="sheet-title">{title}</h2>
        <button className="icon-button" type="button" aria-label="Cerrar selector" onClick={close}>
          <X aria-hidden="true" size={20} />
        </button>
      </header>
      {children}
    </dialog>
  )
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
  return (
    <Sheet title={name} close={close}>
      <form className="form-stack" onSubmit={submit}>
        <fieldset className="state-options">
          <legend>Marca de asistencia</legend>
          {[...markOrder, ''].map(code => (
            <label className={`mark-${code || 'empty'}`} key={code}>
              <input type="radio" name="mark" value={code} checked={code === state}
                onChange={() => setState(code as typeof state)} />
              <span>{code ? `${code} · ${markLabels[code as keyof typeof markLabels]}` : 'Sin marca'}</span>
            </label>
          ))}
        </fieldset>
        {state && (
          <label>
            Observación
            <textarea value={observation} maxLength={500} placeholder="Detalle opcional (máx. 160 caracteres para envío oficial)"
              onChange={event => setObservation(event.target.value)} />
          </label>
        )}
        <button type="submit" className="primary">Aplicar a este estudiante</button>
      </form>
    </Sheet>
  )
}

export type { EditorSheet }
