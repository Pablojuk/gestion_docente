import { useEffect, useState, type FormEvent } from 'react'
import { bloquesJornada, diaDeSemana, diasSemana, hoyEcuador, planDelDia, type Jornada, type Plan } from '../features/horario/jornadas'
import { cargarPlanificacion, ejecutarPlanificacion, listarJornadas, type AsignacionHorario, type BloqueDocente } from '../features/horario/repository'
import { PlanEditor, VistaPrevia } from './JornadasPanel'

const info = (a: AsignacionHorario) => `${a.docente.apellidos}, ${a.docente.nombres} · ${a.asignatura.nombre} · ${a.curso.nombre} ${a.paralelo.nombre}`
type Datos = Awaited<ReturnType<typeof cargarPlanificacion>>
const estadoInicial = { asignacion: '', dia: 1, primero: 1, ultimo: 1, desde: hoyEcuador(), hasta: '', reemplaza: null as string | null }

export function HorariosAdminPanel({ periodo, revision }: { periodo: string; revision: number }) {
  const [jornadas, setJornadas] = useState<Jornada[]>([])
  const [id, setId] = useState('')
  const [datos, setDatos] = useState<Datos>()
  const [version, setVersion] = useState(0)
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string }>()
  useEffect(() => {
    let vigente = true
    void listarJornadas(periodo).then(lista => {
      if (!vigente) return
      const publicadas = lista.filter(j => j.estado === 'publicada')
      setJornadas(publicadas)
      setId(actual => publicadas.some(j => j.id === actual) ? actual : publicadas[0]?.id ?? '')
    }, () => { if (vigente) setMensaje({ error: true, texto: 'No se pudieron consultar las jornadas.' }) })
    return () => { vigente = false }
  }, [periodo, revision])
  useEffect(() => {
    if (!id) return
    let vigente = true
    void cargarPlanificacion(periodo, id).then(v => { if (vigente) setDatos(v) },
      () => { if (vigente) setMensaje({ error: true, texto: 'No se pudieron cargar los bloques horarios.' }) })
    return () => { vigente = false }
  }, [id, periodo, revision, version])

  const jornada = jornadas.find(j => j.id === id)
  return <section className="grades-directory horario-panel">
    <h2>Administración de horarios</h2>
    {!jornadas.length && <p>Publica una jornada antes de asignar bloques.</p>}
    {!!jornadas.length && <label>Jornada publicada <select value={id} onChange={e => { setDatos(undefined); setId(e.target.value) }}>
      {jornadas.map(j => <option key={j.id} value={j.id}>{j.nombre} · {j.desde}{j.hasta ? `–${j.hasta}` : ''}</option>)}
    </select></label>}
    {jornada && datos && <Edicion key={jornada.id} jornada={jornada} jornadas={jornadas} datos={datos} cambio={() => setVersion(v => v + 1)} />}
    {mensaje && <p role={mensaje.error ? 'alert' : 'status'}>{mensaje.texto}</p>}
  </section>
}

