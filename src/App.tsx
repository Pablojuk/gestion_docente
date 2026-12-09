import { LogosProvider } from './components/LogosProvider'
import { lazy, Suspense, useEffect, useState } from 'react'
import { AuthProvider, useAuth } from './auth/AuthProvider'
import { AccessDeniedPage } from './components/AccessDeniedPage'
import { LoginPage } from './components/LoginPage'
import { ResetPasswordPage } from './components/ResetPasswordPage'
import { SetupPage } from './components/SetupPage'
import { isSupabaseConfigured } from './lib/supabase'
import { prefijoCertificado, prefijoDetalleNotas } from './lib/rutas-compartidas'

const AppShell = lazy(() => import('./components/AppShell'))
const CertificadoCompartido = lazy(() => import('./components/CertificadoCompartidoPage'))
const DetalleNotasCompartido = lazy(() => import('./components/DetalleNotasCompartidoPage'))
const hashActual = () => window.location.hash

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

  return <Suspense fallback={<main className="loading-screen"><p role="status">Abriendo panel de control…</p></main>}>
    <AppShell user={user} roles={roles} onSignOut={signOut} />
  </Suspense>
}

export default function App() {
  const [token, setToken] = useState(hashActual)
  useEffect(() => {
    const actualizar = () => setToken(hashActual())
    window.addEventListener('hashchange', actualizar)
    return () => window.removeEventListener('hashchange', actualizar)
  }, [])

  if (token.startsWith(prefijoDetalleNotas)) return <Suspense fallback={<p role="status">Cargando notas…</p>}>
    <DetalleNotasCompartido key={token} token={token.slice(prefijoDetalleNotas.length)} />
  </Suspense>

  if (token.startsWith(prefijoCertificado)) return <Suspense fallback={<p role="status">Cargando certificado…</p>}>
    <CertificadoCompartido key={token} token={token.slice(prefijoCertificado.length)} />
  </Suspense>

  return <LogosProvider><AuthProvider><AppContent /></AuthProvider></LogosProvider>
}
