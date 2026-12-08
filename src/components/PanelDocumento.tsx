import { useEffect, useRef, useState } from 'react'
import { Printer, RefreshCw } from 'lucide-react'
import './boletines.css'

export type Carga<T> = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'lista'; datos: T }
export type DocumentoImprimible = { titulo: string; nombrePdf: string; html: string }

export function PanelDocumento({ titulo, detalle, estado, carga, actualizar }: {
  titulo: string; detalle: string; estado: string
  carga: Carga<DocumentoImprimible>; actualizar: () => void
}) {
  const [listo, setListo] = useState(false)
  const iframe = useRef<HTMLIFrameElement>(null)
  const nombrePdf = carga.estado === 'lista' ? carga.datos.nombrePdf : null
  useEffect(() => {
    setListo(false)
    if (!nombrePdf) return
    // El diálogo de impresión puede tomar el nombre del título de la pestaña.
    const tituloAnterior = document.title
    document.title = nombrePdf
    return () => { document.title = tituloAnterior }
  }, [nombrePdf])

  return <section className="grades-directory">
    <header className="grades-directory-header boletines-cabecera">
      <div><h2>{titulo}</h2><p>{detalle}</p></div>
      <div className="boletines-acciones">
        <button type="button" className="grades-secondary-button" disabled={carga.estado === 'cargando'}
          onClick={() => { setListo(false); actualizar() }}><RefreshCw size={16} /> Actualizar</button>
        <button type="button" className="teachers-primary-button" disabled={!listo || carga.estado !== 'lista'}
          onClick={() => iframe.current?.contentWindow?.print()}><Printer size={16} /> Imprimir / Guardar PDF</button>
      </div>
    </header>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Preparando vista previa…</p>
      : carga.estado === 'error' ? <div className="grades-message boletines-error" role="alert">
          {carga.mensaje} <button type="button" className="grades-secondary-button" onClick={actualizar}>Reintentar</button>
        </div>
      : <>
        <p className="grades-message boletines-estado">{estado}</p>
        <iframe className="boletines-vista" ref={iframe} title={carga.datos.titulo}
          sandbox="allow-same-origin allow-modals" srcDoc={carga.datos.html}
          onLoad={() => {
            const doc = iframe.current?.contentDocument
            if (doc) void doc.fonts.ready.then(() => { if (iframe.current?.contentDocument === doc) setListo(true) })
          }} />
      </>}
  </section>
}
