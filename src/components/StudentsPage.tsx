import { compararCursos } from '../lib/orden-cursos'
import { etiquetaPeriodo } from '../lib/periodo-lectivo'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  FileSpreadsheet,
  GraduationCap,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserRound,
  UserRoundCheck,
  UserRoundX,
  X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { studentSearchFilter } from '../lib/student-search'
import { ModalAdministrativo } from './ModalAdministrativo'
import './students.css'

const StudentImportDialog = lazy(() => import('./StudentImportDialog').then(module => ({ default: module.StudentImportDialog })))
const StudentListDeleteDialog = lazy(() => import('./StudentListDeleteDialog'))

type Enrollment = { curso_id: string; paralelo_id: string; estado: 'activa' | 'retirada' | 'trasladada' | 'finalizada' }
type Course = { id_curso: string; nombre: string; activo: boolean }
type Parallel = { id_paralelo: string; nombre: string; activo: boolean }
type Period = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null }

type Student = {
  id_estudiante: string
  codigo: string
  apellidos: string
  nombres: string
  identificacion: string | null
  activo: boolean
  matriculas?: Enrollment[]
}

type StudentForm = {
  codigo: string
  nombres: string
  apellidos: string
  identificacion: string
  activo: boolean
  curso_id: string
  paralelo_id: string
  fecha_efectiva: string
}

type Feedback = { type: 'success' | 'error'; text: string }
type StatusFilter = 'todos' | 'activos' | 'inactivos'

const PAGE_SIZE = 20

const emptyForm: StudentForm = {
  codigo: '',
  nombres: '',
  apellidos: '',
  identificacion: '',
  activo: true,
  curso_id: '',
  paralelo_id: '',
  fecha_efectiva: '',
}

const enrollmentStates = { activa: 'Activa', retirada: 'Retirada', trasladada: 'Trasladada', finalizada: 'Finalizada' }
const periodLabel = (period: Period) => period.anio_inicio + '–' + period.anio_fin

function errorMessage(error: unknown) {
  if (error && typeof error === 'object') {
    const candidate = error as { code?: string; message?: string }
    if (candidate.code === '23505' || candidate.message?.includes('estudiantes_codigo_key')) {
      return 'Ya existe un estudiante con ese código institucional.'
    }
    if (candidate.code === '42501' || candidate.message?.toLowerCase().includes('row-level security')) {
      return 'Tu cuenta no tiene permisos para realizar esta operación.'
    }
    if (['P0001', '22023'].includes(candidate.code ?? '') && candidate.message) return candidate.message
  }
  return 'No se pudo completar la operación. Verifica los datos e inténtalo nuevamente.'
}

