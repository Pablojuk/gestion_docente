import { nativeDocumentPayload, type NativeDocument, type NativeDocumentPayload, type NativeDocumentResult } from './nativeDocumentOutput'
import type { DocumentRead, DocumentReadResult } from './documentClient'
import type { GradeCapture, GradeContext, GradePatch, GradePortal, GradeResponse, GradeSelection, GradeWorkspace } from './gradesContext'
import type { AcademicCapture, AcademicResult, AcademicSelection, AttendanceSync, AttendanceReview } from './academicContext'
import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { MarcaAsistencia, SesionAsistencia } from '../../src/features/asistencia/repository'

type Institution = 'demo-school-a' | 'demo-school-b'
type User = 'demo-user-a' | 'demo-user-b'
export type PilotScope = { institution: Institution; user: User }

export type AttendanceDraft = {
  sessionId: SesionAsistencia['id']
  marks: Partial<Record<string, MarcaAsistencia>>
}

export interface LocalAttendanceConnection {
  readonly schemaVersion: number
  saveSession(session: SesionAsistencia): Promise<void>
  readSession(id: string): Promise<SesionAsistencia | null>
  saveDraft(draft: AttendanceDraft): Promise<void>
  readDraft(id: string): Promise<AttendanceDraft | null>
  close(): Promise<void>
}

export interface LocalAttendanceStorage {
  open(scope: PilotScope): Promise<LocalAttendanceConnection>
}

type Records = { SESSION: SesionAsistencia; DRAFT: AttendanceDraft }
type Request<K> = { connection: string; kind: K; id: string }

const native = registerPlugin<{
  open(scope: PilotScope): Promise<{ connection: string; version: number }>
  put<K extends keyof Records>(request: Request<K> & { value: Records[K] }): Promise<void>
  read<K extends keyof Records>(request: Request<K>): Promise<{ value: Records[K] | null }>
  close(request: { connection: string }): Promise<void>
}>('AttendanceLocal')

export const androidAttendanceStorage: LocalAttendanceStorage = {
  async open(scope) {
    if (Capacitor.getPlatform() !== 'android' || !Capacitor.isPluginAvailable('AttendanceLocal')) {
      throw new Error('Almacenamiento cifrado del piloto disponible únicamente en Android.')
    }
    const { connection, version } = await native.open(scope)
    return {
      schemaVersion: version,
      saveSession: value => native.put({ connection, kind: 'SESSION', id: value.id, value }),
      readSession: async id => (await native.read({ connection, kind: 'SESSION', id })).value,
      saveDraft: value => native.put({ connection, kind: 'DRAFT', id: value.sessionId, value }),
      readDraft: async id => (await native.read({ connection, kind: 'DRAFT', id })).value,
      close: () => native.close({ connection }),
    }
  },
}

/** The authorized pilot derives identity and scope from the signed native permit. */
export type AuthorizedSession = { id: string; title: string; students: string[] }
export type AuthorizedAttendanceConnection = Omit<LocalAttendanceConnection, 'saveSession'> & GradePortal & {
  readDocument(input: DocumentRead): Promise<DocumentReadResult>
  syncStatus(input?: AcademicSelection): Promise<AttendanceSync>
  retryAttendance(input: AcademicSelection): Promise<void>
  inspectAttendance(input: AcademicSelection): Promise<AttendanceReview>
  reconcileAttendance(input: AcademicSelection & {operation: string}): Promise<void>
  acceptOfficialAttendance(input: AcademicSelection & {operation: string}): Promise<{status: string}>
  attendanceCapture(input: AcademicSelection): Promise<AcademicCapture>
  saveAcademicCapture(input: AcademicSelection & {marks: AttendanceDraft['marks']; enqueue: boolean; reviewed: boolean; replaces?: string}):
    Promise<{status: string; pending?: number}>
  readAcademic(refresh: boolean): Promise<AcademicResult>
  listSessions(): Promise<AuthorizedSession[]>
  matchesClosure(event: { connection: string }): boolean
  nativeDocumentOutput(input: NativeDocument): Promise<NativeDocumentResult>
}
type AuthorizedOpen = { status: 'open'; connection: string; version: number } | {
  status: 'verificationRequired' | 'noPermit' | 'locked' | 'cancelled' |
    'lockout' | 'unavailable' | 'noCredential' | 'keyUnavailable' | 'busy' | 'biometric' | 'credential'
}
export type AuthorizedStorageResult = { status: 'open'; storage: AuthorizedAttendanceConnection } |
  Exclude<AuthorizedOpen, { status: 'open' }>

