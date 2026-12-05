import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  Activity, Bell, BookOpen, BookOpenCheck, CalendarDays, ChevronDown, ChevronRight,
  ClipboardCheck, FileBadge, FileSpreadsheet, FileText, GraduationCap,
  LayoutDashboard, LockKeyhole, LogOut, Menu, Moon, PanelLeft, Search,
  Settings, ShieldCheck, Sun, Users, X, ArrowUpRight,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { ConfiguracionPage } from './ConfiguracionPage'
import { DocentesPage } from './DocentesPage'
import { DistributivoPage } from './DistributivoPage'
import { StudentsPage } from './StudentsPage'
import { AccountManagementPage } from './AccountManagementPage'
import { supabase } from '../lib/supabase'

const MatriculasPage = lazy(() => import('./MatriculasPage'))
const CalificacionesPage = lazy(() => import('./CalificacionesPage'))

type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>
type ModuleKey = 'inicio' | 'docentes' | 'distributivo' | 'cuentas' | 'estudiantes' | 'matriculas' | 'calificaciones' | 'asistencia' | 'acompanamiento' | 'boletines' | 'certificados' | 'importar' | 'documentos' | 'configuracion'

type NavItem = { key: ModuleKey; label: string; icon: IconType; group: string; description: string }
type InstitutionSummary = { nombre: string; codigo_amie: string }

const defaultInstitution: InstitutionSummary = {
  nombre: 'Unidad Educativa Emiliano Hinostroza',
  codigo_amie: '01H01289',
}

const navigation: NavItem[] = [
  { key: 'inicio', label: 'Panel principal', icon: LayoutDashboard, group: 'Principal', description: 'Resumen general de la actividad académica.' },
  { key: 'estudiantes', label: 'Estudiantes', icon: Users, group: 'UEEH · Gestión académica', description: 'Consulta y administra la nómina institucional.' },
  { key: 'matriculas', label: 'Matrículas', icon: GraduationCap, group: 'UEEH · Gestión académica', description: 'Organiza estudiantes por período, curso y paralelo.' },
  { key: 'distributivo', label: 'Distributivo docente', icon: BookOpenCheck, group: 'UEEH · Gestión académica', description: 'Organiza las materias y los grupos de cada docente.' },
  { key: 'calificaciones', label: 'Calificaciones', icon: BookOpen, group: 'UEEH · Gestión académica', description: 'Consulta los cuadernos de cada curso y materia.' },
  { key: 'asistencia', label: 'Asistencia', icon: CalendarDays, group: 'UEEH · Gestión académica', description: 'Controla la asistencia diaria y los consolidados.' },
  { key: 'acompanamiento', label: 'Acompañamiento', icon: Activity, group: 'UEEH · Gestión académica', description: 'Da seguimiento al desarrollo integral del estudiante.' },
  { key: 'boletines', label: 'Boletines PDF', icon: FileText, group: 'CERTI_UEEH · Documentos', description: 'Prepara boletines trimestrales y anuales.' },
  { key: 'certificados', label: 'Certificados', icon: FileBadge, group: 'CERTI_UEEH · Documentos', description: 'Genera certificados según el nivel educativo.' },
  { key: 'importar', label: 'Importar Excel', icon: FileSpreadsheet, group: 'CERTI_UEEH · Documentos', description: 'Carga archivos con validación previa y trazabilidad.' },
  { key: 'documentos', label: 'Historial documental', icon: ClipboardCheck, group: 'CERTI_UEEH · Documentos', description: 'Consulta el historial de documentos generados.' },
  { key: 'docentes', label: 'Docentes', icon: Users, group: 'Administración', description: 'Administra el directorio institucional y los perfiles docentes.' },
  { key: 'cuentas', label: 'Administración de cuentas', icon: ShieldCheck, group: 'Administración', description: 'Restablece contraseñas, actualiza correos y controla el acceso docente.' },
  { key: 'configuracion', label: 'Configuración', icon: Settings, group: 'Administración', description: 'Configura los datos y parámetros institucionales.' },
]

