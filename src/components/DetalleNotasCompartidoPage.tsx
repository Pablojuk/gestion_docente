import { useEffect, useState } from 'react'
import { leerDetalleNotas } from '../features/detalle-notas/datos'
import { fechaEnlaceNotas, InformeDetalleNotas } from './InformeDetalleNotas'
import type { Carga } from './PanelDocumento'

export default function DetalleNotasCompartidoPage({ token }: { token: string }) {
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof leerDetalleNotas>>>>({ estado: 'cargando' })
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    const solicitud = new AbortController()
    let reloj: number | undefined
    void leerDetalleNotas(token, solicitud.signal).then(datos => {
      if (solicitud.signal.aborted) return
      const restante = datos ? Date.parse(datos.vence_en) - Date.now() : 0
      setCarga({ estado: 'lista', datos: restante > 0 ? datos : null })
      if (restante > 0) reloj = window.setTimeout(() => setCarga({ estado: 'lista', datos: null }), restante)
    }, error => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: error instanceof Error ? error.message : 'Intenta nuevamente.' })
    })
    return () => { solicitud.abort(); window.clearTimeout(reloj) }
  }, [token, intento])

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
          <button type="button" onClick={() => { setCarga({ estado: 'cargando' }); setIntento(n => n + 1) }}>Reintentar</button>
        </div>
        : carga.datos ? <>
          <p>Copia del {fechaEnlaceNotas(carga.datos.creado_en)} (hora de Ecuador continental).</p>
          <InformeDetalleNotas informe={carga.datos.informe} />
        </> : <p role="status">El enlace ya no está disponible. Solicita un enlace vigente al docente.</p>}
  </main>
}
