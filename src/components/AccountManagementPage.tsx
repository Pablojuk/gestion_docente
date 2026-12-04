import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, Clock3, Copy, KeyRound, LoaderCircle, Mail, RefreshCw, Search, Shield, ShieldAlert, ShieldCheck, UserRound, X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import '../styles/account-management.css'

type Account = {
  id_docente: string
  nombres: string
  apellidos: string
  user_id: string
  activo: boolean
  email: string
  is_suspended: boolean
  must_change_password: boolean
  last_sign_in_at: string | null
}
type Audit = { id: string; action: string; reason: string; created_at: string; actor_user_id: string; details: Record<string, unknown> }
type Action = 'reset_password' | 'change_email' | 'suspend' | 'reactivate' | 'history'

const actionLabels: Record<string, string> = {
  temporary_password_issued: 'Contraseña temporal generada',
  email_changed: 'Correo electrónico actualizado',
  account_suspended: 'Cuenta suspendida',
  account_reactivated: 'Cuenta reactivada',
  password_changed_by_user: 'Contraseña actualizada por el docente',
}

export function AccountManagementPage() {
  const [accounts, setAccounts] = useState<Account[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<Account | null>(null)
  const [action, setAction] = useState<Action | null>(null)
  const [reason, setReason] = useState('')
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [temporaryPassword, setTemporaryPassword] = useState('')
  const [history, setHistory] = useState<Audit[]>([])
  const [copied, setCopied] = useState(false)
  const [identityVerified, setIdentityVerified] = useState(false)

  const invoke = useCallback(async (payload: Record<string, unknown>) => {
    if (!supabase) throw new Error('No se pudo conectar con Supabase.')
    const { data, error: invokeError } = await supabase.functions.invoke('account-management', { body: payload })
    if (invokeError) throw new Error(invokeError.message || 'No se pudo completar la operación.')
    if (data?.error) throw new Error(String(data.error))
    return data
  }, [])

  const loadAccounts = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await invoke({ action: 'list', reason: 'Consulta del directorio de cuentas docentes.' })
      setAccounts((data.accounts ?? []) as Account[])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo cargar el directorio.')
    } finally {
      setLoading(false)
    }
  }, [invoke])

  useEffect(() => { void loadAccounts() }, [loadAccounts])

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return accounts
    return accounts.filter(account => `${account.nombres} ${account.apellidos} ${account.email}`.toLowerCase().includes(query))
  }, [accounts, search])

  const stats = useMemo(() => ({
    total: accounts.length,
    active: accounts.filter(item => !item.is_suspended).length,
    suspended: accounts.filter(item => item.is_suspended).length,
    pending: accounts.filter(item => item.must_change_password).length,
  }), [accounts])

  function openAction(account: Account, nextAction: Action) {
    setSelected(account)
    setAction(nextAction)
    setReason('')
    setEmail(account.email)
    setError('')
    setNotice('')
    setTemporaryPassword('')
    setHistory([])
    setCopied(false)
    setIdentityVerified(false)
    if (nextAction === 'history') {
      setBusy(true)
      void invoke({ action: 'history', user_id: account.user_id, reason: 'Consulta del historial de seguridad.' })
        .then(data => setHistory((data.history ?? []) as Audit[]))
        .catch(cause => setError(cause instanceof Error ? cause.message : 'No se pudo cargar el historial.'))
        .finally(() => setBusy(false))
    }
  }

  async function submitAction() {
    if (!selected || !action || action === 'history') return
    if (!identityVerified) { setError('Confirma que verificaste la identidad del docente antes de continuar.'); return }
    if (reason.trim().length < 8) { setError('Escribe un motivo de al menos 8 caracteres.'); return }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const payload: Record<string, unknown> = { action, user_id: selected.user_id, reason: reason.trim() }
      if (action === 'change_email') payload.email = email.trim()
      const result = await invoke(payload)
      if (action === 'reset_password') {
        setTemporaryPassword(String(result.temporary_password ?? ''))
        setNotice(String(result.message ?? 'Contraseña temporal generada.'))
      } else {
        setNotice(String(result.message ?? 'Operación completada.'))
        await loadAccounts()
      }
      if (action === 'suspend' || action === 'reactivate') await loadAccounts()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo completar la operación.')
    } finally {
      setBusy(false)
    }
  }

  async function copyPassword() {
    if (!temporaryPassword) return
    await navigator.clipboard.writeText(temporaryPassword)
    setCopied(true)
  }

  const closeModal = () => { if (!busy) { setSelected(null); setAction(null) } }

  return (
    <section className="account-page">
      <header className="account-heading">
        <div><span className="eyebrow">ADMINISTRACIÓN INSTITUCIONAL</span><h1>Administración y recuperación de cuentas</h1><p>Gestiona el acceso de los docentes sin modificar sus registros ni su historial académico.</p></div>
        <button className="teachers-secondary-button" onClick={() => void loadAccounts()} disabled={loading}><RefreshCw size={14} /> Actualizar</button>
      </header>

      <div className="account-security-banner"><ShieldCheck size={19}/><div><strong>Acciones protegidas y auditadas</strong><span>Las contraseñas no se almacenan ni se pueden consultar después de generarse. Verifica la identidad del docente antes de cambiar su correo o restablecer su acceso.</span></div></div>

      <div className="teachers-stats">
        <article className="teachers-stat"><span>Cuentas docentes</span><strong>{stats.total}</strong><small>Vinculadas al directorio</small></article>
        <article className="teachers-stat"><span>Acceso habilitado</span><strong>{stats.active}</strong><small>Sin suspensión administrativa</small></article>
        <article className="teachers-stat"><span>Cuentas suspendidas</span><strong>{stats.suspended}</strong><small>Bloqueadas para iniciar sesión</small></article>
        <article className="teachers-stat"><span>Cambio pendiente</span><strong>{stats.pending}</strong><small>Contraseña temporal emitida</small></article>
      </div>

      <div className="account-directory">
        <div className="account-directory-head"><div><h2>Cuentas vinculadas</h2><p>Solo se muestran cuentas asociadas a docentes del directorio institucional.</p></div><label className="teachers-search"><Search size={15}/><input value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar docente o correo…"/></label></div>
        {error && !selected && <div className="teachers-feedback error"><AlertTriangle size={15}/>{error}</div>}
        {loading ? <div className="teachers-empty"><LoaderCircle className="spin" size={22}/><strong>Cargando cuentas…</strong></div> : filtered.length === 0 ? <div className="teachers-empty"><UserRound size={25}/><strong>No hay cuentas para mostrar</strong><p>Comprueba el texto de búsqueda o verifica que los docentes tengan una cuenta vinculada.</p></div> : (
          <div className="teachers-table-wrap"><table className="teachers-table account-table"><thead><tr><th>Docente</th><th>Correo de acceso</th><th>Estado de cuenta</th><th>Último acceso</th><th>Administrar</th></tr></thead><tbody>
            {filtered.map(account => <tr key={account.user_id}>
              <td><div className="teachers-person"><div className="teachers-avatar">{account.nombres?.[0] ?? 'D'}{account.apellidos?.[0] ?? ''}</div><div><strong>{account.apellidos}, {account.nombres}</strong><small>{account.id_docente}</small></div></div></td>
              <td>{account.email || <span className="teachers-muted">Sin correo</span>}</td>
              <td><span className={account.is_suspended ? 'account-state suspended' : account.must_change_password ? 'account-state pending' : 'account-state active'}>{account.is_suspended ? 'Suspendida' : account.must_change_password ? 'Cambio requerido' : 'Activa'}</span></td>
              <td>{account.last_sign_in_at ? new Date(account.last_sign_in_at).toLocaleString('es-EC') : 'Sin registro'}</td>
              <td><div className="teachers-actions"><button title="Restablecer contraseña" onClick={() => openAction(account,'reset_password')}><KeyRound size={14}/></button><button title="Cambiar correo" onClick={() => openAction(account,'change_email')}><Mail size={14}/></button><button title={account.is_suspended ? 'Reactivar cuenta' : 'Suspender cuenta'} onClick={() => openAction(account,account.is_suspended?'reactivate':'suspend')}>{account.is_suspended ? <ShieldCheck size={14}/> : <ShieldAlert size={14}/>}</button><button title="Historial de seguridad" onClick={() => openAction(account,'history')}><Clock3 size={14}/></button></div></td>
            </tr>)}
          </tbody></table></div>
        )}
      </div>

      {selected && action && <div className="teachers-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closeModal() }}>
        <section className="teachers-modal account-modal" role="dialog" aria-modal="true" aria-labelledby="account-modal-title">
          <div className="teachers-modal-heading"><div><span className="eyebrow">GESTIÓN SEGURA DE CUENTA</span><h2 id="account-modal-title">{action === 'history' ? 'Historial de seguridad' : action === 'reset_password' ? 'Restablecer contraseña' : action === 'change_email' ? 'Cambiar correo electrónico' : action === 'suspend' ? 'Suspender cuenta' : 'Reactivar cuenta'}</h2><p>{selected.nombres} {selected.apellidos} · {selected.email}</p></div><button onClick={closeModal} aria-label="Cerrar"><X size={17}/></button></div>

          {action === 'history' ? <div className="account-history">{busy ? <div className="teachers-empty"><LoaderCircle size={20}/><strong>Cargando historial…</strong></div> : history.length ? history.map(item => <article key={item.id}><div><strong>{actionLabels[item.action] ?? item.action}</strong><small>{new Date(item.created_at).toLocaleString('es-EC')}</small></div><p>{item.reason}</p></article>) : <div className="teachers-empty"><Clock3 size={22}/><strong>Sin eventos registrados</strong></div>}</div> : temporaryPassword ? <div className="account-temporary"><div className="account-temp-icon"><KeyRound size={23}/></div><h3>Contraseña temporal generada</h3><p>Entrégala al docente mediante un canal privado. Solo se muestra ahora; no podrás volver a consultarla. El docente deberá cambiarla al ingresar.</p><div className="account-password-value"><code>{temporaryPassword}</code><button onClick={() => void copyPassword()}><Copy size={14}/>{copied ? 'Copiada' : 'Copiar'}</button></div><div className="account-warning"><AlertTriangle size={15}/> No la envíes por un grupo ni la incluyas en el historial institucional.</div></div> : (
            <>
              <label className="account-identity-check"><input type="checkbox" checked={identityVerified} onChange={event => setIdentityVerified(event.target.checked)}/><span>Confirmo que verifiqué la identidad del docente por un canal institucional.</span></label>
              {action === 'change_email' && <div className="teachers-form-grid account-single-field"><label><span>Nuevo correo electrónico</span><input type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="docente@correo.com"/></label></div>}
              <div className="teachers-form-grid account-single-field"><label><span>Motivo de la operación (obligatorio)</span><input value={reason} onChange={event => setReason(event.target.value)} placeholder="Ej. El docente perdió acceso a su correo personal"/></label></div>
              {action === 'reset_password' && <div className="account-warning"><AlertTriangle size={15}/> Se reemplazará la contraseña actual y se exigirá una nueva al docente en su siguiente acceso.</div>}
              {action === 'suspend' && <div className="account-warning"><AlertTriangle size={15}/> Se bloqueará el inicio de sesión. No se eliminarán calificaciones, asistencias ni datos académicos.</div>}
              {action === 'reactivate' && <div className="account-info"><ShieldCheck size={15}/> Se habilitará nuevamente el acceso de esta cuenta docente.</div>}
              {error && <div className="teachers-feedback error"><AlertTriangle size={14}/>{error}</div>}
              {notice && <div className="teachers-feedback success"><Check size={14}/>{notice}</div>}
              <div className="teachers-modal-footer"><button className="teachers-secondary-button" onClick={closeModal} disabled={busy}>Cancelar</button><button className="teachers-primary-button" onClick={() => void submitAction()} disabled={busy}>{busy ? <><LoaderCircle className="spin" size={14}/> Procesando…</> : 'Confirmar operación'}</button></div>
            </>
          )}
          {temporaryPassword && <div className="teachers-modal-footer"><button className="teachers-primary-button" onClick={closeModal}>Listo, cerrar</button></div>}
          {action === 'history' && <div className="teachers-modal-footer"><button className="teachers-secondary-button" onClick={closeModal}>Cerrar</button></div>}
        </section>
      </div>}
    </section>
  )
}
