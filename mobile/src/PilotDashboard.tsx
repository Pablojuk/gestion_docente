import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, BarChart3, CalendarDays, ClipboardList, Clock, FileText, Lock, LockKeyhole, Settings, ShieldCheck } from 'lucide-react'
import { aplicabilidadAsistencia, fechaLocal } from '../../src/lib/asistencia'
import { type PilotIdentity } from './pilotAuthentication'
import { usePilotAttendance, type PilotClass } from './PilotAttendance'
import { PilotAttendanceEditor, type EditorSheet } from './PilotAttendanceEditor'
import { PilotLayout, useAndroidBack, type PilotTab } from './PilotLayout'
import { formatPilotDate, initialSchedule, PilotSchedule, type ScheduleView } from './PilotSchedule'
import { PilotAcademicSchedule } from './PilotAcademicSchedule'
import type { AcademicCapture, AcademicClass, AcademicSelection, AttendanceReview, AcademicContext } from './academicContext'
import type { AttendanceDraft } from './localAttendance'
import { PilotGradebook } from './PilotGradebook'
import { PilotAttendanceReview } from './PilotAttendanceReview'
import { ActionRow, Pill, SectionHeader, StatTile } from './PilotUi'

const PilotDocuments = lazy(() => import('./PilotDocuments').then(module => ({default: module.PilotDocuments})))

const captureLabels: Record<string, string> = {
  expired: 'Operación vencida', resolved: 'Versión oficial conservada',
  queued: 'Asistencia pendiente de sincronización', sending: 'Sincronizando', confirmed: 'Asistencia confirmada',
  retry: 'Error recuperable', conflict: 'Conflicto', rejected: 'Registro rechazado',
  draft: 'Borrador guardado', draftWithPending: 'Borrador guardado · Ya existe una asistencia pendiente',
  empty: 'Marca al menos un estudiante', review: 'Revisa el contexto actualizado',
  captureTooLarge: 'El registro supera el tamaño admitido. Puedes conservarlo como borrador.',
  refreshRequired: 'Actualiza el horario para editar la revisión oficial más reciente.',
  longNote: 'Corrige las observaciones de más de 160 caracteres', unavailable: 'Registro no permitido. Actualiza el horario.',
}

type Origin = { focusId: string; scroll: number }

function initials(name?: string) {
  const parts = (name ?? 'GD').trim().split(/\s+/).filter(Boolean)
  return (parts[0]?.[0] ?? 'G') + (parts[1]?.[0] ?? 'D')
}

