import { useEffect, useState } from 'react'
import { Share2, X } from 'lucide-react'
import { ModalAdministrativo } from './ModalAdministrativo'
import { fechaEnlaceNotas } from './InformeDetalleNotas'
import './reporte-notas.css'

type Enlace = { url: string; venceEn: string }

export function CompartirDocumentoPublico({ documento, disponible, crear, revocar, consultar }: {
  documento: 'informe' | 'certificado'
  disponible: boolean
  crear: () => Promise<Enlace | null>
  revocar: () => Promise<unknown>
  consultar?: () => Promise<Enlace | null>
}) {
  const [abierto, setAbierto] = useState(false)
  return <>
    <button type="button" className="teachers-primary-button" disabled={!disponible} onClick={() => setAbierto(true)}>
      <Share2 size={16} /> Compartir {documento}
    </button>
    {abierto && disponible && <Dialogo documento={documento} crear={crear} revocar={revocar} consultar={consultar}
      cerrar={() => setAbierto(false)} />}
  </>
}

function Dialogo({ documento, crear, revocar, consultar, cerrar }: {
  documento: string
  crear: () => Promise<Enlace | null>
  revocar: () => Promise<unknown>
  consultar?: () => Promise<Enlace | null>
  cerrar: () => void
}) {
  const [enlace, setEnlace] = useState<Enlace | null>(null)
  const [ocupado, setOcupado] = useState(Boolean(consultar))
  const [aviso, setAviso] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!consultar) return
    let vigente = true
    void consultar().then(datos => { if (vigente) setEnlace(datos) }, () => {
      if (vigente) setError('No se pudo consultar el enlace vigente.')
    }).finally(() => { if (vigente) setOcupado(false) })
    return () => { vigente = false }
  }, [consultar])

  async function operar(accion: 'crear' | 'revocar') {
    setOcupado(true)
    setAviso('')
    setError('')
    try {
      if (accion === 'crear') {
        const datos = await crear()
        if (!datos?.url) throw new Error('No se pudo generar el enlace.')
        setEnlace(datos)
        setAviso('Enlace listo para compartir.')
      } else {
        const resultado = await revocar()
        setEnlace(null)
        setAviso(resultado === false ? 'Este certificado no tiene un enlace activo.' : 'Enlace revocado.')
      }
    } catch (causa) {
      setError(causa instanceof Error ? causa.message : 'No se pudo completar la operación.')
    } finally {
      setOcupado(false)
    }
  }

  const vence = enlace ? fechaEnlaceNotas(enlace.venceEn) : ''
  const mensaje = enlace?.url ? `Estimado representante, puede consultar el ${documento} hasta el ${vence} (hora de Ecuador continental): ${enlace.url}` : ''
  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('Copiado al portapapeles.')
    } catch {
      setAviso('Selecciona el enlace y cópialo manualmente.')
    }
  }

  return <ModalAdministrativo className="asistencia-dialogo reporte-compartir" tituloId="compartir-documento-titulo" ocupado={ocupado} cerrar={cerrar}>
    <div className="asistencia-dialogo-cabecera">
      <h2 id="compartir-documento-titulo">Compartir {documento}</h2>
      <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
    </div>
    <p className="reporte-advertencia">Cualquier persona que reciba este enlace podrá consultar el {documento} durante siete días. Compártelo solo con el representante autorizado.</p>
    {enlace && <p>Vence el {vence} (hora de Ecuador continental).</p>}
    {enlace && !enlace.url && <p>Ya existe un enlace vigente. Puedes revocarlo para generar otro.</p>}
    {enlace?.url && <label className="reporte-enlace">Enlace temporal<input readOnly value={enlace.url} onFocus={e => e.target.select()} /></label>}
    <div className="reporte-acciones">
      {(!enlace || !consultar) && <button type="button" className="teachers-primary-button" disabled={ocupado}
        onClick={() => void operar('crear')}>{enlace ? 'Generar nuevo enlace' : 'Generar enlace'}</button>}
      {enlace?.url && <>
        <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void copiar(enlace.url)}>Copiar enlace</button>
        <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void copiar(mensaje)}>Copiar mensaje para WhatsApp</button>
        <a className="grades-secondary-button" href={'https://wa.me/?text=' + encodeURIComponent(mensaje)}
          target="_blank" rel="noopener noreferrer">Compartir por WhatsApp</a>
      </>}
      {(enlace || !consultar) && <button type="button" className="grades-secondary-button" disabled={ocupado}
        onClick={() => void operar('revocar')}>Revocar enlace</button>}
    </div>
    <p role="status">{ocupado ? 'Procesando…' : aviso}</p>
    {error && <p role="alert">{error}</p>}
  </ModalAdministrativo>
}
