import { CalendarClock, ChevronDown, ChevronUp, ClipboardList, Coffee } from 'lucide-react'
import { aplicabilidadAsistencia, cuentaPresentePorDefecto } from '../../src/lib/asistencia'
import type { AcademicClass, AcademicContext } from './academicContext'
import { markLabels } from './pilotMarks'
import { initialSchedule, PilotSchedule, type ScheduleView } from './PilotSchedule'
import { EmptyState, Pill } from './PilotUi'

function hour(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

export function PilotAcademicSchedule({ context, view, onSelection, open, busy, occurrence, onOccurrence }: {
  context: AcademicContext
  view?: ScheduleView
  onSelection: (view: ScheduleView) => void
  busy: boolean
  open: (item: AcademicClass, trigger: HTMLButtonElement) => void
  occurrence: string | null
  onOccurrence: (value: string | null) => void
}) {
  const selection = view ?? initialSchedule(context.hoy)
  const selected = occurrence
  const select = onOccurrence
  const key = (item: AcademicClass) => `${item.bloque_id}/${item.fecha}`
  const days = context.clases.filter(item => item.fecha === selection.date)
  const detail = days.find(item => key(item) === selected)
  const within = selection.date >= context.desde && selection.date <= context.hasta

  return (
    <PilotSchedule selection={selection} onSelection={next => {
      onSelection(next)
      select(null)
    }} dates={context.clases.map(item => item.fecha)}>
      <section className="card" aria-label="Horario académico descargado">
        <div className="schedule-summary-bar">
          <p className="muted tabular">Consulta · {context.desde} a {context.hasta}</p>
          <Pill tone="teal">{days.length} {days.length === 1 ? 'clase' : 'clases'}</Pill>
        </div>
        {!within ? <EmptyState icon={CalendarClock} title="Fuera del rango descargado" body="Fecha fuera del horario descargado." /> :
          days.length === 0 ? <EmptyState icon={CalendarClock} title="Sin clases programadas" body="Sin clases en esta fecha." /> :
          <ul className="session-list">{days.map(item => {
            const expanded = selected === key(item)
            const statusTone = item.suspendida ? 'rose' : item.sesion_id ? 'mint' : item.fecha > context.hoy ? 'blue' : 'cream'
            const statusText = item.suspendida ? 'Suspendida' : item.sesion_id ? 'Registrada' : item.fecha > context.hoy ? 'Futura' : 'Sin registro'
            return (
              <li key={key(item)}>
                <button type="button" aria-expanded={expanded} onClick={() => select(expanded ? null : key(item))}>
                  <span className="session-text">
                    <strong>{item.asignatura_nombre} · {item.curso_nombre} {item.paralelo_nombre}</strong>
                    <span className="tabular">{hour(item.inicio)}–{hour(item.fin)} · {item.jornada} · {item.fin - item.inicio} min</span>
                    <span className="session-meta-row">
                      <Pill tone={statusTone}>{statusText}</Pill>
                      {item.pausas.length > 0 && <Pill tone="neutral" icon={Coffee}>{item.pausas[0].nombre}</Pill>}
                    </span>
                  </span>
                  {expanded ? <ChevronUp size={18} aria-hidden="true" /> : <ChevronDown size={18} aria-hidden="true" />}
                </button>
              </li>
            )
          })}</ul>}
        {detail && <>
          <AcademicDetail item={detail} context={context} />
          <button id="pilot-academic-open" className="primary" type="button"
            disabled={busy || detail.fecha > context.hoy || !detail.habilitada || detail.suspendida || !detail.trimestre_id}
            onClick={event => open(detail, event.currentTarget)}>
            <ClipboardList size={19} aria-hidden="true" /> Abrir asistencia académica
          </button>
        </>}
      </section>
    </PilotSchedule>
  )
}

function AcademicDetail({ item, context }: { item: AcademicClass; context: AcademicContext }) {
  const roster = context.asignaciones.find(a => a.id === item.asignacion_id)?.nomina ?? []
  const future = !cuentaPresentePorDefecto(item.fecha, context.hoy)
  return (
    <section className="card tone-neutral" aria-label="Contexto de la clase">
      <div className="section-head">
        <h3>{item.asignatura_nombre} · Período {item.ordinal}</h3>
        <Pill tone={item.sesion_id ? 'mint' : 'neutral'}>
          {item.sesion_id ? `Sesión oficial · Revisión ${item.revision}` : 'Sin sesión oficial'}
        </Pill>
      </div>
      <p className="muted tabular">{item.fin - item.inicio} min · {item.trimestre_nombre ?? 'Sin trimestre vigente'}</p>
      {item.pausas.length > 0 && (
        <ul className="pause-list">{item.pausas.map(pause => (
          <li className="pause-item" key={pause.inicio}>
            <span><Coffee size={14} aria-hidden="true" /> {pause.nombre}</span>
            <strong className="tabular">{hour(pause.inicio)}–{hour(pause.fin)}</strong>
          </li>
        ))}</ul>
      )}
      {item.suspendida ? <p className="info-note tone-rose">Clase suspendida{item.motivo ? ' · ' + item.motivo : ''}.</p> :
        future ? <p className="info-note tone-blue">Clase futura · consulta del horario.</p> :
        !item.habilitada && <p className="info-note tone-cream">Clase sin edición habilitada.</p>}
      {!future && <ul className="student-list">{roster.map(student => {
        const applicability = aplicabilidadAsistencia(student.vigencias, item.fecha)
        const editable = student.editable && applicability === 'vigente' && item.habilitada
        const mark = item.marcas?.[student.id]
        const unmarked = item.sesion_id && applicability === 'vigente' ? 'Presente por defecto' :
          !item.sesion_id && editable ? 'Presente sugerido' : 'Sin marca'
        return <li key={student.id}>
          <div><strong>{student.nombre}</strong>
            <span className="muted">{mark ? markLabels[mark.estado] : unmarked}</span>
            {!editable && <span className="muted">Sin edición · {applicability === 'vigente' ? 'restringida' :
              applicability === 'fuera' ? 'fuera de vigencia' : 'vigencia sin verificar'}</span>}
            {mark?.observacion && <span className="student-note-preview">{mark.observacion}</span>}
          </div>
          {mark && <Pill tone={mark.estado === 'P' ? 'mint' : mark.estado === 'FI' ? 'rose' : mark.estado === 'AT' ? 'cream' : 'blue'}>{mark.estado}</Pill>}
        </li>
      })}</ul>}
    </section>
  )
}