function Edicion({ jornada, jornadas, datos, cambio }: { jornada: Jornada; jornadas: Jornada[]; datos: Datos; cambio: () => void }) {
  const [form, setForm] = useState({ ...estadoInicial, dia: jornada.configuracion.dias[0], desde: jornada.desde > hoyEcuador() ? jornada.desde : hoyEcuador() })
  const [filtro, setFiltro] = useState('')
  const [busy, setBusy] = useState(false)
  const [mensaje, setMensaje] = useState('')
  const [error, setError] = useState(false)
  const [fecha, setFecha] = useState(form.desde)
  const [motivo, setMotivo] = useState('')
  const [especial, setEspecial] = useState<Plan | null>(null)
  const [origen, setOrigen] = useState('')
  const plan = planDelDia(jornada.configuracion, form.dia)
  const periodos = plan ? Array.from({ length: plan.cantidad }, (_, i) => i + 1) : []
  const asignaciones = new Map(datos.asignaciones.map(a => [a.id_asignacion, a]))
  const filas = datos.bloques.filter(h => infoSiDisponible(h).toLowerCase().includes(filtro.trim().toLowerCase()))
  function infoSiDisponible(h: BloqueDocente) {
    const asignacion = asignaciones.get(h.asignacion_id)
    return asignacion ? info(asignacion) : h.asignacion_id
  }

  async function ejecutar(accion: Parameters<typeof ejecutarPlanificacion>[0], parametros: Record<string, unknown>, exito: string) {
    if (busy) return
    setBusy(true)
    setMensaje('')
    setError(false)
    try {
      const resultado = await ejecutarPlanificacion(accion, parametros)
      if (resultado === false) throw new Error('La vigencia elegida no modifica el bloque.')
      setMensaje(accion === 'copiar_semana_horario' ? `Bloques copiados: ${String(resultado)}.` : exito)
      cambio()
    } catch (cause) {
      setError(true)
      setMensaje(cause && typeof cause === 'object' && 'message' in cause ? String(cause.message) : 'No se confirmó el cambio.')
    } finally {
      setBusy(false)
    }
  }

  function guardar(e: FormEvent) {
    e.preventDefault()
    if (form.reemplaza && !window.confirm('¿Finalizar el bloque anterior y activar el nuevo desde la fecha elegida?')) return
    void ejecutar('guardar_bloques_horario', {
      p_jornada: jornada.id, p_asignacion: form.asignacion, p_dia: form.dia, p_primero: form.primero,
      p_ultimo: form.ultimo, p_desde: form.desde, p_hasta: form.hasta || null, p_reemplaza: form.reemplaza,
    }, 'Horario guardado.')
  }

  return <>
    <form onSubmit={guardar}><fieldset disabled={busy}>
      <h3>{form.reemplaza ? 'Reemplazar bloque desde una fecha' : 'Asignar períodos de clase'}</h3>
      <label>Docente, asignatura y grupo<select required value={form.asignacion} onChange={e => setForm({ ...form, asignacion: e.target.value })}>
        <option value="">Seleccionar asignación</option>
        {datos.asignaciones.filter(a => a.activo && a.docente.activo).map(a => <option key={a.id_asignacion} value={a.id_asignacion}>{info(a)}</option>)}
      </select></label>
      <div className="horario-campos">
        <label>Día<select value={form.dia} onChange={e => setForm({ ...form, dia: Number(e.target.value), primero: 1, ultimo: 1 })}>
          {jornada.configuracion.dias.map(d => <option key={d} value={d}>{diasSemana[d - 1]}</option>)}
        </select></label>
        <label>Primer período<select value={form.primero} onChange={e => setForm({ ...form, primero: Number(e.target.value), ultimo: Number(e.target.value) })}>
          {periodos.map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Último período<select value={form.ultimo} onChange={e => setForm({ ...form, ultimo: Number(e.target.value) })}>
          {periodos.filter(n => n >= form.primero).map(n => <option key={n}>{n}</option>)}</select></label>
        <label>Desde<input type="date" required value={form.desde} onChange={e => setForm({ ...form, desde: e.target.value })} /></label>
        <label>Hasta, excluido<input type="date" value={form.hasta} onChange={e => setForm({ ...form, hasta: e.target.value })} /></label>
      </div>
      <button className="grades-secondary-button" type="submit">Guardar bloques</button>
      {form.reemplaza && <button className="grades-secondary-button" type="button" onClick={() => setForm({ ...form, reemplaza: null })}>Cancelar edición</button>}
    </fieldset></form>
    <h3>Horario por asignación</h3>
    <label>Filtrar por docente o grupo<input value={filtro} onChange={e => setFiltro(e.target.value)} /></label>
    <p>{filas.filter(h => h.desde <= form.desde && h.hasta > form.desde && (!jornada.hasta || form.desde < jornada.hasta)).length} períodos semanales vigentes en la fecha seleccionada.</p>
    <ul className="horario-versiones">{filas.map(h => <li key={h.id}>
      <span>{diasSemana[h.dia - 1]} · período {h.ordinal} · {infoSiDisponible(h)} · {h.desde}–{h.hasta}</span>
      <div className="horario-acciones"><button className="grades-secondary-button" type="button" disabled={busy} onClick={() => setForm({
        ...form, asignacion: h.asignacion_id, dia: h.dia, primero: h.ordinal, ultimo: h.ordinal, reemplaza: h.id,
      })}>Modificar desde fecha</button>
      <button className="grades-secondary-button" type="button" disabled={busy} onClick={() => {
        if (!window.confirm(`¿Finalizar la vigencia desde ${form.desde}?`)) return
        void ejecutar('finalizar_bloque_horario', { p_id: h.id, p_fecha: form.desde }, 'Vigencia finalizada.')
      }}>Finalizar</button></div>
    </li>)}</ul>
    <details><summary>Copiar horario semanal</summary>
      <label>Jornada de origen<select value={origen} onChange={e => setOrigen(e.target.value)}>
        <option value="">Seleccionar</option>{jornadas.filter(j => j.id !== jornada.id).map(j => <option key={j.id} value={j.id}>{j.nombre} · {j.desde}</option>)}
      </select></label>
      <button className="grades-secondary-button" type="button" disabled={!origen || busy} onClick={() => {
        if (!window.confirm(`¿Copiar los bloques vigentes a partir de ${form.desde}?`)) return
        void ejecutar('copiar_semana_horario', { p_origen: origen, p_destino: jornada.id, p_desde: form.desde, p_hasta: form.hasta || null }, 'Horario copiado.')
      }}>Copiar y validar</button>
    </details>
    <details><summary>Feriados, suspensiones y jornadas especiales</summary>
      <label>Fecha de excepción<input type="date" value={fecha} onChange={e => { setFecha(e.target.value); setEspecial(null) }} /></label>
      <label>Motivo<input maxLength={120} value={motivo} onChange={e => setMotivo(e.target.value)} /></label>
      <label><input type="checkbox" checked={Boolean(especial)} onChange={e => setEspecial(e.target.checked
        ? planDelDia(jornada.configuracion, diaDeSemana(fecha)) ?? jornada.configuracion.base : null)} />Definir jornada especial en lugar de suspender</label>
      {especial && <PlanEditor plan={especial} change={setEspecial} />}
      <button className="grades-secondary-button" type="button" disabled={busy || !fecha || !motivo.trim()} onClick={() => {
        if (especial) {
          try { bloquesJornada(especial) } catch { setError(true); setMensaje('Revisa el plan de la jornada especial.'); return }
        }
        void ejecutar('configurar_excepcion_horario', { p_jornada: jornada.id, p_fecha: fecha, p_motivo: motivo, p_plan: especial }, 'Excepción registrada.')
      }}>Aplicar excepción</button>
      <ul className="horario-versiones">{datos.excepciones.map(e => <li key={e.fecha}><span>{e.fecha} · {e.motivo} · {e.plan ? 'Jornada especial' : 'Suspensión'}</span>
        <button className="grades-secondary-button" type="button" disabled={busy} onClick={() => {
          if (!window.confirm('¿Retirar esta excepción?')) return
          void ejecutar('configurar_excepcion_horario', { p_jornada: jornada.id, p_fecha: e.fecha, p_motivo: e.motivo, p_plan: null, p_retirar: true }, 'Excepción retirada.')
        }}>Retirar</button></li>)}</ul>
    </details>
    {plan && <VistaPrevia bloques={bloquesJornada(plan)} />}
    {mensaje && <p role={error ? 'alert' : 'status'}>{mensaje}</p>}
  </>
}
