import { useEffect, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import './calificaciones.css'

type Period = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string }
type Option = { id: string; name: string }
type Assignment = {
  course: { id_curso: string; nombre: string }
  parallel: { id_paralelo: string; nombre: string }
  subject: { id_asignatura: string; nombre: string }
}
type Term = { id_trimestre: string; numero: number; nombre: string }
type PeriodData = { assignments: Assignment[]; terms: Term[] }
type Load<T> = { status: 'loading' | 'error' } | { status: 'ready'; value: T }
type Student = { id_estudiante: string; codigo: string; apellidos: string; nombres: string }

const PAGE_SIZE = 20
const periodLabel = (item: Period) => `${item.anio_inicio}–${item.anio_fin}`
const periodStatuses: Record<string, string> = { activo: 'Activo', planificado: 'Planificado', cerrado: 'Cerrado' }

function sortOptions(items: Option[]) {
  return [...new Map(items.map(item => [item.id, item])).values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'es', { numeric: true }) || a.id.localeCompare(b.id),
  )
}

function optionValue(options: Option[], selected: string) {
  return options.find(item => item.id === selected) ?? (options.length === 1 ? options[0] : undefined)
}

function SelectField({ label, options, value, onChange, placeholder }: {
  label: string; options: Option[]; value: string; onChange: (value: string) => void; placeholder: string
}) {
  return (
    <label>
      <span>{label}</span>
      <span className={'grades-select' + (options.length ? '' : ' grades-select-disabled')}>
        <span className="grades-select-value" aria-hidden="true">
          {options.find(item => item.id === value)?.name ?? placeholder}
        </span>
        <select className="grades-filter" aria-label={label} value={value} disabled={options.length === 0}
          onChange={event => onChange(event.target.value)}>
          {options.length !== 1 && <option value="">{placeholder}</option>}
          {options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </span>
    </label>
  )
}

function GradeRoster({ period, course, parallel, subject, term }: {
  period: Period; course: Option; parallel: Option; subject: Option; term?: Option
}) {
  const [page, setPage] = useState(0)
  const [version, setVersion] = useState(0)
  const [result, setResult] = useState<Load<{ rows: Student[]; total: number }>>({ status: 'loading' })
  const periodId = period.id_periodo
  const courseId = course.id
  const parallelId = parallel.id

  useEffect(() => {
    const client = supabase
    if (!client) { setResult({ status: 'error' }); return }
    let current = true
    setResult({ status: 'loading' })
    void client.from('estudiantes')
      .select('id_estudiante,codigo,apellidos,nombres,matriculas!inner(id_matricula)', { count: 'exact' })
      .eq('activo', true).eq('matriculas.estado', 'activa')
      .eq('matriculas.periodo_id', periodId).eq('matriculas.curso_id', courseId).eq('matriculas.paralelo_id', parallelId)
      .order('apellidos').order('nombres').order('id_estudiante')
      .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1)
      .overrideTypes<Student[], { merge: false }>().then(({ data, count, error }) => {
        if (current) setResult(error ? { status: 'error' } : { status: 'ready', value: { rows: data ?? [], total: count ?? 0 } })
      }, () => { if (current) setResult({ status: 'error' }) })
    return () => { current = false }
  }, [periodId, courseId, parallelId, page, version])

  const { rows, total } = result.status === 'ready' ? result.value : { rows: [], total: 0 }
  const lastPage = Math.max(0, Math.ceil(total / PAGE_SIZE) - 1)

  return (
    <section className="grades-directory">
      <header className="grades-directory-header">
        <div>
          <h2>{subject.name}</h2>
          <p>{course.name} {parallel.name} · {periodLabel(period)}{term ? ' · ' + term.name : ''}</p>
        </div>
        <button type="button" className="grades-secondary-button" disabled={result.status === 'loading'}
          onClick={() => { setPage(0); setVersion(value => value + 1) }}>
          <RefreshCw size={15} /> Actualizar nómina
        </button>
      </header>
      {result.status === 'loading' ? <p className="grades-message" role="status">Cargando estudiantes matriculados…</p>
        : result.status === 'error' ? <p className="grades-message" role="alert">No se pudo cargar la nómina del grupo.</p>
        : total === 0 ? <p className="grades-message">No hay estudiantes con matrícula y ficha activas en este grupo.</p>
        : <>
          <p className="grades-message">{total} {total === 1 ? 'estudiante matriculado' : 'estudiantes matriculados'}</p>
          {rows.length > 0 && (
            <div className="grades-table-wrap">
              <table className="grades-table" aria-label="Nómina del cuaderno">
                <thead><tr><th scope="col">Estudiante</th><th scope="col">Código institucional</th></tr></thead>
                <tbody>{rows.map(student => (
                  <tr key={student.id_estudiante}>
                    <td>{student.apellidos}, {student.nombres}</td><td className="grades-code">{student.codigo}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
          {(lastPage > 0 || page > lastPage) && (
            <div className="grades-pagination">
              <span>Página {Math.min(page, lastPage) + 1} de {lastPage + 1}</span>
              <div>
                <button type="button" aria-label="Página anterior" disabled={page === 0}
                  onClick={() => setPage(Math.min(page - 1, lastPage))}><ChevronLeft size={16} /></button>
                <button type="button" aria-label="Página siguiente" disabled={page >= lastPage}
                  onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
              </div>
            </div>
          )}
        </>}
    </section>
  )
}

function GradePeriod({ period, canManage }: {
  period: Period; canManage: boolean
}) {
  const [result, setResult] = useState<Load<PeriodData>>({ status: 'loading' })
  const [version, setVersion] = useState(0)
  const [courseId, setCourseId] = useState('')
  const [parallelId, setParallelId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [termId, setTermId] = useState('')
  const periodId = period.id_periodo

  useEffect(() => {
    const client = supabase
    if (!client) { setResult({ status: 'error' }); return }
    let current = true
    setResult({ status: 'loading' })
    // RLS returns all institutional assignments for admins and only their own for teachers.
    void Promise.all([
      client.from('asignaciones_docente').select(
        'course:cursos!inner(id_curso,nombre),parallel:paralelos!inner(id_paralelo,nombre),' +
        'subject:asignaturas!inner(id_asignatura,nombre),teacher:docentes!inner(activo)',
      ).eq('periodo_id', periodId).eq('activo', true).eq('teacher.activo', true)
        .overrideTypes<Assignment[], { merge: false }>(),
      client.from('trimestres').select('id_trimestre,numero,nombre').eq('periodo_id', periodId)
        .order('numero').overrideTypes<Term[], { merge: false }>(),
    ]).then(([assignments, terms]) => {
      if (!current) return
      if (assignments.error || terms.error) { setResult({ status: 'error' }); return }
      setResult({ status: 'ready', value: { assignments: assignments.data ?? [], terms: terms.data ?? [] } })
    }, () => { if (current) setResult({ status: 'error' }) })
    return () => { current = false }
  }, [periodId, version])

  if (result.status === 'loading') return <p className="grades-message" role="status">Cargando distributivo y trimestres…</p>
  if (result.status !== 'ready') return (
    <div className="grades-message" role="alert">
      <p>No se pudieron cargar los cuadernos del período.</p>
      <button className="grades-secondary-button" type="button" onClick={() => setVersion(value => value + 1)}>Reintentar</button>
    </div>
  )

  const { assignments, terms } = result.value
  const courses = sortOptions(assignments.map(({ course }) => ({ id: course.id_curso, name: course.nombre })))
  const course = optionValue(courses, courseId)
  const forCourse = assignments.filter(item => item.course.id_curso === course?.id)
  const parallels = sortOptions(forCourse.map(({ parallel }) => ({ id: parallel.id_paralelo, name: parallel.nombre })))
  const parallel = optionValue(parallels, parallelId)
  const forGroup = forCourse.filter(item => item.parallel.id_paralelo === parallel?.id)
  const subjects = sortOptions(forGroup.map(({ subject }) => ({ id: subject.id_asignatura, name: subject.nombre })))
  const subject = optionValue(subjects, subjectId)
  const termOptions = terms.map(item => ({ id: item.id_trimestre, name: item.nombre || `Trimestre ${item.numero}` }))
  const term = optionValue(termOptions, termId)

  return (
    <>
      <section className="grades-directory" aria-label="Selección del cuaderno">
        <div className="grades-filters">
          <SelectField label="Curso" options={courses} value={course?.id ?? ''}
            onChange={id => { setCourseId(id); setParallelId(''); setSubjectId('') }} placeholder="Selecciona un curso" />
          <SelectField label="Paralelo" options={parallels} value={parallel?.id ?? ''}
            onChange={id => { setParallelId(id); setSubjectId('') }} placeholder="Selecciona un paralelo" />
          <SelectField label="Materia" options={subjects} value={subject?.id ?? ''}
            onChange={setSubjectId} placeholder="Selecciona una materia" />
          <SelectField label="Trimestre" options={termOptions} value={term?.id ?? ''}
            onChange={setTermId} placeholder={terms.length ? 'Selecciona un trimestre' : 'Sin trimestres configurados'} />
        </div>
        {courses.length === 0 && (
          <div className="grades-message" role="status">
            <p>{canManage ? 'No hay asignaciones docentes activas en este período.' : 'Todavía no tienes materias asignadas en este período.'}</p>
          </div>
        )}
        {courses.length > 0 && terms.length === 0 && (
          <p className="grades-message">Puedes consultar la nómina. El período aún no tiene trimestres configurados.</p>
        )}
      </section>
      {course && parallel && subject && (
        <GradeRoster key={JSON.stringify([course.id, parallel.id])} period={period}
          course={course} parallel={parallel} subject={subject} term={term} />
      )}
    </>
  )
}

export default function CalificacionesPage({ canManage }: { canManage: boolean }) {
  const [result, setResult] = useState<Load<Period[]>>({ status: 'loading' })
  const [periodId, setPeriodId] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const client = supabase
    if (!client) { setResult({ status: 'error' }); return }
    let current = true
    setResult({ status: 'loading' })
    void client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado')
      .order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false })
      .overrideTypes<Period[], { merge: false }>().then(({ data, error }) => {
        if (current) setResult(error ? { status: 'error' } : { status: 'ready', value: data ?? [] })
      }, () => { if (current) setResult({ status: 'error' }) })
    return () => { current = false }
  }, [version])

  const periods = result.status === 'ready' ? result.value : []
  const period = periods.find(item => item.id_periodo === periodId)
    ?? periods.find(item => item.estado === 'activo')
    ?? periods.find(item => item.estado === 'planificado')
    ?? periods[0]

  return (
    <section className="grades-page">
      <header className="grades-heading">
        <div><h1>Calificaciones</h1><p>Consulta el cuaderno y los estudiantes matriculados en cada grupo.</p></div>
        <span className="grades-mode">Consulta de nómina</span>
      </header>
      <section className="grades-directory" aria-label="Período lectivo del cuaderno">
        {result.status === 'loading' ? <p className="grades-message" role="status">Cargando períodos lectivos…</p>
          : result.status === 'error' ? <div className="grades-message" role="alert">
            <p>No se pudieron cargar los períodos lectivos.</p>
            <button type="button" className="grades-secondary-button" onClick={() => setVersion(value => value + 1)}>Reintentar</button>
          </div>
          : periods.length === 0 ? <div className="grades-message">
            <p>Todavía no hay períodos lectivos configurados.</p>
          </div>
          : <div className="grades-filters">
            <SelectField label="Período lectivo" value={period?.id_periodo ?? ''} onChange={setPeriodId}
              placeholder="Selecciona un período lectivo" options={periods.map(item => ({
                id: item.id_periodo, name: periodLabel(item) + ' · ' + (periodStatuses[item.estado] ?? item.estado),
              }))} />
          </div>}
      </section>
      {period && <GradePeriod key={period.id_periodo} period={period} canManage={canManage} />}
    </section>
  )
}
