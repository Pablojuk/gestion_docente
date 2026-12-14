import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react'
import { fechasEntre } from '../../src/lib/asistencia'
import type { ReactNode } from 'react'

const fullDate = new Intl.DateTimeFormat('es-EC', { dateStyle: 'full', timeZone: 'UTC' })
const monthTitle = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']

export const formatPilotDate = (day: string) => fullDate.format(new Date(day + 'T00:00:00Z'))

export type ScheduleView = { date: string; month: string; view: 'agenda' | 'calendar' }

export const initialSchedule = (date: string): ScheduleView => ({ date, month: date.slice(0, 7), view: 'agenda' })

function shiftMonth(month: string, step: number) {
  const date = new Date(month + '-01T00:00:00Z')
  date.setUTCMonth(date.getUTCMonth() + step)
  return date.toISOString().slice(0, 7)
}

export function PilotSchedule({ selection, onSelection, dates, children }: {
  selection: ScheduleView
  onSelection: (next: ScheduleView) => void
  dates: readonly string[]
  children: ReactNode
}) {
  const currentMonth = new Date(selection.month + '-01T00:00:00Z')
  const end = new Date(shiftMonth(selection.month, 1) + '-01T00:00:00Z')
  end.setUTCDate(0)
  const days = fechasEntre(currentMonth.toISOString().slice(0, 10), end.toISOString().slice(0, 10))
  const offset = (currentMonth.getUTCDay() + 6) % 7
  const selectDate = (date: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return
    onSelection({ ...selection, date, month: date.slice(0, 7) })
  }
  return (
    <>
      <div className="segmented" role="group" aria-label="Vista del horario">
        <button type="button" aria-pressed={selection.view === 'agenda'}
          onClick={() => onSelection({ ...selection, view: 'agenda' })}>Agenda</button>
        <button type="button" aria-pressed={selection.view === 'calendar'}
          onClick={() => onSelection({ ...selection, view: 'calendar' })}>Calendario</button>
      </div>
      <section className="card schedule" aria-label="Seleccionar fecha">
        {selection.view === 'agenda'
          ? <label className="field-label">Fecha de la agenda<input type="date" min="1900-01-01" max="2199-12-31"
              value={selection.date} onChange={event => selectDate(event.currentTarget.value)} /></label>
          : <>
            <div className="month-switch">
              <button type="button" className="icon-button" aria-label="Mes anterior"
                disabled={selection.month <= '1900-01'}
                onClick={() => onSelection({ ...selection, month: shiftMonth(selection.month, -1) })}>
                <ChevronLeft aria-hidden="true" size={20} />
              </button>
              <strong aria-live="polite">{monthTitle.format(currentMonth)}</strong>
              <button type="button" className="icon-button" aria-label="Mes siguiente"
                disabled={selection.month >= '2199-12'}
                onClick={() => onSelection({ ...selection, month: shiftMonth(selection.month, 1) })}>
                <ChevronRight aria-hidden="true" size={20} />
              </button>
            </div>
            <div className="month-grid">
              {weekdays.map(day => <span className="weekday" key={day} aria-hidden="true">{day}</span>)}
              {Array.from({ length: offset }, (_, index) => <span key={index} />)}
              {days.map(day => (
                <button type="button" key={day} aria-pressed={selection.date === day}
                  aria-label={formatPilotDate(day) + (dates.includes(day) ? ', con sesión de prueba' : '')}
                  onClick={() => selectDate(day)}>
                  {Number(day.slice(-2))}
                  {dates.includes(day) && <span className="event-dot" aria-hidden="true" />}
                </button>
              ))}
            </div>
          </>}
      </section>
      <div className="section-head">
        <h2 className="date-title">{formatPilotDate(selection.date)}</h2>
        <span className="pill tone-neutral"><CalendarDays size={13} aria-hidden="true" /> Día seleccionado</span>
      </div>
      {children}
    </>
  )
}
