import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { prefijoReporteAsignatura } from '../lib/rutas-compartidas'
import type { Parcial } from '../lib/cuaderno-insumos'

const fecha = new Intl.DateTimeFormat('es-EC', { dateStyle: 'full', timeStyle: 'short', timeZone: 'America/Guayaquil' })
type Emision = { vence_en: string; token?: string }

export function CompartirReporteAsignatura({ contexto, revision, cerrar }: {
  contexto: { matricula: string; asignatura: string; trimestre: string; parcial: Parcial }
  revision: string
  cerrar: () => void
}) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const [emision, setEmision] = useState<Emision | null>(null)
  const [ocupado, setOcupado] = useState(true)
  const [aviso, setAviso] = useState('')
  const { matricula, asignatura, trimestre, parcial } = contexto

  useEffect(() => {
    dialogo.current?.showModal()
  }, [])

  useEffect(() => {
    if (!supabase) return
    const control = new AbortController()
    void supabase.rpc('gestionar_enlace_reporte', {
      p_matricula: matricula, p_asignatura: asignatura, p_trimestre: trimestre, p_parcial: parcial, p_accion: 'estado',
    }).abortSignal(control.signal).then(({ data, error }) => {
      if (control.signal.aborted) return
      if (error) setAviso('No se pudo consultar el enlace vigente.')
      else setEmision(data)
      setOcupado(false)
    })
    return () => control.abort()
  }, [matricula, asignatura, trimestre, parcial])

  async function operar(accion: 'crear' | 'revocar') {
    if (!supabase || ocupado) return
    setOcupado(true)
    setAviso('')
    try {
      const { data, error } = await supabase.rpc('gestionar_enlace_reporte', {
        p_matricula: matricula, p_asignatura: asignatura, p_trimestre: trimestre, p_parcial: parcial,
        p_accion: accion, p_revision: revision,
      })
      if (error) throw new Error(error.message)
      setEmision(accion === 'crear' ? data : null)
      setAviso(accion === 'crear' ? 'Enlace emitido.' : 'Enlace revocado.')
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'No se pudo completar la operación.')
    } finally {
      setOcupado(false)
    }
  }

  const enlace = emision?.token ? new URL(prefijoReporteAsignatura + emision.token, window.location.href).href : ''
  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('Copiado al portapapeles.')
    } catch {
      setAviso('Selecciona el enlace y cópialo manualmente.')
    }
  }

  return <dialog className="asistencia-dialogo reporte-compartir" ref={dialogo} aria-labelledby="reporte-compartir-titulo"
    onCancel={e => { e.preventDefault(); if (!ocupado) cerrar() }}>
    <div className="asistencia-dialogo-cabecera">
      <h2 id="reporte-compartir-titulo">Compartir reporte</h2>
      <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={cerrar} aria-label="Cerrar"><X size={18} /></button>
    </div>
    <p className="reporte-advertencia">Cualquier persona que reciba este enlace podrá consultar el reporte durante su vigencia. Compártalo exclusivamente con el representante autorizado.</p>
    {emision && <p>Vence el {fecha.format(new Date(emision.vence_en))} (hora de Ecuador continental).</p>}
    {emision && !enlace && <p>Para copiar un enlace nuevo, revoque el enlace vigente y genere otro.</p>}
    {enlace && <label className="reporte-enlace">Enlace temporal<input readOnly value={enlace} onFocus={e => e.target.select()} /></label>}
    <div className="reporte-acciones">
      {!emision && <button type="button" className="teachers-primary-button" disabled={ocupado}
        onClick={() => void operar('crear')}>Generar enlace</button>}
      {enlace && <>
        <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void copiar(enlace)}>Copiar enlace</button>
        <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void copiar(
          `Estimado representante, puede consultar el reporte de notas en este enlace temporal hasta el ${fecha.format(new Date(emision!.vence_en))} (hora de Ecuador continental): ${enlace}`,
        )}>Copiar mensaje para WhatsApp</button>
      </>}
      {emision && <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={() => void operar('revocar')}>Revocar enlace</button>}
    </div>
    <p role="status">{aviso || (ocupado ? 'Procesando…' : '')}</p>
  </dialog>
}
