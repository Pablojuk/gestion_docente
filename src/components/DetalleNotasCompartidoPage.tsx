import { leerDetalleNotas } from '../features/detalle-notas/datos'
import { fechaEnlaceNotas, InformeDetalleNotas } from './InformeDetalleNotas'
import { useDocumentoCompartido } from './useDocumentoCompartido'

const vencimiento = (datos: { vence_en: string }) => datos.vence_en

export default function DetalleNotasCompartidoPage({ token }: { token: string }) {
  const { carga, reintentar } = useDocumentoCompartido(token, leerDetalleNotas, vencimiento)

  return <main className="detalle-notas-publico">
    <title>Detalle de notas · U.E. Emiliano Hinostroza</title>
    <meta name="robots" content="noindex,nofollow,noarchive" />
    <meta name="referrer" content="no-referrer" />
    <header>
      <p>U.E. Emiliano Hinostroza</p>
      <h1>Detalle de notas</h1>
    </header>
    {carga.estado === 'cargando' ? <p role="status">Cargando notas…</p>
      : carga.estado === 'error' ? <div role="alert">{carga.mensaje}{' '}
          <button type="button" onClick={reintentar}>Reintentar</button>
        </div>
        : carga.datos ? <>
          <p>Copia del {fechaEnlaceNotas(carga.datos.creado_en)} (hora de Ecuador continental).</p>
          <InformeDetalleNotas informe={carga.datos.informe} />
        </> : <p role="status">El documento no está disponible para esta cuenta o el enlace ya venció. Consulta con Rectorado.</p>}
  </main>
}
