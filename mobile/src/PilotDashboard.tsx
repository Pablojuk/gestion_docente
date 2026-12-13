import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ArrowRight, CalendarDays, ClipboardList, LockKeyhole, Settings } from 'lucide-react'
import { fechaLocal } from '../../src/lib/asistencia'
import { type PilotIdentity } from './pilotAuthentication'
import { usePilotAttendance, type PilotClass } from './PilotAttendance'
import { PilotAttendanceEditor, type EditorSheet } from './PilotAttendanceEditor'
import { PilotLayout, useAndroidBack, type PilotTab } from './PilotLayout'
import { formatPilotDate, initialSchedule, PilotSchedule } from './PilotSchedule'

import { PilotAcademicSchedule } from './PilotAcademicSchedule'

type Origin = { focusId: string; scroll: number }

export function PilotDashboard({ online, identity, permit, protectedPilot, status, authorization, actions }: {
  online: boolean
  identity?: PilotIdentity
  permit: boolean
  protectedPilot: boolean
  status: ReactNode
  authorization: ReactNode
  actions: ReactNode
}) {
  const attendance = usePilotAttendance(permit && protectedPilot)
  const [tab, setTab] = useState<PilotTab>('home')
  const [academicView, setAcademicView] = useState(false)
  const [schedule, setSchedule] = useState(() => initialSchedule(fechaLocal()))
  const [detail, setDetail] = useState<PilotClass | null>(null)
  const [settings, setSettings] = useState(false)
  const [sheet, setSheet] = useState<EditorSheet>(null)
  const firstUnlock = useRef(true)
  const origin = useRef<Origin | null>(null)
  const restore = useRef<Origin | null>(null)
  const configurationOrigin = useRef<Origin | null>(null)
  const sessions = attendance.sessions
  const activeDetail = sessions && detail
  const editor = Boolean(attendance.selected && attendance.draft)

  useEffect(() => {
    if (!sessions) {
      setDetail(null)
      setSheet(null)
      origin.current = null
      return
    }
    if (firstUnlock.current && sessions.length) {
      firstUnlock.current = false
      setSchedule(initialSchedule(sessions[0].record.fecha))
    }
  }, [sessions])

  useEffect(() => {
    const position = restore.current
    if (!editor && !activeDetail && position) {
      restore.current = null
      const list = document.querySelector('.app-content')
      if (list) list.scrollTop = position.scroll
      document.getElementById(position.focusId)?.focus({ preventScroll: true })
    }
  }, [activeDetail, editor, settings, tab])

  useEffect(() => {
    if (activeDetail && !editor) document.getElementById('screen-title')?.focus()
  }, [activeDetail, editor])

  function currentPosition(focusId: string): Origin {
    return { focusId, scroll: document.querySelector('.app-content')?.scrollTop ?? 0 }
  }

  function openDetail(item: PilotClass, trigger: HTMLButtonElement) {
    origin.current = currentPosition(trigger.id)
    setDetail(item)
  }

  function closeDetail() {
    restore.current = origin.current
    origin.current = null
    setDetail(null)
  }

  function exitEditor() {
    attendance.closeEditor()
    setSheet(null)
    closeDetail()
  }

  function requestClose() {
    if (attendance.busy) return
    if (attendance.dirty) setSheet('leave')
    else exitEditor()
  }

  function closeSettings() {
    restore.current = configurationOrigin.current
    configurationOrigin.current = null
    setSettings(false)
  }

  useAndroidBack(() => {
    if (editor) {
      if (sheet) setSheet(null)
      else requestClose()
    } else if (activeDetail) closeDetail()
    else if (settings) closeSettings()
    else if (tab !== 'home') switchTab('home')
    else return false
    return true
  })

  function switchTab(next: PilotTab) {
    if (next === tab && !detail && !settings) return
    setDetail(null)
    setSettings(false)
    origin.current = null
    configurationOrigin.current = null
    const list = document.querySelector('.app-content')
    if (list) list.scrollTop = 0
    setTab(next)
  }

  if (attendance.selected && attendance.draft) {
    return <PilotAttendanceEditor lesson={attendance.selected} draft={attendance.draft} online={online}
      notice={attendance.notice} busy={attendance.busy} dirty={attendance.dirty} hasSaved={attendance.hasSaved}
      sheet={sheet} setSheet={setSheet} changeMark={attendance.changeMark} close={requestClose}
      discard={exitEditor} save={() => void attendance.save()} />
  }

  function list(items: readonly PilotClass[]) {
    if (!items.length) return <p className="info-note">Sin sesiones de prueba para esta fecha.</p>
    return <ul className="session-list">{items.map(item => (
      <li key={item.roster.id}>
        <button type="button" id={`pilot-open-${item.roster.id}`} aria-label={item.roster.title} disabled={attendance.busy}
          onClick={event => openDetail(item, event.currentTarget)}>
          <span className="session-text">
            <strong>{item.roster.title}</strong>
            <span>{formatPilotDate(item.record.fecha)} · Período {item.record.hora}</span>
          </span>
          <ArrowRight aria-hidden="true" size={20} />
        </button>
      </li>
    ))}</ul>
  }

  const unlock = protectedPilot && permit && !sessions && <button type="button" className="primary"
    disabled={!attendance.ready || attendance.busy} onClick={() => void attendance.unlock()}>
    <LockKeyhole size={20} aria-hidden="true" /> Desbloquear con Android
  </button>
  const storageStatus = protectedPilot && permit && <p className="muted" role="status"
    data-testid="pilot-storage">{attendance.notice}</p>
  const titles = { home: 'Inicio', schedule: 'Horario', grades: 'Calificaciones', profile: 'Perfil' }
  const title = activeDetail ? 'Detalle de clase' : settings ? 'Configuración' : titles[tab]

  return (
    <PilotLayout title={title} online={online} tab={tab} onTab={switchTab}
      onBack={activeDetail ? closeDetail : settings ? closeSettings : undefined}>
      {status}
      {activeDetail ? (
        <section className="card detail-card" data-testid="pilot-academic">
          <p className="pill tone-blue">Sesión de prueba</p>
          <h2>{activeDetail.roster.title}</h2>
          <p>{formatPilotDate(activeDetail.record.fecha)} · Período {activeDetail.record.hora}</p>
          <p className="muted">Asignatura, curso, paralelo y horario institucional pendientes.</p>
          {activeDetail.record.fecha > fechaLocal() && <p className="info-note tone-cream">
            No se pueden registrar fechas futuras.
          </p>}
          {storageStatus}
          <button className="primary" type="button" disabled={attendance.busy || activeDetail.record.fecha > fechaLocal()}
            onClick={() => void attendance.consult(activeDetail.roster)}>
            <ClipboardList size={20} aria-hidden="true" /> Abrir asistencia
          </button>
        </section>
      ) : settings ? (
        <>
          {authorization}
          {sessions && <button className="secondary" type="button" onClick={attendance.lock}>Bloquear aplicación</button>}
          {storageStatus}
          {actions}
        </>
      ) : tab === 'profile' ? (
        <>
          <section className="card tone-lavender">
            <h2>{identity?.teacher.name ?? 'Acceso docente local'}</h2>
            <p>{identity?.institution.name ?? 'Piloto Android'}</p>
            {identity && <p className="muted">Docente · {identity.assignments.length} asignaciones verificadas</p>}
          </section>
          <button type="button" id="pilot-settings" className="secondary" onClick={event => {
            configurationOrigin.current = currentPosition(event.currentTarget.id)
            setSettings(true)
          }}><Settings size={20} aria-hidden="true" /> Configuración</button>
          {actions}
        </>
      ) : tab === 'grades' ? (
        <section className="card">
          <h2>Consulta pendiente</h2>
          <p className="muted">La fuente académica autorizada para calificaciones aún no está conectada en Android.</p>
        </section>
      ) : tab === 'schedule' ? (
        <>
          {sessions && <div className="pilot-actions" role="group" aria-label="Origen del horario">
            <button type="button" className="secondary" aria-pressed={academicView} disabled={attendance.busy}
              onClick={() => { setAcademicView(true); void attendance.loadAcademic(false) }}>Horario académico</button>
            <button type="button" className="secondary" aria-pressed={!academicView}
              onClick={() => setAcademicView(false)}>Sesiones de prueba M3</button>
          </div>}
          {storageStatus}
          {unlock}
          {academicView ? <section aria-label="Consulta académica">
            {sessions && <button type="button" className="primary" disabled={!online || attendance.busy}
              onClick={() => void attendance.loadAcademic(true)}>Actualizar horario académico</button>}
            {attendance.academicNotice && <p role="status">{attendance.academicNotice}</p>}
            {attendance.academic && <PilotAcademicSchedule key={attendance.academic.hoy} context={attendance.academic} />}
          </section> : <PilotSchedule selection={schedule} onSelection={setSchedule}
            dates={sessions?.map(item => item.record.fecha) ?? []}>
            {sessions && <div data-testid="pilot-academic">{list(sessions.filter(item => item.record.fecha === schedule.date))}</div>}
          </PilotSchedule>}
        </>
      ) : (
        <>
          <section className="card home-hero tone-lavender">
            <CalendarDays size={24} aria-hidden="true" />
            <h2>{identity?.teacher.name ?? 'Acceso docente'}</h2>
            <p>La clase actual y la próxima aparecerán cuando se conecte el horario institucional.</p>
          </section>
          {authorization}
          {storageStatus}
          {unlock}
          {sessions && <section data-testid="pilot-academic">
            <h2>Sesiones de prueba</h2>
            {list(sessions)}
          </section>}
        </>
      )}
    </PilotLayout>
  )
}
