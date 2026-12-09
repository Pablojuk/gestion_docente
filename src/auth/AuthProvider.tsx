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
      if (nextUserId !== previousUserId) {
        setRoles([])
        setRolesError('')
        setRolesLoading(Boolean(nextUserId))
      }
      if (event === 'SIGNED_OUT') {
        setPasswordRecovery(false)
        setPasswordUpdated(false)
        setRoles([])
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
    }, () => { if (mounted) setLoading(false) })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const userId = session?.user.id

  useEffect(() => {
    const client = supabase
    if (!client || !userId) {
      setRoles([])
      setRolesError('')
      setRolesLoading(false)
      return
    }

    const request = new AbortController()
    let consultando = false
    let ultimaConsulta = 0
    let timeoutId: number | undefined
    let consulta: AbortController | undefined
    const verificar = async () => {
      if (document.hidden || consultando || Date.now() - ultimaConsulta < 3000) return
      consultando = true
      ultimaConsulta = Date.now()
      try {
        consulta = new AbortController()
        timeoutId = window.setTimeout(() => consulta?.abort(), 15_000)
        const { data, error } = await client.rpc('roles_de_sesion').abortSignal(consulta.signal)
        if (request.signal.aborted) return
        if (error || consulta.signal.aborted) throw error ?? new Error('timeout')
        setRoles((data ?? []).map((item: { role: string }) => item.role))
        setRolesError('')
      } catch {
        if (request.signal.aborted) return
        setRoles([])
        setRolesError('No se pudieron verificar los permisos. Comprueba tu conexión o vuelve a iniciar sesión.')
      } finally {
        if (!request.signal.aborted) {
          window.clearTimeout(timeoutId)
          setRolesLoading(false)
          consultando = false
        }
      }
    }

    setRolesLoading(true)
    void verificar()
    const intervalo = window.setInterval(verificar, 60_000)
    document.addEventListener('visibilitychange', verificar)
    window.addEventListener('focus', verificar)
    return () => {
      request.abort()
      consulta?.abort()
      window.clearTimeout(timeoutId)
      window.clearInterval(intervalo)
      document.removeEventListener('visibilitychange', verificar)
      window.removeEventListener('focus', verificar)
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
    [session, loading, roles, rolesLoading, rolesError, passwordRecovery, passwordUpdated],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe utilizarse dentro de AuthProvider.')
  return context
}