const authorized = registerPlugin<{
  open(): Promise<AuthorizedOpen>
  readDocument(input: DocumentRead & {connection: string}): Promise<DocumentReadResult>
  syncStatus(input: Partial<AcademicSelection> & {connection: string}): Promise<AttendanceSync>
  retryAttendance(input: AcademicSelection & {connection: string}): Promise<void>
  inspectAttendance(input: AcademicSelection & {connection: string}): Promise<AttendanceReview>
  reconcileAttendance(input: AcademicSelection & {connection: string; operation: string}): Promise<void>
  acceptOfficialAttendance(input: AcademicSelection & {connection: string; operation: string}): Promise<{status: string}>
  attendanceCapture(input: AcademicSelection & {connection: string}): Promise<AcademicCapture>
  saveAcademicCapture(input: AcademicSelection & {connection: string; marks: AttendanceDraft['marks'];
    enqueue: boolean; reviewed: boolean; replaces?: string}): Promise<{status: string; pending?: number}>
  gradeWorkspace(input: {connection: string}): Promise<GradeWorkspace>
  rememberGradeSelection(input: GradeSelection & {connection: string; student?: string}): Promise<void>
  readGrades(input: {connection: string; assignment: string; term?: string; refresh: boolean}): Promise<GradeResponse>
  gradeCapture(input: GradeSelection & {connection: string}): Promise<GradeCapture>
  saveGrades(input: GradeSelection & {connection: string; columns: GradeContext['matrix']['insumos']; marks: GradePatch;
    enqueue: boolean; replaces?: string}): Promise<{status: string}>
  resolveGrades(input: GradeSelection & {connection: string; operation: string; accept: boolean}): Promise<{status: string}>
  readAcademic(input: { connection: string }): Promise<AcademicResult>
  refreshAcademic(input: { connection: string }): Promise<AcademicResult>
  listSessions(input: { connection: string }): Promise<{ sessions: AuthorizedSession[] }>
  nativeDocumentOutput(input: NativeDocumentPayload & { connection: string }): Promise<NativeDocumentResult>
  addListener(event: 'storageClosed', listener: (event: { connection: string }) => void): Promise<PluginListenerHandle>
  readSession(input: { connection: string; id: string }): Promise<{ value: SesionAsistencia | null }>
  readDraft(input: { connection: string; id: string }): Promise<{ value: AttendanceDraft | null }>
  saveDraft(input: { connection: string; value: AttendanceDraft }): Promise<void>
  close(input: { connection: string }): Promise<void>
}>('PilotAuthorizedAttendance')

export function hasAuthorizedAttendance() {
  return Capacitor.getPlatform() === 'android' && Capacitor.isPluginAvailable('PilotAuthorizedAttendance')
}

export function onAuthorizedAttendanceClosed(listener: (event: { connection: string }) => void) {
  return authorized.addListener('storageClosed', listener)
}

export async function openAuthorizedAttendance(): Promise<AuthorizedStorageResult> {
  if (!hasAuthorizedAttendance()) {
    return { status: 'unavailable' }
  }
  const opened = await authorized.open()
  if (opened.status !== 'open') return opened
  const { connection, version } = opened
  return {
    status: 'open',
    storage: {
      schemaVersion: version,
      readDocument: input => authorized.readDocument({ ...input, connection }),
      syncStatus: input => authorized.syncStatus({ ...input, connection }),
      retryAttendance: input => authorized.retryAttendance({ ...input, connection }),
      inspectAttendance: input => authorized.inspectAttendance({ ...input, connection }),
      reconcileAttendance: input => authorized.reconcileAttendance({ ...input, connection }),
      acceptOfficialAttendance: input => authorized.acceptOfficialAttendance({ ...input, connection }),
      attendanceCapture: input => authorized.attendanceCapture({ ...input, connection }),
      saveAcademicCapture: input => authorized.saveAcademicCapture({ ...input, connection }),
      gradeWorkspace: () => authorized.gradeWorkspace({ connection }),
      rememberGradeSelection: input => authorized.rememberGradeSelection({ ...input, connection }),
      readGrades: input => authorized.readGrades({ ...input, connection }),
      gradeCapture: input => authorized.gradeCapture({ ...input, connection }),
      saveGrades: input => authorized.saveGrades({ ...input, connection }),
      resolveGrades: input => authorized.resolveGrades({ ...input, connection }),
      readAcademic: refresh => refresh ? authorized.refreshAcademic({ connection }) : authorized.readAcademic({ connection }),
      listSessions: async () => (await authorized.listSessions({ connection })).sessions,
      matchesClosure: event => event.connection === connection,
      nativeDocumentOutput: async input => authorized.nativeDocumentOutput({ ...nativeDocumentPayload(input), connection }),
      readSession: async id => (await authorized.readSession({ connection, id })).value,
      readDraft: async id => (await authorized.readDraft({ connection, id })).value,
      saveDraft: value => authorized.saveDraft({ connection, value }),
      close: () => authorized.close({ connection }),
    },
  }
}
