import { useState, type FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import { rangoTrimestre, type FechasLectivas } from '../lib/asistencia'

export function CalendarioTrimestre({ periodo, trimestre, editable, ocupado, alGuardar }: {
  periodo: FechasLectivas & { id_periodo: string }
  trimestre: FechasLectivas & { id_trimestre: string; nombre: string }
  editable: boolean
  ocupado: boolean
  alGuardar: (inicio: string, fin: string) => void
}) {
  const [editando, setEditando] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const rango = rangoTrimestre(periodo, trimestre)

  async function guardar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !editable || guardando || ocupado) return
    const campos = new FormData(event.currentTarget)
    const inicio = String(campos.get('inicio'))
    const fin = String(campos.get('fin'))
    if (inicio > fin) { setMensaje('La fecha de fin debe ser igual o posterior a la de inicio.'); return }
    setGuardando(true)
    setMensaje('')
    try {
      const { error } = await supabase.rpc('guardar_calendario_trimestre', {
        p_periodo: periodo.id_periodo, p_trimestre: trimestre.id_trimestre, p_inicio: inicio, p_fin: fin,
      })
      if (error) {
        setMensaje(error.code === 'P0001' ? error.message : 'No se pudo guardar el calendario del trimestre.')
        return
      }
      alGuardar(inicio, fin)
      setEditando(false)
    } catch {
      setMensaje('No se pudo confirmar el guardado. Comprueba la conexión.')
    } finally {
      setGuardando(false)
    }
  }

  return <section className="grades-directory asistencia-herramientas" aria-label="Calendario del trimestre">
    <div className="asistencia-contexto"><strong>{trimestre.nombre}</strong>
      <span>{rango ? `${rango.inicio.split('-').reverse().join('/')} – ${rango.fin.split('-').reverse().join('/')}`
        : 'Calendario pendiente de configurar para este trimestre.'}</span></div>
    {editable && !editando && <button type="button" className="grades-secondary-button" disabled={ocupado}
      onClick={() => setEditando(true)}>{rango ? 'Editar fechas del trimestre' : 'Configurar fechas del trimestre'}</button>}
    {editable && editando && <form className="asistencia-acciones" onSubmit={guardar}>
      <label>Inicio del trimestre<input type="date" name="inicio" required disabled={guardando || ocupado}
        min={periodo.fecha_inicio ?? undefined} max={periodo.fecha_fin ?? undefined} defaultValue={trimestre.fecha_inicio ?? ''} /></label>
      <label>Fin del trimestre<input type="date" name="fin" required disabled={guardando || ocupado}
        min={periodo.fecha_inicio ?? undefined} max={periodo.fecha_fin ?? undefined} defaultValue={trimestre.fecha_fin ?? ''} /></label>
      <button type="submit" className="grades-secondary-button grades-save" disabled={guardando || ocupado}>Guardar fechas</button>
      <button type="button" className="grades-secondary-button" disabled={guardando}
        onClick={() => { setEditando(false); setMensaje('') }}>Cancelar</button>
    </form>}
    {mensaje && <p role="alert" className="grades-message">{mensaje}</p>}
  </section>
}
