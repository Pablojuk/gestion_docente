import { lazy, Suspense, useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  Bell, BookOpen, BookOpenCheck, CalendarDays, ChevronRight,
  ClipboardCheck, FileBadge, FileSpreadsheet, FileText, GraduationCap,
  LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck, Users, X,
} from 'lucide-react'
import type { User } from '@supabase/supabase-js'
import { ConfiguracionPage } from './ConfiguracionPage'
import { DocentesPage } from './DocentesPage'
import { supabase } from '../lib/supabase'

const CertificadosPage = lazy(() => import('./CertificadosPage'))
const DetalleNotasPage = lazy(() => import('./DetalleNotasPage'))
const BoletinesPage = lazy(() => import('./BoletinesPage'))
const AsistenciaPage = lazy(() => import('./AsistenciaPage'))
const CalificacionesPage = lazy(() => import('./CalificacionesPage'))
const StudentsPage = lazy(() => import('./StudentsPage').then(module => ({ default: module.StudentsPage })))
const MatriculasPage = lazy(() => import('./MatriculasPage'))
const DistributivoPage = lazy(() => import('./DistributivoPage').then(module => ({ default: module.DistributivoPage })))

type IconType = ComponentType<{ size?: number; strokeWidth?: number; className?: string }>
type ModuleKey = 'inicio' | 'docentes' | 'estudiantes' | 'matriculas' | 'distributivo' | 'calificaciones' | 'asistencia' | 'boletines' | 'certificados' | 'detalle-notas' | 'importar' | 'documentos' | 'configuracion'

type NavItem = { key: ModuleKey; label: string; icon: IconType; group: string; description: string }
type InstitutionSummary = { nombre: string; codigo_amie: string }
const defaultInstitution: InstitutionSummary = { nombre: 'Unidad Educativa Emiliano Hinostroza', codigo_amie: '01H01289' }

const navigation: NavItem[] = [
  { key: 'inicio', label: 'Panel de control', icon: LayoutDashboard, group: 'General', description: 'Resumen general de la actividad académica.' },
  { key: 'estudiantes', label: 'Estudiantes', icon: Users, group: 'UEEH · Gestión académica', description: 'Consulta y administra la nómina institucional.' },
  { key: 'matriculas', label: 'Matrículas', icon: GraduationCap, group: 'UEEH · Gestión académica', description: 'Organiza estudiantes por período, curso y paralelo.' },
  { key: 'distributivo', label: 'Distributivo docente', icon: BookOpenCheck, group: 'UEEH · Gestión académica', description: 'Organiza las materias y los grupos de cada docente.' },
  { key: 'calificaciones', label: 'Calificaciones', icon: BookOpen, group: 'UEEH · Gestión académica', description: 'Consulta la nómina de cada materia asignada.' },
  { key: 'asistencia', label: 'Asistencia', icon: CalendarDays, group: 'UEEH · Gestión académica', description: 'Controla la asistencia diaria y los consolidados.' },
  { key: 'boletines', label: 'Boletines PDF', icon: FileText, group: 'Certificados', description: 'Prepara boletines trimestrales y anuales.' },
  { key: 'certificados', label: 'Certificados', icon: FileBadge, group: 'Certificados', description: 'Genera certificados según el nivel educativo.' },
  { key: 'detalle-notas', label: 'Detalle de notas', icon: FileText, group: 'Certificados', description: 'Comparte las notas del trimestre por estudiante.' },
  { key: 'importar', label: 'Importar Excel', icon: FileSpreadsheet, group: 'Certificados', description: 'Carga archivos con validación previa y trazabilidad.' },
  { key: 'documentos', label: 'Historial documental', icon: ClipboardCheck, group: 'Certificados', description: 'Consulta el historial de documentos generados.' },
  { key: 'docentes', label: 'Docentes', icon: Users, group: 'Administración', description: 'Administra el directorio institucional y los perfiles docentes.' },
  { key: 'configuracion', label: 'Configuración', icon: Settings, group: 'Administración', description: 'Configura los datos y parámetros institucionales.' },
]

