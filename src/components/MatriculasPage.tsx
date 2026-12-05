import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search, X } from 'lucide-react'
import { studentSearchFilter } from '../lib/student-search'
import { supabase } from '../lib/supabase'
import './students.css'
import './matriculas.css'

type Period = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string }
type Course = { id_curso: string; nombre: string; activo: boolean }
type Parallel = { id_paralelo: string; nombre: string; activo: boolean }
type Group = { curso_id: string; paralelo_id: string }
type EnrollmentState = 'activa' | 'retirada'
type Student = {
  id_estudiante: string; codigo: string; apellidos: string; nombres: string; activo: boolean
  matriculas?: { id_matricula: string }[]
}
type Catalog = { periods: Period[]; courses: Course[]; parallels: Parallel[] }
const PAGE_SIZE = 20
const periodLabel = (item: Period) => item.anio_inicio + '–' + item.anio_fin
const studentName = (item: Student) => item.apellidos + ', ' + item.nombres

function useRoster(periodId: string, courseId: string, parallelId: string, page: number, search: string, version: number,
  enrollmentState: EnrollmentState = 'activa', includeInactive = false,
) {
  const [list, setList] = useState({ rows: [] as Student[], total: 0, error: false, loading: true })
  useEffect(() => {
    const client = supabase
    if (!client) {
      setList({ rows: [], total: 0, error: true, loading: false })
      return
    }
    let current = true
    const common = 'id_estudiante,codigo,apellidos,nombres,activo'
    let request = client.from('estudiantes')
      .select(common + (courseId ? ',matriculas!inner(id_matricula)' : ',matriculas()'), { count: 'exact' })
      .eq('matriculas.periodo_id', periodId)
      .order('apellidos').order('nombres').order('id_estudiante')
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
    if (!includeInactive) request = request.eq('activo', true)
    request = courseId
      ? request.eq('matriculas.curso_id', courseId).eq('matriculas.paralelo_id', parallelId).eq('matriculas.estado', enrollmentState)
      : request.is('matriculas', null)
    const searchFilter = studentSearchFilter(search)
    if (searchFilter) request = request.or(searchFilter)
    setList(previous => ({ ...previous, loading: true }))
    void request.overrideTypes<Student[], { merge: false }>().then(({ data, count, error }) => {
      if (current) setList({ rows: data ?? [], total: count ?? 0, error: Boolean(error), loading: false })
    }, () => { if (current) setList({ rows: [], total: 0, error: true, loading: false }) })
    return () => { current = false }
  }, [periodId, courseId, parallelId, page, search, version, enrollmentState, includeInactive])
  return list
}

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
    if (!supabase || saving || !selected.size) return
    setSaving(true)
    setError('')
    try {
      const { data, error: resultError } = await supabase.rpc('matricular_estudiantes_en_grupo', {
        p_periodo: period.id_periodo, p_curso: group.curso_id, p_paralelo: group.paralelo_id,
        p_estudiantes: [...selected],
      })
      if (resultError || typeof data !== 'number') {
        setError(resultError?.code === 'P0001' ? resultError.message : 'No se pudo confirmar la matrícula. Actualiza la lista para reintentar.')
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
          {dialogOpen && <button type="button" className="students-secondary-button" disabled={saving} onClick={onClose}>Cancelar</button>}
          {!dialogOpen && selected.size > 0 && <button type="button" className="students-secondary-button" disabled={saving}
            onClick={() => setSelected(new Set())}>Limpiar selección</button>}
          <button type="submit" className="students-primary-button" disabled={saving || !selected.size}>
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

function EnrollmentStateDialog({ student, enrollmentId, nextState, period, group, label, onClose, onSaved }: {
  student: Student; enrollmentId: string; nextState: EnrollmentState; period: Period; group: Group; label: string
  onClose: () => void; onSaved: (message: string) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const withdrawing = nextState === 'retirada'

  useEffect(() => {
    const element = dialog.current
    element?.showModal()
    return () => { if (element?.open) element.close() }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || saving) return
    setSaving(true)
    setError('')
    try {
      const { data, error: requestError } = await supabase.rpc('cambiar_estado_matricula_grupo', {
        p_matricula: enrollmentId, p_periodo: period.id_periodo, p_curso: group.curso_id,
        p_paralelo: group.paralelo_id, p_estado: nextState,
      })
      if (requestError || typeof data !== 'boolean') {
        setError(requestError?.code === 'P0001' ? requestError.message : 'No se pudo verificar el estado de la matrícula. Reintenta o actualiza la lista.')
        return
      }
      onSaved(withdrawing ? 'Matrícula cancelada. El retiro quedó registrado.' : 'Matrícula reactivada.')
    } catch {
      setError('No se pudo verificar el estado de la matrícula. Reintenta o actualiza la lista.')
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
            <h2 id="matricula-estado-title">{withdrawing ? 'Cancelar matrícula' : 'Reactivar matrícula'}</h2>
            <p>{studentName(student)} · {label} · {periodLabel(period)}</p>
          </div>
          <button type="button" aria-label="Cerrar confirmación" disabled={saving} onClick={onClose}><X size={19} /></button>
        </header>
        <div className="students-confirm-note"><p>{withdrawing
          ? 'La matrícula quedará como retirada y el estudiante saldrá de la lista activa del grupo en todas sus materias. Su historial se conserva.'
          : 'El estudiante volverá a la lista activa del mismo grupo en todas sus materias.'}</p></div>
        {error && <p role="alert" className="students-feedback error">{error}</p>}
        <footer className="students-modal-footer matriculas-picker-footer">
          <button type="button" className="students-secondary-button" disabled={saving} onClick={onClose}>Volver</button>
          <button type="submit" className={withdrawing ? 'students-danger-button' : 'students-primary-button'} disabled={saving}>
            {saving ? 'Guardando…' : withdrawing ? 'Confirmar cancelación' : 'Confirmar reactivación'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}

function GroupRoster({ period, course, parallel, canManage, viewAll }: {
  period: Period; course: Course; parallel: Parallel; canManage: boolean; viewAll: boolean
}) {
  const [page, setPage] = useState(0)
  const [version, setVersion] = useState(0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [enrollmentState, setEnrollmentState] = useState<EnrollmentState>('activa')
  const [statusStudent, setStatusStudent] = useState<{ student: Student; enrollmentId: string; nextState: EnrollmentState } | null>(null)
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
                      <button type="button" className={'students-secondary-button' + (activeList ? ' students-delete-trigger' : '')}
                        aria-label={(activeList ? 'Cancelar matrícula de ' : 'Reactivar matrícula de ') + studentName(item)}
                        onClick={() => setStatusStudent({ student: item, enrollmentId, nextState: activeList ? 'retirada' : 'activa' })}>
                        {activeList ? 'Cancelar matrícula' : 'Reactivar matrícula'}
                      </button>
                    )}</td>}
                  </tr>
                })}</tbody>
              </table>
            </div>
          ) : <p className="matriculas-message">{activeList ? 'El grupo todavía no tiene estudiantes matriculados.' : 'Este grupo no tiene matrículas retiradas.'}</p>}
        {!list.loading && !list.error && <Pagination total={list.total} page={page} onPage={setPage} />}
      </section>
      {statusStudent && canChangeEnrollment && (
        <EnrollmentStateDialog {...statusStudent} period={period} group={group} label={label}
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
      client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado').order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false }),
      client.from('cursos').select('id_curso,nombre,activo').order('nombre'),
      client.from('paralelos').select('id_paralelo,nombre,activo').order('nombre'),
    ]).then(([periods, courses, parallels]) => {
      if (!current) return
      if (periods.error || courses.error || parallels.error) { setCatalogError(true); return }
      const years = periods.data ?? []
      setCatalog({ periods: years, courses: courses.data ?? [], parallels: parallels.data ?? [] })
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
                }}>{catalog.periods.map(item => <option key={item.id_periodo} value={item.id_periodo}>{periodLabel(item)} · {item.estado}</option>)}</select></label>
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
        <GroupRoster key={JSON.stringify([periodId, courseId, parallelId])} period={period} course={course} parallel={parallel}
          canManage={canManage} viewAll={viewAll} />
      )}
    </section>
  )
}
