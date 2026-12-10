import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { AlumnoAsistencia, MarcaAsistencia, SesionAsistencia } from '../../src/features/asistencia/repository'

import type { ClaseHorario } from '../../src/features/horario/repository'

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
export type PilotScheduleClass = ClaseHorario & { periodo: string }
type AcademicFailure = { status: 'unavailable' | 'rejected' | 'conflict' }
export type PilotClassEditor = {
  status: 'received'; id: string; reconciled?: boolean; marcas?: AttendanceDraft['marks']; estado?: 'local' | 'pending'
  contexto: { clase: PilotScheduleClass; alumnos: AlumnoAsistencia[]; oficial: SesionAsistencia | null }
}
type PilotClassDraft = { id: string; fecha: string; ordinal: number; asignatura: string; estado: 'local' | 'pending' }

export type AuthorizedAttendanceConnection = Omit<LocalAttendanceConnection, 'saveSession'> & {
  listSessions(): Promise<AuthorizedSession[]>
  agenda(fecha: string): Promise<{ status: 'received'; clases: PilotScheduleClass[] } | AcademicFailure>
  openClass(clase: PilotScheduleClass): Promise<PilotClassEditor | AcademicFailure>
  classDrafts(): Promise<PilotClassDraft[]>
  openClassDraft(id: string): Promise<PilotClassEditor | AcademicFailure>
  saveClassDraft(id: string, marcas: AttendanceDraft['marks']): Promise<'local' | 'pending'>
  submitClassDraft(id: string): Promise<{ status: 'confirmed'; sesion: string } | AcademicFailure>
  matchesClosure(event: { connection: string }): boolean
}
type AuthorizedOpen = { status: 'open'; connection: string; version: number } | {
  status: 'verificationRequired' | 'noPermit' | 'locked' | 'cancelled' |
    'lockout' | 'unavailable' | 'noCredential' | 'keyUnavailable' | 'busy' | 'biometric' | 'credential'
}
export type AuthorizedStorageResult = { status: 'open'; storage: AuthorizedAttendanceConnection } |
  Exclude<AuthorizedOpen, { status: 'open' }>

const authorized = registerPlugin<{
  open(): Promise<AuthorizedOpen>
  listSessions(input: { connection: string }): Promise<{ sessions: AuthorizedSession[] }>
  agenda(input: { connection: string; fecha: string }): ReturnType<AuthorizedAttendanceConnection['agenda']>
  openClass(input: { connection: string; periodo: string; bloque: string; fecha: string }): ReturnType<AuthorizedAttendanceConnection['openClass']>
  classDrafts(input: { connection: string }): Promise<{ drafts: PilotClassDraft[] }>
  openClassDraft(input: { connection: string; id: string }): ReturnType<AuthorizedAttendanceConnection['openClassDraft']>
  saveClassDraft(input: { connection: string; id: string; marcas: AttendanceDraft['marks'] }): Promise<{ status: 'local' | 'pending' }>
  submitClassDraft(input: { connection: string; id: string }): ReturnType<AuthorizedAttendanceConnection['submitClassDraft']>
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
      listSessions: async () => (await authorized.listSessions({ connection })).sessions,
      agenda: fecha => authorized.agenda({ connection, fecha }),
      openClass: ({ periodo, bloque_id, fecha }) => authorized.openClass({ connection, periodo, bloque: bloque_id, fecha }),
      classDrafts: async () => (await authorized.classDrafts({ connection })).drafts,
      openClassDraft: id => authorized.openClassDraft({ connection, id }),
      saveClassDraft: async (id, marcas) => (await authorized.saveClassDraft({ connection, id, marcas })).status,
      submitClassDraft: id => authorized.submitClassDraft({ connection, id }),
      matchesClosure: event => event.connection === connection,
      readSession: async id => (await authorized.readSession({ connection, id })).value,
      readDraft: async id => (await authorized.readDraft({ connection, id })).value,
      saveDraft: value => authorized.saveDraft({ connection, value }),
      close: () => authorized.close({ connection }),
    },
  }
}
