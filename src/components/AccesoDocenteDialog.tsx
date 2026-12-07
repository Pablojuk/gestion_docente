import { FunctionsHttpError } from '@supabase/supabase-js'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { CheckCircle2, Copy, X } from 'lucide-react'
import { supabase } from '../lib/supabase'

type Resultado = { estado: 'enlace'; correo: string; enlace: string }
  | { estado: 'existente' | 'sin_enlace'; correo: string }

export function AccesoDocenteDialog({ id, nombre, correoInicial, vinculada, cerrar, onHabilitado }: {
  id: string; nombre: string; correoInicial: string; vinculada: boolean
  cerrar: () => void; onHabilitado: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [correo, setCorreo] = useState(correoInicial)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState('')
  const [resultado, setResultado] = useState<Resultado | null>(null)
  const [copiado, setCopiado] = useState(false)

  useEffect(() => { ref.current?.showModal() }, [])

  async function habilitar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const client = supabase
    if (!client || enviando) return
    setEnviando(true)
    setError('')
    try {
      const { data, error: requestError } = await client.functions.invoke<Resultado>('provision-teacher', {
        body: { docente: id, correo: correo.trim() },
      })
      if (requestError instanceof FunctionsHttpError) {
        const detalle = await requestError.context.json().catch(() => null)
        if (typeof detalle?.error === 'string') { setError(detalle.error); return }
      }
      if (requestError || !data) throw new Error()
      setResultado(data)
      onHabilitado()
    } catch {
      setError('No se pudo confirmar el alta. Vuelve a intentarlo o revisa si la cuenta ya figura como vinculada.')
    } finally {
      setEnviando(false)
    }
  }

  return <dialog ref={ref} className="teachers-modal teachers-access-dialog" aria-labelledby="teachers-access-title"
    onCancel={event => { event.preventDefault(); if (!enviando) cerrar() }}>
    <form className="teachers-access-form" onSubmit={habilitar}>
      <div className="teachers-modal-heading">
        <div><h2 id="teachers-access-title">{vinculada ? 'Enlace de primer ingreso' : 'Habilitar acceso'}</h2><p>{nombre}</p></div>
        <button type="button" disabled={enviando} aria-label="Cerrar acceso docente" onClick={cerrar}><X size={19} /></button>
      </div>
      {resultado ? (
        <div className="teachers-access-body" role="status">
          <p><strong>Cuenta vinculada</strong> · {resultado.correo}</p>
          {resultado.estado === 'enlace' ? <>
            <p>Comparte este enlace de un solo uso directamente con el docente para que establezca su contraseña.</p>
            <label>Enlace de primer ingreso<input value={resultado.enlace} readOnly onFocus={event => event.target.select()} /></label>
            <button type="button" className="teachers-secondary-button" onClick={async () => {
              try { await navigator.clipboard.writeText(resultado.enlace); setCopiado(true) }
              catch { setError('Selecciona el enlace y cópialo manualmente.'); setCopiado(false) }
            }}><Copy size={15} /> {copiado ? 'Enlace copiado' : 'Copiar enlace'}</button>
          </> : resultado.estado === 'sin_enlace'
            ? <p>El acceso quedó habilitado. Vuelve a abrir «Enlace de primer ingreso» para preparar el enlace.</p>
            : <p>El docente puede ingresar con su contraseña o usar «¿Primera vez o olvidaste tu contraseña?» desde el inicio de sesión.</p>}
        </div>
      ) : <div className="teachers-access-body">
        <label>Correo electrónico del docente<input type="email" required maxLength={254} autoComplete="off"
          value={correo} disabled={enviando} onChange={event => setCorreo(event.target.value)} /></label>
        <p>{vinculada ? 'Puedes obtener un enlace para una cuenta habilitada aquí que aún no haya iniciado sesión.'
          : 'Verifica el correo antes de habilitar la cuenta. Si es una cuenta nueva, podrás copiar el enlace de primer ingreso.'}</p>
      </div>}
      {error && <p className="teachers-feedback error" role="alert">{error}</p>}
      <div className="teachers-modal-footer">
        <button type="button" className="teachers-secondary-button" disabled={enviando} onClick={cerrar}>{resultado ? 'Cerrar' : 'Cancelar'}</button>
        {!resultado && <button type="submit" className="teachers-primary-button" disabled={enviando || !correo.trim()}>
          <CheckCircle2 size={16} /> {enviando ? 'Procesando…' : vinculada ? 'Preparar enlace' : 'Habilitar cuenta'}
        </button>}
      </div>
    </form>
  </dialog>
}
