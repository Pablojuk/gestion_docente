import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Copy, Link2 } from 'lucide-react'
import type { SeleccionFirmas } from '../features/certificados/enlaces'
import { representantes, compartirInforme, revocarInforme, type ContextoInforme, type Representante } from '../features/informes/documentos'
import { fechaEnlaceNotas } from './InformeDetalleNotas'
import { SelectorDocumento } from './FiltrosDocumento'

export function CompartirInforme({ contexto, firmas, revision, disponible, canManage, abierto }: {
  contexto: ContextoInforme; firmas: SeleccionFirmas; revision: string; disponible: boolean; canManage: boolean; abierto?: boolean
}) {
  const [lista, setLista] = useState<Representante[]>([])
  const [seleccion, setSeleccion] = useState('')
  const [correo, setCorreo] = useState('')
  const [enlace, setEnlace] = useState<Awaited<ReturnType<typeof compartirInforme>> | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState('')
  const campo = useRef<HTMLInputElement>(null)
  const matricula = contexto.matricula
  const elegido = lista.find(r => r.id === seleccion) ?? (lista.length === 1 ? lista[0] : undefined)

  useEffect(() => {
    const solicitud = new AbortController()
    void representantes(matricula, 'listar', { signal: solicitud.signal }).then(datos => {
      if (!solicitud.signal.aborted) setLista(datos)
    }, causa => {
      if (!solicitud.signal.aborted) setError(causa.message)
    })
    return () => solicitud.abort()
  }, [matricula])

  async function ejecutar(accion: () => Promise<void>) {
    setOcupado(true)
    setMensaje('')
    setError('')
    try { await accion() }
    catch (causa) { setError(causa instanceof Error ? causa.message : 'Intenta nuevamente.') }
    finally { setOcupado(false) }
  }

  function vincular(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void ejecutar(async () => {
      setLista(await representantes(matricula, 'vincular', { correo }))
      setCorreo('')
      setMensaje('Representante vinculado a este estudiante.')
    })
  }

  async function copiar() {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(enlace.url)
      setMensaje('Enlace copiado.')
    } catch {
      campo.current?.focus()
      campo.current?.select()
      setMensaje('Enlace seleccionado para copiar.')
    }
  }

  return <details className="grades-directory certificado-compartir" open={abierto}>
    <summary>Compartir enlace del informe</summary>
    <div className="certificado-compartir-cuerpo">
      <p>El representante seleccionado debe ingresar con su cuenta verificada. El enlace vence en siete días.</p>
      <SelectorDocumento etiqueta="Representante legal" opciones={lista.map(r => ({ id: r.id, nombre: r.correo }))}
        valor={elegido?.id ?? ''} cambiar={id => { setSeleccion(id); setEnlace(null) }} />
      {canManage && <form className="boletines-acciones" onSubmit={vincular}>
        <label><span>Correo de la cuenta verificada</span><input className="grades-filter" type="email" required
          value={correo} onChange={e => setCorreo(e.target.value)} /></label>
        <button type="submit" className="grades-secondary-button" disabled={ocupado}>Vincular representante verificado</button>
      </form>}
      {canManage && elegido && <button type="button" className="grades-secondary-button" disabled={ocupado}
        onClick={() => void ejecutar(async () => {
          setLista(await representantes(matricula, 'revocar', { usuario: elegido.id }))
          setSeleccion('')
          setEnlace(null)
          setMensaje('Permiso del representante revocado.')
        })}>Retirar permiso del representante</button>}
      {!lista.length && <p>Rectorado debe verificar al representante y vincular su cuenta a la matrícula.</p>}
      <div className="boletines-acciones">
        <button type="button" className="teachers-primary-button" disabled={ocupado || !elegido || !disponible}
          onClick={() => void ejecutar(async () => {
            if (elegido) setEnlace(await compartirInforme(contexto, firmas, elegido.id, revision))
          })}><Link2 size={16} /> {enlace ? 'Generar nuevo enlace' : 'Generar enlace'}</button>
        <button type="button" className="grades-secondary-button" disabled={ocupado || !elegido}
          onClick={() => void ejecutar(async () => {
            const revocado = await revocarInforme(contexto, elegido?.id)
            setEnlace(null)
            setMensaje(revocado ? 'Enlace revocado.' : 'El representante no tiene un enlace activo para este corte.')
          })}>Revocar enlace</button>
      </div>
      {enlace && disponible && <>
        <div className="certificado-enlace">
          <input className="grades-filter" ref={campo} aria-label="Enlace del informe" value={enlace.url} readOnly
            onFocus={e => e.currentTarget.select()} />
          <button type="button" className="grades-secondary-button" onClick={() => void copiar()}><Copy size={16} /> Copiar enlace</button>
          <a className="grades-secondary-button" href={'https://wa.me/?text=' + encodeURIComponent(enlace.url)}
            target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
        </div>
        <p>Vigente hasta el {fechaEnlaceNotas(enlace.venceEn)} (hora de Ecuador continental).</p>
      </>}
      {mensaje && <p role="status">{mensaje}</p>}
      {error && <p role="alert">{error}</p>}
    </div>
  </details>
}
