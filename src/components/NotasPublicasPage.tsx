import { useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { leerNotasPublicas } from '../features/detalle-notas/enlaces-qa'
import { renderizarConsolidadoAsignatura } from '../features/informes/consolidado-asignatura'
import { perfilDelCuaderno } from '../lib/cuaderno-insumos'
import { logosOriginales } from '../lib/logos'
import { fechaEnlaceNotas, InformeDetalleNotas } from './InformeDetalleNotas'
import { useDocumentoCompartido } from './useDocumentoCompartido'
import './certificados.css'

const vencimiento = (datos: Awaited<ReturnType<typeof leerNotasPublicas>>) => datos.vence_en

export default function NotasPublicasPage({ token }: { token: string }) {
  const { carga, reintentar } = useDocumentoCompartido(token, leerNotasPublicas, vencimiento)
  const marco = useRef<HTMLIFrameElement>(null)
  const [verificando, setVerificando] = useState(false)
  const datos = carga.estado === 'lista' ? carga.datos : null
  const informe = datos?.documento.informes[0]
  const perfil = informe && perfilDelCuaderno(informe.curso_id, informe.asignatura_id)
  const reporte = datos?.tipo === 'reporte' && perfil
    ? renderizarConsolidadoAsignatura(datos.documento.informes, perfil, datos.documento.anual, logosOriginales) : null
  const titulo = datos?.tipo === 'detalle' ? 'Detalle de notas' : 'Reporte individual de notas'

  async function imprimir() {
    setVerificando(true)
    try {
      const actual = await leerNotasPublicas(token, AbortSignal.timeout(15000))
      if (Date.parse(actual.vence_en) > Date.now()) marco.current?.contentWindow?.print()
      else reintentar()
    } catch {
      reintentar()
    } finally {
      setVerificando(false)
    }
  }

  return <main className="certificado-publico">
    <title>{titulo} · UEEH</title>
    <meta name="robots" content="noindex, nofollow, noarchive" />
    <meta name="referrer" content="no-referrer" />
    <header><p>Unidad Educativa Emiliano Inostroza</p><h1>{titulo}</h1></header>
    {carga.estado === 'cargando' ? <p role="status">Comprobando enlace…</p>
      : carga.estado === 'error' ? <p role="alert">{carga.mensaje}{' '}
        <button type="button" className="grades-secondary-button" onClick={reintentar}>Reintentar</button></p>
        : datos && informe ? <>
          <p>Disponible hasta el {fechaEnlaceNotas(datos.vence_en)} (hora de Ecuador continental).</p>
          {datos.tipo === 'detalle' ? <InformeDetalleNotas informe={informe} />
            : reporte && <>
              <button type="button" className="teachers-primary-button" disabled={verificando} onClick={() => void imprimir()}>
                <Printer size={16} /> Imprimir / Guardar PDF
              </button>
              <iframe ref={marco} title={reporte.titulo} className="certificado-publico-vista"
                sandbox="allow-same-origin allow-modals" referrerPolicy="no-referrer" srcDoc={reporte.html} />
            </>}
        </> : <p role="status">El enlace venció.</p>}
  </main>
}
