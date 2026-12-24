import { FunctionsHttpError } from '@supabase/supabase-js'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { X } from 'lucide-react'
import { supabase } from '../lib/supabase'

type Cuenta = { email: string | null; verified: boolean; suspended: boolean; email_pending: string | null }
type Evento = { id: string; action: string; created_at: string }
const acciones = {
  reset_password: 'Restablecer contraseña',
  revoke_sessions: 'Revocar sesiones',
  suspend: 'Suspender acceso',
  reactivate: 'Reactivar acceso',
  request_email_change: 'Solicitar cambio de correo',
  reconcile_email: 'Reconciliar correo confirmado',
} as const
type Accion = keyof typeof acciones
const eventos: Record<string, string> = {
  recovery_requested: 'Recuperación solicitada', sessions_revoked: 'Sesiones revocadas',
  account_suspended: 'Acceso suspendido', account_reactivated: 'Acceso reactivado',
  teacher_access_enabled: 'Acceso habilitado', email_change_requested: 'Cambio de correo solicitado',
  email_reconciled: 'Correo reconciliado', email_changed: 'Correo cambiado',
  password_changed_by_user: 'Contraseña cambiada por el titular', temporary_password_issued: 'Recuperación anterior',
}

async function operar<T>(userId: string, action: string, extra: Record<string, unknown> = {}) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.functions.invoke<T>('account-management', {
    body: { user_id: userId, action, ...extra },
  })
  if (error instanceof FunctionsHttpError) {
    const detalle = await error.context.json().catch(() => null)
    if (typeof detalle?.error === 'string') throw new Error(detalle.error)
  }
  if (error || !data) throw new Error('No se pudo confirmar la operación. Comprueba el estado antes de reintentar.')
  return data
}

export function CuentaDocenteDialog({ userId, nombre, activo, cerrar, onChange }: {
  userId: string; nombre: string; activo: boolean; cerrar: () => void; onChange: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [cuenta, setCuenta] = useState<Cuenta>()
  const [historial, setHistorial] = useState<Evento[]>([])
  const [accion, setAccion] = useState<Accion>()
  const [correo, setCorreo] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [version, setVersion] = useState(0)
  const intento = useRef<{ clave: string; id: string } | null>(null)

  useEffect(() => { dialog.current?.showModal() }, [])
  useEffect(() => {
    let actual = true
    void Promise.all([operar<Cuenta>(userId, 'inspect'), operar<{ history: Evento[] }>(userId, 'history')]).then(
      ([datos, cambios]) => { if (actual) { setCuenta(datos); setHistorial(cambios.history) } },
      e => { if (actual) setError(e.message) },
    )
    return () => { actual = false }
  }, [userId, version])

  async function confirmar(e: FormEvent) {
    e.preventDefault()
    if (!accion || busy) return
    const email = accion === 'request_email_change' ? correo.trim() : undefined
    const clave = JSON.stringify([accion, email])
    if (intento.current?.clave !== clave) intento.current = { clave, id: crypto.randomUUID() }
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const resultado = await operar<{ message?: string }>(userId, accion, { email, operation_id: intento.current.id })
      setNotice(resultado.message ?? 'Operación registrada.')
      intento.current = null
      setAccion(undefined)
      setVersion(v => v + 1)
      onChange()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo confirmar la operación.')
    } finally {
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="teachers-modal teachers-access-dialog" aria-label="Administrar cuenta docente"
    onCancel={e => { e.preventDefault(); if (!busy) cerrar() }}>
    <form onSubmit={confirmar}>
      <div className="teachers-modal-heading"><div><h2>Administrar cuenta</h2><p>{nombre}</p></div>
        <button type="button" disabled={busy} onClick={cerrar} aria-label="Cerrar"><X size={19} /></button></div>
      {cuenta && <>
        <div className="teachers-access-body">
        <p><strong>Correo en Auth</strong> {cuenta.email ?? 'Sin correo'} · {cuenta.verified ? 'Confirmado' : 'Sin confirmar'}</p>
        <p><strong>Acceso</strong> {cuenta.suspended ? 'Suspendido' : 'Habilitado'}</p>
        {cuenta.email_pending && <p>Confirmación pendiente para {cuenta.email_pending}.</p>}
        <label>Acción <select value={accion ?? ''} disabled={busy} onChange={e => {
          setAccion((e.target.value || undefined) as Accion | undefined)
          setError('')
        }}>
          <option value="">Seleccionar acción</option>
          {Object.entries(acciones).filter(([key]) => {
            if (key === 'suspend') return !cuenta.suspended && activo
            if (key === 'reactivate') return cuenta.suspended
            if (key === 'reset_password' || key === 'request_email_change') return cuenta.verified && !cuenta.suspended && activo
            return true
          }).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select></label>
        {accion === 'request_email_change' && <label>Nuevo correo<input type="email" required maxLength={254}
          disabled={busy} value={correo} onChange={e => setCorreo(e.target.value)} /></label>}
        {accion === 'reset_password' && <p>Auth enviará el enlace al correo confirmado del titular.</p>}
        {accion === 'request_email_change' && <p>El docente deberá iniciar el cambio desde su sesión y confirmar los correos requeridos por Auth.</p>}
        <details><summary>Historial ({historial.length})</summary><ul>{historial.map(item => <li key={item.id}>
          {eventos[item.action] ?? item.action} · {new Date(item.created_at).toLocaleString('es-EC', { timeZone: 'America/Guayaquil' })}
        </li>)}</ul></details>
        </div>
        <div className="teachers-modal-footer"><button type="submit" className="teachers-primary-button" disabled={!accion || busy}>
          {busy ? 'Procesando…' : 'Confirmar operación'}</button></div>
      </>}
      {error && <p className="teachers-feedback error" role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
    </form>
  </dialog>
}
