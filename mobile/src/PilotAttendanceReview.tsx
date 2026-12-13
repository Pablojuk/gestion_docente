import { useState } from 'react'
import { X } from 'lucide-react'
import type { MarcaAsistencia } from '../../src/features/asistencia/repository'
import type { AttendanceReview } from './academicContext'
import { combineFields } from './academicMerge'
import { markLabels } from './pilotMarks'

const reasons: Record<string, string> = {
  concurrent_creation: 'Se creó una sesión oficial en otro dispositivo o en la web.',
  revision_changed: 'La sesión oficial cambió desde la última consulta.',
  attendance_rules: 'El registro dejó de cumplir las reglas de asistencia. Revisa las matrículas y las observaciones.',
  class_changed: 'El horario o el trimestre de la clase cambió.',
  period_closed: 'El período está cerrado.',
  class_suspended: 'La clase está suspendida.',
  assignment_changed: 'La asignación ya no está autorizada.',
  not_applied: 'El servidor verificó que la operación anterior no se aplicó.',
}

const display = (value?: MarcaAsistencia | null) =>
  value ? [markLabels[value.estado], value.observacion].filter(Boolean).join(' · ') : 'Sin marca explícita'

export function PilotAttendanceReview({ title, comparison, roster, busy, close, check, save, accept }: {
  title: string; comparison: Extract<AttendanceReview, {status: 'ready'}>
  roster: Record<string, { name: string; editable: boolean }>
  busy: boolean; close: () => void; check: () => void
  save: (marks: Record<string, MarcaAsistencia>, enqueue: boolean) => void
  accept: () => void
}) {
  const { data, official, editable } = comparison
  const rows = Object.entries(data.proposal).map(([id, local]) => {
    const original = data.original?.[id]
    const result = combineFields(original, local, official[id])
    return { id, local, original, current: official[id], ...result }
  })
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const picks = Object.fromEntries(rows.filter(row => selected[row.id] && roster[row.id]?.editable)
    .map(row => [row.id, row.proposal]))
  const ready = data.state === 'review'
  return <main className="attendance-screen" aria-label="Resolución de asistencia">
    <header className="attendance-header"><div className="app-heading">
      <div><h1>Revisar asistencia</h1><p>{title}</p></div>
      <button className="icon-button" aria-label="Cerrar revisión" onClick={close}><X /></button>
    </div><p role="status">{reasons[data.reason] ?? (data.state === 'expired'
      ? 'Venció el plazo de reintento. Consulta el comprobante antes de enviar otra propuesta.'
      : 'Consulta el resultado antes de enviar otra propuesta.')}</p></header>
    <div className="attendance-body">
      {rows.map(row => <section className="card" key={row.id}>
        <strong>{roster[row.id]?.name ?? 'Matrícula fuera de la nómina actual'}</strong>
        <dl>
          <dt>Original</dt><dd>{row.original === undefined ? 'Contexto original no disponible' : display(row.original)}</dd>
          <dt>Propuesta local</dt><dd>{display(row.local)}</dd>
          <dt>Versión oficial</dt><dd>{display(row.current)}</dd>
          {!row.review && <><dt>Combinación propuesta</dt><dd>{display(row.proposal)}</dd></>}
        </dl>
        <label><input type="checkbox" disabled={!ready || !editable || !roster[row.id]?.editable}
          checked={selected[row.id] ?? false} onChange={event => {
            const checked = event.currentTarget.checked
            setSelected(current => ({ ...current, [row.id]: checked }))
          }} /> {row.review ? 'He revisado la diferencia y elijo la propuesta local' : 'Elegir la combinación propuesta'}</label>
      </section>)}
    </div>
    <footer className="attendance-actions">
      {!ready ? <button className="primary" disabled={busy} onClick={check}>Consultar comprobante y versión oficial</button> : <>
        <button className="primary" disabled={busy || !Object.keys(picks).length}
          onClick={() => save(picks, true)}>Confirmar nueva operación</button>
        <button className="secondary" disabled={busy || !Object.keys(picks).length}
          onClick={() => save(picks, false)}>Conservar selección como borrador</button>
        <button className="secondary" disabled={busy} onClick={accept}>Conservar versión oficial</button>
      </>}
    </footer>
  </main>
}