export function AppShell({ user, roles, onSignOut }: { user: User; roles: string[]; onSignOut: () => Promise<void> }) {
  const [activeKey, setActiveKey] = useState<ModuleKey>('inicio')
  const [sidebarOpen, setSidebarOpen] = useState(false)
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
  const canViewAcademicLists = canViewAllGroups || isTeacher
  const visibleNavigation = useMemo(() => navigation.flatMap(item => {
    if ((item.key === 'calificaciones' || item.key === 'asistencia' || item.key === 'boletines' || item.key === 'detalle-notas') && !canViewGrades) return []
    if ((item.key === 'estudiantes' || item.key === 'matriculas') && !canViewAcademicLists) return []
    if (item.key === 'distributivo' && !isAdmin) return isTeacher ? [{ ...item, label: 'Mis asignaciones' }] : []
    if ((item.key === 'configuracion' || item.key === 'docentes' || item.key === 'certificados') && !isAdmin) return []
    return [item]
  }), [isAdmin, isTeacher, canViewGrades, canViewAcademicLists])
  const activeItem = visibleNavigation.find(item => item.key === activeKey) ?? visibleNavigation[0]
  const ActiveIcon = activeItem.icon
  const grouped = useMemo(() => {
    const groups = new Map<string, NavItem[]>()
    visibleNavigation.filter(item => item.key !== 'inicio').forEach(item => {
      groups.set(item.group, [...(groups.get(item.group) ?? []), item])
    })
    return [...groups.entries()]
  }, [visibleNavigation])
  const filtered = visibleNavigation.filter(item => item.label.toLowerCase().includes(search.toLowerCase()))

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

  function goTo(key: ModuleKey) {
    if (unsavedGrades && key !== activeKey && !window.confirm('Hay valoraciones sin guardar. ¿Quieres salir del cuaderno?')) return
    setActiveKey(key)
    setSidebarOpen(false)
  }

  return (
    <div className="app-shell">
      <button className={sidebarOpen ? 'mobile-backdrop visible' : 'mobile-backdrop'} aria-label="Cerrar menú" onClick={() => setSidebarOpen(false)} />
      <aside className={sidebarOpen ? 'sidebar open' : 'sidebar'}>
        <div className="brand">
          <img className="brand-crest sidebar-crest" src={`${import.meta.env.BASE_URL}assets/ueeh-logo.webp`} alt="Escudo UEEH" />
          <div><strong>{sidebarInstitutionName}</strong><span>PLATAFORMA ACADÉMICA</span></div>
          <button className="sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Cerrar menú"><X size={18} /></button>
        </div>

        <nav className="sidebar-nav" aria-label="Navegación principal">
          <button data-module="inicio" className={activeKey === 'inicio' ? 'nav-link active' : 'nav-link'}
            aria-current={activeKey === 'inicio' ? 'page' : undefined} onClick={() => goTo('inicio')}>
            <LayoutDashboard size={17} /><span>Panel de control</span>
          </button>
          {grouped.map(([group, items]) => (
            <div className="nav-group" key={group}>
              <h2>{group}</h2>
              {items.map(item => {
                const ItemIcon = item.icon
                return <button key={item.key} data-module={item.key}
                  className={activeKey === item.key ? 'nav-link active' : 'nav-link'}
                  aria-current={activeKey === item.key ? 'page' : undefined} onClick={() => goTo(item.key)}>
                  <ItemIcon size={17} /><span>{item.label}</span>{activeKey === item.key && <i />}
                </button>
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="secure-label"><ShieldCheck size={16} /><span>{isAdmin ? "Administración institucional" : "Acceso docente"}</span></div><img className="ministry-logo sidebar-ministry-logo" src={`${import.meta.env.BASE_URL}assets/ministerio-logo.png`} alt="Ministerio de Educación, Deporte y Cultura" />
          <div className="user-card">
            <div className="user-avatar">{(user.email?.[0] ?? 'U').toUpperCase()}</div>
            <div className="user-copy"><strong>{user.email ?? 'Usuario'}</strong><span>Cuenta autenticada</span></div>
            <button className="logout-icon" onClick={handleSignOut} disabled={signingOut} title="Cerrar sesión" aria-label="Cerrar sesión"><LogOut size={16} /></button>
          </div>
          {signOutError && <p className="sidebar-error">{signOutError}</p>}
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Abrir menú"><Menu size={20} /></button>
            <div className="breadcrumbs"><span>Plataforma</span><ChevronRight size={14} /><strong>{activeItem.label}</strong></div>
          </div>
          <div className="topbar-actions">
            <label className="top-search"><Search size={16} /><input aria-label="Buscar módulo" placeholder="Buscar módulo…" value={search} onChange={event => setSearch(event.target.value)} /></label>
            {search && <div className="search-results">{filtered.slice(0, 5).map(item => <button key={item.key} onClick={() => { goTo(item.key); setSearch('') }}>{item.label}<ChevronRight size={14} /></button>)}</div>}
            <button className="top-icon-button" aria-label="Notificaciones"><Bell size={18} /><i /></button>
            <div className="top-user-avatar">{(user.email?.[0] ?? 'U').toUpperCase()}</div>
          </div>
        </header>

        <div className="page-content">
          {activeKey === 'inicio' ? (
            <Dashboard onNavigate={goTo} institution={institutionSummary} />
          ) : activeKey === 'docentes' ? (
            <DocentesPage />
          ) : activeKey === 'configuracion' ? (
            <ConfiguracionPage onInstitutionUpdated={setInstitutionSummary} />
          ) : activeKey === 'calificaciones' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Calificaciones…</p>}>
              <CalificacionesPage canManage={isAdmin} draftDirty={unsavedGrades} onDraftChange={setUnsavedGrades} />
            </Suspense>
          ) : activeKey === 'boletines' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Boletines…</p>}>
              <BoletinesPage canManage={isAdmin} institucion={institutionSummary} />
            </Suspense>
          ) : activeKey === 'detalle-notas' && canViewGrades ? (
            <Suspense fallback={<p role="status">Abriendo Detalle de notas…</p>}>
              <DetalleNotasPage canManage={isAdmin} institucion={institutionSummary} />
            </Suspense>
          ) : activeKey === 'certificados' && isAdmin ? (
            <Suspense fallback={<p role="status">Abriendo Certificados…</p>}>
              <CertificadosPage institucion={institutionSummary} />
            </Suspense>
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

function Dashboard({ onNavigate, institution }: { onNavigate: (key: ModuleKey) => void; institution: InstitutionSummary }) {
  const indicators = [
    { label: 'Estudiantes registrados', icon: Users, detail: 'Padrón institucional' },
    { label: 'Matrículas activas', icon: GraduationCap, detail: 'Período lectivo' },
    { label: 'Registros de calificaciones', icon: BookOpen, detail: 'Tres trimestres' },
    { label: 'Documentos generados', icon: FileBadge, detail: 'Boletines y certificados' },
  ]
  const operations = [
    { key: 'estudiantes' as ModuleKey, title: 'Gestión de estudiantes', description: 'Nómina, matrículas y datos académicos.', icon: Users, tone: 'blue' },
    { key: 'asistencia' as ModuleKey, title: 'Control de asistencia', description: 'Registro diario y resumen trimestral.', icon: CalendarDays, tone: 'violet' },
    { key: 'boletines' as ModuleKey, title: 'Boletines y certificados', description: 'Consolidación y documentos PDF.', icon: FileBadge, tone: 'amber' },
    { key: 'importar' as ModuleKey, title: 'Importación de Excel', description: 'Carga, validación y reporte de errores.', icon: FileSpreadsheet, tone: 'green' },
  ]

  return (
    <>
      <section className="welcome-heading">
        <div><span className="eyebrow"><i /> {institution.nombre.toUpperCase()}{institution.codigo_amie ? ` · AMIE ${institution.codigo_amie}` : ''}</span><h1>Panel de control</h1><p>Vista general de la gestión académica institucional.</p></div>
        <div className="period-chip"><CalendarDays size={16} /><span>Período lectivo</span><strong>Por configurar</strong></div>
      </section>

      <div className="setup-banner">
        <div className="banner-mark"><ShieldCheck size={19} /></div>
        <div><strong>Plataforma conectada al inicio de sesión</strong><span>El acceso está protegido. El modelo de datos institucional y los módulos operativos se habilitarán por etapas.</span></div>
      </div>

      <section className="section-block">
        <div className="section-title"><div><h2>Indicadores institucionales</h2><p>Los valores aparecerán cuando se configure la base académica.</p></div><span className="data-status">Sin datos cargados</span></div>
        <div className="stats-grid">
          {indicators.map(item => {
            const ItemIcon = item.icon
            return <article className="stat-card" key={item.label}><div className="stat-card-top"><span>{item.label}</span><div><ItemIcon size={18} /></div></div><strong>—</strong><small>{item.detail}</small></article>
          })}
        </div>
      </section>

      <section className="dashboard-columns">
        <div className="content-panel operations-panel">
          <div className="panel-heading"><div><h2>Accesos principales</h2><p>Procesos de uso frecuente</p></div><span>4 módulos</span></div>
          <div className="operation-grid">
            {operations.map(item => {
              const ItemIcon = item.icon
              return <button className="operation-card" key={item.key} onClick={() => onNavigate(item.key)}>
                <div className={`operation-icon ${item.tone}`}><ItemIcon size={19} /></div>
                <div><strong>{item.title}</strong><span>{item.description}</span></div>
                <ChevronRight size={17} />
              </button>
            })}
          </div>
        </div>

        <div className="content-panel status-panel">
          <div className="panel-heading"><div><h2>Estado del proyecto</h2><p>Preparación de la plataforma</p></div><span className="status-pill">Inicial</span></div>
          <div className="status-line"><div><span>Interfaz web</span><strong>Base creada</strong></div><div className="status-track"><i style={{ width: '100%' }} /></div></div>
          <div className="status-line"><div><span>Autenticación</span><strong>Integración preparada</strong></div><div className="status-track"><i style={{ width: '65%' }} /></div></div>
          <div className="status-line"><div><span>Modelo PostgreSQL y RLS</span><strong>Esquema creado · RLS activo</strong></div><div className="status-track"><i style={{ width: '100%' }} /></div></div>
          <div className="status-line"><div><span>Módulos académicos</span><strong>Por implementar</strong></div><div className="status-track"><i style={{ width: '0%' }} /></div></div>
        </div>
      </section>

      <section className="content-panel roadmap-panel">
        <div className="panel-heading"><div><h2>Ruta de implementación</h2><p>Secuencia de trabajo propuesta</p></div><span>Plan de trabajo</span></div>
        <div className="roadmap-list">
          <div className="roadmap-row"><span className="roadmap-number done">01</span><div><strong>Fundación web y autenticación</strong><span>React, navegación, acceso seguro y conexión Supabase.</span></div><span className="roadmap-badge done">En curso</span></div>
          <div className="roadmap-row"><span className="roadmap-number">02</span><div><strong>Configuración institucional y validación de roles</strong><span>Parámetros institucionales, escala de evaluación y permisos RLS.</span></div><span className="roadmap-badge done">En curso</span></div>
          <div className="roadmap-row"><span className="roadmap-number">03</span><div><strong>Calificaciones y asistencia</strong><span>Reglas originales UEEH, validaciones y reportes.</span></div><span className="roadmap-badge">Pendiente</span></div>
          <div className="roadmap-row"><span className="roadmap-number">04</span><div><strong>Boletines y certificados</strong><span>Importación Excel, consolidación y generación PDF.</span></div><span className="roadmap-badge">Pendiente</span></div>
        </div>
      </section>
    </>
  )
}
