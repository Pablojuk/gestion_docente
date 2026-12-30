import { useCallback, useEffect, useRef, useState } from 'react'
import { Link2, Copy, RefreshCw } from 'lucide-react'
import {
  cargarDetalleNotas, generarEnlaceNotas, revocarEnlaceNotas, notasPublicasQa,
} from '../features/detalle-notas/datos'
import { ErrorDeCarga } from './FiltrosDocumento'
import { fechaEnlaceNotas, InformeDetalleNotas } from './InformeDetalleNotas'
import type { Carga } from './PanelDocumento'
import './calificaciones.css'
import './boletines.css'

const mensaje = (error: unknown) => error instanceof Error ? error.message : 'Intenta nuevamente.'

function useConsulta<T>(consultar: (signal: AbortSignal) => Promise<T>) {
  const [carga, setCarga] = useState<Carga<T>>({ estado: 'cargando' })
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    const solicitud = new AbortController()
    void consultar(solicitud.signal).then(datos => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: mensaje(error) })
    })
    return () => solicitud.abort()
  }, [consultar, intento])
  return [carga, () => {
    setCarga({ estado: 'cargando' })
    setIntento(n => n + 1)
  }] as const
}

export default function VistaDetalle({ estudiante, trimestre, materia }: { estudiante: string; trimestre: string; materia: string }) {
  const [carga, actualizar] = useConsulta(useCallback(signal => cargarDetalleNotas({
    p_matricula: estudiante, p_trimestre: trimestre, p_asignatura: materia,
  }, signal, true), [estudiante, trimestre, materia]))
  if (carga.estado === 'cargando') return <p className="grades-message" role="status">Cargando notas del estudiante…</p>
  if (carga.estado === 'error') return <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
  return <>
    <CompartirDetalleNotas vista={carga.datos} seleccion={{ p_matricula: estudiante, p_trimestre: trimestre, p_asignatura: materia }}
      actualizar={actualizar} />
    <InformeDetalleNotas informe={carga.datos.informe} />
  </>
}

function CompartirDetalleNotas({ vista, seleccion, actualizar }: {
  vista: Awaited<ReturnType<typeof cargarDetalleNotas>>
  seleccion: Parameters<typeof cargarDetalleNotas>[0]
  actualizar: () => void
}) {
  const [enlace, setEnlace] = useState<string | null>(null)
  const [vence, setVence] = useState(vista.vence_en)
  const [ocupado, setOcupado] = useState(false)
  const [estado, setEstado] = useState<{ error: boolean; texto: string } | null>(null)
  const campo = useRef<HTMLInputElement>(null)

  async function cambiar(accion: 'generar' | 'desactivar') {
    setOcupado(true)
    setEstado(null)
    try {
      if (accion === 'generar') {
        const creado = await generarEnlaceNotas(seleccion, vista.version)
        setEnlace(creado.url)
        setVence(creado.vence_en)
      } else {
        await revocarEnlaceNotas(seleccion)
        setEnlace(null)
        setVence(null)
      }
      setEstado({ error: false, texto: accion === 'generar' ? 'Enlace listo para compartir.' : 'Enlace desactivado.' })
    } catch (e) {
      setEstado({ error: true, texto: mensaje(e) })
    } finally {
      setOcupado(false)
    }
  }

  async function copiar() {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(enlace)
      setEstado({ error: false, texto: 'Enlace copiado.' })
    } catch {
      campo.current?.focus()
      campo.current?.select()
      setEstado({ error: false, texto: 'El enlace está seleccionado para copiarlo manualmente.' })
    }
  }

  return <section className="grades-directory detalle-notas-compartir">
    <header className="grades-directory-header boletines-cabecera">
      <div><h2>{notasPublicasQa ? 'Compartir detalle de notas' : 'Compartir con el representante'}</h2>
        <p>{notasPublicasQa ? 'Quien tenga el enlace podrá consultar este detalle durante siete días. Envíalo solo a la persona a quien corresponda.'
          : 'El representante vinculado debe ingresar con su cuenta verificada. El enlace vence en siete días.'}</p></div>
      <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={actualizar}><RefreshCw size={16} /> Actualizar notas</button>
    </header>
    <div className="detalle-notas-acciones">
      <button type="button" className="teachers-primary-button" disabled={ocupado} onClick={() => void cambiar('generar')}>
        <Link2 size={16} /> {vence ? 'Generar nuevo enlace' : 'Generar enlace'}
      </button>
      {vence && <button type="button" className="grades-secondary-button" disabled={ocupado}
        onClick={() => void cambiar('desactivar')}>Desactivar enlace</button>}
    </div>
    {enlace && <div className="detalle-notas-acciones">
      <input ref={campo} aria-label={notasPublicasQa ? 'Enlace del detalle de notas' : 'Enlace para el representante'}
        value={enlace} readOnly onFocus={e => e.currentTarget.select()} />
      <button type="button" className="grades-secondary-button" onClick={() => void copiar()}><Copy size={16} /> Copiar enlace</button>
    </div>}
    {vence && <p className="grades-message">Vigente hasta el {fechaEnlaceNotas(vence)} (hora de Ecuador continental). Un enlace nuevo desactiva el anterior.</p>}
    {estado && <p className="grades-message" role={estado.error ? 'alert' : 'status'}>{estado.texto}</p>}
  </section>
}
