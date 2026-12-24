import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Download, FileSpreadsheet, Printer, RefreshCw } from 'lucide-react'
import { registrarDocumento, type TipoDocumento } from '../features/documentos/historial'
import './boletines.css'

export type Carga<T> = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'lista'; datos: T }
export type DocumentoImprimible = { titulo: string; nombrePdf: string; html: string }

export function PanelDocumento({ titulo, detalle, estado, carga, actualizar, tipo = 'boletin', soloConsulta = false, acciones }: {
  titulo: string; detalle: string; estado: string
  carga: Carga<DocumentoImprimible>; actualizar?: () => void; tipo?: TipoDocumento; soloConsulta?: boolean; acciones?: ReactNode
}) {
  const [listo, setListo] = useState(false)
  const [exportando, setExportando] = useState(false)
  const [aviso, setAviso] = useState('')
  const iframe = useRef<HTMLIFrameElement>(null)
  const nombrePdf = carga.estado === 'lista' ? carga.datos.nombrePdf : null
  useEffect(() => {
    setListo(false)
    setAviso('')
    if (!nombrePdf) return
    // El diálogo de impresión puede tomar el nombre del título de la pestaña.
    const tituloAnterior = document.title
    document.title = nombrePdf
    return () => { document.title = tituloAnterior }
  }, [nombrePdf])

  function registrar(accion: 'pdf' | 'excel', nombre: string) {
    void registrarDocumento(tipo, accion, nombre).catch(() => setAviso('No se pudo registrar la actividad en el historial.'))
  }

  function imprimir() {
    const vista = iframe.current?.contentWindow
    if (!vista || !nombrePdf) return
    setAviso('')
    vista.print()
    registrar('pdf', nombrePdf)
  }

  async function exportar() {
    if (carga.estado !== 'lista' || exportando) return
    setExportando(true)
    setAviso('')
    try {
      const { descargarExcelBoletin } = await import('../features/boletines/excel')
      const { html, nombrePdf } = carga.datos
      await descargarExcelBoletin(html, nombrePdf)
      registrar('excel', nombrePdf)
    } catch {
      setAviso('No se pudo preparar el boletín en Excel. Intenta nuevamente.')
    } finally {
      setExportando(false)
    }
  }

  return <section className="grades-directory">
    <header className="grades-directory-header boletines-cabecera">
      <div><h2>{titulo}</h2><p>{detalle}</p></div>
      <div className="boletines-acciones">
        <button type="button" className="grades-secondary-button" disabled={!actualizar || carga.estado === 'cargando'}
          onClick={() => { setListo(false); actualizar?.() }}><RefreshCw size={16} /> Actualizar</button>
        {!soloConsulta && tipo === 'boletin' && <button type="button" className="grades-secondary-button"
          disabled={exportando || carga.estado !== 'lista'} onClick={() => void exportar()}>
          <FileSpreadsheet size={16} /> {exportando ? 'Preparando Excel…' : 'Descargar Excel'}
        </button>}
        {!soloConsulta && acciones && <button type="button" className="grades-secondary-button" disabled={!listo || carga.estado !== 'lista'}
          title="Elige Guardar como PDF en el diálogo del navegador" onClick={imprimir}><Download size={16} /> Descargar PDF</button>}
        {!soloConsulta && <button type="button" className={acciones ? "grades-secondary-button" : "teachers-primary-button"} disabled={!listo || carga.estado !== 'lista'}
          onClick={imprimir}><Printer size={16} /> {acciones ? 'Imprimir' : 'Imprimir / Guardar PDF'}</button>}
        {acciones}
      </div>
    </header>
    {aviso && <p className="grades-message" role="status">{aviso}</p>}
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