export function StudentsPage({ canManage, onConfigurePeriod }: { canManage: boolean; onConfigurePeriod: () => void }) {
  const registrarRef = useRef<HTMLButtonElement>(null)
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [appliedSearch, setAppliedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos')
  const [courseFilter, setCourseFilter] = useState('')
  const [periodId, setPeriodId] = useState('')
  const [periods, setPeriods] = useState<Period[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [parallels, setParallels] = useState<Parallel[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState(false)
  const [catalogRefresh, setCatalogRefresh] = useState(0)
  const [page, setPage] = useState(1)
  const [refreshKey, setRefreshKey] = useState(0)
  const [stats, setStats] = useState<{ total: number; active: number; inactive: number } | null>(null)
  const [filteredCount, setFilteredCount] = useState(0)
  const [modalOpen, setModalOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [deleteListOpen, setDeleteListOpen] = useState(false)
  const [nextCode, setNextCode] = useState('')
  const [editing, setEditing] = useState<Student | null>(null)
  const [form, setForm] = useState<StudentForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [pendingStatus, setPendingStatus] = useState<Student | null>(null)
  const [statusSaving, setStatusSaving] = useState(false)
  const [feedback, setFeedback] = useState<Feedback | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client || !canManage || !modalOpen || editing) return
    let current = true
    void client.rpc('proximo_codigo_estudiante').then(({ data, error }) => {
      if (current && !error && typeof data === 'string') setNextCode(data)
    }, () => {})
    return () => { current = false }
  }, [canManage, modalOpen, editing])

  useEffect(() => {
    const client = supabase
    if (!client) { setCatalogLoading(false); return }
    let current = true
    setCatalogLoading(true)
    setCatalogError(false)
    void Promise.all([
      client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion')
        .order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false }),
      client.from('cursos').select('id_curso,nombre,activo'),
      client.from('paralelos').select('id_paralelo,nombre,activo').order('nombre'),
    ]).then(([years, courseResult, parallelResult]) => {
      if (!current) return
      if (years.error || courseResult.error || parallelResult.error) throw new Error('Catálogos no disponibles')
      const available = years.data ?? []
      const fallback = available.find(period => period.estado === 'activo')
        ?? available.find(period => period.estado === 'planificado') ?? available[0]
      setPeriods(available)
      setPeriodId(value => available.some(period => period.id_periodo === value) ? value : (fallback?.id_periodo ?? ''))
      setCourses((courseResult.data ?? []).sort((a, b) => compararCursos(a.id_curso, b.id_curso)))
      setCourseFilter(value => courseResult.data?.some(course => course.id_curso === value) ? value : '')
      setParallels(parallelResult.data ?? [])
    }).catch(() => { if (current) setCatalogError(true) })
      .finally(() => { if (current) setCatalogLoading(false) })
    return () => { current = false }
  }, [catalogRefresh])

  useEffect(() => {
    const term = search.trim()
    if (term === appliedSearch) return
    const timer = window.setTimeout(() => {
      setPage(1)
      setAppliedSearch(term)
    }, term ? 250 : 0)
    return () => window.clearTimeout(timer)
  }, [search, appliedSearch])

  useEffect(() => {
    const client = supabase
    if (!client) return
    const request = new AbortController()
    const count = () => client.from('estudiantes').select('id_estudiante', { count: 'exact', head: true }).abortSignal(request.signal)
    void Promise.all([count(), count().eq('activo', true), count().eq('activo', false)]).then(([total, active, inactive]) => {
      if (request.signal.aborted) return
      setStats(total.error || active.error || inactive.error ? null
        : { total: total.count ?? 0, active: active.count ?? 0, inactive: inactive.count ?? 0 })
    }, () => { if (!request.signal.aborted) setStats(null) })
    return () => request.abort()
  }, [catalogRefresh, refreshKey])

  useEffect(() => {
    if (catalogLoading) return
    const request = new AbortController()

    async function loadStudents() {
      if (!supabase) {
        setLoadError('La conexión con Supabase no está configurada.')
        setLoading(false)
        return
      }

      setLoading(true)
      setLoadError('')

      const searchFilter = studentSearchFilter(appliedSearch)
      const fields = 'id_estudiante,codigo,apellidos,nombres,identificacion,activo'
      const enrollmentFields = periodId ? ',matriculas' + (courseFilter ? '!inner' : '') + '(curso_id,paralelo_id,estado)' : ''
      let listQuery = supabase
        .from('estudiantes')
        .select(fields + enrollmentFields, { count: 'exact' })
        .order('apellidos', { ascending: true })
        .order('nombres', { ascending: true })
        .order('id_estudiante', { ascending: true })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)

      if (periodId) listQuery = listQuery.eq('matriculas.periodo_id', periodId)
      if (periodId && courseFilter) listQuery = listQuery.eq('matriculas.curso_id', courseFilter)
      if (searchFilter) listQuery = listQuery.or(searchFilter)
      if (statusFilter === 'activos') listQuery = listQuery.eq('activo', true)
      if (statusFilter === 'inactivos') listQuery = listQuery.eq('activo', false)

      try {
        const result = await listQuery.abortSignal(request.signal).overrideTypes<Student[], { merge: false }>()
        if (request.signal.aborted) return
        if (result.error) throw result.error
        setStudents(result.data ?? [])
        setFilteredCount(result.count ?? 0)
        const totalPages = Math.max(1, Math.ceil((result.count ?? 0) / PAGE_SIZE))
        if (page > totalPages) setPage(totalPages)
      } catch {
        if (request.signal.aborted) return
        setStudents([])
        setLoadError('No se pudo consultar el padrón de estudiantes. Verifica tu conexión y tus permisos institucionales.')
      } finally {
        if (!request.signal.aborted) setLoading(false)
      }
    }

    void loadStudents()
    return () => request.abort()
  }, [page, appliedSearch, statusFilter, refreshKey, periodId, courseFilter, catalogLoading])

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE))
  const visibleCount = filteredCount
  const firstRecord = visibleCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1
  const lastRecord = Math.min(page * PAGE_SIZE, visibleCount)
  const period = periods.find(item => item.id_periodo === periodId)
  const openPeriod = period?.estado === 'activo' || period?.estado === 'planificado'
  const currentEnrollment = editing?.matriculas?.[0]
  const canEnroll = openPeriod && !currentEnrollment && !catalogError && !catalogLoading
  const selectedCourse = courses.find(item => item.id_curso === courseFilter)
  const activeCourses = courses.filter(item => item.activo)
  const activeParallels = parallels.filter(item => item.activo)
  const hasFilters = Boolean(search || statusFilter !== 'todos' || courseFilter)

  function groupName(enrollment: Enrollment) {
    const course = courses.find(item => item.id_curso === enrollment.curso_id)?.nombre ?? enrollment.curso_id
    const parallel = parallels.find(item => item.id_paralelo === enrollment.paralelo_id)?.nombre ?? enrollment.paralelo_id
    return course + ' · ' + parallel
  }

  const searchDescription = useMemo(() => {
    const term = appliedSearch
    return term ? 'Resultados para “' + term + '”' : selectedCourse ? 'Estudiantes de ' + selectedCourse.nombre : 'Listado general de estudiantes'
  }, [appliedSearch, selectedCourse])

  function openNew() {
    setEditing(null)
    setNextCode('')
    setForm({ ...emptyForm, curso_id: openPeriod && selectedCourse?.activo ? selectedCourse.id_curso : '' })
    setFeedback(null)
    setModalOpen(true)
  }

  function openEdit(student: Student) {
    setEditing(student)
    setForm({
      ...emptyForm,
      codigo: student.codigo,
      nombres: student.nombres,
      apellidos: student.apellidos,
      identificacion: student.identificacion ?? '',
      activo: student.activo,
    })
    setFeedback(null)
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  async function saveStudent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return

    const payload = {
      codigo: form.codigo.trim() || null,
      nombres: form.nombres.trim(),
      apellidos: form.apellidos.trim(),
      identificacion: form.identificacion.trim() || null,
      activo: form.activo,
      updated_at: new Date().toISOString(),
    }

    const enroll = Boolean(form.curso_id)
    if (!payload.nombres || !payload.apellidos || (!payload.codigo && editing)) {
      setFeedback({ type: 'error', text: editing ? 'Código institucional, nombres y apellidos son obligatorios.' : 'Nombres y apellidos son obligatorios.' })
      return
    }
    if (enroll && (!canEnroll || !form.paralelo_id || !form.fecha_efectiva || !payload.activo)) {
      setFeedback({ type: 'error', text: 'Para matricular, selecciona un curso y paralelo, indica la fecha efectiva y marca al estudiante como activo.' })
      return
    }
    setSaving(true)
    setFeedback(null)

    try {
      if (enroll) {
        const { error } = await supabase.rpc('registrar_matricula_individual', {
          p_estudiante: editing?.id_estudiante ?? null, p_periodo: periodId,
          p_curso: form.curso_id, p_paralelo: form.paralelo_id,
          p_codigo: payload.codigo, p_nombres: payload.nombres,
          p_apellidos: payload.apellidos, p_identificacion: payload.identificacion, p_fecha_efectiva: form.fecha_efectiva,
        })
        if (error) throw error
        setFeedback({ type: 'success', text: 'La matrícula quedó registrada en el período seleccionado.' })
        if (courseFilter) setCourseFilter(form.curso_id)
        setSearch('')
        setAppliedSearch('')
        setStatusFilter('todos')
      } else if (editing) {
        const { data, error } = await supabase
          .from('estudiantes')
          .update(payload)
          .eq('id_estudiante', editing.id_estudiante)
          .select('id_estudiante')
          .maybeSingle()
        if (error) throw error
        if (!data) throw new Error('No se encontró el registro o no tienes permisos para modificarlo.')
        setFeedback({ type: 'success', text: 'La información del estudiante se actualizó correctamente.' })
      } else {
        const { error } = await supabase.from('estudiantes').insert(payload)
        if (error) throw error
        setFeedback({ type: 'success', text: 'El estudiante se registró correctamente.' })
      }

      setModalOpen(false)
      setEditing(null)
      setForm(emptyForm)
      setPage(1)
      setRefreshKey(value => value + 1)
    } catch (error) {
      setFeedback({ type: 'error', text: errorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  async function confirmStatusChange() {
    if (!supabase || !pendingStatus) return

    setStatusSaving(true)
    const nextActive = !pendingStatus.activo

    try {
      const { data, error } = await supabase
        .from('estudiantes')
        .update({ activo: nextActive, updated_at: new Date().toISOString() })
        .eq('id_estudiante', pendingStatus.id_estudiante)
        .select('id_estudiante')
        .maybeSingle()

      if (error) throw error
      if (!data) throw new Error('No se encontró el registro o no tienes permisos para modificarlo.')

      setPendingStatus(null)
      setFeedback({
        type: 'success',
        text: nextActive
          ? 'Estudiante reactivado. Su historial académico se conserva.'
          : 'Estudiante desactivado. Su historial académico se conserva.',
      })
      setPage(1)
      setRefreshKey(value => value + 1)
    } catch (error) {
      setFeedback({ type: 'error', text: errorMessage(error) })
    } finally {
      setStatusSaving(false)
    }
  }

  return (
    <section className="students-page">
      <div className="students-heading">
        <div>
          <span className="eyebrow">UEEH · GESTIÓN ACADÉMICA</span>
          <h1>Gestión de estudiantes</h1>
          <p>Administra el padrón institucional y consulta la información básica de cada estudiante.</p>
        </div>
        <div className="students-heading-actions">
          <button className="students-secondary-button" type="button" onClick={() => setCatalogRefresh(value => value + 1)} disabled={loading || catalogLoading}>
            <RefreshCw size={15} /> Actualizar
          </button>
          {canManage && (
            <>
              <button className="students-secondary-button" type="button" onClick={() => setImportOpen(true)}>
                <FileSpreadsheet size={17} /> Importar Excel
              </button>
              <button ref={registrarRef} className="students-primary-button" type="button" onClick={openNew}>
                <Plus size={17} /> Registrar estudiante
              </button>
            </>
          )}
        </div>
      </div>

      <div className="students-security-note">
        <ShieldCheck size={19} />
        <div>
          <strong>Padrón institucional protegido</strong>
          <span>Los datos se consultan desde Supabase. Las altas, modificaciones y cambios de estado están reservados a la administración institucional.</span>
        </div>
      </div>

      <div className="students-stats">
        <article className="students-stat">
          <div><span>Total de estudiantes</span><i><GraduationCap size={19} /></i></div>
          <strong>{stats?.total.toLocaleString('es-EC') ?? '—'}</strong>
          <small>Registros del padrón institucional</small>
        </article>
        <article className="students-stat">
          <div><span>Estudiantes activos</span><i className="green"><UserRoundCheck size={19} /></i></div>
          <strong>{stats?.active.toLocaleString('es-EC') ?? '—'}</strong>
          <small>Habilitados en el padrón</small>
        </article>
        <article className="students-stat">
          <div><span>Estudiantes inactivos</span><i className="amber"><UserRoundX size={19} /></i></div>
          <strong>{stats?.inactive.toLocaleString('es-EC') ?? '—'}</strong>
          <small>Registros conservados</small>
        </article>
      </div>

      <div className="students-directory">
        <div className="students-directory-header">
          <div>
            <h2>Directorio institucional</h2>
            <p>{searchDescription}. Busca por nombres, apellidos, código o identificación.</p>
          </div>
          <div className="students-controls">
            <label className="students-search">
              <Search size={16} />
              <input
                value={search}
                onChange={event => setSearch(event.target.value)}
                placeholder="Buscar estudiante…"
                aria-label="Buscar estudiante por nombre, código o identificación"
              />
            </label>
            <select
              className="students-filter"
              value={statusFilter}
              onChange={event => { setStatusFilter(event.target.value as StatusFilter); setPage(1) }}
              aria-label="Filtrar estudiantes por estado"
            >
              <option value="todos">Todos los estados</option>
              <option value="activos">Activos</option>
              <option value="inactivos">Inactivos</option>
            </select>
          </div>
        </div>

        <div className="students-academic-controls">
          <label>
            <span>Período lectivo</span>
            <select className="students-filter" value={periodId} disabled={!periods.length || catalogLoading}
              onChange={event => { setPeriodId(event.target.value); setPage(1) }} aria-label="Período lectivo del directorio">
              {!periods.length && <option value="">Por configurar</option>}
              {periods.map(item => <option key={item.id_periodo} value={item.id_periodo}>{etiquetaPeriodo(item)}</option>)}
            </select>
          </label>
          <label>
            <span>Curso</span>
            <select className="students-filter" value={courseFilter} disabled={!periodId || !courses.length || catalogLoading}
              onChange={event => { setCourseFilter(event.target.value); setPage(1) }} aria-label="Filtrar estudiantes por curso">
              <option value="">Todos los cursos</option>
              {courses.map(item => <option key={item.id_curso} value={item.id_curso}>{item.nombre}</option>)}
            </select>
          </label>
          {canManage && openPeriod && (
            <button type="button" className="students-secondary-button students-delete-trigger" onClick={() => setDeleteListOpen(true)}>
              <Trash2 size={15} /> Eliminar lista del período
            </button>
          )}
          {catalogError && <p role="alert">No se pudieron actualizar los períodos o cursos. Pulsa Actualizar para reintentar.</p>}
        </div>

        {feedback && !modalOpen && (
          <div className={feedback.type === 'success' ? 'students-feedback success' : 'students-feedback error'}>
            {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            {feedback.text}
            <button type="button" onClick={() => setFeedback(null)} aria-label="Cerrar aviso"><X size={14} /></button>
          </div>
        )}

        {loading ? (
          <div className="students-empty" role="status"><span className="students-spinner" aria-hidden="true" /><p>Cargando padrón de estudiantes…</p></div>
        ) : loadError ? (
          <div className="students-empty error">
            <AlertCircle size={25} />
            <strong>No se pudo cargar el padrón</strong>
            <p>{loadError}</p>
            <button type="button" onClick={() => setRefreshKey(value => value + 1)}>Reintentar</button>
          </div>
        ) : students.length === 0 ? (
          <div className="students-empty">
            <UserRound size={29} />
            <strong>{hasFilters ? 'No se encontraron estudiantes' : canManage ? 'Todavía no hay estudiantes registrados' : 'No hay estudiantes asociados a tu acceso'}</strong>
            <p>
              {hasFilters
                ? 'Modifica la búsqueda o el filtro para consultar otros registros.'
                : canManage
                  ? 'Registra el primer estudiante para comenzar a construir el padrón institucional.'
                  : 'Los estudiantes aparecerán aquí cuando exista una matrícula y una asignación docente vigente.'}
            </p>
            {canManage && !hasFilters && (
              <button type="button" onClick={openNew}><Plus size={16} /> Registrar primer estudiante</button>
            )}
          </div>
        ) : (
          <>
            <div className="students-table-wrap">
              <table className="students-table">
                <thead>
                  <tr><th>Estudiante</th><th>Curso</th><th>Código institucional</th><th>Identificación</th><th>Estado</th>{canManage && <th>Acciones</th>}</tr>
                </thead>
                <tbody>
                  {students.map(student => {
                    const enrollment = student.matriculas?.[0]
                    return (
                    <tr key={student.id_estudiante}>
                      <td>
                        <div className="students-person">
                          <span className="students-avatar">{(student.nombres[0] ?? 'E').toUpperCase()}{(student.apellidos[0] ?? '').toUpperCase()}</span>
                          <div><strong>{student.apellidos}, {student.nombres}</strong><small>Registro estudiantil</small></div>
                        </div>
                      </td>
                      <td className="students-course">
                        {enrollment ? (
                          <>
                            <span>{groupName(enrollment)}</span>
                            {enrollment.estado !== 'activa' && <small>{enrollmentStates[enrollment.estado]}</small>}
                          </>
                        ) : <span className="students-muted">Sin matrícula</span>}
                      </td>
                      <td className="students-code">{student.codigo}</td>
                      <td>{student.identificacion || <span className="students-muted">No registrada</span>}</td>
                      <td><span className={student.activo ? 'students-status active' : 'students-status inactive'}>{student.activo ? 'Activo' : 'Inactivo'}</span></td>
                      {canManage && (
                        <td>
                          <div className="students-actions">
                            <button type="button" onClick={() => openEdit(student)} title="Editar estudiante" aria-label={'Editar a ' + student.nombres + ' ' + student.apellidos}><Edit3 size={15} /></button>
                            <button
                              type="button"
                              onClick={() => setPendingStatus(student)}
                              title={student.activo ? 'Desactivar estudiante' : 'Reactivar estudiante'}
                              aria-label={student.activo ? 'Desactivar estudiante' : 'Reactivar estudiante'}
                            >
                              {student.activo ? <UserRoundX size={15} /> : <UserRoundCheck size={15} />}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div className="students-pagination">
              <span>Mostrando {firstRecord}–{lastRecord} de {visibleCount.toLocaleString('es-EC')} estudiantes</span>
              <div>
                <button type="button" onClick={() => setPage(value => Math.max(1, value - 1))} disabled={page <= 1} aria-label="Página anterior"><ChevronLeft size={16} /></button>
                <span>Página {page} de {totalPages}</span>
                <button type="button" onClick={() => setPage(value => Math.min(totalPages, value + 1))} disabled={page >= totalPages} aria-label="Página siguiente"><ChevronRight size={16} /></button>
              </div>
            </div>
          </>
        )}
      </div>

      <div className="students-next-step">
        <ShieldCheck size={18} />
        <p><strong>Historial académico.</strong> El curso y el paralelo se consultan por período lectivo. Al desactivar una ficha, se conserva su historial de matrículas.</p>
      </div>

      {canManage && importOpen && (
        <Suspense fallback={<p role="status">Abriendo importación de estudiantes…</p>}>
          <StudentImportDialog onClose={() => setImportOpen(false)} onConfigurePeriod={onConfigurePeriod}
            onImported={(message, importedPeriod) => {
              setImportOpen(false)
              setPage(1)
              setPeriodId(importedPeriod)
              setCourseFilter('')
              setSearch('')
              setAppliedSearch('')
              setStatusFilter('todos')
              setFeedback({ type: 'success', text: message })
              setCatalogRefresh(value => value + 1)
            }} />
        </Suspense>
      )}

      {canManage && deleteListOpen && period && (
        <Suspense fallback={<p role="status">Abriendo revisión de la lista…</p>}>
          <StudentListDeleteDialog periodId={periodId} periodLabel={periodLabel(period)} onClose={() => setDeleteListOpen(false)}
            onDeleted={message => {
              setDeleteListOpen(false)
              setPage(1)
              setCourseFilter('')
              setSearch('')
              setAppliedSearch('')
              setStatusFilter('todos')
              setFeedback({ type: 'success', text: message })
              setRefreshKey(value => value + 1)
            }} />
        </Suspense>
      )}

      {modalOpen && (
        <ModalAdministrativo className="students-modal" tituloId="students-modal-title" ocupado={saving} cerrar={closeModal} retorno={registrarRef}>
          <form onSubmit={saveStudent}>
            <div className="students-modal-heading">
              <div>
                <span className="eyebrow">PADRÓN INSTITUCIONAL</span>
                <h2 id="students-modal-title">{editing ? 'Editar estudiante' : 'Registrar estudiante'}</h2>
                <p>Completa la información básica del registro estudiantil.</p>
              </div>
              <button type="button" onClick={closeModal} disabled={saving} aria-label="Cerrar formulario"><X size={19} /></button>
            </div>
            <div className="students-form-grid">
              <label><span>{editing ? 'Código institucional *' : 'Código institucional'}</span><input value={form.codigo}
                onChange={event => setForm(current => ({ ...current, codigo: event.target.value }))}
                required={Boolean(editing)} maxLength={30} autoComplete="off" placeholder={nextCode || 'Automático al guardar'} /></label>
              <label><span>Identificación</span><input value={form.identificacion} onChange={event => setForm(current => ({ ...current, identificacion: event.target.value }))} maxLength={20} autoComplete="off" placeholder="Cédula o identificación" /></label>
              <label><span>Nombres *</span><input value={form.nombres} onChange={event => setForm(current => ({ ...current, nombres: event.target.value }))} required maxLength={100} autoComplete="given-name" /></label>
              <label><span>Apellidos *</span><input value={form.apellidos} onChange={event => setForm(current => ({ ...current, apellidos: event.target.value }))} required maxLength={100} autoComplete="family-name" /></label>
            </div>
            {period && (canEnroll || currentEnrollment) && (
              <fieldset className="students-enrollment" disabled={saving}>
                <legend>Matrícula · {periodLabel(period)}</legend>
                {currentEnrollment ? (
                  <p>{groupName(currentEnrollment)} · {enrollmentStates[currentEnrollment.estado]}</p>
                ) : (
                  <div className="students-form-grid">
                    <label><span>Curso de matrícula</span><select className="students-filter" value={form.curso_id}
                      onChange={event => setForm(current => ({ ...current, curso_id: event.target.value, paralelo_id: '' }))}>
                      <option value="">Guardar solo la ficha</option>
                      {activeCourses.map(item => <option key={item.id_curso} value={item.id_curso}>{item.nombre}</option>)}
                    </select></label>
                    <label><span>Paralelo de matrícula</span><select className="students-filter" value={form.paralelo_id} required={Boolean(form.curso_id)} disabled={!form.curso_id}
                      onChange={event => setForm(current => ({ ...current, paralelo_id: event.target.value }))}>
                      <option value="">Selecciona un paralelo</option>
                      {activeParallels.map(item => <option key={item.id_paralelo} value={item.id_paralelo}>{item.nombre}</option>)}
                    </select></label>
                    {form.curso_id && <label><span>Fecha efectiva de incorporación</span><input type="date" required value={form.fecha_efectiva}
                      onChange={event => setForm(current => ({ ...current, fecha_efectiva: event.target.value }))} /></label>}
                  </div>
                )}
              </fieldset>
            )}
            {period?.estado === 'cerrado' && !currentEnrollment && <p className="students-muted">Selecciona un período abierto para agregar una matrícula.</p>}
            <label className="students-active-check">
              <input type="checkbox" checked={form.activo} onChange={event => setForm(current => ({ ...current, activo: event.target.checked }))} />
              <span><strong>Estudiante activo</strong><small>Los registros inactivos se conservan y no se eliminan del historial institucional.</small></span>
            </label>
            {feedback && (
              <div className={feedback.type === 'success' ? 'students-feedback success' : 'students-feedback error'}>
                {feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
                {feedback.text}
              </div>
            )}
            <div className="students-modal-footer">
              <button className="students-secondary-button" type="button" onClick={closeModal} disabled={saving}>Cancelar</button>
              <button className="students-primary-button" type="submit" disabled={saving}>
                {saving ? 'Guardando…' : <><CheckCircle2 size={16} /> {form.curso_id ? 'Guardar matrícula' : editing ? 'Guardar cambios' : 'Registrar estudiante'}</>}
              </button>
            </div>
          </form>
        </ModalAdministrativo>
      )}

      {pendingStatus && (
        <ModalAdministrativo className="students-confirm-modal" tituloId="students-confirm-title" ocupado={statusSaving} cerrar={() => setPendingStatus(null)} retorno={registrarRef}>
            <div className="students-modal-heading">
              <div>
                <span className="eyebrow">GESTIÓN SEGURA DEL PADRÓN</span>
                <h2 id="students-confirm-title">{pendingStatus.activo ? 'Desactivar estudiante' : 'Reactivar estudiante'}</h2>
                <p>{pendingStatus.apellidos}, {pendingStatus.nombres}</p>
              </div>
              <button type="button" onClick={() => setPendingStatus(null)} disabled={statusSaving} aria-label="Cerrar confirmación"><X size={19} /></button>
            </div>
            <div className="students-confirm-note">
              <ShieldCheck size={18} />
              <p>{pendingStatus.activo
                ? 'El estudiante dejará de figurar como activo. No se eliminarán sus matrículas ni su historial académico.'
                : 'El estudiante volverá a figurar como activo y podrá considerarse en futuras matrículas.'}</p>
            </div>
            <div className="students-modal-footer">
              <button className="students-secondary-button" type="button" onClick={() => setPendingStatus(null)} disabled={statusSaving}>Cancelar</button>
              <button className="students-primary-button" type="button" onClick={() => void confirmStatusChange()} disabled={statusSaving}>
                {statusSaving ? 'Procesando…' : 'Confirmar operación'}
              </button>
            </div>
        </ModalAdministrativo>
      )}
    </section>
  )
}
