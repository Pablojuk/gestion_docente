import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface PilotIdentity {
  userId: string
  institution: { id: string; name: string }
  teacher: { id: string; name: string }
  role: 'docente'
  assignments: { id: string; period: string; course: string; parallel: string; subject: string }[]
}

type BlockedStatus = 'signedOut' | 'credentials' | 'forbidden' | 'signOutFirst' | 'expired' | 'revoked' | 'offline' | 'unavailable'

export type PilotSession = { status: 'online'; identity: PilotIdentity } | { status: BlockedStatus }
export type PilotOfflineStatus = { status: 'valid'; remainingSeconds: number } | { status: 'expired' | 'blocked' }

type PilotPermitVerification = { status: 'verified'; expiresAt: number } |
  { status: 'blocked' | 'unavailable' }

export type LocalUnlockAvailability = 'biometric' | 'credential' | 'noCredential' | 'unavailable'
export type LocalUnlockStatus = 'locked' | 'unlocked'
export type LocalUnlockResult = LocalUnlockStatus | LocalUnlockAvailability |
  'noPermit' | 'cancelled' | 'lockout' | 'busy' | 'keyUnavailable'

interface PilotAuthentication {
  signIn(credentials: { email: string; password: string }): Promise<PilotSession>
  validate(): Promise<PilotSession>
  addListener(event: 'sessionValidated', listener: (session: PilotSession) => void): Promise<PluginListenerHandle>
  requestOfflinePermit(): Promise<PilotPermitVerification>
  localUnlockAvailability(): Promise<{ status: LocalUnlockAvailability }>
  localUnlockStatus(): Promise<{ status: LocalUnlockStatus }>
  requestLocalUnlock(): Promise<{ status: LocalUnlockResult }>
  lockLocal(): Promise<{ status: 'locked' }>
  offlineStatus(): Promise<PilotOfflineStatus>
  signOut(): Promise<{ status: 'signedOut' | 'unavailable'; remoteClosed: boolean; localInvalidated: boolean; offlineInvalidated: boolean }>
}

export const pilotAuthentication = registerPlugin<PilotAuthentication>('PilotAuth')

export function hasNativeAuthentication() {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable('PilotAuth')
}
