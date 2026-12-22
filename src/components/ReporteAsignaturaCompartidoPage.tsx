import { useRef, useState } from 'react'
import { Printer } from 'lucide-react'
import { renderizarReporteAsignatura, type ReporteAsignatura } from '../features/informes/reporte-asignatura'
import { logosOriginales } from '../lib/logos'
import { useDocumentoCompartido } from './useDocumentoCompartido'
import './certificados.css'

type Lectura = { estado: 'vigente'; informe: ReporteAsignatura; vence_en: string }

const mensajes = {
  invalido: 'El enlace del reporte es inválido.',
  revocado: 'El enlace del reporte fue revocado.',
  vencido: 'El enlace del reporte venció. Solicita uno nuevo al docente.',
  limitado: 'Se alcanzó el límite de consultas. Intenta de nuevo en un minuto.',
}
const fecha = new Intl.DateTimeFormat('es-EC', { dateStyle: 'long', timeStyle: 'short', timeZone: 'America/Guayaquil' })
const vencimiento = (datos: Lectura) => datos.vence_en

async function leer(token: string, signal: AbortSignal): Promise<Lectura> {
  if (!/^[0-9a-f]{64}$/.test(token)) throw new Error(mensajes.invalido)
  const url = import.meta.env.VITE_SUPABASE_URL
  const clave = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
  const respuesta = await fetch(new URL('/rest/v1/rpc/leer_enlace_reporte', url), {
    method: 'POST',
    headers: {
      apikey: clave, 'Content-Type': 'application/json',
      ...(clave.startsWith('eyJ') ? { Authorization: `Bearer ${clave}` } : {}),
    },
    body: JSON.stringify({ p_token: token }),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
    cache: 'no-store',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    redirect: 'error',
  })
  if (!respuesta.ok) throw new Error('No se pudo comprobar el enlace. Intenta nuevamente.')
  const datos = await respuesta.json() as Lectura | { estado: keyof typeof mensajes }
  if (datos.estado !== 'vigente') throw new Error(mensajes[datos.estado] ?? mensajes.invalido)
  return datos
}

export default function ReporteAsignaturaCompartidoPage({ token }: { token: string }) {
  const { carga, reintentar } = useDocumentoCompartido(token, leer, vencimiento)
  const marco = useRef<HTMLIFrameElement>(null)
  const [verificando, setVerificando] = useState(false)
  const datos = carga.estado === 'lista' ? carga.datos : null
  const documento = datos && renderizarReporteAsignatura(datos.informe, logosOriginales)

  async function imprimir() {
    setVerificando(true)
    try {
      const actual = await leer(token, AbortSignal.timeout(15000))
      if (Date.parse(actual.vence_en) > Date.now()) marco.current?.contentWindow?.print()
      else reintentar()
    } catch {
      reintentar()
    } finally { setVerificando(false) }
  }

  return <main className="certificado-publico">
    <title>Reporte individual de notas · UEEH</title>
    <meta name="robots" content="noindex, nofollow, noarchive" />
    <header><p>Unidad Educativa Emiliano Hinostroza</p><h1>Reporte individual de notas</h1></header>
    {carga.estado === 'cargando' ? <p role="status">Comprobando enlace…</p>
      : carga.estado === 'error' ? <p role="alert">{carga.mensaje}{' '}
        <button type="button" className="grades-secondary-button" onClick={reintentar}>Reintentar</button></p>
      : datos && documento ? <>
        <p>El enlace vence el {fecha.format(new Date(datos.vence_en))} (hora de Ecuador continental).</p>
        <button type="button" className="teachers-primary-button" disabled={verificando} onClick={() => void imprimir()}>
          <Printer size={16} /> Imprimir / Guardar PDF
        </button>
        <iframe ref={marco} title={documento.titulo} className="certificado-publico-vista"
          sandbox="allow-same-origin allow-modals" referrerPolicy="no-referrer" srcDoc={documento.html} />
      </> : <p role="status">{mensajes.vencido}</p>}
  </main>
}