function hourLabel(value: number) {
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`
}

export function PilotDashboard({ online, identity, permit, protectedPilot, status, authorization, actions, preproduction }: {
  online: boolean
  preproduction?: boolean
  identity?: PilotIdentity
  permit: boolean
  protectedPilot: boolean
  status: ReactNode
  authorization: ReactNode
  actions: ReactNode
}) {
  const attendance = usePilotAttendance(permit && protectedPilot)
  const [academicSchedule, setAcademicSchedule] = useState<ScheduleView>()
  const [occurrence, setOccurrence] = useState<string | null>(null)
  const [capture, setCapture] = useState<{ item: AcademicClass; selection: AcademicSelection; data: AcademicCapture;
    marks: AttendanceDraft['marks']; reviewed: boolean; dirty: boolean; feedback: string } | null>(null)
  const [review, setReview] = useState<{ item: AcademicClass; selection: AcademicSelection; context: AcademicContext
    comparison: Extract<AttendanceReview, {status: 'ready'}> } | null>(null)
  const [gradeDirty, setGradeDirty] = useState(false)
  const gradeBack = useRef<(() => boolean) | null>(null)
  const [tab, setTab] = useState<PilotTab>('home')
  const [academicView, setAcademicView] = useState(false)
  const [schedule, setSchedule] = useState(() => initialSchedule(fechaLocal()))
  const [detail, setDetail] = useState<PilotClass | null>(null)
  const [settings, setSettings] = useState(false)
  const [documents, setDocuments] = useState(false)
  const documentChoices = useMemo(() => new Map<string, string>(), [attendance.gradePortal])
  const [sheet, setSheet] = useState<EditorSheet>(null)
  const syncStatus = useRef(attendance.syncStatus)
  syncStatus.current = attendance.syncStatus
  const refreshAhead = useRef(attendance.refreshAhead)
  refreshAhead.current = attendance.refreshAhead
  const refreshAfterReceipt = useRef(false)
  const previousCount = useRef<number | undefined>(undefined)
  const firstUnlock = useRef(true)
  const origin = useRef<Origin | null>(null)
  const restore = useRef<Origin | null>(null)
  const configurationOrigin = useRef<Origin | null>(null)
  const sessions = attendance.sessions
  const activeDetail = sessions && detail
  const academicEditor = capture && attendance.academic ? capture : null
  const editor = Boolean(review || academicEditor || (attendance.selected && attendance.draft))

  useEffect(() => {
    if (!sessions) {
      setCapture(null)
      setReview(null)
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
    if (!attendance.academic) { setCapture(null); setReview(null); setSheet(null) }
  }, [attendance.academic])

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

  useEffect(() => {
    const count = attendance.academicPending
    if (!sessions) {
      previousCount.current = undefined
      refreshAfterReceipt.current = false
      return
    }
    if (previousCount.current !== undefined && count !== undefined && count < previousCount.current) {
      refreshAfterReceipt.current = true
    }
    previousCount.current = count
    if (!online || editor || attendance.busy) return
    const confirmed = refreshAfterReceipt.current
    refreshAfterReceipt.current = false
    void refreshAhead.current(confirmed)
  }, [sessions, online, editor, attendance.busy, attendance.academicPending])

  const activeSelection = academicEditor?.selection
  useEffect(() => {
    if (!sessions) return
    let observing = true
    const update = () => {
      void syncStatus.current(activeSelection).then(result => {
        if (!observing || !activeSelection || !result?.state) return
        const state = result.state
        setCapture(value => value?.selection === activeSelection ? { ...value,
          data: { ...value.data, state, confirmed: result.confirmed ?? value.data.confirmed },
        } : value)
      })
    }
    update()
    const timer = window.setInterval(update, 1500)
    return () => { observing = false; window.clearInterval(timer) }
  }, [sessions, activeSelection])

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
    setCapture(null)
    setReview(null)
    attendance.closeEditor()
    setSheet(null)
    closeDetail()
  }

  function requestClose() {
    if (attendance.busy) return
    if (academicEditor?.dirty || attendance.dirty) setSheet('leave')
    else exitEditor()
  }

  function closeSettings() {
    restore.current = configurationOrigin.current
    configurationOrigin.current = null
    setSettings(false)
  }

  useAndroidBack(() => {
    if (review) exitEditor()
    else if (editor) {
      if (sheet) setSheet(null)
      else requestClose()
    } else if (activeDetail) closeDetail()
    else if (documents) setDocuments(false)
    else if (settings) closeSettings()
    else if (tab === 'grades' && gradeBack.current?.()) return true
    else if (tab !== 'home') switchTab('home')
    else return false
    return true
  })

  function switchTab(next: PilotTab) {
    if (next === tab && !detail && !settings && !documents) return
    if (tab === 'grades' && gradeDirty && !window.confirm('Hay calificaciones sin guardar. ¿Deseas salir?')) return
    setGradeDirty(false)
    setDetail(null)
    setSettings(false)
    setDocuments(false)
    origin.current = null
    configurationOrigin.current = null
    const list = document.querySelector('.app-content')
    if (list) list.scrollTop = 0
    setTab(next)
  }

  async function openCapture(item: AcademicClass, trigger: HTMLButtonElement) {
    const snapshot = attendance.academicSnapshot
    if (snapshot === undefined) return
    const position = currentPosition(trigger.id)
    const selection = { block: item.bloque_id, date: item.fecha, snapshot }
    const data = await attendance.openAcademic(selection)
    if (data) {
      origin.current = position
      setCapture({ item, selection, data, marks: data.marks, reviewed: false, dirty: false, feedback: '' })
    }
  }

  async function saveCapture(enqueue: boolean) {
    if (!academicEditor) return
    const active = academicEditor
    const status = await attendance.saveAcademic(active.selection, active.marks, enqueue, active.reviewed)
    if (!status) return
    const saved = ['draft','draftWithPending','queued','sending','retry','confirmed','conflict','rejected'].includes(status)
    setCapture(value => value?.selection === active.selection ? { ...value, dirty: saved ? false : value.dirty,
      data: saved ? { ...value.data, saved: true, stale: false, state: status } : value.data,
      feedback: captureLabels[status] ?? captureLabels.unavailable } : value)
  }

  async function openReview(selection: AcademicSelection, operation?: string) {
    const result = await attendance.reviewAttendance(selection, operation)
    if (!result) return
    if (result.comparison.status !== 'ready') {
      if (!operation) exitEditor()
      return
    }
    const refreshed = result.context.clases.find(value =>
      value.bloque_id === selection.block && value.fecha === selection.date)
    if (refreshed) setReview({ item: refreshed, selection: result.selection, context: result.context,
      comparison: result.comparison })
  }

  if (review && sessions) {
    const current = review
    const assignment = current.context.asignaciones.find(a => a.id === current.item.asignacion_id)
    const roster = Object.fromEntries((assignment?.nomina ?? []).map(student => [student.id, {
      name: student.nombre,
      editable: student.editable && aplicabilidadAsistencia(student.vigencias, current.item.fecha) === 'vigente',
    }]))
    const operation = current.comparison.data.operation
    return <PilotAttendanceReview key={operation + '/' + current.selection.snapshot}
      title={current.item.asignatura_nombre + ' · ' + formatPilotDate(current.item.fecha)}
      comparison={current.comparison} roster={roster} busy={attendance.busy} close={exitEditor}
      check={() => void openReview(current.selection, operation)}
      save={(marks, enqueue) => {
        void attendance.saveAcademic(current.selection, marks, enqueue, true, operation).then(result => {
          if (result === 'draft' || result === 'queued') exitEditor()
        })
      }}
      accept={() => {
        void attendance.acceptOfficialAttendance(current.selection, operation).then(ok => { if (ok) exitEditor() })
      }} />
  }

  if (academicEditor && attendance.academic) {
    const { item, data, marks, reviewed, dirty, feedback } = academicEditor
    const roster = attendance.academic.asignaciones.find(a => a.id === item.asignacion_id)?.nomina ?? []
    const students = roster.map(student => student.id)
    const rows = Object.fromEntries(roster.map(student => {
      const editable = student.editable && aplicabilidadAsistencia(student.vigencias, item.fecha) === 'vigente'
      return [student.id, { name: student.nombre, editable, official: data.confirmed[student.id] ?? item.marcas?.[student.id],
        suggested: editable && !item.sesion_id && !Object.keys(data.confirmed).length }]
    }))
    const lesson: PilotClass = { roster: { id: item.bloque_id, title: item.asignatura_nombre, students },
      record: { id: item.sesion_id ?? item.bloque_id, fecha: item.fecha, hora: item.ordinal,
        tema: `${item.asignatura_nombre} · ${item.curso_nombre} ${item.paralelo_nombre}`, revision: item.revision ?? 0,
        marcas_asistencia: [] } }
    return <PilotAttendanceEditor lesson={lesson} draft={{sessionId: lesson.record.id, marks}}
      online={online} notice={feedback || attendance.academicNotice} busy={attendance.busy} dirty={dirty} hasSaved={data.saved}
      sheet={sheet} setSheet={setSheet} close={requestClose} discard={exitEditor} preproduction={preproduction}
      save={() => void saveCapture(false)}
      academic={{ rows, blocked: attendance.academicSnapshot !== academicEditor.selection.snapshot,
        state: ['queued', 'retry'].includes(data.state) && attendance.syncGate === 'authentication'
          ? 'Pendiente de autenticación' : captureLabels[data.state] ?? 'none',
        resolve: !dirty && online && ['expired','review','conflict','rejected'].includes(data.state)
          ? () => void openReview(academicEditor.selection) : undefined,
        retry: ['queued', 'retry'].includes(data.state) && online ? () => void attendance.retryAttendance(academicEditor.selection) : undefined,
        stale: data.stale && !reviewed,
        review: () => setCapture(value => value && { ...value, reviewed: true }),
        enqueue: () => void saveCapture(true) }}
      changeMark={(student, mark) => setCapture(value => {
        if (!value || !rows[student]?.editable) return value
        const next = { ...value.marks }
        if (mark) next[student] = mark
        else delete next[student]
        return { ...value, marks: next, dirty: true, feedback: '' }
      })} />
  }

  if (attendance.selected && attendance.draft) {
    return <PilotAttendanceEditor lesson={attendance.selected} draft={attendance.draft} online={online}
      notice={attendance.notice} busy={attendance.busy} dirty={attendance.dirty} hasSaved={attendance.hasSaved}
      sheet={sheet} setSheet={setSheet} changeMark={attendance.changeMark} close={requestClose}
      discard={exitEditor} preproduction={preproduction} save={() => void attendance.save()} />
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
          <ArrowRight aria-hidden="true" size={18} />
        </button>
      </li>
    ))}</ul>
  }

  const unlock = protectedPilot && permit && !sessions && (
    <section className="card unlock-card card-elevated">
      <div className="unlock-head">
        <span className="unlock-emblem" aria-hidden="true"><ShieldCheck size={24} /></span>
        <div className="section-head-copy">
          <h2>Almacén cifrado protegido</h2>
          <p className="muted">Confirma con tu biometría o PIN de Android para abrir horarios, cuadernos y borradores.</p>
        </div>
      </div>
      <button type="button" className="primary"
        disabled={!attendance.ready || attendance.busy} onClick={() => void attendance.unlock()}>
        <LockKeyhole size={19} aria-hidden="true" /> Desbloquear con Android
      </button>
    </section>
  )
  const storageStatus = protectedPilot && permit && (
    <p className="status-inline" role="status" data-testid="pilot-storage">{attendance.notice}</p>
  )
  const titles = { home: 'Inicio', schedule: 'Horario', grades: 'Calificaciones', profile: 'Perfil' }
  const title = activeDetail ? 'Detalle de clase' : settings ? 'Configuración' : documents ? 'Documentos' : titles[tab]

  const todayClasses = attendance.academic?.clases.filter(item => item.fecha === attendance.academic?.hoy) ?? []
  const pendingCount = attendance.academicPending ?? 0
  const reviewCount = attendance.resolutions.length

  return (
    <PilotLayout title={title} online={online} tab={tab} onTab={switchTab}
      preproduction={preproduction}
      scheduleAlert={pendingCount > 0 || reviewCount > 0}
      onBack={activeDetail ? closeDetail : settings ? closeSettings : documents ? () => setDocuments(false) : undefined}>
      {activeDetail ? (
        <section className="card detail-card" data-testid="pilot-academic">
          <Pill tone="blue">Sesión de prueba</Pill>
          <h2>{activeDetail.roster.title}</h2>
          <p className="muted">{formatPilotDate(activeDetail.record.fecha)} · Período {activeDetail.record.hora}</p>
          <p className="muted">Asignatura, curso, paralelo y horario institucional pendientes.</p>
          {activeDetail.record.fecha > fechaLocal() && <p className="info-note tone-cream">
            No se pueden registrar fechas futuras.
          </p>}
          {storageStatus}
          <button className="primary" type="button" disabled={attendance.busy || activeDetail.record.fecha > fechaLocal()}
            onClick={() => void attendance.consult(activeDetail.roster)}>
            <ClipboardList size={19} aria-hidden="true" /> Abrir asistencia
          </button>
        </section>
      ) : settings ? (
        <>
          {status}
          {authorization}
          {sessions && (
            <button className="secondary" type="button" onClick={attendance.lock}>
              <Lock size={18} aria-hidden="true" /> Bloquear aplicación
            </button>
          )}
          {storageStatus}
          {actions}
        </>
      ) : documents ? (
        <>
          {!permit && authorization}
          {storageStatus}
          {unlock}
          {attendance.gradePortal && <Suspense fallback={<p className="card muted" role="status">Cargando documentos…</p>}>
            <PilotDocuments portal={attendance.gradePortal} online={online} identity={identity} choices={documentChoices} />
          </Suspense>}
        </>
      ) : tab === 'profile' ? (
        <>
          <section className="card hero-card">
            <div className="profile-hero">
              <span className="avatar-circle" aria-hidden="true">{initials(identity?.teacher.name)}</span>
              <div className="section-head-copy">
                <h2>{identity?.teacher.name ?? 'Acceso docente local'}</h2>
                <p className="muted">{identity?.institution.name ?? 'Piloto Android'}</p>
                {identity && <Pill tone="teal">{identity.assignments.length} asignaciones verificadas</Pill>}
              </div>
            </div>
            {identity && identity.assignments.length > 0 && (
              <div className="chip-wrap" aria-label="Asignaturas autorizadas">
                {identity.assignments.map(item => (
                  <span className="assignment-chip" key={item.id}>
                    {item.subject} · {item.course} {item.parallel}
                  </span>
                ))}
              </div>
            )}
          </section>
          {status}
          {authorization}
          <div className="action-stack">
            {protectedPilot && (
              <button type="button" className="secondary" onClick={() => setDocuments(true)}>
                <FileText size={19} aria-hidden="true" /> Documentos
              </button>
            )}
            <button type="button" id="pilot-settings" className="secondary" onClick={event => {
              configurationOrigin.current = currentPosition(event.currentTarget.id)
              setSettings(true)
            }}><Settings size={19} aria-hidden="true" /> Configuración</button>
          </div>
          {actions}
        </>
      ) : tab === 'grades' ? (
        <>
          {!permit && authorization}
          {storageStatus}
          {unlock}
          {attendance.gradePortal ? <PilotGradebook portal={attendance.gradePortal} identity={identity}
            online={online} navigation={gradeBack} dirtyChange={setGradeDirty}
            activeAssignment={Object.fromEntries((attendance.academic?.clases ?? []).map(item =>
              [item.asignacion_id, item.asignatura_nombre + ' · ' + item.curso_nombre + ' ' + item.paralelo_nombre]))} />
            : permit && sessions && <p className="info-note">Desbloquea el almacenamiento autorizado para consultar tus cuadernos.</p>}
        </>
      ) : tab === 'schedule' ? (
        <>
          {sessions && (
            <div className="segmented" role="group" aria-label="Origen del horario">
              <button type="button" aria-pressed={academicView} disabled={attendance.busy}
                onClick={() => { setAcademicView(true); void attendance.loadAcademic(false) }}>Horario académico</button>
              <button type="button" aria-pressed={!academicView}
                onClick={() => setAcademicView(false)}>Sesiones de prueba M3</button>
            </div>
          )}
          {storageStatus}
          {unlock}
          {academicView ? (
            <section className="form-stack" aria-label="Consulta académica">
              {sessions && (
                <div className="card form-stack">
                  <div className="schedule-summary-bar">
                    <span className="eyebrow">Sincronización</span>
                    <Pill tone={pendingCount > 0 ? 'cream' : 'mint'} role="status">
                      Asistencias pendientes: {pendingCount}
                    </Pill>
                  </div>
                  <button type="button" className="primary" disabled={!online || attendance.busy}
                    onClick={() => void attendance.loadAcademic(true)}>Actualizar horario académico</button>
                  {attendance.academicNotice && <p className="muted" role="status">{attendance.academicNotice}</p>}
                </div>
              )}
              {!sessions && <p className="muted">La sincronización pendiente se reanuda después del desbloqueo autorizado.</p>}
              {attendance.resolutions.length > 0 && (
                <section className="card tone-cream" aria-label="Sincronización de asistencia">
                  <div className="section-head">
                    <h2>Asistencias para revisar</h2>
                    <Pill tone="rose" icon={AlertTriangle}>{attendance.resolutions.length}</Pill>
                  </div>
                  <ul className="session-list">{attendance.resolutions.map(entry => {
                    const match = attendance.academic?.clases.find(item => item.bloque_id === entry.block && item.fecha === entry.date)
                    const snapshot = attendance.academicSnapshot
                    return <li key={entry.block+'/'+entry.date}><button type="button" disabled={!online || attendance.busy || !match || snapshot===undefined}
                      onClick={() => { if (snapshot!==undefined) void openReview({...entry,snapshot}) }}>
                      <span className="session-text"><strong>{match?.asignatura_nombre ?? 'Clase fuera del horario descargado'}</strong>
                      <span>{formatPilotDate(entry.date)} · {captureLabels[entry.state]}</span></span>
                      <ArrowRight size={18} aria-hidden="true" /></button></li>
                  })}</ul>
                </section>
              )}
              {attendance.academic && (
                <PilotAcademicSchedule busy={attendance.busy} context={attendance.academic} view={academicSchedule}
                  onSelection={setAcademicSchedule} occurrence={occurrence} onOccurrence={setOccurrence}
                  open={(item, trigger) => void openCapture(item, trigger)} />
              )}
            </section>
          ) : (
            <PilotSchedule selection={schedule} onSelection={setSchedule}
              dates={sessions?.map(item => item.record.fecha) ?? []}>
              {sessions && <div data-testid="pilot-academic">{list(sessions.filter(item => item.record.fecha === schedule.date))}</div>}
            </PilotSchedule>
          )}
        </>
      ) : (
        <>
          <section className="card hero-card card-elevated">
            <div className="section-head">
              <div className="section-head-copy">
                <span className="eyebrow">Panel docente</span>
                <h2>{identity?.teacher.name ?? 'Acceso docente'}</h2>
                <p className="muted">{identity?.institution.name ?? 'Gestión Docente'}</p>
              </div>
              <Pill tone={online ? 'mint' : 'cream'}>{online ? 'En línea' : 'Offline'}</Pill>
            </div>
            {todayClasses.length > 0 ? (
              <div className="pause-item">
                <span><Clock size={14} aria-hidden="true" /> Hoy · {todayClasses[0].asignatura_nombre} ({todayClasses[0].curso_nombre} {todayClasses[0].paralelo_nombre})</span>
                <strong className="tabular">{hourLabel(todayClasses[0].inicio)}–{hourLabel(todayClasses[0].fin)}</strong>
              </div>
            ) : (
              <p className="muted">
                {sessions ? 'Consulta tu horario o abre tus cuadernos para registrar asistencia y notas.'
                  : 'Desbloquea el almacenamiento para acceder a tus clases, notas y borradores.'}
              </p>
            )}
          </section>
          {unlock}
          {storageStatus}
          {sessions && (
            <div className="stats-grid" aria-label="Resumen de actividad">
              <StatTile icon={CalendarDays} value={attendance.academic ? todayClasses.length : identity?.assignments.length ?? 0}
                label={attendance.academic ? 'Clases hoy' : 'Asignaturas'} tone="teal" />
              <StatTile icon={Clock} value={pendingCount} label="Pendientes" tone={pendingCount > 0 ? 'cream' : 'mint'} />
              <StatTile icon={AlertTriangle} value={reviewCount} label="Por revisar" tone={reviewCount > 0 ? 'rose' : 'blue'} />
            </div>
          )}
          {sessions && (
            <section className="form-stack" aria-label="Accesos rápidos">
              <SectionHeader title="Accesos rápidos" subtitle="Trabajo diario autorizado" />
              <div className="action-stack">
                <ActionRow icon={CalendarDays} title="Horario académico" tone="teal"
                  subtitle={todayClasses.length ? `${todayClasses.length} clase(s) programada(s) hoy` : 'Consulta clases y registra asistencia'}
                  onClick={() => { switchTab('schedule'); setAcademicView(true); void attendance.loadAcademic(false) }} />
                <ActionRow icon={BarChart3} title="Cuadernos de calificaciones" tone="blue"
                  subtitle="Insumos, mejoras y promedios"
                  onClick={() => switchTab('grades')} />
                {protectedPilot && (
                  <button type="button" className="secondary" onClick={() => setDocuments(true)}>
                    <FileText size={19} aria-hidden="true" /> Documentos
                  </button>
                )}
              </div>
            </section>
          )}
          {!sessions && protectedPilot && (
            <button type="button" className="secondary" onClick={() => setDocuments(true)}>
              <FileText size={19} aria-hidden="true" /> Documentos
            </button>
          )}
          {status}
          {authorization}
          {sessions && (
            <section className="form-stack" data-testid="pilot-academic">
              <SectionHeader title="Sesiones de prueba" subtitle="Referencia local sin conexión" />
              {list(sessions)}
            </section>
          )}
        </>
      )}
    </PilotLayout>
  )
}