export function AppShell({ user, roles, onSignOut }: { user: User; roles: string[]; onSignOut: () => Promise<void> }) {
  const [activeKey, setActiveKey] = useState<ModuleKey>('inicio')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)
  const [search, setSearch] = useState('')
  const [theme, setTheme] = useState<'light' | 'dark'>('light')
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({
    'UEEH · Gestión académica': true,
    'CERTI_UEEH · Documentos': true,
    Administración: true,
  })
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const [signOutError, setSignOutError] = useState('')
  const [institutionSummary, setInstitutionSummary] = useState<InstitutionSummary>(defaultInstitution)
  const [periodLabel, setPeriodLabel] = useState('Por configurar')
  const [periodRefresh, setPeriodRefresh] = useState(0)

  const isAdmin = roles.includes('admin_general') || roles.includes('admin_institucional')
  const isTeacher = roles.includes('docente')
  const canViewGrades = isAdmin || isTeacher
  const canViewAllGroups = isAdmin || roles.includes('personal') || roles.includes('consulta')
  const roleLabel = roles.includes('admin_general')
    ? 'Administrador general'
    : roles.includes('admin_institucional')
      ? 'Administrador institucional'
      : 'Docente'
  const userInitial = (user.email?.[0] ?? 'U').toUpperCase()

  const visibleNavigation = useMemo(() => navigation.flatMap(item => {
    if (item.key === 'distributivo' && !isAdmin) {
      return isTeacher ? [{ ...item, label: 'Mis asignaciones' }] : []
    }
    if (['configuracion', 'docentes', 'cuentas'].includes(item.key) && !isAdmin) return []
    if (item.key === 'calificaciones' && !canViewGrades) return []
    return [item]
  }), [isAdmin, isTeacher, canViewGrades])
  const activeItem = visibleNavigation.find(item => item.key === activeKey) ?? visibleNavigation[0]
  const ActiveIcon = activeItem.icon

  const grouped = useMemo(() => {
    const groups = new Map<string, NavItem[]>()
    visibleNavigation.filter(item => item.key !== 'inicio').forEach(item => {
      groups.set(item.group, [...(groups.get(item.group) ?? []), item])
    })
    return [...groups.entries()]
  }, [visibleNavigation])

  const filtered = visibleNavigation.filter(item =>
    item.label.toLowerCase().includes(search.trim().toLowerCase()),
  )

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
    if (!supabase) return
    let active = true
    void supabase.from('periodos_lectivos').select('anio_inicio,anio_fin').eq('estado', 'activo')
      .order('anio_inicio', { ascending: false }).order('anio_fin', { ascending: false }).limit(1).maybeSingle()
      .then(({ data, error }) => {
        if (active && !error) setPeriodLabel(data ? data.anio_inicio + '–' + data.anio_fin : 'Por configurar')
      })
    return () => { active = false }
  }, [periodRefresh])

  async function handleSignOut() {
    setSigningOut(true)
    setSignOutError('')
    try {
      await onSignOut()
    } catch (cause) {
      setSignOutError(cause instanceof Error ? cause.message : 'No se pudo cerrar la sesión.')
      setSigningOut(false)
    }
  }

  function goTo(key: ModuleKey) {
    setActiveKey(key)
    setSidebarOpen(false)
    setSearch('')
    setNotificationsOpen(false)
  }

  function toggleGroup(group: string) {
    setExpandedGroups(current => ({ ...current, [group]: !(current[group] ?? true) }))
  }

  function selectSearchResult(key: ModuleKey) {
    goTo(key)
  }

  return (
    <div className={'app-shell' + (sidebarCollapsed ? ' sidebar-collapsed' : '')} data-theme={theme}>
      <button
        className={sidebarOpen ? 'mobile-backdrop visible' : 'mobile-backdrop'}
        aria-label="Cerrar menú"
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'} aria-label="Navegación principal">
        <div className="brand">
          <img className="brand-crest sidebar-crest" src={import.meta.env.BASE_URL + 'assets/ueeh-logo.webp'} alt="Escudo UEEH" />
          <div className="brand-copy">
            <strong>Gestión Docente</strong>
            <span>PLATAFORMA ACADÉMICA</span>
          </div>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú"><X size={18} /></button>
        </div>

        <div className="institution-switcher" title={institutionSummary.nombre}>
          <div className="institution-avatar">UE</div>
          <div className="institution-copy">
            <strong>{institutionSummary.nombre}</strong>
            <span>{institutionSummary.codigo_amie ? 'AMIE ' + institutionSummary.codigo_amie : 'Información institucional'}</span>
          </div>
          <ChevronDown size={15} />
        </div>

        <nav className="sidebar-nav" aria-label="Secciones de la plataforma">
          <div className="nav-group nav-group-principal">
            <span className="nav-group-label">Principal</span>
            <button
              className={activeKey === 'inicio' ? 'nav-link active' : 'nav-link'}
              onClick={() => goTo('inicio')}
              title="Panel principal"
            >
              <LayoutDashboard size={18} />
              <span>Panel principal</span>
              {activeKey === 'inicio' && <i aria-hidden="true" />}
            </button>
          </div>

          {grouped.map(([group, items]) => {
            const expanded = expandedGroups[group] ?? true
            return (
              <div className="nav-group" key={group}>
                <button
                  type="button"
                  className="nav-group-toggle"
                  onClick={() => toggleGroup(group)}
                  aria-expanded={expanded}
                >
                  <span>{group}</span>
                  <ChevronDown size={14} className={expanded ? 'group-chevron expanded' : 'group-chevron'} />
                </button>
                <div className={expanded ? 'nav-group-items expanded' : 'nav-group-items'}>
                  {items.map(item => {
                    const ItemIcon = item.icon
                    return (
                      <button
                        key={item.key}
                        className={activeKey === item.key ? 'nav-link active' : 'nav-link'}
                        onClick={() => goTo(item.key)}
                        title={item.label}
                        aria-current={activeKey === item.key ? 'page' : undefined}
                      >
                        <ItemIcon size={18} />
                        <span>{item.label}</span>
                        {activeKey === item.key && <i aria-hidden="true" />}
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-status-card">
            <div className="sidebar-status-top"><span>Entorno institucional</span><span className="status-dot" /></div>
            <strong>Acceso protegido</strong>
            <span className="sidebar-status-caption">{isAdmin ? 'Administración institucional' : 'Espacio docente autorizado'}</span>
          </div>
          <img className="ministry-logo sidebar-ministry-logo" src={import.meta.env.BASE_URL + 'assets/ministerio-logo.png'} alt="Ministerio de Educación, Deporte y Cultura" />
          <div className="user-card">
            <div className="user-avatar">{userInitial}</div>
            <div className="user-copy"><strong>{user.email ?? 'Usuario'}</strong><span>{roleLabel}</span></div>
            <button className="logout-icon" onClick={handleSignOut} disabled={signingOut} title="Cerrar sesión" aria-label="Cerrar sesión">
              <LogOut size={16} />
            </button>
          </div>
          {signOutError && <p className="sidebar-error">{signOutError}</p>}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="sidebar-toggle" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? 'Expandir menú' : 'Contraer menú'} title={sidebarCollapsed ? 'Expandir menú' : 'Contraer menú'}>
              <PanelLeft size={18} />
            </button>
            <button className="mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Abrir menú"><Menu size={20} /></button>
            <nav className="breadcrumbs" aria-label="Ruta de navegación">
              <span>U.E.E.H.</span><ChevronRight size={14} /><strong>{activeItem.label}</strong>
            </nav>
          </div>

          <div className="topbar-actions">
            <div className="global-search-wrap">
              <label className="top-search">
                <Search size={17} />
                <input
                  aria-label="Buscar módulo"
                  placeholder="Buscar un módulo…"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  onKeyDown={event => {
                    if (event.key === 'Enter' && filtered[0]) selectSearchResult(filtered[0].key)
                    if (event.key === 'Escape') setSearch('')
                  }}
                />
                <kbd>Ctrl K</kbd>
              </label>
              {search.trim() && (
                <div className="search-results" role="listbox">
                  {filtered.length ? filtered.slice(0, 6).map(item => (
                    <button key={item.key} role="option" aria-selected="false" onClick={() => selectSearchResult(item.key)}>
                      <span>{item.label}</span><ChevronRight size={14} />
                    </button>
                  )) : <p>No se encontraron módulos.</p>}
                </div>
              )}
            </div>

            <div className="period-pill">
              <CalendarDays size={16} />
              <span>Período lectivo</span>
              <strong>{periodLabel}</strong>
            </div>

            <div className="notification-wrap">
              <button className="top-icon-button" aria-label="Avisos institucionales" title="Avisos institucionales" onClick={() => setNotificationsOpen(value => !value)}>
                <Bell size={18} />
              </button>
              {notificationsOpen && (
                <div className="notification-popover">
                  <div className="notification-heading"><strong>Avisos institucionales</strong><span>Información</span></div>
                  <div className="notification-empty"><Bell size={19} /><p>Los avisos académicos aparecerán aquí cuando se habilite el módulo de notificaciones.</p></div>
                </div>
              )}
            </div>

            <button
              className="theme-toggle"
              onClick={() => setTheme(value => value === 'light' ? 'dark' : 'light')}
              aria-label={theme === 'light' ? 'Activar tema oscuro' : 'Activar tema claro'}
              title={theme === 'light' ? 'Activar tema oscuro' : 'Activar tema claro'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>

            <div className="top-profile">
              <div className="top-user-avatar">{userInitial}</div>
              <div className="top-user-copy"><strong>{user.email ?? 'Usuario'}</strong><span>{roleLabel}</span></div>
            </div>
          </div>
        </header>

        <div className="page-content">
          {activeKey === 'inicio' ? (
            <Dashboard onNavigate={goTo} institution={institutionSummary} isAdmin={isAdmin} canViewGrades={canViewGrades} />
          ) : activeKey === 'docentes' ? (
            <DocentesPage />
          ) : activeKey === 'estudiantes' ? (
            <StudentsPage canManage={isAdmin} onConfigurePeriod={() => goTo('distributivo')} />
          ) : activeKey === 'matriculas' ? (
            <Suspense fallback={<p role="status">Abriendo Matrículas…</p>}>
              <MatriculasPage canManage={isAdmin} viewAll={canViewAllGroups} onConfigurePeriod={() => goTo('distributivo')} />
            </Suspense>
          ) : activeKey === 'calificaciones' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Calificaciones…</p>}>
              <CalificacionesPage canManage={isAdmin} onOpenAssignments={() => goTo('distributivo')} />
            </Suspense>
          ) : activeKey === 'distributivo' && (isAdmin || isTeacher) ? (
            <DistributivoPage canManage={isAdmin} onPeriodChanged={() => setPeriodRefresh(value => value + 1)} />
          ) : activeKey === 'cuentas' ? (
            <AccountManagementPage />
          ) : activeKey === 'configuracion' ? (
            <ConfiguracionPage onInstitutionUpdated={setInstitutionSummary} />
          ) : (
            <section className="module-page">
              <div className="page-heading">
                <div><span className="eyebrow">{activeItem.group.toUpperCase()}</span><h1>{activeItem.label}</h1><p>{activeItem.description}</p></div>
                <span className="module-state">En preparación</span>
              </div>
              <div className="module-empty">
                <div className="module-empty-icon"><ActiveIcon size={27} /></div>
                <span className="eyebrow">MÓDULO PLANIFICADO</span>
                <h2>{activeItem.label}</h2>
                <p>Este módulo se implementará después de validar su flujo original, las reglas académicas y los permisos de acceso. No se mostrarán registros de demostración como si fueran datos reales.</p>
                <div className="module-check"><ShieldCheck size={16} /> Integración prevista en la plataforma unificada</div>
              </div>
            </section>
          )}
          <footer className="app-footer"><span>Gestión Docente <b>·</b> UEEH + CERTI_UEEH</span><span>Versión inicial 0.1.0</span></footer>
        </div>
      </main>
    </div>
  )
}

function Dashboard({ onNavigate, institution, isAdmin, canViewGrades }: {
  onNavigate: (key: ModuleKey) => void; institution: InstitutionSummary; isAdmin: boolean; canViewGrades: boolean
}) {
  const indicators = [
    { label: 'Docentes registrados', icon: Users, detail: 'Directorio institucional', tone: 'primary' },
    { label: 'Estudiantes registrados', icon: GraduationCap, detail: 'Padrón institucional', tone: 'secondary' },
    { label: 'Matrículas activas', icon: BookOpen, detail: 'Período lectivo', tone: 'accent' },
    { label: 'Documentos generados', icon: FileBadge, detail: 'Boletines y certificados', tone: 'heritage' },
  ]

  const operations = isAdmin
    ? [
        { key: 'docentes' as ModuleKey, title: 'Gestión de docentes', description: 'Directorio, perfiles y vinculación institucional.', icon: Users, tone: 'primary' },
        { key: 'cuentas' as ModuleKey, title: 'Seguridad de cuentas', description: 'Recuperación, suspensión y auditoría de accesos.', icon: ShieldCheck, tone: 'secondary' },
        { key: 'estudiantes' as ModuleKey, title: 'Gestión de estudiantes', description: 'Nómina, matrículas y datos académicos.', icon: GraduationCap, tone: 'accent' },
        { key: 'asistencia' as ModuleKey, title: 'Control de asistencia', description: 'Registro diario y resumen institucional.', icon: CalendarDays, tone: 'heritage' },
      ]
    : [
        ...(canViewGrades ? [{ key: 'calificaciones' as ModuleKey, title: 'Calificaciones', description: 'Consulta los cuadernos de tus materias.', icon: BookOpen, tone: 'primary' }] : []),
        { key: 'asistencia' as ModuleKey, title: 'Control de asistencia', description: 'Registro y consulta de asistencia.', icon: CalendarDays, tone: 'secondary' },
        { key: 'boletines' as ModuleKey, title: 'Boletines PDF', description: 'Documentación del período académico.', icon: FileText, tone: 'accent' },
        { key: 'certificados' as ModuleKey, title: 'Certificados', description: 'Documentos institucionales.', icon: FileBadge, tone: 'heritage' },
      ]

  const platformStatus = [
    { label: 'Autenticación institucional', detail: 'Inicio de sesión y recuperación', status: 'Validada', tone: 'success' },
    { label: 'Administración de cuentas', detail: 'Contraseña temporal, suspensión y auditoría', status: 'Validada', tone: 'success' },
    { label: 'Directorio docente', detail: 'Perfiles y cuentas vinculadas', status: 'Disponible', tone: 'info' },
    { label: 'Módulos académicos', detail: 'UEEH y CERTI_UEEH', status: 'En implementación', tone: 'warning' },
  ]

  const roadmap = [
    { number: '01', title: 'Fundación web y autenticación', detail: 'React, navegación, acceso seguro y conexión Supabase.', status: 'Validada', done: true },
    { number: '02', title: 'Administración y seguridad de cuentas', detail: 'Recuperación, cambio obligatorio, suspensión y reactivación.', status: 'Validada', done: true },
    { number: '03', title: 'Módulos académicos UEEH', detail: 'Estudiantes, matrículas, calificaciones y asistencia.', status: 'Siguiente etapa', done: false },
    { number: '04', title: 'CERTI_UEEH y documentos', detail: 'Importación Excel, boletines PDF y certificados.', status: 'Planificado', done: false },
  ]

  return (
    <div className="dashboard-page">
      <section className="hero-banner">
        <div className="hero-copy">
          <div className="hero-kicker"><ShieldCheck size={15} /><span>{institution.nombre}{institution.codigo_amie ? ' · AMIE ' + institution.codigo_amie : ''}</span></div>
          <h1>Gestión académica y docente centralizada</h1>
          <p>Un entorno institucional unificado para organizar la gestión docente, la actividad académica y la documentación de la Unidad Educativa Emiliano Hinostroza.</p>
          <div className="hero-actions">
            {isAdmin ? (
              <>
                <button className="hero-button hero-button-accent" onClick={() => onNavigate('docentes')}><Users size={16} /> Gestionar docentes</button>
                <button className="hero-button hero-button-glass" onClick={() => onNavigate('cuentas')}><ShieldCheck size={16} /> Seguridad de cuentas</button>
              </>
            ) : (
              <>
                {canViewGrades && <button className="hero-button hero-button-accent" onClick={() => onNavigate('calificaciones')}><BookOpen size={16} /> Consultar calificaciones</button>}
                <button className="hero-button hero-button-glass" onClick={() => onNavigate('asistencia')}><CalendarDays size={16} /> Control de asistencia</button>
              </>
            )}
          </div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hero-orbit hero-orbit-one" />
          <div className="hero-orbit hero-orbit-two" />
          <div className="hero-crest-frame"><img src={import.meta.env.BASE_URL + 'assets/ueeh-logo.webp'} alt="" /></div>
          <div className="hero-float-card"><LockKeyhole size={16} /><span>Acceso institucional protegido</span></div>
        </div>
      </section>

      <section className="kpi-grid" aria-label="Indicadores institucionales">
        {indicators.map(item => {
          const ItemIcon = item.icon
          return (
            <article className="kpi-card" key={item.label}>
              <div className="kpi-card-heading"><span>{item.label}</span><div className={'kpi-icon ' + item.tone}><ItemIcon size={19} /></div></div>
              <strong className="kpi-value">—</strong>
              <div className="kpi-card-footer"><span>{item.detail}</span><span className="kpi-placeholder">Por integrar</span></div>
            </article>
          )
        })}
      </section>

      <section className="dashboard-grid">
        <div className="dashboard-panel shortcuts-panel">
          <div className="dashboard-panel-heading">
            <div><h2>Accesos principales</h2><p>Atajos a las secciones de uso frecuente</p></div>
            <span className="panel-caption">{operations.length} accesos</span>
          </div>
          <div className="shortcut-grid">
            {operations.map(item => {
              const ItemIcon = item.icon
              return (
                <button className="shortcut-card" key={item.key} onClick={() => onNavigate(item.key)}>
                  <div className={'shortcut-icon ' + item.tone}><ItemIcon size={19} /></div>
                  <div className="shortcut-copy"><strong>{item.title}</strong><span>{item.description}</span></div>
                  <ArrowUpRight size={17} className="shortcut-arrow" />
                </button>
              )
            })}
          </div>
        </div>

        <div className="dashboard-panel platform-panel">
          <div className="dashboard-panel-heading">
            <div><h2>Estado de la plataforma</h2><p>Componentes verificados del proyecto</p></div>
            <span className="live-indicator"><i /> Estado del proyecto</span>
          </div>
          <div className="platform-status-list">
            {platformStatus.map(item => (
              <div className="platform-status-row" key={item.label}>
                <div className="platform-status-icon"><ShieldCheck size={17} /></div>
                <div className="platform-status-copy"><strong>{item.label}</strong><span>{item.detail}</span></div>
                <span className={'status-badge ' + item.tone}>{item.status}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="dashboard-panel roadmap-panel">
        <div className="dashboard-panel-heading">
          <div><h2>Ruta de implementación</h2><p>Etapas de evolución de Gestión Docente</p></div>
          <span className="panel-caption">Plan del proyecto</span>
        </div>
        <div className="roadmap-list">
          {roadmap.map(item => (
            <div className="roadmap-row" key={item.number}>
              <span className={item.done ? 'roadmap-number done' : 'roadmap-number'}>{item.number}</span>
              <div className="roadmap-copy"><strong>{item.title}</strong><span>{item.detail}</span></div>
              <span className={item.done ? 'roadmap-badge done' : 'roadmap-badge'}>{item.status}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
