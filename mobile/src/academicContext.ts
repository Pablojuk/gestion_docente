import type { AlumnoAsistencia, MarcaAsistencia } from '../../src/features/asistencia/repository'
import type { ClaseHorario } from '../../src/features/horario/repository'

export type AcademicClass = ClaseHorario & {
  asignacion_id: string
  periodo_id: string
  jornada: string
  revision: number | null
  marcas: Record<string, MarcaAsistencia> | null
}

export type AcademicContext = {
  hoy: string
  desde: string
  hasta: string
  asignaciones: {
    id: string
    periodo: string
    curso: string
    paralelo: string
    asignatura: string
    nomina: AlumnoAsistencia[]
  }[]
  clases: AcademicClass[]
}

export type AcademicResult =
  | { status: 'ready'; context: AcademicContext; remainingMs: number }
  | { status: 'missing' | 'unavailable' | 'busy' | 'locked' }
