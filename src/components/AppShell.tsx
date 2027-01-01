import { useLogos } from './LogosProvider'
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import {
  BookOpen, BookOpenCheck, CalendarDays, ChevronRight,
  ClipboardCheck, FileBadge, FileText, GraduationCap,
  LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck, Users, X,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { useProfilePhoto } from './ProfilePhoto'

const ConfiguracionPage = lazy(() => import('./ConfiguracionPage').then(module => ({ default: module.ConfiguracionPage })))
const CambioCorreoDocente = lazy(() => import('./CambioCorreoDocente').then(module => ({ default: module.CambioCorreoDocente })))
const DocentesPage = lazy(() => import('./DocentesPage').then(module => ({ default: module.DocentesPage })))
const ReporteNotasPage = lazy(() => import('./ReporteNotasPage'))
const CertificadosPage = lazy(() => import('./CertificadosPage'))
const HistorialDocumentalPage = lazy(() => import('./HistorialDocumentalPage'))
const BoletinesPage = lazy(() => import('./BoletinesPage'))
const HorarioPage = lazy(() => import('./HorarioPage'))
const AsistenciaPage = lazy(() => import('./AsistenciaPage'))
const CalificacionesPage = lazy(() => import('./CalificacionesPage'))
const StudentsPage = lazy(() => import('./StudentsPage').then(module => ({ default: module.StudentsPage })))
const MatriculasPage = lazy(() => import('./MatriculasPage'))
const DistributivoPage = lazy(() => import('./DistributivoPage').then(module => ({ default: module.DistributivoPage })))

type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>
type ModuleKey = 'inicio' | 'docentes' | 'estudiantes' | 'matriculas' | 'distributivo' | 'calificaciones' | 'horario' | 'asistencia' | 'boletines' | 'certificados' | 'reporte-notas' | 'documentos' | 'configuracion'

type NavItem = { key: ModuleKey; label: string; icon: IconType; group: string; description: string }
type InstitutionSummary = { nombre: string; codigo_amie: string }
const defaultInstitution: InstitutionSummary = { nombre: 'Unidad Educativa Emiliano Hinostroza', codigo_amie: '01H01289' }

const navigation: NavItem[] = [
  { key: 'inicio', label: 'Panel de control', icon: LayoutDashboard, group: 'General', description: 'Resumen general de la actividad académica.' },
  { key: 'horario', label: 'Horario de clases', icon: CalendarDays, group: 'Gestión académica', description: 'Configura jornadas y consulta el horario.' },
  { key: 'asistencia', label: 'Asistencia', icon: CalendarDays, group: 'Gestión académica', description: 'Controla la asistencia diaria y los consolidados.' },
  { key: 'calificaciones', label: 'Calificaciones', icon: BookOpen, group: 'Gestión académica', description: 'Consulta la nómina de cada materia asignada.' },
  { key: 'estudiantes', label: 'Estudiantes', icon: Users, group: 'Gestión académica', description: 'Consulta y administra la nómina institucional.' },
  { key: 'matriculas', label: 'Matrículas', icon: GraduationCap, group: 'Gestión académica', description: 'Organiza estudiantes por período, curso y paralelo.' },
  { key: 'distributivo', label: 'Distributivo docente', icon: BookOpenCheck, group: 'Gestión académica', description: 'Organiza las materias y los grupos de cada docente.' },
  { key: 'boletines', label: 'Boletines PDF', icon: FileText, group: 'Documentos', description: 'Prepara boletines trimestrales y anuales.' },
  { key: 'certificados', label: 'Certificados', icon: FileBadge, group: 'Documentos', description: 'Genera certificados según el nivel educativo.' },
  { key: 'reporte-notas', label: 'Reporte de notas', icon: FileText, group: 'Documentos', description: 'Consulta resultados individuales por asignatura y corte.' },
  { key: 'documentos', label: 'Historial documental', icon: ClipboardCheck, group: 'Documentos', description: 'Consulta el historial de documentos generados.' },
  { key: 'docentes', label: 'Docentes', icon: Users, group: 'Administración', description: 'Administra el directorio institucional y los perfiles docentes.' },
  { key: 'configuracion', label: 'Configuración', icon: Settings, group: 'Administración', description: 'Configura los datos y parámetros institucionales.' },
]

export default function AppShell({ user, roles, onSignOut }: { user: User; roles: string[]; onSignOut: () => Promise<void> }) {
  const { logos } = useLogos()
  const profilePhoto = useProfilePhoto(user.id)
  const displayName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name.trim() : ''
  const initials = (displayName.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('') || user.email?.[0] || 'U').toUpperCase()
  const avatar = profilePhoto.photoUrl ? <img className="personal-avatar-image" src={profilePhoto.photoUrl} alt="" /> : initials
  const [selectedKey, setSelectedKey] = useState<ModuleKey>('inicio')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [mobile, setMobile] = useState(() => window.matchMedia('(max-width: 900px)').matches)
  const openMenuButton = useRef<HTMLButtonElement>(null)
  const closeMenuButton = useRef<HTMLButtonElement>(null)
  const menuWasOpen = useRef(false)
  const drawerOpen = mobile && sidebarOpen
  const [search, setSearch] = useState('')
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const [institutionSummary, setInstitutionSummary] = useState<InstitutionSummary>(defaultInstitution)
  const sidebarInstitutionName = institutionSummary.nombre.trim()
    .replace(/^Unidad Educativa\s+/i, 'U.E. ')
    .replace(/^(U\.E\. )["“](.+)["”]$/, '$1$2')
  const [unsavedGrades, setUnsavedGrades] = useState(false)
  const isAdmin = roles.includes('admin_general') || roles.includes('admin_institucional')
  const isTeacher = roles.includes('docente')
  const canViewGrades = isAdmin || isTeacher
  const canViewAllGroups = isAdmin || roles.includes('personal') || roles.includes('consulta')
  const canViewAcademicLists = isAdmin
  const [tutorUser, setTutorUser] = useState<string | null>(null)
  const comprobarTutoria = useRef<(() => Promise<boolean>) | null>(null)
  const canViewCertificates = isAdmin || (isTeacher && tutorUser === user.id)
  const visibleNavigation = useMemo(() => navigation.flatMap(item => {
    if ((item.key === 'calificaciones' || item.key === 'asistencia' || item.key === 'boletines' || item.key === 'documentos' || item.key === 'horario' || item.key === 'reporte-notas') && !canViewGrades) return []
    if (item.key === 'certificados' && !canViewCertificates) return []
    if (item.key === 'documentos' && !isAdmin) return []
    if ((item.key === 'estudiantes' || item.key === 'matriculas') && !canViewAcademicLists) return []
    if (item.key === 'distributivo' && !isAdmin) return isTeacher ? [{ ...item, label: 'Mis asignaciones' }] : []
    if ((item.key === 'configuracion' || item.key === 'docentes') && !isAdmin) return []
    return [item]
  }), [isAdmin, isTeacher, canViewGrades, canViewCertificates, canViewAcademicLists])
  const activeItem = visibleNavigation.find(item => item.key === selectedKey) ?? visibleNavigation[0]
  const activeKey = activeItem.key
  const grouped = useMemo(() => {
    const groups = new Map<string, NavItem[]>()
    visibleNavigation.filter(item => item.key !== 'inicio').forEach(item => {
      groups.set(item.group, [...(groups.get(item.group) ?? []), item])
    })
    return [...groups.entries()]
  }, [visibleNavigation])
  const filtered = visibleNavigation.filter(item => item.label.toLowerCase().includes(search.toLowerCase()))

  useEffect(() => {
    const client = supabase
    if (!isTeacher || isAdmin || !client) return
    let consulta: AbortController | undefined
    const verificar = async () => {
      consulta?.abort()
      const actual = new AbortController()
      consulta = actual
      const { data, error } = await client.from('tutores_curso').select('docente_id').limit(1).abortSignal(actual.signal)
      if (actual.signal.aborted) return false
      const vigente = !error && Boolean(data?.length)
      setTutorUser(vigente ? user.id : null)
      if (!vigente) setSelectedKey(key => key === 'certificados' ? 'inicio' : key)
      return vigente
    }
    comprobarTutoria.current = verificar
    const alVolver = () => { if (!document.hidden) void verificar() }
    alVolver()
    const reloj = window.setInterval(alVolver, 15_000)
    window.addEventListener('focus', alVolver)
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      comprobarTutoria.current = null
      consulta?.abort()
      window.clearInterval(reloj)
      window.removeEventListener('focus', alVolver)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [isTeacher, isAdmin, user.id])

  useEffect(() => {
    const query = window.matchMedia('(max-width: 900px)')
    const update = () => {
      setMobile(query.matches)
      if (!query.matches) setSidebarOpen(false)
    }
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  useEffect(() => {
    if (drawerOpen) {
      menuWasOpen.current = true
      const frame = window.requestAnimationFrame(() => closeMenuButton.current?.focus({ preventScroll: true }))
      return () => window.cancelAnimationFrame(frame)
    } else if (menuWasOpen.current) {
      menuWasOpen.current = false
      if (mobile) openMenuButton.current?.focus()
    }
  }, [drawerOpen, mobile])

  useEffect(() => {
    if (!supabase) return
    let active = true
    void supabase.from('institucion').select('nombre, codigo_amie').eq('singleton', true).maybeSingle().then(({ data, error }) => {
      if (!active || error || !data) return
      setInstitutionSummary({
        nombre: data.nombre || defaultInstitution.nombre,
        codigo_amie: data.codigo_amie || '',
      })
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    if (!unsavedGrades) return
    function confirmPageExit(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', confirmPageExit)
    return () => { window.removeEventListener('beforeunload', confirmPageExit) }
  }, [unsavedGrades])

  async function handleSignOut() {
    if (unsavedGrades && !window.confirm('Hay valoraciones sin guardar. ¿Quieres cerrar sesión de todos modos?')) return
    setSigningOut(true)
    setSignOutError('')
    try {
      await onSignOut()
    } catch (cause) {
      setSignOutError(cause instanceof Error ? cause.message : 'No se pudo cerrar la sesión.')
      setSigningOut(false)
    }
  }

  async function goTo(key: ModuleKey) {
    if (!visibleNavigation.some(item => item.key === key)) return
    if (unsavedGrades && key !== activeKey && !window.confirm('Hay valoraciones sin guardar. ¿Quieres salir del cuaderno?')) return
    if (key === 'certificados' && !isAdmin && !await comprobarTutoria.current?.()) return
    setSelectedKey(key)
    setSidebarOpen(false)
  }

  return (
    <div className="app-shell">
      <a className="app-skip" href="#contenido-principal" hidden={drawerOpen}>Saltar al contenido</a>
      <button type="button" tabIndex={-1} className={drawerOpen ? 'mobile-backdrop visible' : 'mobile-backdrop'}
        aria-label="Cerrar menú" onClick={() => setSidebarOpen(false)} />
      <aside id="app-sidebar" className={drawerOpen ? 'sidebar open' : 'sidebar'} inert={mobile && !drawerOpen}
        role={drawerOpen ? 'dialog' : undefined} aria-modal={drawerOpen || undefined} aria-label="Menú de Gestión Docente"
        onKeyDown={event => {
          if (!drawerOpen) return
          if (event.key === 'Escape') {
            event.stopPropagation()
            setSidebarOpen(false)
          }
          if (event.key !== 'Tab') return
          const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])')
          const first = buttons[0]
          const last = buttons[buttons.length - 1]
          if (event.shiftKey ? document.activeElement === first : document.activeElement === last) {
            event.preventDefault()
            const target = event.shiftKey ? last : first
            target?.focus()
          }
        }}>
        <div className="brand">
          <img className="brand-crest sidebar-crest" src={logos.institucional} alt="Escudo UEEH" />
          <div><strong>Gestión Docente</strong><span>{sidebarInstitutionName}</span></div>
          <button ref={closeMenuButton} type="button" className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú"><X size={18} /></button>
        </div>

        <nav className="sidebar-nav" aria-label="Navegación principal">
          <div className="nav-group">
            <h2>General</h2>
            <button data-module="inicio" className={activeKey === 'inicio' ? 'nav-link active' : 'nav-link'}
              aria-current={activeKey === 'inicio' ? 'page' : undefined} onClick={() => goTo('inicio')}>
              <LayoutDashboard size={17} /><span>Panel de control</span>
            </button>
          </div>
          {grouped.map(([group, items]) => (
            <div className="nav-group" key={group}>
              <h2>{group}</h2>
              {items.map(item => {
                const ItemIcon = item.icon
                return <button key={item.key} data-module={item.key}
                  className={activeKey === item.key ? 'nav-link active' : 'nav-link'}
                  aria-current={activeKey === item.key ? 'page' : undefined} onClick={() => goTo(item.key)}>
                  <ItemIcon size={17} /><span>{item.label}</span>
                </button>
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="secure-label"><ShieldCheck size={16} /><span>{isAdmin ? 'Administración institucional' : isTeacher ? 'Acceso docente' : 'Acceso institucional'}</span></div><img className="ministry-logo sidebar-ministry-logo" src={logos.mineduc} alt="Ministerio de Educación, Deporte y Cultura" />
          <div className="user-card">
            <div className="user-avatar">{avatar}</div>
            <div className="user-copy"><strong>{user.email ?? 'Usuario'}</strong><span>Cuenta autenticada</span></div>
            <button className="logout-icon" onClick={handleSignOut} disabled={signingOut} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={16} /></button>
          </div>
          {signOutError && <p className="sidebar-error">{signOutError}</p>}
        </div>
      </aside>

      <main className="main-area" inert={drawerOpen}>
        <header className="topbar">
          <div className="topbar-left">
            <button ref={openMenuButton} type="button" className="mobile-menu" onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú" aria-controls="app-sidebar" aria-expanded={drawerOpen}><Menu size={20} /></button>
            <div className="breadcrumbs"><span>Plataforma</span><ChevronRight size={14} /><strong>{activeItem.label}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="top-search"><Search size={16} /><input aria-label="Buscar módulo" placeholder="Buscar módulo…" value={search} onChange={event => setSearch(event.target.value)} /></label>
            {search && <div className="search-results">{filtered.slice(0, 5).map(item => <button key={item.key} onClick={() => { goTo(item.key); setSearch('') }}>{item.label}<ChevronRight size={14} /></button>)}</div>}
            <details className="top-profile">
              <summary className="top-user-avatar" aria-label="Mi cuenta">{avatar}</summary>
              <div className="top-profile-menu">
                <strong>{user.email ?? 'Usuario'}</strong>
                <span>{isAdmin ? 'Administración institucional' : isTeacher ? 'Docente' : 'Consulta institucional'}</span>
                <label className="personal-photo-picker">
                  {profilePhoto.photoUrl ? 'Cambiar fotografía' : 'Cargar fotografía'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" disabled={profilePhoto.busy}
                    onChange={event => {
                      const file = event.currentTarget.files?.[0]
                      event.currentTarget.value = ''
                      if (file) void profilePhoto.change(file)
                    }} />
                </label>
                {profilePhoto.photoUrl && <button type="button" className="top-profile-logout" disabled={profilePhoto.busy}
                  onClick={() => void profilePhoto.change(null)}>Eliminar fotografía</button>}
                {profilePhoto.message && <span role="status">{profilePhoto.message}</span>}
                <button type="button" className="top-profile-logout" onClick={handleSignOut} disabled={signingOut}>
                  <LogOut size={16} /> Cerrar sesión
                </button>
                {signOutError && <p className="sidebar-error" role="alert">{signOutError}</p>}
              </div>
            </details>
          </div>
        </header>

        <div id="contenido-principal" className="page-content" tabIndex={-1}>
          {isTeacher && <Suspense fallback={null}><CambioCorreoDocente key={user.id} /></Suspense>}
          {activeKey === 'docentes' ? (
            <Suspense fallback={<p role="status">Abriendo Docentes…</p>}>
              <DocentesPage />
            </Suspense>
          ) : activeKey === 'configuracion' ? (
            <Suspense fallback={<p role="status">Abriendo Configuración…</p>}>
              <ConfiguracionPage onInstitutionUpdated={setInstitutionSummary} />
            </Suspense>
          ) : activeKey === 'calificaciones' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Calificaciones…</p>}>
              <CalificacionesPage canManage={isAdmin} draftDirty={unsavedGrades} onDraftChange={setUnsavedGrades} />
            </Suspense>
          ) : activeKey === 'boletines' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Boletines…</p>}>
              <BoletinesPage canManage={isAdmin} canTutor={canViewCertificates} institucion={institutionSummary} />
            </Suspense>
          ) : activeKey === 'certificados' && canViewCertificates ? (
            <Suspense fallback={<p role="status">Abriendo Certificados…</p>}>
              <CertificadosPage institucion={institutionSummary} canManage={isAdmin} />
            </Suspense>
          ) : activeKey === 'reporte-notas' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Reporte de notas…</p>}>
              <ReporteNotasPage />
            </Suspense>
          ) : activeKey === 'documentos' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Historial documental…</p>}>
              <HistorialDocumentalPage canManage={isAdmin} />
            </Suspense>
          ) : activeKey === 'horario' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo el horario…</p>}><HorarioPage canManage={isAdmin} /></Suspense>
          ) : activeKey === 'asistencia' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Asistencia…</p>}>
              <AsistenciaPage canManage={isAdmin} />
            </Suspense>
          ) : activeKey === 'estudiantes' && canViewAcademicLists ? (
            <Suspense fallback={<p role="status">Abriendo Estudiantes…</p>}>
              <StudentsPage canManage={isAdmin} onConfigurePeriod={() => goTo('distributivo')} />
            </Suspense>
          ) : activeKey === 'matriculas' && canViewAcademicLists ? (
            <Suspense fallback={<p role="status">Abriendo Matrículas…</p>}>
              <MatriculasPage canManage={isAdmin} viewAll={canViewAllGroups} onConfigurePeriod={() => goTo('distributivo')} />
            </Suspense>
          ) : activeKey === 'distributivo' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Distributivo…</p>}>
              <DistributivoPage canManage={isAdmin} />
            </Suspense>
          ) : (
            <Dashboard onNavigate={goTo} institution={institutionSummary} modules={visibleNavigation} />
          )}
          <footer className="app-footer"><span>Gestión Docente <b>·</b> UEEH + CERTI_UEEH</span><span>Versión 0.1.0</span></footer>
        </div>
      </main>
    </div>
  )
}

