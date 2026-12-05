import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'

type AuthContextValue = {
  session: Session | null
  user: User | null
  loading: boolean
  roles: string[]
  rolesLoading: boolean
  rolesError: string
  securityLoading: boolean
  securityError: string
  mustChangePassword: boolean
  retrySecurityStatus: () => void
  completeRequiredPasswordChange: (password: string) => Promise<void>
  retryRoles: () => void
  passwordRecovery: boolean
  passwordUpdated: boolean
  signIn: (email: string, password: string) => Promise<void>
  signOut: () => Promise<void>
  sendPasswordReset: (email: string) => Promise<void>
  updatePassword: (password: string) => Promise<void>
  finishPasswordRecovery: () => Promise<void>
  dismissPasswordRecovery: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function clearAuthReturnUrl() {
  const url = new URL(window.location.href)
  ;['auth', 'error', 'error_code', 'error_description'].forEach(key => url.searchParams.delete(key))
  url.hash = ''
  window.history.replaceState({}, document.title, url.pathname + url.search)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)
  const [roles, setRoles] = useState<string[]>([])
  const [rolesLoading, setRolesLoading] = useState(false)
  const [rolesError, setRolesError] = useState('')
  const [rolesAttempt, setRolesAttempt] = useState(0)
  const [securityLoading, setSecurityLoading] = useState(false)
  const [securityError, setSecurityError] = useState('')
  const [securityAttempt, setSecurityAttempt] = useState(0)
  const [mustChangePassword, setMustChangePassword] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [passwordUpdated, setPasswordUpdated] = useState(false)
  const authEventSeen = useRef(false)
  const currentUserIdRef = useRef<string | null>(null)

  useEffect(() => {
    const client = supabase
    if (!client) {
      setLoading(false)
      setRolesLoading(false)
      return
    }

    let mounted = true
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((event, nextSession) => {
      authEventSeen.current = true
      if (!mounted) return

      const nextUserId = nextSession?.user.id ?? null
      const previousUserId = currentUserIdRef.current
      currentUserIdRef.current = nextUserId
      setSession(nextSession)
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecovery(true)
        setPasswordUpdated(false)
      }
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && nextUserId && nextUserId !== previousUserId) {
        setRolesLoading(true)
      }
      if (event === 'SIGNED_OUT') {
        setPasswordRecovery(false)
        setPasswordUpdated(false)
        setRoles([])
        setMustChangePassword(false)
        setSecurityLoading(false)
        setSecurityError('')
        setRolesError('')
        setRolesLoading(false)
      }
      setLoading(false)
    })

    void client.auth.getSession().then(({ data, error }) => {
      if (!mounted) return
      if (error) console.error('No se pudo recuperar la sesión:', error.message)
      if (!authEventSeen.current) {
        currentUserIdRef.current = data.session?.user.id ?? null
        setSession(data.session)
        setRolesLoading(Boolean(data.session?.user.id))
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id

  useEffect(() => {
    const client = supabase
    if (!client || !userId) {
      setMustChangePassword(false)
      setSecurityError('')
      setSecurityLoading(false)
      return
    }
    let active = true
    setSecurityLoading(true)
    setSecurityError('')
    void client.rpc('get_current_account_security_status').then(({ data, error }) => {
      if (!active) return
      if (error) {
        console.error('No se pudo verificar el estado de seguridad:', error.message)
        setMustChangePassword(false)
        setSecurityError('No se pudo verificar el estado de seguridad de tu cuenta. Cierra sesión e inténtalo nuevamente; el acceso permanecerá bloqueado hasta completar la verificación.')
      } else {
        const status = Array.isArray(data) ? data[0] : data
        setMustChangePassword(Boolean(status?.must_change_password))
        setSecurityError('')
      }
      setSecurityLoading(false)
    })
    return () => { active = false }
  }, [userId, securityAttempt])

  useEffect(() => {
    const client = supabase
    if (!client || !userId) {
      setRoles([])
      setRolesError('')
      setRolesLoading(false)
      return
    }

    let active = true
    setRolesLoading(true)
    setRolesError('')
    const timeoutId = window.setTimeout(() => {
      if (!active) return
      setRolesError('La verificación de permisos está tardando más de lo esperado. Comprueba tu conexión e inténtalo nuevamente.')
      setRolesLoading(false)
    }, 15000)

    void client
      .from('my_roles')
      .select('role')
      .eq('user_id', userId)
      .eq('is_active', true)
      .then(
        ({ data, error }) => {
          if (!active) return
          window.clearTimeout(timeoutId)
          if (error) {
            setRoles([])
            setRolesError('No se pudieron verificar los permisos de esta cuenta. Intenta cerrar sesión y volver a ingresar.')
          } else {
            setRoles((data ?? []).map(item => String(item.role)))
            setRolesError('')
          }
          setRolesLoading(false)
        },
        (cause: unknown) => {
          if (!active) return
          window.clearTimeout(timeoutId)
          setRoles([])
          setRolesError(cause instanceof Error ? cause.message : 'No se pudo completar la verificación de permisos.')
          setRolesLoading(false)
        },
      )

    return () => {
      active = false
      window.clearTimeout(timeoutId)
    }
  }, [userId, rolesAttempt])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      roles,
      rolesLoading,
      rolesError,
      securityLoading,
      securityError,
      mustChangePassword,
      retrySecurityStatus() {
        setSecurityAttempt(current => current + 1)
      },
      async completeRequiredPasswordChange(password) {
        if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        const { error: completeError } = await supabase.functions.invoke('account-management', { body: { action: 'complete_password_change', password } })
        if (completeError) throw completeError
        setMustChangePassword(false)
        setRolesAttempt(current => current + 1)
      },
      retryRoles() {
        setRolesAttempt(current => current + 1)
      },
      passwordRecovery,
      passwordUpdated,
      async signIn(email, password) {
        if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      },
      async signOut() {
        if (!supabase) return
        const { error } = await supabase.auth.signOut({ scope: 'local' })
        if (error) throw error
      },
      async sendPasswordReset(email) {
        if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
        const redirectUrl = new URL(import.meta.env.BASE_URL, window.location.origin)
        redirectUrl.searchParams.set('auth', 'reset-password')
        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: redirectUrl.toString(),
        })
        if (error) throw error
      },
      async updatePassword(password) {
        if (!supabase) throw new Error('La conexión con Supabase no está configurada.')
        if (!passwordRecovery || !session) {
          throw new Error('El enlace de recuperación no está activo. Solicita uno nuevo desde el inicio de sesión.')
        }
        const { error } = await supabase.auth.updateUser({ password })
        if (error) throw error
        setPasswordRecovery(false)
        setPasswordUpdated(true)
      },
      async finishPasswordRecovery() {
        if (supabase) {
          const { error } = await supabase.auth.signOut({ scope: 'local' })
          if (error) throw error
        }
        setPasswordRecovery(false)
        setPasswordUpdated(false)
        clearAuthReturnUrl()
      },
      async dismissPasswordRecovery() {
        if (supabase && passwordRecovery) {
          const { error } = await supabase.auth.signOut({ scope: 'local' })
          if (error) throw error
        }
        setPasswordRecovery(false)
        setPasswordUpdated(false)
        clearAuthReturnUrl()
      },
    }),
    [session, loading, roles, rolesLoading, rolesError, securityLoading, securityError, mustChangePassword, passwordRecovery, passwordUpdated],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe utilizarse dentro de AuthProvider.')
  return context
}
