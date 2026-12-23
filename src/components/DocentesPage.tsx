import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import {
  AlertCircle, CheckCircle2, Edit3, Plus, Search, ShieldCheck,
  UserRound, UserRoundCheck, UserRoundX, X,
} from 'lucide-react'
import { supabase } from '../lib/supabase'
import { CuentaDocenteDialog } from './CuentaDocenteDialog'
import ImportarDocentes from './ImportarDocentes'
import { AccesoDocenteDialog } from './AccesoDocenteDialog'
import { ModalAdministrativo } from './ModalAdministrativo'

type Docente = {
  id_docente: string
  nombres: string
  apellidos: string
  identificacion: string
  titulo: string | null
  activo: boolean
  user_id: string | null
  correo_contacto: string | null
  updated_at: string
}

type DocenteForm = {
  nombres: string
  apellidos: string
  identificacion: string
  titulo: string
  correo: string
  activo: boolean
}

const emptyForm: DocenteForm = {
  nombres: '',
  apellidos: '',
  identificacion: '',
  titulo: '',
  correo: '',
  activo: true,
}

function messageFrom(error: unknown) {
  if (error && typeof error === 'object' && 'message' in error) {
    const message = String(error.message)
    if (message.includes('docentes_correo_contacto_unico') || message.includes('teacher_email_requests_correo_unico')) {
      return 'Ese correo ya está registrado en otra ficha docente.'
    }
    if (message.toLowerCase().includes('duplicate') || message.includes('docentes_identificacion')) {
      return 'Ya existe un docente registrado con esa identificación.'
    }
    return message
  }
  return 'Ocurrió un error inesperado. Intenta nuevamente.'
}

