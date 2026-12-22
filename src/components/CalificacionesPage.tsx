import { compararCursos } from '../lib/orden-cursos'
import { useEffect, useState } from 'react'
import { ChevronDown, ChevronLeft, ChevronRight, RefreshCw, SlidersHorizontal } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { RegistroCualitativo, type EstudianteDelCuaderno } from './RegistroCualitativo'
import { EditorPonderacionSumativa } from './EditorPonderacionSumativa'
import { CuadernoDesarrollo } from './CuadernoDesarrollo'
import { perfilDeDesarrollo } from '../lib/cuaderno-desarrollo'
import { CuadernoPorInsumos } from './CuadernoPorInsumos'
import { CierreAnualPage } from './CierreAnualPage'
import { perfilDelCuaderno, type Parcial, type Perfil } from '../lib/cuaderno-insumos'
import { CIVICA, COMPORTAMIENTO, NOMBRE_CIVICA, cursosConCuadernoCompleto } from '../lib/cuaderno-elemental'
import './calificaciones.css'

type Period = {
  id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; porcentaje_proyecto: number | null; modelo_evaluacion: string
}
type Option = { id: string; name: string }
type Assignment = {
  teacher?: { id_docente: string; nombres: string; apellidos: string }
  course: { id_curso: string; nombre: string }
  parallel: { id_paralelo: string; nombre: string }
  subject: { id_asignatura: string; nombre: string }
}
type PlantillaDelGrupo = {
  curso_id: string; curso_nombre: string; paralelo_id: string; paralelo_nombre: string
  asignatura_id: string; asignatura_nombre: string
}
type Term = { id_trimestre: string; numero: number; nombre: string }
type Cuaderno = { id_cuaderno: string; curso_id: string; paralelo_id: string; asignatura_id: string }
type PeriodData = { choices: Assignment[]; terms: Term[]; cuadernos: Cuaderno[]; errorCuadernos: boolean; errorPlantillas: boolean }
type Load<T> = { status: 'loading' | 'error' } | { status: 'ready'; value: T }
type PerfilDeRegistro = Perfil | 'desarrollo'
type DraftControls = { draftDirty: boolean; onDraftChange: (dirty: boolean) => void }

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

