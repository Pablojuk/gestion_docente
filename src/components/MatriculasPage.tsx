import { compararCursos } from '../lib/orden-cursos'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X } from 'lucide-react'
import { ROSTER_PAGE_SIZE as PAGE_SIZE, rosterStudentName as studentName, useEnrollmentRoster as useRoster, type EnrollmentState, type RosterStudent as Student } from '../lib/enrollment-roster'
import { supabase } from '../lib/supabase'
import { fechaLocal } from '../lib/asistencia'
import './students.css'
import './matriculas.css'

import { etiquetaPeriodo } from '../lib/periodo-lectivo'

type Period = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null }
type Course = { id_curso: string; nombre: string; activo: boolean }
type Parallel = { id_paralelo: string; nombre: string; activo: boolean }
type Group = { curso_id: string; paralelo_id: string }
type EnrollmentAction = 'retirar' | 'reactivar' | 'trasladar' | 'confirmar'
const enrollmentActions = {
  retirar: { title: 'Retirar matrícula', info: 'Desde esa fecha, el estudiante queda fuera del grupo. El historial se conserva.' },
  reactivar: { title: 'Reactivar matrícula', info: 'Indica el primer día de reincorporación. El intervalo de retiro se conserva.' },
  trasladar: { title: 'Trasladar estudiante', info: 'El día de traslado corresponde al grupo de destino. El historial del grupo de origen se conserva.' },
  confirmar: { title: 'Confirmar vigencia', info: 'Usa la fecha de incorporación comprobada en la documentación de la matrícula.' },
} satisfies Record<EnrollmentAction, { title: string; info: string }>
type Catalog = { periods: Period[]; courses: Course[]; parallels: Parallel[] }
const periodLabel = (item: Period) => item.anio_inicio + '–' + item.anio_fin

function Pagination({ total, page, onPage }: { total: number; page: number; onPage: (n: number) => void }) {
  const pages = Math.ceil(total / PAGE_SIZE)
  if (pages < 2) return null
  return (
    <div className="students-pagination">
      <span>Página {page + 1} de {pages}</span>
      <div>
        <button type="button" aria-label="Página anterior" disabled={page === 0} onClick={() => onPage(page - 1)}><ChevronLeft size={16} /></button>
        <button type="button" aria-label="Página siguiente" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}><ChevronRight size={16} /></button>
      </div>
    </div>
  )
}

