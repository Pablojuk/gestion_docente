import { Capacitor, registerPlugin } from '@capacitor/core'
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
