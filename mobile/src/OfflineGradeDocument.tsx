import { useEffect, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { InformeDetalleNotas } from '../../src/components/InformeDetalleNotas'
import type { InformeNotas } from '../../src/features/detalle-notas/datos'
import { perfilDeDesarrollo } from '../../src/lib/cuaderno-desarrollo'
import { COMPORTAMIENTO, perteneceAComportamiento } from '../../src/lib/cuaderno-elemental'
import type { GradeCatalog, GradeContext, GradePortal, GradeWorkspace } from './gradesContext'
import { Pill } from './PilotUi'

const missing = 'No hay una copia vigente para esta selección. Abre el cuaderno en Notas con conexión para descargarla.'

function gradeDocument(context: GradeContext, studentId: string): InformeNotas | null {
  const student = context.students.find(item => item.id === studentId)
  const term = context.terms.find(item => item.id === context.term)
  if (!student || !term || (!context.matrixAuthorized && !context.direct)) return null
  const development = Boolean(perfilDeDesarrollo(context.course, context.subject))
  const columns = context.matrixAuthorized
    ? context.matrix.insumos.filter(column => context.subject !== COMPORTAMIENTO || perteneceAComportamiento(column.id)) : []
  const ids = new Set(columns.map(column => column.id))
  const noteEntries = Object.entries(context.matrixAuthorized ? context.matrix.notas[studentId] ?? {} : {})
  const notas = Object.fromEntries(noteEntries.filter((entry): entry is [string, number | string] =>
    entry[1] !== null && (development ? entry[0].split(':')[1] !== 'observacion' : ids.has(entry[0]))))
  const mejoras = Object.fromEntries(Object.entries(context.matrixAuthorized ? context.matrix.mejoras[studentId] ?? {} : {})
    .filter(([id]) => ids.has(id)))
  const direct = context.direct && context.ratings[studentId]?.value
  return {
    estudiante: student.name, curso: context.course === 'CUR-PREP' ? 'Preparatoria (1.º de EGB)' : context.courseName,
    paralelo: context.parallelName, periodo: context.periodName, trimestre: term.name, materia: context.subjectName,
    curso_id: context.course, asignatura_id: context.subject, peso: context.projectWeight,
    proyecto_consolidado: context.matrixAuthorized ? context.project?.estudiantes[studentId]?.nota : undefined,
    insumos: columns as InformeNotas['insumos'], notas, mejoras, valoracion: typeof direct === 'string' ? direct : null,
  }
}

export function OfflineGradeDocument({ portal }: {portal: GradePortal}) {
  const [workspace, setWorkspace] = useState<GradeWorkspace>()
  const [assignment, setAssignment] = useState('')
  const [term, setTerm] = useState('')
  const [student, setStudent] = useState('')
  const [catalog, setCatalog] = useState<GradeCatalog>()
  const [context, setContext] = useState<GradeContext>()
  const [notice, setNotice] = useState('')
  useEffect(() => {
    let active = true
    void portal.gradeWorkspace().then(data => {
      if (!active) return
      setWorkspace(data)
      setAssignment(data.selection?.assignment ?? '')
      setTerm(data.selection?.term ?? '')
      setStudent(data.selection?.student ?? '')
    }, () => {
      if (active) setNotice('Desbloquea el almacenamiento y vuelve a consultar.')
    })
    return () => { active = false }
  }, [portal])

  useEffect(() => {
    if (!assignment) return
    let active = true
    let timer: number | undefined
    setNotice('Consultando la copia cifrada…')
    void portal.readGrades({assignment, term: term || undefined, refresh: false}).then(async answer => {
      if (!active) return
      if (answer.status !== 'ready' || answer.remainingMs <= 0) {
        setNotice(missing)
        if (term) answer = await portal.readGrades({assignment, refresh:false})
        if (!active || answer.status !== 'ready' || answer.remainingMs <= 0) return
      } else setNotice('')
      setCatalog(answer.context)
      setContext('students' in answer.context ? answer.context : undefined)
      timer = window.setTimeout(() => {
        setCatalog(undefined)
        setContext(undefined)
        setNotice(missing)
      }, answer.remainingMs)
    }).catch(() => { if (active) setNotice('No se pudo consultar el cuaderno cifrado.') })
    return () => { active = false; window.clearTimeout(timer) }
  }, [assignment, portal, term])

  const details = context ? gradeDocument(context, student) : null
  return <section className="card form-stack" aria-label="Consulta offline de notas">
    <div className="section-head">
      <h2>Datos descargados</h2>
      <Pill tone="teal" icon={WifiOff}>Offline cifrado</Pill>
    </div>
    <p className="info-note tone-cream">Vista provisional · Calificaciones oficiales descargadas. Puede requerir actualización.</p>
    <label>Asignación<select value={assignment} onChange={event => {
      setAssignment(event.currentTarget.value); setCatalog(undefined); setContext(undefined); setTerm(''); setStudent(''); setNotice('')
    }}>
      <option value="">Selecciona una asignación</option>
      {workspace?.assignments.map(item => <option key={item.id} value={item.id}>{item.label ?? item.id}</option>)}
    </select></label>
    {catalog && <label>Trimestre<select value={term} onChange={event => {
      setContext(undefined); setTerm(event.currentTarget.value); setStudent('')
    }}>
      <option value="">Selecciona un trimestre</option>
      {catalog.terms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>}
    {context && <label>Estudiante<select value={student} onChange={event => setStudent(event.currentTarget.value)}>
      <option value="">Selecciona un estudiante</option>
      {context.students.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>}
    {notice && <p className="muted" role="status">{notice}</p>}
    {details && <InformeDetalleNotas informe={details} />}
  </section>
}
