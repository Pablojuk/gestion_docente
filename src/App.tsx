import { lazy, Suspense, useEffect, useState } from 'react'
import InstitutionalApp from './components/InstitutionalApp'
import { prefijoCertificado, prefijoCertificadoPublico, prefijoDetalleNotas, prefijoInformeAprendizaje, prefijoInformePublico, prefijoNotasPublicas, prefijoReporteAsignatura } from './lib/rutas-compartidas'

const CertificadoCompartido = lazy(() => import('./components/CertificadoCompartidoPage'))
const DetalleNotasCompartido = lazy(() => import('./components/DetalleNotasCompartidoPage'))
const AccesoDocumentoCompartido = lazy(() => import('./components/AccesoDocumentoCompartido'))
const InformeCompartido = lazy(() => import('./components/InformeCompartidoPage'))
const ReporteAsignaturaCompartido = lazy(() => import('./components/ReporteAsignaturaCompartidoPage'))
const NotasPublicas = lazy(() => import('./components/NotasPublicasPage'))
const hashActual = () => window.location.hash

export default function App() {
  const [token, setToken] = useState(hashActual)
  useEffect(() => {
    const actualizar = () => setToken(hashActual())
    window.addEventListener('hashchange', actualizar)
    return () => window.removeEventListener('hashchange', actualizar)
  }, [])

  if (import.meta.env.VITE_PREPRODUCCION === 'true' && token.startsWith(prefijoNotasPublicas)) {
    return <Suspense fallback={<p role="status">Abriendo notas…</p>}>
      <NotasPublicas key={token} token={token.slice(prefijoNotasPublicas.length)} />
    </Suspense>
  }
  if (import.meta.env.VITE_PREPRODUCCION === 'true' && token.startsWith(prefijoReporteAsignatura)) {
    return <Suspense fallback={<p role="status">Abriendo reporte…</p>}>
      <ReporteAsignaturaCompartido key={token} token={token.slice(prefijoReporteAsignatura.length)} />
    </Suspense>
  }

  if (import.meta.env.VITE_PREPRODUCCION === 'true' && token.startsWith(prefijoCertificadoPublico)) {
    return <Suspense fallback={<p role="status">Abriendo certificado…</p>}>
      <CertificadoCompartido key={token} token={token.slice(prefijoCertificadoPublico.length)} publico />
    </Suspense>
  }

  if (import.meta.env.VITE_PREPRODUCCION === 'true' && import.meta.env.VITE_ENLACES_INFORME_QA === 'true'
    && token.startsWith(prefijoInformePublico)) {
    return <Suspense fallback={<p role="status">Abriendo informe…</p>}>
      <InformeCompartido key={token} token={token.slice(prefijoInformePublico.length)} publico />
    </Suspense>
  }

  const compartido = token.startsWith(prefijoDetalleNotas)
    ? <DetalleNotasCompartido token={token.slice(prefijoDetalleNotas.length)} />
    : token.startsWith(prefijoCertificado) ? <CertificadoCompartido token={token.slice(prefijoCertificado.length)} />
      : token.startsWith(prefijoInformeAprendizaje) ? <InformeCompartido token={token.slice(prefijoInformeAprendizaje.length)} /> : null
  if (compartido) return <Suspense fallback={<p role="status">Abriendo documento…</p>}>
    <AccesoDocumentoCompartido key={token}>{compartido}</AccesoDocumentoCompartido>
  </Suspense>

  return <>
    {import.meta.env.VITE_PREPRODUCCION === 'true' && <p className="entorno-preproduccion">
      Preproducción Costa 2027–2028 · Datos sintéticos
    </p>}
    <InstitutionalApp />
  </>
}
