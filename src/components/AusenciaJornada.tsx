import { useState } from 'react'
import { supabase } from '../lib/supabase'
import type { AlumnoAsistencia } from '../features/asistencia/repository'

type Sesion = { sesion: string; hora: number; asignatura: string; anterior: { estado: string; observacion: string } | null }
type Vista = { sesiones: Sesion[]; revision: string; alcance: string }
type Evento = { id: string; rol: string; registrada_en: string; revertida_en: string | null; sesiones: number }
const estados: Record<string, string> = { P: 'Presente', AT: 'Atraso', FI: 'Falta injustificada', FJ: 'Falta justificada' }
const formatoFecha = new Intl.DateTimeFormat('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' })

export function AusenciaJornada({ alumnos, desde, hasta, alCambiar }: {
  alumnos: Pick<AlumnoAsistencia, 'id' | 'nombre'>[]; desde: string; hasta: string; alCambiar: () => void
}) {
  const [matricula, setMatricula] = useState('')
  const [fecha, setFecha] = useState(hasta)
  const [estado, setEstado] = useState('FI')
  const [observacion, setObservacion] = useState('')
  const [confirmar, setConfirmar] = useState(false)
  const [vista, setVista] = useState<Vista | null>(null)
  const [historial, setHistorial] = useState<Evento[]>([])
  const [aviso, setAviso] = useState<{ texto: string; error: boolean } | null>(null)
  const [ocupado, setOcupado] = useState(false)

  function seleccionar() {
    setVista(null)
    setHistorial([])
    setConfirmar(false)
    setAviso(null)
  }

  async function operar(accion: 'prever' | 'registrar' | 'revertir', evento?: string) {
    const client = supabase
    if (!client || ocupado) return
    setOcupado(true)
    setAviso(null)
    try {
      if (accion !== 'prever') {
        const { data, error } = await client.rpc('ausencia_jornada', {
          p_matricula: matricula, p_fecha: fecha, p_accion: accion, p_estado: estado,
          p_observacion: observacion.trim(), p_revision: vista?.revision, p_confirmar: confirmar, p_rectificacion: evento,
        })
        if (error) throw new Error(error.message)
        const cantidad = Number(data?.cantidad ?? 0)
        setAviso({ error: false, texto: cantidad
          ? `${accion === 'revertir' ? 'Reversión aplicada' : 'Ausencia registrada'} en ${cantidad} sesión(es).`
          : 'Las marcas ya estaban actualizadas.' })
        setConfirmar(false)
        if (cantidad) alCambiar()
      }
      const [previa, actividad] = await Promise.all([
        client.rpc('ausencia_jornada', { p_matricula: matricula, p_fecha: fecha, p_accion: 'prever' }),
        client.rpc('ausencia_jornada', { p_matricula: matricula, p_fecha: fecha, p_accion: 'historial' }),
      ])
      if (previa.error || actividad.error) throw new Error(previa.error?.message ?? actividad.error?.message)
      setVista(previa.data as Vista)
      setHistorial(actividad.data ?? [])
    } catch (error) {
      setVista(null)
      setAviso({ error: true, texto: error instanceof Error ? error.message : 'No se pudo comprobar el registro.' })
    } finally { setOcupado(false) }
  }

  const discrepancias = vista?.sesiones.filter(s => s.anterior
    && (s.anterior.estado !== estado || s.anterior.observacion !== observacion.trim())).length ?? 0
  const cambios = vista?.sesiones.some(s => !s.anterior || s.anterior.estado !== estado || s.anterior.observacion !== observacion.trim())
  return <form onSubmit={event => { event.preventDefault(); void operar('prever') }}>
    <fieldset disabled={ocupado}>
      <div className="asistencia-campos">
        <label>Estudiante<select required value={matricula} onChange={event => { setMatricula(event.target.value); seleccionar() }}>
          <option value="">Selecciona un estudiante</option>
          {alumnos.map(alumno => <option key={alumno.id} value={alumno.id}>{alumno.nombre}</option>)}
        </select></label>
        <label>Fecha<input required type="date" min={desde} max={hasta} value={fecha}
          onChange={event => { setFecha(event.target.value); seleccionar() }} /></label>
        <label>Estado<select value={estado} onChange={event => { setEstado(event.target.value); setConfirmar(false) }}>
          <option value="FI">{estados.FI}</option><option value="FJ">{estados.FJ}</option>
        </select></label>
      </div>
      <label>Justificación u observación<textarea maxLength={160} value={observacion}
        onChange={event => { setObservacion(event.target.value); setConfirmar(false) }} /></label>
      <button type="submit" className="grades-secondary-button">Ver sesiones afectadas</button>
      {vista && <section aria-label="Sesiones de la jornada">
        <p>{vista.alcance === 'Docente'
          ? 'El registro afecta únicamente a las sesiones de tus propias asignaciones.'
          : 'El registro afecta a las sesiones del grupo.'} Sesiones incluidas: {vista.sesiones.length}.</p>
        {vista.sesiones.length ? <ul>{vista.sesiones.map(sesion => <li key={sesion.sesion}>
          {sesion.hora}.ª hora · {sesion.asignatura} · {sesion.anterior
            ? [estados[sesion.anterior.estado], sesion.anterior.observacion].filter(Boolean).join(' · ') : 'Sin marca registrada'}
        </li>)}</ul> : <p>No hay sesiones de horario guardadas para esta jornada.</p>}
        {discrepancias > 0 && <label className="asistencia-casilla">
          <input type="checkbox" checked={confirmar} onChange={e => setConfirmar(e.target.checked)} />
          Confirmo el reemplazo de {discrepancias} marca(s) existente(s).
        </label>}
        <button type="button" className="grades-secondary-button grades-save" disabled={!cambios || (discrepancias > 0 && !confirmar)}
          onClick={() => void operar('registrar')}>Confirmar ausencia</button>
      </section>}
      {!!historial.length && <section>
        <h3>Historial de la jornada</h3>
        <ul>{historial.map(evento => <li key={evento.id}>
          {formatoFecha.format(new Date(evento.registrada_en))} · {evento.rol} · {evento.sesiones} sesión(es){' '}
          {evento.revertida_en ? '· Revertido' : <button type="button" className="grades-secondary-button"
            onClick={() => { if (window.confirm('¿Restaurar las marcas que estaban antes de este registro?')) void operar('revertir', evento.id) }}>
            Revertir
          </button>}
        </li>)}</ul>
      </section>}
    </fieldset>
    {aviso && <p role={aviso.error ? 'alert' : 'status'}>{aviso.texto}</p>}
  </form>
}