function SelectField({ label, options, value, onChange, placeholder, disabled = false, allowBlank = true }: {
  label: string; options: Option[]; value: string; onChange: (value: string) => void; placeholder: string
  disabled?: boolean; allowBlank?: boolean
}) {
  return (
    <label>
      <span>{label}</span>
      <span className={'grades-select' + (options.length ? '' : ' grades-select-disabled')}>
        <span className="grades-select-value" aria-hidden="true">
          {options.find(item => item.id === value)?.name ?? placeholder}
        </span>
        <select className="grades-filter" aria-label={label} value={value} disabled={disabled || options.length === 0}
          onChange={event => onChange(event.target.value)}>
          {(options.length === 0 || (allowBlank && options.length !== 1)) && <option value="">{placeholder}</option>}
          {options.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <ChevronDown size={15} aria-hidden="true" />
      </span>
    </label>
  )
}

function GradeRoster({ period, course, parallel, subject, term, cuaderno, perfil, draftDirty, onDraftChange, abrirCivica, canManage }: {
  period: Period; course: Option; parallel: Option; subject: Option; term?: Option; cuaderno?: Cuaderno; perfil?: PerfilDeRegistro
  abrirCivica: () => void
  canManage: boolean
} & DraftControls) {
  const [page, setPage] = useState(0)
  const [version, setVersion] = useState(0)
  const [materiaDirecta, setMateriaDirecta] = useState('')
  const [parcialSocioemocional, setParcialSocioemocional] = useState<Parcial>(1)
  const directa = materiaDirecta === subject.id
  useEffect(() => { setMateriaDirecta('') }, [subject.id])
  const [result, setResult] = useState<Load<{ rows: EstudianteDelCuaderno[]; total: number }>>({ status: 'loading' })
  const periodId = period.id_periodo
  const courseId = course.id
  const parallelId = parallel.id
  const socioemocionalCosta = period.modelo_evaluacion === 'costa_2027'
    && (perfil === 'civica' || perfil === 'comportamiento')
  const porInsumos = Boolean(perfil && term)
  const pageSize = porInsumos ? 1000 : PAGE_SIZE

  useEffect(() => {
    const client = supabase
    if (!client) { setResult({ status: 'error' }); return }
    const request = new AbortController()
    setResult({ status: 'loading' })
    const nomina = socioemocionalCosta
      ? client.rpc('nomina_civica_costa', { p_periodo: periodId, p_curso: courseId, p_paralelo: parallelId }, { count: 'exact' })
      : client.from('estudiantes')
        .select('id_estudiante,codigo,apellidos,nombres,matriculas!inner(id_matricula)', { count: 'exact' })
        .eq('activo', true).eq('matriculas.estado', 'activa')
        .eq('matriculas.periodo_id', periodId).eq('matriculas.curso_id', courseId).eq('matriculas.paralelo_id', parallelId)
    void nomina.order('apellidos').order('nombres').order('id_estudiante')
      .range(page * pageSize, (page + 1) * pageSize - 1)
      .abortSignal(request.signal).then(({ data, count, error }) => {
        if (request.signal.aborted) return
        setResult(error || !Array.isArray(data) ? { status: 'error' }
          : { status: 'ready', value: { rows: data as EstudianteDelCuaderno[], total: count ?? 0 } })
      }, () => { if (!request.signal.aborted) setResult({ status: 'error' }) })
    return () => request.abort()
  }, [periodId, courseId, parallelId, page, pageSize, version, socioemocionalCosta])

  const { rows, total } = result.status === 'ready' ? result.value : { rows: [], total: 0 }
  const lastPage = Math.max(0, Math.ceil(total / pageSize) - 1)
  const editable = ['planificado', 'activo'].includes(period.estado)

  return (
    <section className="grades-directory">
      <header className="grades-directory-header">
        <div>
          <h2>{subject.name}</h2>
          <p>{course.name} {parallel.name} · {periodLabel(period)}{term ? ' · ' + term.name : ''}</p>
        </div>
        <div className="cuaderno-acciones">
          {perfil && cuaderno && term && (
            <button type="button" className="grades-secondary-button" disabled={draftDirty}
              onClick={() => setMateriaDirecta(directa ? '' : subject.id)}>{directa ? 'Abrir cuaderno por insumos' : 'Abrir valoración directa'}</button>
          )}
          <button type="button" className="grades-secondary-button" disabled={draftDirty || result.status === 'loading'}
            onClick={() => { setPage(0); setVersion(value => value + 1) }}>
            <RefreshCw size={15} /> Actualizar nómina
          </button>
        </div>
      </header>
      {result.status === 'loading' ? <p className="grades-message" role="status">Cargando estudiantes matriculados…</p>
        : result.status === 'error' ? <p className="grades-message" role="alert">No se pudo cargar la nómina del grupo.</p>
        : total === 0 && !(perfil === 'civica' && term) ? <p className="grades-message">No hay estudiantes con matrícula y ficha activas en este grupo.</p>
        : <>
          {(!porInsumos || (directa && cuaderno)) && <p className="grades-message">
            {total} {total === 1 ? 'estudiante matriculado' : 'estudiantes matriculados'}
          </p>}
          {(rows.length > 0 || perfil === 'civica') && (perfil === 'desarrollo' && term ? (
            <CuadernoDesarrollo auditoriaAdministrativa={canManage} key={JSON.stringify([subject.id, term.id, page, version])}
              contexto={{ periodo: periodId, trimestre: term.id, curso: courseId, paralelo: parallelId, asignatura: subject.id }}
              estudiantes={rows} editable={editable} onDraftChange={onDraftChange} />
          ) : perfil && perfil !== 'desarrollo' && term && !(directa && cuaderno) ? (
            <CuadernoPorInsumos auditoriaAdministrativa={canManage} key={JSON.stringify([subject.id, term.id, page, version])}
              contexto={{ periodo: periodId, trimestre: term.id, curso: courseId, paralelo: parallelId,
                asignatura: perfil === 'comportamiento' ? CIVICA : subject.id }}
              perfil={perfil} estudiantes={rows} editable={editable} pesoProyecto={period.porcentaje_proyecto ?? null}
              dosParciales={period.modelo_evaluacion === 'costa_2027' && (perfil === 'elemental' || perfil === 'numerico')}
              parcialesSocioemocionales={socioemocionalCosta
                ? { activo: parcialSocioemocional, seleccionar: setParcialSocioemocional } : undefined}
              onDraftChange={onDraftChange} abrirCivica={abrirCivica} />
          ) : cuaderno && term ? (
            <RegistroCualitativo auditoriaAdministrativa={canManage} key={JSON.stringify([cuaderno.id_cuaderno, term.id, page, version])}
              cuadernoId={cuaderno.id_cuaderno} trimestreId={term.id} estudiantes={rows}
              editable={editable} desde={page * pageSize} onDraftChange={onDraftChange} />
          ) : (
            <div className="grades-table-wrap">
              <table className="grades-table" aria-label="Nómina del cuaderno">
                <thead><tr><th scope="col" className="grades-numero">N.º</th><th scope="col">Estudiante</th><th scope="col">Código institucional</th></tr></thead>
                <tbody>{rows.map((student, i) => (
                  <tr key={student.id_estudiante}>
                    <td className="grades-numero">{page * pageSize + i + 1}</td>
                    <td>{student.apellidos}, {student.nombres}</td><td className="grades-code">{student.codigo}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          ))}
          {(lastPage > 0 || page > lastPage) && (
            <div className="grades-pagination">
              <span>Página {Math.min(page, lastPage) + 1} de {lastPage + 1}</span>
              <div>
                <button type="button" aria-label="Página anterior" disabled={draftDirty || page === 0}
                  onClick={() => setPage(Math.min(page - 1, lastPage))}><ChevronLeft size={16} /></button>
                <button type="button" aria-label="Página siguiente" disabled={draftDirty || page >= lastPage}
                  onClick={() => setPage(page + 1)}><ChevronRight size={16} /></button>
              </div>
            </div>
          )}
        </>}
    </section>
  )
}

function GradePeriod({ period, periodOptions, onPeriodChange, canManage, draftDirty, onDraftChange, onPonderacion, onReload }: {
  period: Period; periodOptions: Option[]; onPeriodChange: (id: string) => void; canManage: boolean
  onPonderacion: (id: string, valor: number) => void; onReload: () => void
} & DraftControls) {
  const [result, setResult] = useState<Load<PeriodData>>({ status: 'loading' })
  const [version, setVersion] = useState(0)
  const [teacherId, setTeacherId] = useState('')
  const [courseId, setCourseId] = useState('')
  const [parallelId, setParallelId] = useState('')
  const [subjectId, setSubjectId] = useState('')
  const [termId, setTermId] = useState('')
  const [vistaAnual, setVistaAnual] = useState(false)
  const [editorPonderacion, setEditorPonderacion] = useState(false)
  const [ponderacionGuardada, setPonderacionGuardada] = useState(false)
  const periodId = period.id_periodo
  const listarPlantillas = canManage || period.modelo_evaluacion === 'costa_2027'

  useEffect(() => {
    const client = supabase
    if (!client) { setResult({ status: 'error' }); return }
    const request = new AbortController()
    setResult({ status: 'loading' })
    // Rectorado conserva las plantillas generales y puede acotar por asignaciones.
    async function cargarAsignaciones() {
      if (!client) return []
      const rows: Assignment[] = []
      const limite = 500
      for (let inicio = 0; ; inicio += limite) {
        const { data, error } = await client.from('asignaciones_docente').select(
          'course:cursos!inner(id_curso,nombre),parallel:paralelos!inner(id_paralelo,nombre),' +
          'subject:asignaturas!inner(id_asignatura,nombre),teacher:docentes!inner(activo' +
          (canManage ? ',id_docente,nombres,apellidos)' : ')'),
        ).eq('periodo_id', periodId).eq('activo', true).eq('teacher.activo', true)
          .order('id_asignacion').range(inicio, inicio + limite - 1).abortSignal(request.signal)
          .overrideTypes<Assignment[], { merge: false }>()
        if (error) throw error
        rows.push(...data)
        if (data.length < limite) return rows
      }
    }
    void Promise.all([
      cargarAsignaciones(),
      client.from('trimestres').select('id_trimestre,numero,nombre').eq('periodo_id', periodId)
        .order('numero').abortSignal(request.signal).overrideTypes<Term[], { merge: false }>(),
      client.from('cuadernos_cualitativos').select('id_cuaderno,curso_id,paralelo_id,asignatura_id').eq('periodo_id', periodId)
        .abortSignal(request.signal).overrideTypes<Cuaderno[], { merge: false }>(),
      listarPlantillas ? client.rpc('listar_plantillas_calificaciones', { p_periodo: periodId }).abortSignal(request.signal) : { data: [], error: null },
    ]).then(([assignments, terms, cuadernos, plantillas]) => {
      if (request.signal.aborted) return
      if (terms.error) { setResult({ status: 'error' }); return }
      const malla = Array.isArray(plantillas.data) ? plantillas.data as PlantillaDelGrupo[] : []
      setResult({ status: 'ready', value: {
        choices: [...assignments, ...malla.map(p => ({
          course: { id_curso: p.curso_id, nombre: p.curso_nombre },
          parallel: { id_paralelo: p.paralelo_id, nombre: p.paralelo_nombre },
          subject: { id_asignatura: p.asignatura_id, nombre: p.asignatura_nombre },
        }))],
        terms: terms.data ?? [], errorPlantillas: Boolean(plantillas.error),
        cuadernos: cuadernos.data ?? [], errorCuadernos: Boolean(cuadernos.error),
      } })
    }, () => { if (!request.signal.aborted) setResult({ status: 'error' }) })
    return () => request.abort()
  }, [periodId, version, listarPlantillas, canManage])

  const loaded = result.status === 'ready'
  const { choices, terms, cuadernos, errorCuadernos, errorPlantillas } = loaded ? result.value
    : { choices: [], terms: [], cuadernos: [], errorCuadernos: false, errorPlantillas: false }
  const teachers = canManage ? sortOptions(choices.flatMap(({ teacher }) => teacher
    ? [{ id: teacher.id_docente, name: `${teacher.apellidos}, ${teacher.nombres}` }] : [])) : []
  const scopedChoices = canManage && teacherId ? choices.filter(({ teacher }) => teacher?.id_docente === teacherId) : choices
  const courses = sortOptions(scopedChoices.map(({ course }) => ({ id: course.id_curso, name: course.nombre })))
    .sort((a, b) => compararCursos(a.id, b.id))
  const course = optionValue(courses, courseId)
  const forCourse = scopedChoices.filter(item => item.course.id_curso === course?.id)
  const parallels = sortOptions(forCourse.map(({ parallel }) => ({ id: parallel.id_paralelo, name: parallel.nombre })))
  const parallel = optionValue(parallels, parallelId)
  const forGroup = forCourse.filter(item => item.parallel.id_paralelo === parallel?.id)
  const comparteComportamiento = course !== undefined && cursosConCuadernoCompleto.has(course.id)
  const subjects = forGroup.filter(({ subject }) => !comparteComportamiento || subject.id_asignatura !== COMPORTAMIENTO)
    .map(({ subject }) => ({ id: subject.id_asignatura,
      name: comparteComportamiento && subject.id_asignatura === CIVICA ? NOMBRE_CIVICA : subject.nombre }))
  if (comparteComportamiento && subjects.some(item => item.id === CIVICA)) {
    subjects.push({ id: COMPORTAMIENTO, name: 'Comportamiento' })
  }
  const subjectOptions = sortOptions(subjects)
  const subject = optionValue(subjectOptions, subjectId)
  const cuaderno = cuadernos.find(item => item.curso_id === course?.id
    && item.paralelo_id === parallel?.id && item.asignatura_id === subject?.id)
  const perfil: PerfilDeRegistro | undefined = course && subject
    ? perfilDeDesarrollo(course.id, subject.id) ? 'desarrollo' : perfilDelCuaderno(course.id, subject.id)
    : undefined
  const termOptions = terms.map(item => ({ id: item.id_trimestre, name: item.nombre || `Trimestre ${item.numero}` }))
  const term = optionValue(termOptions, termId) ?? (cuaderno || perfil ? termOptions[0] : undefined)
  const admiteCierre = perfil === 'numerico' && subject !== undefined && /^ASIG-(00[1-9]|01[0-3]|EPC)$/.test(subject.id)
  const abrirAnual = admiteCierre && vistaAnual

  function changePeriod(id: string) {
    if (id === periodId) return
    setResult({ status: 'loading' })
    setTeacherId('')
    setCourseId('')
    setParallelId('')
    setSubjectId('')
    setTermId('')
    setVistaAnual(false)
    setPonderacionGuardada(false)
    onPeriodChange(id)
  }

  const puedeEditarPonderacion = canManage && ['planificado', 'activo'].includes(period.estado)
  const pestañasTrimestre = Boolean(perfil && termOptions.length > 0)

  return (
    <>
      {editorPonderacion && <EditorPonderacionSumativa idPeriodo={periodId} nombrePeriodo={periodLabel(period)}
        actual={period.porcentaje_proyecto ?? null} onCerrar={() => setEditorPonderacion(false)}
        onRecargar={onReload}
        onGuardar={valor => {
          onPonderacion(periodId, valor)
          setPonderacionGuardada(true)
        }} />}
      <section className="grades-directory" aria-label="Selección del cuaderno">
        <div className="grades-filters">
          <SelectField label="Período lectivo" value={periodId} onChange={changePeriod} disabled={draftDirty}
            allowBlank={false} options={periodOptions} placeholder="Selecciona un período lectivo" />
          {canManage && <SelectField label="Docente" value={teacherId} disabled={draftDirty}
            onChange={id => {
              setTeacherId(id); setCourseId(''); setParallelId(''); setSubjectId(''); setVistaAnual(false)
            }}
            options={[{ id: '', name: 'Todos los docentes' }, ...teachers]} allowBlank={false} placeholder="Todos los docentes" />}
          <SelectField label="Curso" options={courses} value={course?.id ?? ''} disabled={draftDirty}
            onChange={id => { setCourseId(id); setParallelId(''); setSubjectId(''); setVistaAnual(false) }} placeholder="Selecciona un curso" />
          <SelectField label="Paralelo" options={parallels} value={parallel?.id ?? ''} disabled={draftDirty}
            onChange={id => { setParallelId(id); setSubjectId('') }} placeholder="Selecciona un paralelo" />
          <SelectField label="Materia" options={subjectOptions} value={subject?.id ?? ''} disabled={draftDirty}
            onChange={setSubjectId} placeholder="Selecciona una materia" />
        </div>
        {loaded && (!perfil || !termOptions.length) && <div className="grades-term-filter">
          <SelectField label="Trimestre" options={termOptions} value={term?.id ?? ''} disabled={draftDirty} allowBlank={!cuaderno}
            onChange={setTermId} placeholder={terms.length ? 'Selecciona un trimestre' : 'Sin trimestres configurados'} />
        </div>}
        {(pestañasTrimestre || admiteCierre || puedeEditarPonderacion) && <div className="grades-period-tools">
          {(pestañasTrimestre || admiteCierre) && <div className="cuaderno-trimestres" role="group" aria-label="Trimestres y cierre anual">
            {termOptions.map(opcion => <button type="button" key={opcion.id} className="grades-secondary-button"
              disabled={draftDirty} aria-pressed={!abrirAnual && term?.id === opcion.id}
              onClick={() => { setTermId(opcion.id); setVistaAnual(false) }}>{opcion.name}</button>)}
            {admiteCierre && <button type="button" className="grades-secondary-button" disabled={draftDirty}
              aria-pressed={abrirAnual} onClick={() => setVistaAnual(true)}>Cierre anual y supletorios</button>}
          </div>}
          {puedeEditarPonderacion && <button type="button" className="grades-secondary-button"
            disabled={draftDirty} onClick={() => { setPonderacionGuardada(false); setEditorPonderacion(true) }}>
            <SlidersHorizontal size={15} aria-hidden="true" /> Configurar ponderación sumativa
          </button>}
          {ponderacionGuardada && <span className="grades-feedback ok" role="status">Ponderación guardada.</span>}
        </div>}
        {result.status === 'loading' && <p className="grades-message" role="status">Cargando cuadernos y trimestres…</p>}
        {result.status === 'error' && <div className="grades-message" role="alert">
          <p>No se pudieron cargar los cuadernos del período.</p>
          <button className="grades-secondary-button" type="button" onClick={() => setVersion(value => value + 1)}>Reintentar</button>
        </div>}
        {loaded && courses.length === 0 && (
          <div className="grades-message" role="status">
            <p>{canManage ? 'Todavía no hay grupos matriculados ni asignaciones docentes para los niveles habilitados en este período.'
              : 'Todavía no tienes materias asignadas en este período.'}</p>
          </div>
        )}
        {courses.length > 0 && terms.length === 0 && (
          <p className="grades-message">Puedes consultar la nómina. El período aún no tiene trimestres configurados.</p>
        )}
        {errorCuadernos && <p className="grades-message" role="alert">No se pudo comprobar si hay un cuaderno habilitado para este período.</p>}
        {errorPlantillas && <div className="grades-message" role="alert">
          <p>No se pudieron cargar las plantillas de los grupos matriculados.</p>
          <button className="grades-secondary-button" type="button" disabled={draftDirty} onClick={() => setVersion(value => value + 1)}>Reintentar</button>
        </div>}
      </section>
      {course && parallel && subject && (abrirAnual ? (
        <CierreAnualPage key={JSON.stringify([periodId,course.id,parallel.id,subject.id])}
          periodo={periodId} curso={course.id} paralelo={parallel.id} asignatura={subject.id}
          titulo={`${subject.name} · ${course.name} ${parallel.name} · ${periodLabel(period)}`}
          canManage={canManage} onDraftChange={onDraftChange} />
      ) : (
        <GradeRoster key={JSON.stringify([course.id, parallel.id, Boolean(perfil && term)])} period={period}
          course={course} parallel={parallel} subject={subject} term={term} cuaderno={cuaderno} perfil={perfil}
          draftDirty={draftDirty} canManage={canManage} onDraftChange={onDraftChange} abrirCivica={() => setSubjectId(CIVICA)} />
      ))}
    </>
  )
}

export default function CalificacionesPage({ canManage, draftDirty, onDraftChange }: { canManage: boolean } & DraftControls) {
  const [result, setResult] = useState<Load<Period[]>>({ status: 'loading' })
  const [periodId, setPeriodId] = useState('')
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const client = supabase
    if (!client) { setResult({ status: 'error' }); return }
    const request = new AbortController()
    setResult({ status: 'loading' })
    void client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,porcentaje_proyecto,modelo_evaluacion')
      .order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false })
      .abortSignal(request.signal).overrideTypes<Period[], { merge: false }>().then(({ data, error }) => {
        if (!request.signal.aborted) setResult(error ? { status: 'error' } : { status: 'ready', value: data ?? [] })
      }, () => { if (!request.signal.aborted) setResult({ status: 'error' }) })
    return () => request.abort()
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
      </header>
      {period ? <GradePeriod period={period} canManage={canManage} onPeriodChange={setPeriodId}
        onReload={() => { setResult({ status: 'loading' }); setVersion(value => value + 1) }}
        onPonderacion={(id, valor) => setResult(prev => prev.status === 'ready' ? {
          status: 'ready', value: prev.value.map(item => item.id_periodo === id ? { ...item, porcentaje_proyecto: valor } : item),
        } : prev)}
        periodOptions={periods.map(item => ({
          id: item.id_periodo, name: periodLabel(item) + ' · ' + (periodStatuses[item.estado] ?? item.estado),
        }))}
        draftDirty={draftDirty} onDraftChange={onDraftChange} />
        : <section className="grades-directory" aria-label="Período lectivo del cuaderno">
        {result.status === 'loading' ? <p className="grades-message" role="status">Cargando períodos lectivos…</p>
          : result.status === 'error' ? <div className="grades-message" role="alert">
            <p>No se pudieron cargar los períodos lectivos.</p>
            <button type="button" className="grades-secondary-button" onClick={() => setVersion(value => value + 1)}>Reintentar</button>
          </div>
          : <div className="grades-message">
            <p>Todavía no hay períodos lectivos configurados.</p>
          </div>}
      </section>}
    </section>
  )
}
