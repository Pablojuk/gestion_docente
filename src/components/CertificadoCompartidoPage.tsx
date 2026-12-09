import { useEffect, useState } from 'react'
import { leerCertificado } from '../features/certificados/enlaces'
import type { Carga } from './PanelDocumento'
import './certificados.css'

export default function CertificadoCompartidoPage({ token }: { token: string }) {
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof leerCertificado>>>>({ estado: 'cargando' })
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    const solicitud = new AbortController()
    let reloj: number | undefined
    void leerCertificado(token, solicitud.signal).then(datos => {
      if (solicitud.signal.aborted) return
      const restante = datos ? Date.parse(datos.venceEn) - Date.now() : 0
      setCarga({ estado: 'lista', datos: restante > 0 ? datos : null })
      if (restante > 0) reloj = window.setTimeout(() => setCarga({ estado: 'lista', datos: null }), restante)
    }, error => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: error instanceof Error ? error.message : 'Intenta nuevamente.' })
    })
    return () => { solicitud.abort(); window.clearTimeout(reloj) }
  }, [token, intento])

  return <main className="certificado-publico">
    <title>Certificado compartido · U.E. Emiliano Hinostroza</title>
    <meta name="robots" content="noindex,nofollow" />
    <header>
      <p>U.E. Emiliano Hinostroza</p>
      <h1>Certificado compartido</h1>
    </header>
    {carga.estado === 'cargando' ? <p role="status">Cargando certificado…</p>
      : carga.estado === 'error' ? <p role="alert">{carga.mensaje} <button type="button" className="grades-secondary-button"
          onClick={() => { setCarga({ estado: 'cargando' }); setIntento(n => n + 1) }}>Reintentar</button></p>
        : carga.datos ? <iframe title="Certificado del estudiante" className="certificado-publico-vista"
            sandbox="" referrerPolicy="no-referrer" srcDoc={carga.datos.html} />
          : <p role="status">El enlace ya no está disponible. Solicita un enlace vigente a la institución.</p>}
  </main>
}
