import { useEffect, useState } from 'react'
import { cargarHistorial } from '../features/documentos/historial'
import { ErrorDeCarga } from './FiltrosDocumento'
import type { Carga } from './PanelDocumento'
import './calificaciones.css'
import './boletines.css'

const tipos = { boletin: 'Boletín', certificado: 'Certificado', informe: 'Informe de aprendizaje' }
const acciones = { pdf: 'Impresión / PDF solicitado', excel: 'Descarga de Excel iniciada',
  compartir: 'Enlace generado', revocar: 'Enlace revocado' }

const fecha = new Intl.DateTimeFormat('es-EC', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Guayaquil',
})

export default function HistorialDocumentalPage({ canManage }: { canManage: boolean }) {
  const [pagina, setPagina] = useState(0)
  const [tipo, setTipo] = useState('')
  const [intento, setIntento] = useState(0)
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof cargarHistorial>>>>({ estado: 'cargando' })
  useEffect(() => {
    const solicitud = new AbortController()
    void cargarHistorial(pagina, tipo, solicitud.signal).then(datos => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: error instanceof Error ? error.message : 'Intenta nuevamente.' })
    })
    return () => solicitud.abort()
  }, [pagina, tipo, intento])

  function cambiarPagina(n: number) {
    setCarga({ estado: 'cargando' })
    setPagina(n)
  }

  return <section className="documentos-page">
    <header className="page-heading"><div><h1>Historial documental</h1>
      <p>{canManage ? 'Consulta la actividad documental de la institución.' : 'Consulta tu actividad documental.'} El historial registra la solicitud de impresión y el inicio de la descarga y la gestión de enlaces de informes.</p>
    </div></header>
    {canManage && <div className="grades-directory boletines-filtros">
      <label><span>Tipo de documento</span><select className="grades-filter" value={tipo} onChange={e => {
        setTipo(e.target.value)
        cambiarPagina(0)
      }}>
        <option value="">Todos los documentos</option><option value="boletin">Boletines</option><option value="certificado">Certificados</option>
        <option value="informe">Informes de aprendizaje</option>
      </select></label>
    </div>}
    <section className="grades-directory" aria-label="Actividad documental">
      {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando actividad…</p>
        : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={() => {
          setCarga({ estado: 'cargando' })
          setIntento(n => n + 1)
        }} />
        : <>
          {carga.datos.filas.length === 0 ? <p className="grades-message">Todavía no hay actividad para esta selección.</p>
            : <div className="grades-table-wrap"><table className="grades-table">
              <thead><tr><th scope="col">Fecha y hora (Ecuador)</th><th scope="col">Tipo</th><th scope="col">Documento</th><th scope="col">Acción</th></tr></thead>
              <tbody>{carga.datos.filas.map(fila => <tr key={fila.id}>
                <td>{fecha.format(new Date(fila.creado_en))}</td><td>{tipos[fila.tipo]}</td>
                <td>{fila.documento}</td><td>{acciones[fila.accion]}</td>
              </tr>)}</tbody>
            </table></div>}
          {(pagina > 0 || carga.datos.siguiente) && <div className="grades-pagination">
            <button type="button" disabled={pagina === 0} onClick={() => cambiarPagina(pagina - 1)}>Anterior</button>
            <span>Página {pagina + 1}</span>
            <button type="button" disabled={!carga.datos.siguiente} onClick={() => cambiarPagina(pagina + 1)}>Siguiente</button>
          </div>}
        </>}
    </section>
  </section>
}
