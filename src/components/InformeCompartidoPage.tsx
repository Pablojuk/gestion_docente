import { useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { leerInforme, leerInformePublico } from '../features/informes/documentos'
import { useDocumentoCompartido } from './useDocumentoCompartido'
import './certificados.css'

const vencimiento = (datos: { vence_en: string }) => datos.vence_en

export default function InformeCompartidoPage({ token, publico = false }: { token: string; publico?: boolean }) {
  const leer = publico ? leerInformePublico : leerInforme
  const { carga, reintentar } = useDocumentoCompartido(token, leer, vencimiento)
  const marco = useRef<HTMLIFrameElement>(null)
  const [verificando, setVerificando] = useState(false)
  const [aviso, setAviso] = useState('')

  async function imprimir() {
    setVerificando(true)
    setAviso('')
    try {
      const actual = await leer(token, AbortSignal.timeout(15000))
      if (actual && Date.parse(actual.vence_en) > Date.now()) marco.current?.contentWindow?.print()
      else reintentar()
    } catch {
      setAviso('No se pudo verificar el acceso para imprimir. Intenta nuevamente.')
    } finally {
      setVerificando(false)
    }
  }

  const titulo = carga.estado === 'lista' && carga.datos?.titulo.startsWith('Reporte de notas')
    ? 'Reporte de notas' : 'Informe de aprendizaje'

  return <main className="certificado-publico">
    <title>{titulo + ' · U.E. Emiliano Hinostroza'}</title>
    {publico && <meta name="robots" content="noindex, nofollow, noarchive" />}
    <header>
      <p>U.E. Emiliano Hinostroza</p>
      <h1>{titulo}</h1>
    </header>
    {carga.estado === 'cargando' ? <p role="status">Cargando informe…</p>
      : carga.estado === 'error' ? <p role="alert">{carga.mensaje}{' '}
        <button type="button" className="grades-secondary-button" onClick={reintentar}>Reintentar</button></p>
      : carga.datos ? <>
        <button type="button" className="teachers-primary-button" disabled={verificando} onClick={() => void imprimir()}>
          <Printer size={16} /> Imprimir / Guardar PDF
        </button>
        {aviso && <p role="alert">{aviso}</p>}
        <iframe ref={marco} title="Informe del estudiante" className="certificado-publico-vista"
          sandbox="allow-same-origin allow-modals" referrerPolicy="no-referrer" srcDoc={carga.datos.html} />
      </> : <p role="status">{publico ? 'El enlace del informe no está disponible.'
        : 'El informe no está disponible para esta cuenta o el enlace ya venció. Consulta con Rectorado.'}</p>}
  </main>
}
