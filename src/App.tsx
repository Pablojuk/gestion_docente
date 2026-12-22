import { lazy, Suspense, useEffect, useState } from 'react'
import InstitutionalApp from './components/InstitutionalApp'
import { prefijoCertificado, prefijoDetalleNotas, prefijoInformeAprendizaje } from './lib/rutas-compartidas'

const CertificadoCompartido = lazy(() => import('./components/CertificadoCompartidoPage'))
const DetalleNotasCompartido = lazy(() => import('./components/DetalleNotasCompartidoPage'))
const AccesoDocumentoCompartido = lazy(() => import('./components/AccesoDocumentoCompartido'))
const InformeCompartido = lazy(() => import('./components/InformeCompartidoPage'))
const hashActual = () => window.location.hash

export default function App() {
  const [token, setToken] = useState(hashActual)
  useEffect(() => {
    const actualizar = () => setToken(hashActual())
    window.addEventListener('hashchange', actualizar)
    return () => window.removeEventListener('hashchange', actualizar)
  }, [])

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
