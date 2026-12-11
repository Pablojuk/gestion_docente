import { bloquesJornada } from '../../src/features/horario/jornadas'
import { aplicabilidadAsistencia } from '../../src/lib/asistencia'
import type { AlumnoAsistencia } from '../../src/features/asistencia/repository'
import type { DemoTimetableStorage } from './PilotTimetable'
import type { LocalAttendanceConnection, PilotScheduleClass } from './localAttendance'

const subjects = [
  { nombre: 'Matemáticas', curso: 'Décimo', paralelo: 'A' },
  { nombre: 'Economía', curso: 'Tercero BGU', paralelo: 'B' },
  { nombre: 'Matemáticas', curso: 'Décimo', paralelo: 'A' },
]

const blocks = bloquesJornada({
  inicio: 7 * 60, cantidad: 3, minutos: 45, duraciones: { 2: 40, 3: 50 },
  pausas: [{ tipo: 'recreo', despues: 2, minutos: 20, nombre: 'Recreo' }],
})
const breaks = blocks.filter(block => block.tipo !== 'clase')

function classes(date: string): PilotScheduleClass[] {
  return blocks.filter(block => block.tipo === 'clase').map((block, i) => ({
    bloque_id: 'bloque-demo-' + (i + 1), fecha: date, ordinal: i + 1,
    inicio: block.inicio, fin: block.fin, motivo: null, suspendida: false, habilitada: true,
    curso_id: subjects[i].curso, curso_nombre: subjects[i].curso,
    paralelo_id: subjects[i].paralelo, paralelo_nombre: subjects[i].paralelo,
    asignatura_id: subjects[i].nombre, asignatura_nombre: subjects[i].nombre,
    docente_nombre: 'Docente de demostración',
    trimestre_id: null, trimestre_nombre: null, trimestre_inicio: null, trimestre_fin: null,
    sesion_id: null, estado_asistencia: 'sin_sesion', periodo: 'demo',
    pausas: breaks.map(({ tipo, nombre, inicio, fin }) => ({ tipo, nombre, inicio, fin })),
  }))
}

function roster(row: PilotScheduleClass): AlumnoAsistencia[] {
  return ['Alba', 'Bruno', 'Celia', 'Diego'].map((name, i) => ({
    id: 'demo-' + row.paralelo_id + '-' + (i + 1),
    nombre: name + ' · Estudiante ficticio',
    editable: true,
    vigencias: [{ desde: '2020-01-01', hasta: null }],
  }))
}

export function demoTimetableStorage(connection: LocalAttendanceConnection): DemoTimetableStorage {
  return {
    async agenda(fecha) {
      return { status: 'received', clases: classes(fecha) }
    },
    async openClass(clase) {
      const id = `demo-session-${clase.fecha}-${clase.ordinal}`
      const draft = await connection.readDraft(id)
      return {
        status: 'received', id,
        estado: draft ? 'local' : undefined,
        marcas: draft?.marks,
        contexto: { clase, alumnos: roster(clase), oficial: null },
      }
    },
    async saveClassDraft(id, marks) {
      const match = /^demo-session-(\d{4}-\d{2}-\d{2})-([1-3])$/.exec(id)
      if (!match) throw new Error('Clase sintética inválida')
      const clase = classes(match[1])[Number(match[2]) - 1]
      const allowed = roster(clase).filter(student =>
        aplicabilidadAsistencia(student.vigencias, clase.fecha) === 'vigente')
      if (Object.keys(marks).some(key => !allowed.some(student => student.id === key))) {
        throw new Error('Estudiante fuera de la vigencia')
      }
      await connection.saveDraft({ sessionId: id, marks })
      return 'local'
    },
  }
}
