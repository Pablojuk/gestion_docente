import { leerCertificado, leerCertificadoPublico } from '../features/certificados/enlaces'
import { useDocumentoCompartido } from './useDocumentoCompartido'
import './certificados.css'

const vencimiento = (datos: { venceEn: string }) => datos.venceEn

export default function CertificadoCompartidoPage({ token, publico = false }: { token: string; publico?: boolean }) {
  const { carga, reintentar } = useDocumentoCompartido(token, publico ? leerCertificadoPublico : leerCertificado, vencimiento)

  return <main className="certificado-publico">
    <title>Certificado compartido · U.E. Emiliano Hinostroza</title>
    <meta name="robots" content="noindex,nofollow,noarchive" />
    <header>
      <p>U.E. Emiliano Hinostroza</p>
      <h1>Certificado compartido</h1>
    </header>
    {carga.estado === 'cargando' ? <p role="status">Cargando certificado…</p>
      : carga.estado === 'error' ? <p role="alert">{carga.mensaje} <button type="button" className="grades-secondary-button"
          onClick={reintentar}>Reintentar</button></p>
        : carga.datos ? <iframe title="Certificado del estudiante" className="certificado-publico-vista"
            sandbox="" referrerPolicy="no-referrer" srcDoc={carga.datos.html} />
          : <p role="status">{publico ? 'El enlace venció. Solicita uno nuevo al docente.'
            : 'El documento no está disponible para esta cuenta o el enlace ya venció. Consulta con Rectorado.'}</p>}
  </main>
}