function EnrollmentPicker({ period, group, label, dialogOpen, refreshVersion, onClose, onEnroll }: {
  period: Period; group: Group; label: string; dialogOpen: boolean; refreshVersion: number
  onClose: () => void; onEnroll: (inserted: number) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [selected, setSelected] = useState(new Set<string>())
  const [fecha, setFecha] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [version, setVersion] = useState(0)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const list = useRoster(period.id_periodo, '', '', page, search, version + refreshVersion)
  const pageSelected = list.rows.filter(student => selected.has(student.id_estudiante)).length
  const allOnPage = list.rows.length > 0 && pageSelected === list.rows.length

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [dialogOpen])

  function toggle(id: string) {
    setSelected(previous => {
      const next = new Set(previous)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  function togglePage() {
    setSelected(previous => {
      const next = new Set(previous)
      for (const student of list.rows) {
        if (allOnPage) next.delete(student.id_estudiante)
        else next.add(student.id_estudiante)
      }
      return next
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || saving || !selected.size || !fecha) return
    setSaving(true)
    setError('')
    try {
      const { data, error: resultError } = await supabase.rpc('matricular_estudiantes_en_grupo', {
        p_periodo: period.id_periodo, p_curso: group.curso_id, p_paralelo: group.paralelo_id,
        p_estudiantes: [...selected], p_fecha_efectiva: fecha,
      })
      if (resultError || typeof data !== 'number') {
        setError(resultError && ['P0001','22023'].includes(resultError.code) ? resultError.message : 'No se pudo confirmar la matrícula. Actualiza la lista para reintentar.')
        return
      }
      setSelected(new Set())
      setPage(0)
      onEnroll(data)
    } catch {
      setError('No se pudo confirmar la matrícula. Actualiza la lista para reintentar.')
    } finally {
      setSaving(false)
    }
  }

  const form = (
    <form onSubmit={submit} className={dialogOpen ? undefined : 'matriculas-inline-picker'} aria-label="Seleccionar estudiantes para matricular">
      {dialogOpen ? (
        <header className="students-modal-heading">
          <div><h2 id="matriculas-dialog-title">Matricular estudiantes</h2><p>{label} · {periodLabel(period)}</p></div>
          <button type="button" aria-label="Cerrar matrícula" disabled={saving} onClick={onClose}><X size={19} /></button>
        </header>
      ) : <h3>Estudiantes por matricular</h3>}
      {(dialogOpen || list.loading || list.error || list.total > 0 || search || selected.size > 0) && (
        <div className="matriculas-picker-tools">
          <label className="students-search">
            <Search size={16} /><input value={search} onChange={event => { setSearch(event.target.value); setPage(0) }}
              disabled={saving} placeholder="Nombre, código o identificación" aria-label="Buscar estudiantes disponibles" />
          </label>
          <button type="button" className="students-secondary-button" disabled={saving || list.loading}
            onClick={() => { setSelected(new Set()); setPage(0); setError(''); setVersion(value => value + 1) }}>Actualizar lista</button>
        </div>
      )}
      {error && <p role="alert" className="students-feedback error">{error}</p>}
      {list.loading ? <p className="matriculas-message" role="status">Cargando estudiantes…</p>
        : list.error ? <p className="matriculas-message" role="alert">No se pudieron consultar las fichas disponibles.</p>
        : list.rows.length ? (
          <div className="students-table-wrap matriculas-available-table">
            <table className="students-table matriculas-table" aria-label="Estudiantes sin matrícula en este período">
              <thead><tr>
                <th scope="col" className="matriculas-checkbox-cell"><input type="checkbox" checked={allOnPage} disabled={saving}
                  aria-label="Seleccionar estudiantes de esta página" title="Seleccionar estudiantes de esta página"
                  ref={input => { if (input) input.indeterminate = pageSelected > 0 && !allOnPage }}
                  onChange={togglePage} /></th>
                <th scope="col">Estudiante</th><th scope="col">Código institucional</th>
              </tr></thead>
              <tbody>{list.rows.map(student => (
                <tr key={student.id_estudiante}>
                  <td className="matriculas-checkbox-cell"><input type="checkbox" checked={selected.has(student.id_estudiante)}
                    disabled={saving} aria-label={'Seleccionar a ' + studentName(student)} onChange={() => toggle(student.id_estudiante)} /></td>
                  <td>{studentName(student)}</td><td className="students-code">{student.codigo}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="matriculas-message">{search.trim() ? 'No se encontraron estudiantes disponibles con esa búsqueda.' : 'No hay fichas activas sin matrícula en este período.'}</p>}
      {!list.loading && !list.error && <Pagination total={list.total} page={page} onPage={setPage} />}
      {(dialogOpen || list.total > 0 || selected.size > 0) && (
        <footer className="students-modal-footer matriculas-picker-footer">
          <label>Fecha efectiva de incorporación <input type="date" value={fecha} required disabled={saving}
            onChange={event => setFecha(event.target.value)} /></label>
          {dialogOpen && <button type="button" className="students-secondary-button" disabled={saving} onClick={onClose}>Cancelar</button>}
          {!dialogOpen && selected.size > 0 && <button type="button" className="students-secondary-button" disabled={saving}
            onClick={() => setSelected(new Set())}>Limpiar selección</button>}
          <button type="submit" className="students-primary-button" disabled={saving || !selected.size || !fecha}>
            {saving ? 'Guardando…' : (dialogOpen ? 'Confirmar matrícula (' : 'Matricular seleccionados (') + selected.size + ')'}
          </button>
        </footer>
      )}
    </form>
  )

  return dialogOpen ? (
    <dialog ref={dialog} className="students-modal matriculas-dialog" aria-labelledby="matriculas-dialog-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose() }}>
      {form}
    </dialog>
  ) : form
}

function EnrollmentStateDialog({ student, enrollmentId, action, period, group, label, courses, parallels, onClose, onSaved }: {
  student: Student; enrollmentId: string; action: EnrollmentAction; period: Period; group: Group; label: string
  courses: Course[]; parallels: Parallel[]; onClose: () => void; onSaved: (message: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [fecha, setFecha] = useState('')
  const [course, setCourse] = useState('')
  const [parallel, setParallel] = useState('')
  const moving = action === 'trasladar'
  const { title, info } = enrollmentActions[action]

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || saving || !fecha || (moving && (!course || !parallel))) return
    setSaving(true)
    setError('')
    try {
      const { data, error: requestError } = await supabase.rpc('gestionar_vigencia_matricula', {
        p_matricula: enrollmentId, p_periodo: period.id_periodo, p_curso: group.curso_id,
        p_paralelo: group.paralelo_id, p_accion: action, p_fecha_efectiva: fecha,
        ...(moving ? { p_curso_destino: course, p_paralelo_destino: parallel } : {}),
      })
      if (requestError || typeof data !== 'boolean') {
        setError(requestError && ['P0001','22023','40001'].includes(requestError.code) ? requestError.message
          : 'No se pudo verificar la vigencia. Actualiza la lista para reintentar.')
        return
      }
      onSaved(data ? 'El cambio de vigencia quedó guardado.' : 'El cambio ya estaba registrado.')
    } catch {
      setError('No se pudo confirmar la vigencia. Actualiza la lista para verificar el resultado.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <dialog ref={dialog} className="students-confirm-modal matriculas-dialog" aria-labelledby="matricula-estado-title"
      onCancel={event => { event.preventDefault(); if (!saving) onClose() }}>
      <form onSubmit={submit}>
        <header className="students-modal-heading">
          <div>
            <h2 id="matricula-estado-title">{title}</h2>
            <p>{studentName(student)} · {label} · {periodLabel(period)}</p>
          </div>
          <button type="button" aria-label="Cerrar confirmación" disabled={saving} onClick={onClose}><X size={19} /></button>
        </header>
        <div className="students-confirm-note"><p>{info}</p></div>
        <div className="students-form-grid">
          <label>Fecha efectiva <input type="date" required value={fecha} disabled={saving}
            max={action === 'retirar' || moving ? fechaLocal() : undefined} onChange={event => setFecha(event.target.value)} /></label>
          {moving && <>
            <label>Curso de destino <select required value={course} disabled={saving} onChange={event => { setCourse(event.target.value); setParallel('') }}>
              <option value="">Selecciona un curso</option>
              {courses.filter(c => c.activo).map(c => <option key={c.id_curso} value={c.id_curso}>{c.nombre}</option>)}
            </select></label>
            <label>Paralelo de destino <select required value={parallel} disabled={saving || !course} onChange={event => setParallel(event.target.value)}>
              <option value="">Selecciona un paralelo</option>
              {parallels.filter(p => p.activo && (course !== group.curso_id || p.id_paralelo !== group.paralelo_id))
                .map(p => <option key={p.id_paralelo} value={p.id_paralelo}>{p.nombre}</option>)}
            </select></label>
          </>}
        </div>
        {error && <p role="alert" className="students-feedback error">{error}</p>}
        <footer className="students-modal-footer matriculas-picker-footer">
          <button type="button" className="students-secondary-button" disabled={saving} onClick={onClose}>Volver</button>
          <button type="submit" className={action === 'retirar' ? 'students-danger-button' : 'students-primary-button'} disabled={saving}>
            {saving ? 'Guardando…' : 'Guardar fecha efectiva'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}

function GroupRoster({ period, course, parallel, courses, parallels, canManage, viewAll }: {
  period: Period; course: Course; parallel: Parallel; courses: Course[]; parallels: Parallel[]; canManage: boolean; viewAll: boolean
}) {
  const [page, setPage] = useState(0)
  const [version, setVersion] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [enrollmentState, setEnrollmentState] = useState<EnrollmentState>('activa')
  const [statusStudent, setStatusStudent] = useState<{ student: Student; enrollmentId: string; action: EnrollmentAction } | null>(null)
  const [feedback, setFeedback] = useState('')
  const [subjects, setSubjects] = useState<string[] | null>(null)
  const [subjectError, setSubjectError] = useState(false)
  const list = useRoster(period.id_periodo, course.id_curso, parallel.id_paralelo, page, '', version, enrollmentState, canManage)
  const canChangeEnrollment = canManage && ['planificado', 'activo'].includes(period.estado)
  const canEnroll = canChangeEnrollment && course.activo && parallel.activo
  const label = course.nombre + ' · ' + parallel.nombre
  const group = { curso_id: course.id_curso, paralelo_id: parallel.id_paralelo }
  const activeList = enrollmentState === 'activa'

  useEffect(() => {
    const client = supabase
    if (!client) return
    let current = true
    const columns = 'asignaturas!inner(nombre)'
    const assigned = client.from('asignaciones_docente').select(columns)
      .eq('periodo_id', period.id_periodo).eq('curso_id', course.id_curso).eq('paralelo_id', parallel.id_paralelo)
      .eq('activo', true).eq('asignaturas.activo', true)
    const curriculum = viewAll
      ? client.from('asignaturas_por_curso').select(columns).eq('curso_id', course.id_curso).eq('asignaturas.activo', true)
      : Promise.resolve({ data: [], error: null })
    type SubjectEntry = { asignaturas: { nombre: string } }
    void Promise.all([assigned, curriculum]).then(results => {
      if (!current) return
      setSubjectError(results.some(result => Boolean(result.error)))
      const names = results.flatMap(result => ((result.data ?? []) as unknown as SubjectEntry[]).map(row => row.asignaturas.nombre))
      setSubjects([...new Set(names)].sort((left, right) => left.localeCompare(right, 'es')))
    }, () => { if (current) setSubjectError(true) })
    return () => { current = false }
  }, [period.id_periodo, course.id_curso, parallel.id_paralelo, viewAll])

  return (
    <>
      <section className="students-directory">
        <header className="students-directory-header">
          <div><h2>{label}</h2><p>{periodLabel(period)}{!list.loading && !list.error ? (activeList ? ' · Estudiantes matriculados: ' : ' · Matrículas retiradas: ') + list.total : ''}</p></div>
          <div className="matriculas-actions">
            {canEnroll && <button type="button" className="students-primary-button" onClick={() => setDialogOpen(true)}><Plus size={16} /> Matricular estudiantes</button>}
            <button type="button" className="students-secondary-button" disabled={list.loading}
              onClick={() => { setPage(0); setVersion(value => value + 1) }}><RefreshCw size={15} /> Actualizar</button>
          </div>
        </header>
        {feedback && <p className="students-feedback success" role="status">{feedback}</p>}
        {canEnroll && (
          <EnrollmentPicker period={period} group={group} label={label}
            dialogOpen={dialogOpen} refreshVersion={version} onClose={() => setDialogOpen(false)} onEnroll={inserted => {
              setDialogOpen(false)
              setPage(0)
              setVersion(value => value + 1)
              setFeedback(inserted ? 'Matrículas nuevas: ' + inserted + '.' : 'La selección ya estaba matriculada en este grupo.')
            }} />
        )}
        {canManage && <div className="matriculas-roster-toolbar">
          <h3 className="matriculas-roster-title">{activeList ? 'Estudiantes matriculados' : 'Matrículas retiradas'}</h3>
          <select className="students-filter" aria-label="Ver matrículas por estado" value={enrollmentState}
            onChange={event => { setEnrollmentState(event.target.value as EnrollmentState); setPage(0) }}>
            <option value="activa">Matriculadas</option><option value="retirada">Retiradas</option>
          </select>
        </div>}
        {list.loading ? <p className="matriculas-message" role="status">Cargando la lista del grupo…</p>
          : list.error ? <p className="matriculas-message" role="alert">No se pudo cargar la lista del grupo.</p>
          : list.rows.length > 0 ? (
            <div className="students-table-wrap">
              <table className="students-table matriculas-table">
                <thead><tr><th scope="col">Estudiante</th><th scope="col">Código institucional</th>
                  {canManage && <th scope="col">Estado</th>}{canChangeEnrollment && <th scope="col">Acciones</th>}
                </tr></thead>
                <tbody>{list.rows.map(item => {
                  const enrollmentId = item.matriculas?.[0]?.id_matricula
                  return <tr key={item.id_estudiante}>
                    <td>{studentName(item)}{!item.activo && <small className="matriculas-inactive-note">Ficha inactiva</small>}</td>
                    <td className="students-code">{item.codigo}</td>
                    {canManage && <td><span className={'students-status ' + (activeList ? 'active' : 'inactive')}>
                      {activeList ? 'Matriculada' : 'Retirada'}
                    </span></td>}
                    {canChangeEnrollment && <td>{enrollmentId && (activeList || (canEnroll && item.activo)) && (
                      <div className="matriculas-actions">
                        {(activeList ? ['retirar', ...(item.activo ? ['trasladar', 'confirmar'] as const : [])] as const : ['reactivar'] as const)
                          .map(action => <button key={action} type="button" className="students-secondary-button"
                            aria-label={enrollmentActions[action].title + ' · ' + studentName(item)}
                            onClick={() => setStatusStudent({ student: item, enrollmentId, action })}>
                            {enrollmentActions[action].title}
                          </button>)}
                      </div>
                    )}</td>}
                  </tr>
                })}</tbody>
              </table>
            </div>
          ) : <p className="matriculas-message">{activeList ? 'El grupo todavía no tiene estudiantes matriculados.' : 'Este grupo no tiene matrículas retiradas.'}</p>}
        {!list.loading && !list.error && <Pagination total={list.total} page={page} onPage={setPage} />}
      </section>
      {statusStudent && canChangeEnrollment && (
        <EnrollmentStateDialog {...statusStudent} period={period} group={group} label={label} courses={courses} parallels={parallels}
          onClose={() => setStatusStudent(null)} onSaved={message => {
            setStatusStudent(null)
            setFeedback(message)
            setPage(0)
            setVersion(value => value + 1)
          }} />
      )}
      <section className="students-directory matriculas-subjects">
        <header className="students-directory-header">
          <div><h2>Materias del grupo</h2><p>Todas las materias del curso y paralelo usan la misma lista en este período.</p></div>
        </header>
        {subjectError ? <p className="matriculas-message" role="alert">No se pudieron consultar las materias del grupo.</p>
          : subjects === null ? <p className="matriculas-message" role="status">Cargando materias…</p>
          : subjects.length ? <ul>{subjects.map(subject => <li key={subject}>{subject}</li>)}</ul>
          : <p className="matriculas-message">Todavía no hay materias registradas para este grupo.</p>}
      </section>
    </>
  )
}

export default function MatriculasPage({ canManage, viewAll, onConfigurePeriod }: {
  canManage: boolean; viewAll: boolean; onConfigurePeriod: () => void
}) {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [catalogError, setCatalogError] = useState(false)
  const [version, setVersion] = useState(0)
  const [periodId, setPeriodId] = useState('')
  const [courseId, setCourseId] = useState('')
  const [parallelId, setParallelId] = useState('')
  const [access, setAccess] = useState<{ period: string; groups: Group[]; error: boolean } | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client) { setCatalogError(true); return }
    let current = true
    setCatalogError(false)
    void Promise.all([
      client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion').order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false }),
      client.from('cursos').select('id_curso,nombre,activo'),
      client.from('paralelos').select('id_paralelo,nombre,activo').order('nombre'),
    ]).then(([periods, courses, parallels]) => {
      if (!current) return
      if (periods.error || courses.error || parallels.error) { setCatalogError(true); return }
      const years = periods.data ?? []
      setCatalog({ periods: years, courses: (courses.data ?? []).sort((a, b) => compararCursos(a.id_curso, b.id_curso)), parallels: parallels.data ?? [] })
      setPeriodId(years.find(item => item.estado === 'activo')?.id_periodo
        ?? years.find(item => item.estado === 'planificado')?.id_periodo ?? years[0]?.id_periodo ?? '')
    }, () => { if (current) setCatalogError(true) })
    return () => { current = false }
  }, [version])

  useEffect(() => {
    const client = supabase
    if (!client || viewAll || !periodId) return
    let current = true
    void client.from('asignaciones_docente').select('curso_id,paralelo_id')
      .eq('periodo_id', periodId).eq('activo', true).then(({ data, error }) => {
        if (current) setAccess({ period: periodId, groups: data ?? [], error: Boolean(error) })
      }, () => { if (current) setAccess({ period: periodId, groups: [], error: true }) })
    return () => { current = false }
  }, [viewAll, periodId, version])

  const period = catalog?.periods.find(item => item.id_periodo === periodId)
  const accessForPeriod = access?.period === periodId ? access : null
  const courses = catalog?.courses.filter(item => viewAll || accessForPeriod?.groups.some(group => group.curso_id === item.id_curso)) ?? []
  const parallels = catalog?.parallels.filter(item => viewAll || accessForPeriod?.groups.some(group =>
    group.curso_id === courseId && group.paralelo_id === item.id_paralelo,
  )) ?? []
  const course = courses.find(item => item.id_curso === courseId)
  const parallel = parallels.find(item => item.id_paralelo === parallelId)

  return (
    <section className="students-page matriculas-page">
      <header className="students-heading">
        <div><h1>Matrículas</h1><p>Organiza la lista de cada curso y paralelo por período lectivo.</p></div>
      </header>
      <section className="students-directory">
        {catalogError ? <div className="matriculas-message" role="alert">
          <p>No se pudieron cargar los períodos y los cursos.</p>
          <button className="students-secondary-button" type="button" onClick={() => setVersion(value => value + 1)}>Reintentar</button>
        </div> : !catalog ? <p className="matriculas-message" role="status">Cargando catálogos…</p>
          : !catalog.periods.length ? <div className="matriculas-message">
            <p>Crea un período lectivo para consultar o registrar matrículas.</p>
            {canManage && <button type="button" className="students-secondary-button" onClick={onConfigurePeriod}>Ir a Distributivo docente</button>}
          </div> : (
            <>
              <div className="students-academic-controls matriculas-filters">
                <label><span>Período lectivo</span><select className="students-filter" value={periodId} onChange={event => {
                  setPeriodId(event.target.value); setCourseId(''); setParallelId(''); setAccess(null)
                }}>{catalog.periods.map(item => <option key={item.id_periodo} value={item.id_periodo}>{etiquetaPeriodo(item)}</option>)}</select></label>
                <label><span>Curso</span><select className="students-filter" value={courseId} disabled={!courses.length}
                  onChange={event => { setCourseId(event.target.value); setParallelId('') }}>
                  <option value="">Selecciona un curso</option>
                  {courses.map(item => <option key={item.id_curso} value={item.id_curso}>{item.nombre}</option>)}
                </select></label>
                <label><span>Paralelo</span><select className="students-filter" value={parallelId} disabled={!course || !parallels.length}
                  onChange={event => setParallelId(event.target.value)}>
                  <option value="">Selecciona un paralelo</option>
                  {parallels.map(item => <option key={item.id_paralelo} value={item.id_paralelo}>{item.nombre}</option>)}
                </select></label>
              </div>
              {!viewAll && !accessForPeriod && <p className="matriculas-message" role="status">Consultando tus grupos…</p>}
              {!viewAll && accessForPeriod?.error && <div className="matriculas-message" role="alert">
                <p>No se pudieron cargar tus grupos.</p>
                <button type="button" className="students-secondary-button" onClick={() => setVersion(value => value + 1)}>Reintentar</button>
              </div>}
              {!viewAll && accessForPeriod && !accessForPeriod.error && !courses.length &&
                <p className="matriculas-message">Todavía no tienes cursos asignados en este período.</p>}
            </>
          )}
      </section>
      {period && course && parallel && (
        <GroupRoster key={JSON.stringify([periodId, courseId, parallelId])} period={period} course={course} parallel={parallel} courses={catalog?.courses ?? []} parallels={catalog?.parallels ?? []}
          canManage={canManage} viewAll={viewAll} />
      )}
    </section>
  )
}
