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
  | { status: 'ready'; context: AcademicContext; remainingMs: number; snapshot: number; pending: number }
  | { status: 'missing' | 'unavailable' | 'busy' | 'locked' }

export type AcademicSelection = { block: string; date: string; snapshot: number }
export type AcademicCapture = {
  marks: Record<string, MarcaAsistencia>
  stale: boolean
  saved: boolean
  state: string
  pending: number
  confirmed: Record<string, MarcaAsistencia>
}

export type AttendanceSync = {
  pending: number
  gate: 'idle' | 'offline' | 'authentication'
  resolutions?: {block: string; date: string; state: string}[]
  state?: string
  confirmed?: AcademicCapture['confirmed']
}

export type AttendanceReview = {
  status: 'ready'
  editable: boolean
  official: AcademicCapture['confirmed']
  data: {
    operation: string
    reason: string
    state: 'conflict' | 'rejected' | 'expired' | 'review'
    original: Record<string, MarcaAsistencia | null> | null
    proposal: AcademicCapture['confirmed']
  }
} | { status: 'missing' }
