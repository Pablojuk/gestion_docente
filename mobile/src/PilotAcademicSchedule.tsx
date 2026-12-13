import { aplicabilidadAsistencia, cuentaPresentePorDefecto } from '../../src/lib/asistencia'
import type { AcademicClass, AcademicContext } from './academicContext'
import { markLabels } from './pilotMarks'
import { initialSchedule, PilotSchedule, type ScheduleView } from './PilotSchedule'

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
  return <PilotSchedule selection={selection} onSelection={next => {
    onSelection(next)
    select(null)
  }} dates={context.clases.map(item => item.fecha)}>
    <section className="card" aria-label="Horario académico descargado">
      <p className="muted">Consulta · {context.desde} a {context.hasta}</p>
      {!within ? <p>Fecha fuera del horario descargado.</p> :
        days.length === 0 ? <p>Sin clases en esta fecha.</p> :
        <ul className="session-list">{days.map(item =>
          <li key={key(item)}>
            <button type="button" aria-expanded={selected === key(item)} onClick={() => select(
              selected === key(item) ? null : key(item),
            )}>
              <span className="session-text">
                <strong>{item.asignatura_nombre} · {item.curso_nombre} {item.paralelo_nombre}</strong>
                <span>{hour(item.inicio)}–{hour(item.fin)} · {item.jornada}</span>
              </span>
            </button>
          </li>,
        )}</ul>}
      {detail && <>
        <AcademicDetail item={detail} context={context} />
        <button id="pilot-academic-open" className="primary" type="button"
          disabled={busy || detail.fecha > context.hoy || !detail.habilitada || detail.suspendida || !detail.trimestre_id}
          onClick={event => open(detail, event.currentTarget)}>Abrir asistencia académica</button>
      </>}
    </section>
  </PilotSchedule>
}

function AcademicDetail({ item, context }: { item: AcademicClass; context: AcademicContext }) {
  const roster = context.asignaciones.find(a => a.id === item.asignacion_id)?.nomina ?? []
  const future = !cuentaPresentePorDefecto(item.fecha, context.hoy)
  return <section className="card" aria-label="Contexto de la clase">
    <h3>{item.asignatura_nombre} · Período {item.ordinal}</h3>
    <p>{item.fin - item.inicio} min · {item.trimestre_nombre ?? 'Sin trimestre vigente'}</p>
    {item.pausas.length > 0 && <ul>{item.pausas.map(pause =>
      <li key={pause.inicio}>{pause.nombre} · {hour(pause.inicio)}–{hour(pause.fin)}</li>,
    )}</ul>}
    {item.suspendida ? <p>Clase suspendida{item.motivo ? ' · ' + item.motivo : ''}.</p> :
      future ? <p>Clase futura · consulta del horario.</p> :
      !item.habilitada && <p>Clase sin edición habilitada.</p>}
    <p>{item.sesion_id ? `Sesión oficial · Revisión ${item.revision}` : 'Sin sesión oficial'}</p>
    {!future && <ul className="student-list">{roster.map(student => {
      const applicability = aplicabilidadAsistencia(student.vigencias, item.fecha)
      const editable = student.editable && applicability === 'vigente' && item.habilitada
      const mark = item.marcas?.[student.id]
      const unmarked = item.sesion_id && applicability === 'vigente' ? 'Presente por defecto' :
        !item.sesion_id && editable ? 'Presente sugerido' : 'Sin marca'
      return <li key={student.id}>
        <div><strong>{student.nombre}</strong>
          <span>{mark ? markLabels[mark.estado] : unmarked}</span>
          {!editable && <span className="muted">Sin edición · {applicability === 'vigente' ? 'restringida' :
            applicability === 'fuera' ? 'fuera de vigencia' : 'vigencia sin verificar'}</span>}
          {mark?.observacion && <span>{mark.observacion}</span>}
        </div>
      </li>
    })}</ul>}
  </section>
}
