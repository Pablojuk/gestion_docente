import { lazy, Suspense, useEffect, useState } from 'react'
import { prefijoCertificado, prefijoDetalleNotas } from './lib/rutas-compartidas'

const InstitutionalApp = lazy(() => import('./components/InstitutionalApp'))
const CertificadoCompartido = lazy(() => import('./components/CertificadoCompartidoPage'))
const DetalleNotasCompartido = lazy(() => import('./components/DetalleNotasCompartidoPage'))
const hashActual = () => window.location.hash

export default function App() {
  const [token, setToken] = useState(hashActual)
  useEffect(() => {
    const actualizar = () => setToken(hashActual())
    window.addEventListener('hashchange', actualizar)
    return () => window.removeEventListener('hashchange', actualizar)
  }, [])

  if (token.startsWith(prefijoDetalleNotas)) return <Suspense fallback={<p role="status">Cargando notas…</p>}>
    <DetalleNotasCompartido key={token} token={token.slice(prefijoDetalleNotas.length)} />
  </Suspense>

  if (token.startsWith(prefijoCertificado)) return <Suspense fallback={<p role="status">Cargando certificado…</p>}>
    <CertificadoCompartido key={token} token={token.slice(prefijoCertificado.length)} />
  </Suspense>

  return <Suspense fallback={<main className="loading-screen"><p role="status">Preparando tu espacio académico…</p></main>}>
    <InstitutionalApp />
  </Suspense>
}
