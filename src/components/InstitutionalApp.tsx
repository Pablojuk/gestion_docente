import { lazy, Suspense } from 'react'
import { AuthProvider, useAuth } from '../auth/AuthProvider'
import { isSupabaseConfigured } from '../lib/supabase'
import { AccessDeniedPage } from './AccessDeniedPage'
import { LoginPage } from './LoginPage'
import { LogosProvider } from './LogosProvider'

const AppShell = lazy(() => import('./AppShell'))
const ResetPasswordPage = lazy(() => import('./ResetPasswordPage').then(m => ({ default: m.ResetPasswordPage })))
const SetupPage = lazy(() => import('./SetupPage').then(m => ({ default: m.SetupPage })))
const espera = <main className="loading-screen"><p role="status">Preparando tu espacio académico…</p></main>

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

  if (!isSupabaseConfigured) return <Suspense fallback={espera}><SetupPage /></Suspense>

  if (loading) {
    return <main className="loading-screen"><div className="loading-mark" aria-hidden="true"><span /></div><p role="status">Preparando tu espacio académico…</p></main>
  }

  const isPasswordRoute = new URLSearchParams(window.location.search).get('auth') === 'reset-password'
  if (passwordRecovery || passwordUpdated || isPasswordRoute) {
    return <Suspense fallback={espera}>
      <ResetPasswordPage onBackToLogin={dismissPasswordRecovery} onFinish={finishPasswordRecovery} />
    </Suspense>
  }

  if (!user) return <LoginPage />

  if (rolesLoading) {
    return <main className="loading-screen"><div className="loading-mark" aria-hidden="true"><span /></div><p role="status">Verificando tus permisos institucionales…</p></main>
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

export default function InstitutionalApp() {
  return <LogosProvider><AuthProvider><AppContent /></AuthProvider></LogosProvider>
}