export function DocentesPage() {
  const registrarRef = useRef<HTMLButtonElement>(null)
  const [docentes, setDocentes] = useState<Docente[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<Docente | null>(null)
  const [cuenta, setCuenta] = useState<Docente | null>(null)
  const [acceso, setAcceso] = useState<Docente | null>(null)
  const [form, setForm] = useState<DocenteForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  async function loadDocentes() {
    if (!supabase) {
      setLoadError('La conexión con Supabase no está configurada.')
      setLoading(false)
      return
    }
    setLoading(true)
    setLoadError('')
    const { data, error } = await supabase
      .from('docentes')
      .select('id_docente,nombres,apellidos,identificacion,titulo,activo,user_id,correo_contacto,updated_at')
      .order('apellidos', { ascending: true })
      .order('nombres', { ascending: true })

    if (error) {
      setLoadError('No se pudo consultar el directorio. Verifica tus permisos de administración.')
      setDocentes([])
    } else {
      setDocentes((data ?? []) as Docente[])
    }
    setLoading(false)
  }

  useEffect(() => {
    void loadDocentes()
  }, [])

  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    if (!term) return docentes
    return docentes.filter(item =>
      `${item.apellidos} ${item.nombres} ${item.identificacion} ${item.titulo ?? ''}`
        .toLocaleLowerCase()
        .includes(term),
    )
  }, [docentes, search])

  const activeCount = docentes.filter(item => item.activo).length
  const linkedCount = docentes.filter(item => Boolean(item.user_id)).length
  const pendingCount = docentes.length - linkedCount

  function openNew() {
    setEditing(null)
    setForm(emptyForm)
    setFeedback(null)
    setModalOpen(true)
  }

  function openEdit(item: Docente) {
    setEditing(item)
    setForm({
      nombres: item.nombres,
      apellidos: item.apellidos,
      identificacion: item.identificacion,
      titulo: item.titulo ?? '',
      correo: item.correo_contacto ?? '',
      activo: item.activo,
    })
    setFeedback(null)
    setModalOpen(true)
  }

  function closeModal() {
    if (saving) return
    setModalOpen(false)
    setEditing(null)
    setForm(emptyForm)
  }

  async function saveDocente(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return

    const payload = {
      nombres: form.nombres.trim(),
      apellidos: form.apellidos.trim(),
      identificacion: form.identificacion.trim(),
      titulo: form.titulo.trim() || null,
      ...(!editing?.user_id && { correo_contacto: form.correo.trim().toLowerCase() || null }),
      activo: form.activo,
      updated_at: new Date().toISOString(),
    }

    if (!payload.nombres || !payload.apellidos || !payload.identificacion) {
      setFeedback({ type: 'error', text: 'Nombres, apellidos e identificación son obligatorios.' })
      return
    }

    if (payload.correo_contacto && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.correo_contacto)) {
      setFeedback({ type: 'error', text: 'Ingresa un correo electrónico válido.' })
      return
    }
    setSaving(true)
    setFeedback(null)
    try {
      if (editing) {
        const { error } = await supabase
          .from('docentes')
          .update(payload)
          .eq('id_docente', editing.id_docente)
        if (error) throw error
        setFeedback({ type: 'success', text: 'Los datos del docente se actualizaron correctamente.' })
      } else {
        const { error } = await supabase.from('docentes').insert({
          id_docente: crypto.randomUUID(),
          ...payload,
        })
        if (error) throw error
        setFeedback({ type: 'success', text: 'El docente se registró correctamente.' })
      }
      await loadDocentes()
      setModalOpen(false)
      setEditing(null)
      setForm(emptyForm)
    } catch (error) {
      setFeedback({ type: 'error', text: messageFrom(error) })
    } finally {
      setSaving(false)
    }
  }

  async function toggleActive(item: Docente) {
    if (!supabase) return
    const next = !item.activo
    if (!window.confirm(next ? '¿Reactivar la ficha docente?' : '¿Desactivar la ficha y conservar su historial? Para suspender el acceso a Auth usa Administrar cuenta.')) return
    const { error } = await supabase
      .from('docentes')
      .update({ activo: next, updated_at: new Date().toISOString() })
      .eq('id_docente', item.id_docente)

    if (error) {
      setFeedback({ type: 'error', text: messageFrom(error) })
      return
    }
    setDocentes(current => current.map(row => row.id_docente === item.id_docente ? { ...row, activo: next } : row))
    setFeedback({
      type: 'success',
      text: next ? 'Docente reactivado correctamente.' : 'Docente desactivado. Se conservará su historial académico.',
    })
  }

  async function eliminar(item: Docente) {
    if (!supabase || !window.confirm(`¿Eliminar definitivamente la ficha de ${item.nombres} ${item.apellidos}?`)) return
    const { data, error } = await supabase.from('docentes').delete().eq('id_docente', item.id_docente).select('id_docente')
    setFeedback(error || data?.length !== 1
      ? { type: 'error', text: error?.code === '23503' ? 'La ficha tiene historial o dependencias. Usa Desactivar.' : 'No se confirmó la eliminación.' }
      : { type: 'success', text: 'Ficha sin cuenta ni historial eliminada.' })
    await loadDocentes()
  }

  return (
    <section className="teachers-page">
      <div className="teachers-heading">
        <div>
          <span className="eyebrow">ADMINISTRACIÓN · UEEH</span>
          <h1>Gestión de docentes</h1>
          <p>Administra el directorio institucional y habilita el acceso individual de los docentes.</p>
        </div>
        <button ref={registrarRef} className="teachers-primary-button" type="button" onClick={openNew}>
          <Plus size={17} /> Registrar docente
        </button>
      </div>

      <div className="teachers-security-note">
        <ShieldCheck size={18} />
        <div><strong>Directorio protegido</strong><span>Los datos se almacenan en Supabase y solo los administradores institucionales pueden modificarlos.</span></div>
      </div>

      <div className="teachers-stats">
        <article className="teachers-stat"><span>Total de docentes</span><strong>{docentes.length}</strong><small>Registros institucionales</small></article>
        <article className="teachers-stat"><span>Docentes activos</span><strong>{activeCount}</strong><small>Habilitados para asignaciones</small></article>
        <article className="teachers-stat"><span>Cuentas vinculadas</span><strong>{linkedCount}</strong><small>Acceso asociado a Supabase Auth</small></article>
        <article className="teachers-stat"><span>Por vincular</span><strong>{pendingCount}</strong><small>Sin cuenta de acceso asociada</small></article>
      </div>

      <ImportarDocentes docentes={docentes} disponible={!loading && !loadError} alImportar={loadDocentes} />

      <div className="teachers-directory">
        <div className="teachers-directory-header">
          <div><h2>Directorio institucional</h2><p>Consulta, registra y actualiza la información del personal docente.</p></div>
          <label className="teachers-search"><Search size={16} /><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por nombre o identificación…" /></label>
        </div>

        {feedback && !modalOpen && <div className={feedback.type === 'success' ? 'teachers-feedback success' : 'teachers-feedback error'}>{feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{feedback.text}</div>}

        {loading ? (
          <div className="teachers-empty" role="status"><span className="loading-mark" aria-hidden="true" /><p>Cargando directorio de docentes…</p></div>
        ) : loadError ? (
          <div className="teachers-empty error"><AlertCircle size={22} /><strong>No se pudo cargar el directorio</strong><p>{loadError}</p><button type="button" onClick={() => void loadDocentes()}>Reintentar</button></div>
        ) : filtered.length === 0 ? (
          <div className="teachers-empty">
            <UserRound size={27} />
            <strong>{search ? 'No se encontraron coincidencias' : 'Todavía no hay docentes registrados'}</strong>
            <p>{search ? 'Prueba con otro nombre o identificación.' : 'Registra el primer docente para comenzar a construir el directorio institucional.'}</p>
            {!search && <button type="button" onClick={openNew}><Plus size={16} /> Registrar primer docente</button>}
          </div>
        ) : (
          <div className="teachers-table-wrap">
            <table className="teachers-table">
              <thead><tr><th>Docente</th><th>Identificación</th><th>Título</th><th>Cuenta de acceso</th><th>Estado</th><th>Acciones</th></tr></thead>
              <tbody>
                {filtered.map(item => (
                  <tr key={item.id_docente}>
                    <td><div className="teachers-person"><span className="teachers-avatar">{(item.nombres[0] ?? 'D').toUpperCase()}{(item.apellidos[0] ?? '').toUpperCase()}</span><div><strong>{item.apellidos}, {item.nombres}</strong><small>Registro docente</small></div></div></td>
                    <td className="teachers-id">{item.identificacion}</td>
                    <td>{item.titulo || <span className="teachers-muted">No especificado</span>}</td>
                    <td><div className="teachers-account-cell">
                      {item.user_id ? <span className="teachers-account linked"><UserRoundCheck size={14} /> Vinculada</span> : <span className="teachers-account pending"><UserRoundX size={14} /> Pendiente</span>}
                      {item.correo_contacto && <small>{item.correo_contacto}</small>}
                    </div></td>
                    <td><span className={item.activo ? 'teachers-status active' : 'teachers-status inactive'}>{item.activo ? 'Activo' : 'Inactivo'}</span></td>
                    <td><details className="teachers-account-cell">
                      <summary>Acciones de {item.nombres}</summary>
                      <button className="teachers-secondary-button" type="button" onClick={() => openEdit(item)}><Edit3 size={15} /> Editar ficha</button>
                      {item.user_id && <button className="teachers-secondary-button" type="button" onClick={() => setCuenta(item)}>Administrar cuenta</button>}
                      {item.activo && (!item.user_id || item.correo_contacto) && <button className="teachers-secondary-button"
                        type="button" onClick={() => setAcceso(item)}>{item.user_id ? 'Enlace de primer ingreso' : 'Habilitar acceso'}</button>}
                      <button className="teachers-secondary-button" type="button" onClick={() => void toggleActive(item)}>
                        {item.activo ? 'Desactivar ficha' : 'Reactivar ficha'}
                      </button>
                      {!item.user_id && <button className="teachers-secondary-button" type="button" onClick={() => void eliminar(item)}>Eliminar ficha sin historial</button>}
                    </details></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {cuenta?.user_id && <CuentaDocenteDialog userId={cuenta.user_id} activo={cuenta.activo}
        nombre={cuenta.nombres + ' ' + cuenta.apellidos} cerrar={() => setCuenta(null)} onChange={() => { void loadDocentes() }} />}
      {acceso && <AccesoDocenteDialog id={acceso.id_docente} nombre={acceso.nombres + ' ' + acceso.apellidos}
        correoInicial={acceso.correo_contacto ?? ''} vinculada={Boolean(acceso.user_id)}
        cerrar={() => setAcceso(null)} onHabilitado={() => { void loadDocentes() }} />}

      {modalOpen && (
        <ModalAdministrativo className="teachers-modal" tituloId="teachers-modal-title" ocupado={saving} cerrar={closeModal} retorno={registrarRef}>
          <form onSubmit={saveDocente}>
            <div className="teachers-modal-heading">
              <div><span className="eyebrow">DIRECTORIO INSTITUCIONAL</span><h2 id="teachers-modal-title">{editing ? 'Editar docente' : 'Registrar docente'}</h2><p>Completa los datos que formarán parte del expediente institucional.</p></div>
              <button type="button" onClick={closeModal} disabled={saving} aria-label="Cerrar formulario"><X size={19} /></button>
            </div>
            <div className="teachers-form-grid">
              <label><span>Nombres *</span><input value={form.nombres} onChange={event => setForm(current => ({ ...current, nombres: event.target.value }))} required autoComplete="given-name" /></label>
              <label><span>Apellidos *</span><input value={form.apellidos} onChange={event => setForm(current => ({ ...current, apellidos: event.target.value }))} required autoComplete="family-name" /></label>
              <label><span>Identificación *</span><input value={form.identificacion} onChange={event => setForm(current => ({ ...current, identificacion: event.target.value.replace(/\s/g, '') }))} required inputMode="numeric" maxLength={20} /></label>
              <label><span>Título profesional</span><input value={form.titulo} onChange={event => setForm(current => ({ ...current, titulo: event.target.value }))} placeholder="Ej. Lic., MSc., Ing." /></label>
              <label><span>Correo electrónico</span><input type="email" value={form.correo} autoComplete="email"
                maxLength={254} readOnly={Boolean(editing?.user_id)}
                onChange={event => setForm(current => ({ ...current, correo: event.target.value }))} /></label>
              {editing?.user_id && <button type="button" className="teachers-secondary-button" disabled={saving}
                onClick={() => { setCuenta(editing); closeModal() }}>Administrar correo de acceso</button>}
            </div>
            <label className="teachers-active-check"><input type="checkbox" checked={form.activo} onChange={event => setForm(current => ({ ...current, activo: event.target.checked }))} /><span><strong>Docente activo</strong><small>Los docentes inactivos no podrán recibir nuevas asignaciones.</small></span></label>
            {feedback && <div className={feedback.type === 'success' ? 'teachers-feedback success' : 'teachers-feedback error'}>{feedback.type === 'success' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}{feedback.text}</div>}
            <div className="teachers-modal-footer"><button className="teachers-secondary-button" type="button" onClick={closeModal} disabled={saving}>Cancelar</button><button className="teachers-primary-button" type="submit" disabled={saving}>{saving ? 'Guardando…' : <><CheckCircle2 size={16} /> {editing ? 'Guardar cambios' : 'Registrar docente'}</>}</button></div>
          </form>
        </ModalAdministrativo>
      )}
    </section>
  )
}
