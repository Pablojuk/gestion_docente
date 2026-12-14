import type { Hoja } from '../../src/lib/cuaderno-insumos'
import type { DestrezaAgregada } from '../../src/lib/cuaderno-desarrollo'

export type GradeValue = number | string | null
export type GradeMode = 'matrix' | 'development' | 'direct'
export type GradeFields = 'notes' | 'improvements' | 'projects' | 'direct'
export type GradeFieldsValue = {value: GradeValue; revision?: number}
export type GradePatch = Partial<Record<GradeFields, Record<string, GradeValue | GradeFieldsValue | Record<string, GradeValue>>>>

export type GradeCatalog = {
  assignment: string; period: string; periodName: string; periodState: string; projectWeight: number | null
  course: string; courseName: string; parallel: string; parallelName: string; subject: string; subjectName: string
  terms: {id: string; name: string}[]
}

export type GradeContext = GradeCatalog & {
  term: string; students: {id: string; name: string}[]; editable: boolean; matrixAuthorized: boolean; direct: string | null
  gradeSubject: string
  matrix: Omit<Hoja, 'insumos' | 'notas'> & {
    insumos: (Hoja['insumos'][number] | DestrezaAgregada)[]
    notas: Record<string, Record<string, GradeValue>>
  }
  ratings: Record<string, GradeFieldsValue>
  project: {estudiantes: Record<string, {nota: number; entregadas: number}>} | null
}

export type GradeSelection = {assignment: string; term: string; mode: GradeMode; snapshot: number}
export type GradeResponse = {status: 'ready'; snapshot: number; remainingMs: number; refreshed: boolean; context: GradeCatalog | GradeContext} |
  {status: 'busy' | 'missing' | 'unavailable' | 'locked'}
export type GradeCapture = {
  status: string
  receipt: string | null
  draft: {marks: GradePatch; base: GradePatch; revision: number; columns?: GradeContext['matrix']['insumos']} | null
  base: GradePatch
  review: {operation: string; proposal: GradePatch; original: GradePatch | null; state: string; reason: string} | null
}

export type GradePosition = Pick<GradeSelection, 'assignment' | 'term' | 'mode'> & {student?: string}
export type GradeWorkspace = {assignments: {id: string; label?: string}[]; selection: GradePosition | null}

export interface GradePortal {
  gradeWorkspace(): Promise<GradeWorkspace>
  rememberGradeSelection(input: GradeSelection & {student?: string}): Promise<void>
  readGrades(input: { assignment: string; term?: string; refresh: boolean }): Promise<GradeResponse>
  gradeCapture(input: GradeSelection): Promise<GradeCapture>
  saveGrades(input: GradeSelection & {columns: GradeContext['matrix']['insumos']; marks: GradePatch; enqueue: boolean;
    replaces?: string}): Promise<{status: string}>
  resolveGrades(input: GradeSelection & {operation: string; accept: boolean}): Promise<{status: string}>
}
