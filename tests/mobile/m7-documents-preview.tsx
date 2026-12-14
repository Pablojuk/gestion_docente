import { createRoot } from 'react-dom/client'
import { PilotDocuments } from '../../mobile/src/PilotDocuments'
import type { AuthorizedAttendanceConnection } from '../../mobile/src/localAttendance'
import type { GradeContext } from '../../mobile/src/gradesContext'
import type { PilotIdentity } from '../../mobile/src/pilotAuthentication'
import { preparePilotDocument } from '../../mobile/src/documentMarkup'
import '../../mobile/src/styles.css'

const cohort = Array.from({length: 200}, (_,i) => ({
  id: 'm7-' + String(i + 1).padStart(3,'0'),
  apellido: i === 0 ? 'Álvarez' : 'Grupo',
  nombre: i === 0 ? 'Estudiante QA' : i === 1 ? '=1+1' : i === 199 ? 'Último estudiante' : 'Estudiante ' + (i + 1),
}))
const roster = cohort.map(({id, apellido, nombre}) => ({apellidos: apellido, nombres: nombre, matriculas:[{id_matricula:id}]}))
const students = cohort.map(({id, apellido, nombre}) => ({id,name:apellido + ', ' + nombre}))
const inputNote = {
  insumos: [{id:'aporte-1',titulo:'Aporte 1',tipo:'aporte'},{id:'evaluacion',titulo:'Evaluación',tipo:'evaluacion'}],
  notas: Object.fromEntries(cohort.map(({id}) => [id, {'aporte-1': 925,evaluacion: 800}])),
  mejoras: {},
}
const term = {id_trimestre:'m42-trim',numero:1,nombre:'Trimestre de prueba',fecha_inicio:'2026-01-01',fecha_fin:'2026-04-30'}
const course = {curso_id:'CUR-001',paralelo_id:'m6-notas',asignatura_id:'ASIG-001',docente_id:'qa',
  curso:{nombre:'Curso QA'},paralelo:{nombre:'A'},asignatura:{nombre:'Materia QA'},
  docente:{nombres:'Docente',apellidos:'Sintético',titulo:null,activo:true}}
const context: GradeContext = {
  assignment:'m6-assignment',term:term.id_trimestre,period:'mobile-period',periodName:'2026–2027', periodState:'activo',
  course:course.curso_id,courseName:'Curso QA',parallel:course.paralelo_id,parallelName:'A',
  subject:course.asignatura_id,subjectName:'Materia QA',gradeSubject:course.asignatura_id,
  students, editable:true, matrixAuthorized:true, direct:null, ratings:{}, project:null, projectWeight:null,
  terms:[{id:term.id_trimestre,name:term.nombre}], matrix:{revision:5,...inputNote, proyecto_individual:{}},
}
const cached = new URLSearchParams(location.search).has('offline')
const calls: unknown[] = []
const exports: unknown[] = []
const identity: PilotIdentity = {userId:'qa-user', institution:{id:'principal',name:'Plantel sintético QA'},
  teacher:{id:'qa',name:'Docente Sintético'},role:'docente',
  assignments:[{id:context.assignment,period:context.period,course:context.course,parallel:context.parallel,subject:context.subject}],
}
const portal = {
  schemaVersion: 7,
  async gradeWorkspace() {
    return {assignments:[{id:context.assignment,label:'Materia QA'}],selection:{assignment:context.assignment,term:term.id_trimestre,mode:'matrix',student:'m7-001'}}
  },
  async readGrades(input) {
    calls.push(input)
    return {status:'ready',snapshot:62,remainingMs:60_000,refreshed:false,context}
  },
  async readDocument(input) {
    calls.push(input)
    const data = ({
      periodos_lectivos:[{id_periodo:context.period,anio_inicio:2026,anio_fin:2027,estado:'activo',
        porcentaje_proyecto:null,fecha_inicio:'2026-01-01',fecha_fin:'2026-12-31'}],
      institucion:[{rector:'Rectorado sintético',jornada:'Matutina'}],
      asignaciones_docente:[course],
      trimestres:[term],
      estudiantes:roster,
      tutores_curso:[],
      cuadernos_por_insumos:[{asignatura_id:course.asignatura_id,trimestre_id:term.id_trimestre,...inputNote}],
      cuadernos_cualitativos:[],
      'rpc/consultar_proyecto_interdisciplinar':{asignaturas:[],estudiantes:{}},
      sesiones_asistencia:[{trimestre_id:term.id_trimestre,fecha:'2026-01-05',
        marcas_asistencia:cohort.map(({id})=>({matricula_id:id,estado:id==='m7-001'?'FJ':'P'}))}],
      'rpc/listar_nomina_asistencia':students.map(item=>({id:item.id,nombre:item.name,editable:true,vigencias:[{desde:'2026-01-01',hasta:null}]})),
      'rpc/gestionar_detalle_notas': {version:'qa', informe:{
        estudiante: students[0].name, curso: context.courseName, paralelo: context.parallelName, periodo:context.periodName,
        trimestre:term.nombre, materia:context.subjectName, curso_id:context.course, asignatura_id:context.subject,peso:null,
        insumos:inputNote.insumos,notas:inputNote.notas['m7-001'],mejoras:{},valoracion:null,
      }},
    } as Record<string,unknown>)[input.path]
    if (data === undefined) return {status:'denied'}
    return {status:'ready',data}
  },
  async nativeDocumentOutput(input) { exports.push(input); return {status:'saved'} },
} as AuthorizedAttendanceConnection
Object.assign(window, {m7:{calls,exports,sanitize:preparePilotDocument}})
createRoot(document.querySelector('#root')!).render(
  <PilotDocuments portal={portal} online={!cached} identity={cached ? undefined : identity} choices={new Map()} />,
)
