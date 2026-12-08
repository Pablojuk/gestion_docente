import { lazy, Suspense, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { AppShell } from './components/AppShell'
import { AccessDeniedPage } from './components/AccessDeniedPage'
import { LoginPage } from './components/LoginPage'
import { ResetPasswordPage } from './components/ResetPasswordPage'
import { SetupPage } from './components/SetupPage'
import { isSupabaseConfigured } from './lib/supabase'
import { prefijoCertificado } from './features/certificados/enlaces'

const CertificadoCompartido = lazy(() => import('./components/CertificadoCompartidoPage'))
const tokenCompartido = () => window.location.hash.startsWith(prefijoCertificado)
  ? window.location.hash.slice(prefijoCertificado.length) : null

function AppContent() {
  const {
    user,
    loading,
    signOut,
    roles,
    rolesLoading,
    rolesError,
    retryRoles,
    passwordRecovery,
    passwordUpdated,
    finishPasswordRecovery,
    dismissPasswordRecovery,
  } = useAuth()

  if (!isSupabaseConfigured) return <SetupPage />

  if (loading) {
    return <main className="loading-screen"><div className="loading-mark"><span /></div><p>Preparando tu espacio académico…</p></main>
  }

  const isPasswordRoute = new URLSearchParams(window.location.search).get('auth') === 'reset-password'
  if (passwordRecovery || passwordUpdated || isPasswordRoute) {
    return <ResetPasswordPage onBackToLogin={dismissPasswordRecovery} onFinish={finishPasswordRecovery} />
  }

  if (!user) return <LoginPage />

  if (rolesLoading) {
    return <main className="loading-screen"><div className="loading-mark"><span /></div><p>Verificando tus permisos institucionales…</p></main>
  }

  if (rolesError || roles.length === 0) {
    return (
      <AccessDeniedPage
        message={rolesError || 'Esta cuenta todavía no tiene un rol institucional activo. Solicita al administrador que revise tus permisos.'}
        onSignOut={signOut}
        onRetryRoles={rolesError ? retryRoles : undefined}
      />
    )
  }

  return <AppShell user={user} roles={roles} onSignOut={signOut} />
}

export default function App() {
  const [token, setToken] = useState(tokenCompartido)
  useEffect(() => {
    const actualizar = () => setToken(tokenCompartido())
    window.addEventListener('hashchange', actualizar)
    return () => window.removeEventListener('hashchange', actualizar)
  }, [])

  if (token !== null) return <Suspense fallback={<p role="status">Cargando certificado…</p>}>
    <CertificadoCompartido key={token} token={token} />
  </Suspense>

  return <AuthProvider><AppContent /></AuthProvider>
}
