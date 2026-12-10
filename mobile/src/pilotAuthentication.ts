import { Capacitor, registerPlugin } from '@capacitor/core'

export interface PilotIdentity {
  userId: string
  institution: { id: string; name: string }
  teacher: { id: string; name: string }
  role: 'docente'
  assignments: { id: string; period: string; course: string; parallel: string; subject: string }[]
}

type BlockedStatus = 'signedOut' | 'credentials' | 'signOutFirst' | 'expired' | 'revoked' | 'unavailable'

export type PilotSession = { status: 'online'; identity: PilotIdentity } | { status: BlockedStatus }

type PilotPermitVerification = { status: 'verified'; expiresAt: number } |
  { status: 'blocked' | 'unavailable' }

interface PilotAuthentication {
  signIn(credentials: { email: string; password: string }): Promise<PilotSession>
  validate(): Promise<PilotSession>
  requestOfflinePermit(): Promise<PilotPermitVerification>
  offlineStatus(): Promise<{ status: 'valid' | 'expired' | 'blocked' }>
  signOut(): Promise<{ status: 'signedOut'; remoteClosed: boolean; offlineInvalidated: boolean }>
}

export const pilotAuthentication = registerPlugin<PilotAuthentication>('PilotAuth')

export function hasNativeAuthentication() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PilotAuth')
}
