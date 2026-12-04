import { AuthProvider, useAuth } from './auth/AuthProvider'
import { AppShell } from './components/AppShell'
import { LoginPage } from './components/LoginPage'
import { SetupPage } from './components/SetupPage'
import { isSupabaseConfigured } from './lib/supabase'

function AppContent() {
  const { user, loading, signOut } = useAuth()

  if (!isSupabaseConfigured) return <SetupPage />

  if (loading) {
    return <main className="loading-screen"><div className="loading-mark"><span /></div><p>Preparando tu espacio académico…</p></main>
  }

  if (!user) return <LoginPage />

  return <AppShell user={user} onSignOut={signOut} />
}

export default function App() {
  return <AuthProvider><AppContent /></AuthProvider>
}
