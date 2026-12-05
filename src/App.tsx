import { AuthProvider, useAuth } from './auth/AuthProvider'
import { AppShell } from './components/AppShell'
import { AccessDeniedPage } from './components/AccessDeniedPage'
import { LoginPage } from './components/LoginPage'
import { ResetPasswordPage } from './components/ResetPasswordPage'
import { SetupPage } from './components/SetupPage'
import { RequiredPasswordPage } from './components/RequiredPasswordPage'
import './styles/required-password.css'
import { isSupabaseConfigured } from './lib/supabase'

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
    securityLoading,
    securityError,
    retrySecurityStatus,
    mustChangePassword,
    completeRequiredPasswordChange,
    finishPasswordRecovery,
    dismissPasswordRecovery,
  } = useAuth()

  if (!isSupabaseConfigured) return <SetupPage />

  if (loading || securityLoading) {
    return <main className="loading-screen"><div className="loading-mark"><span /></div><p>Preparando tu espacio académico…</p></main>
  }

  const isPasswordRoute = new URLSearchParams(window.location.search).get('auth') === 'reset-password'
  if (passwordRecovery || passwordUpdated || isPasswordRoute) {
    return <ResetPasswordPage onBackToLogin={dismissPasswordRecovery} onFinish={finishPasswordRecovery} />
  }

  if (!user) return <LoginPage />

  if (securityError) return <AccessDeniedPage message={securityError} onSignOut={signOut} onRetryRoles={retrySecurityStatus} />

  if (mustChangePassword) return <RequiredPasswordPage onSubmit={completeRequiredPasswordChange} onSignOut={signOut} />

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
  return <AuthProvider><AppContent /></AuthProvider>
}