function Dashboard({ onNavigate, institution, modules }: {
  onNavigate: (key: ModuleKey) => void; institution: InstitutionSummary; modules: NavItem[]
}) {
  const operations = modules.filter(item => item.key !== 'inicio')
  return (
    <>
      <section className="welcome-heading">
        <div><span className="eyebrow"><i /> {institution.nombre.toUpperCase()}{institution.codigo_amie ? ` · AMIE ${institution.codigo_amie}` : ''}</span>
          <h1>Panel de control</h1><p>Vista general de la gestión académica institucional.</p></div>
      </section>
      <section className="dashboard-columns">
        <div className="content-panel operations-panel">
          <div className="panel-heading"><div><h2>Accesos principales</h2><p>Módulos disponibles para tu cuenta</p></div></div>
          <div className="operation-grid">
            {operations.map(item => {
              const ItemIcon = item.icon
              return <button className="operation-card" key={item.key} onClick={() => onNavigate(item.key)}>
                <div className="operation-icon blue"><ItemIcon size={19} /></div>
                <div><strong>{item.label}</strong><span>{item.description}</span></div>
                <ChevronRight size={17} />
              </button>
            })}
          </div>
          {operations.length === 0 && <p>Tu cuenta tiene acceso al panel de control.</p>}
        </div>
        <div className="content-panel status-panel">
          <div className="panel-heading"><div><h2>Estado del proyecto</h2><p>Gestión Docente</p></div><span className="status-pill">Pruebas finales</span></div>
          <div className="status-line"><div><span>Módulos académicos y documentales</span><strong>Implementados</strong></div></div>
          <div className="status-line"><div><span>Validación institucional</span><strong>Pendiente</strong></div></div>
        </div>
      </section>
    </>
  )
}
