import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  bloquesJornada, cambioCantidadPeriodos, diasSemana, hoyEcuador, textoHora, type Bloque, type Jornada, type Pausa, type Plan,
} from '../features/horario/jornadas'
import { activarJornada, guardarJornada, listarJornadas, preverActivacion } from '../features/horario/repository'

type Borrador = Parameters<typeof guardarJornada>[0]

const inicial = (periodo: string): Borrador => ({
  id: null, revision: null, periodo, serie: null, nombre: '', desde: hoyEcuador(), hasta: null,
  configuracion: { dias: [1, 2, 3, 4, 5], base: { inicio: 420, cantidad: 7, minutos: 45, duraciones: {}, pausas: [] }, especiales: {} },
})

function Numero({ label, value, min = 1, max, change }: { label: ReactNode; value: number; min?: number; max: number; change: (n: number) => void }) {
  return <label>{label}<input type="number" required min={min} max={max} value={Number.isFinite(value) ? value : ''} onChange={e => change(e.target.valueAsNumber)} /></label>
}

export function PlanEditor({ plan, change }: { plan: Plan; change: (plan: Plan) => void }) {
  const [entrada, setEntrada] = useState<{ base: Plan; texto: string } | null>(null)
  const [reduccion, setReduccion] = useState<NonNullable<ReturnType<typeof cambioCantidadPeriodos>> | null>(null)
  const confirmacion = useRef<HTMLDialogElement>(null)
  const campoCantidad = useRef<HTMLInputElement>(null)
  const cantidadEscrita = entrada?.base === plan ? entrada.texto : String(plan.cantidad)

  useEffect(() => {
    if (reduccion) confirmacion.current?.showModal()
  }, [reduccion])

  function cambiarCantidad(texto: string) {
    const cambio = cambioCantidadPeriodos(plan, Number(texto))
    if (cambio && !cambio.duracionesQuitadas.length && !cambio.pausasQuitadas.length) {
      setEntrada(null)
      change(cambio.plan)
      return
    }
    setEntrada({ base: plan, texto })
  }

  function revisarCantidad() {
    if (!entrada || entrada.base !== plan || reduccion) return
    const cambio = cambioCantidadPeriodos(plan, Number(entrada.texto))
    if (cambio && (cambio.duracionesQuitadas.length || cambio.pausasQuitadas.length)) setReduccion(cambio)
  }

  function cerrarReduccion(aplicar: boolean) {
    if (aplicar && reduccion) change(reduccion.plan)
    setEntrada(null)
    setReduccion(null)
    confirmacion.current?.close()
    campoCantidad.current?.focus()
  }

  function editarPausa(index: number, pausa: Pausa) {
    change({ ...plan, pausas: plan.pausas.map((item, i) => i === index ? pausa : item) })
  }
  const cantidad = Number.isInteger(plan.cantidad) ? Math.max(0, Math.min(plan.cantidad, 24)) : 0
  return <>
    <div className="horario-campos">
      <label>Hora de ingreso<input type="time" required value={Number.isFinite(plan.inicio) ? textoHora(plan.inicio) : ''} onChange={e => {
        const [h, m] = e.target.value.split(':').map(Number)
        change({ ...plan, inicio: h * 60 + m })
      }} /></label>
      <Numero label="Minutos por clase" min={1} max={720} value={plan.minutos} change={minutos => change({ ...plan, minutos })} />
      <label>Cantidad de períodos<input ref={campoCantidad} type="number" required min={1} max={24} value={cantidadEscrita}
        onChange={evento => cambiarCantidad(evento.target.value)} onBlur={revisarCantidad}
        onKeyDown={evento => {
          if (evento.key === 'Enter' && entrada?.base === plan) {
            evento.preventDefault()
            if (evento.currentTarget.reportValidity()) revisarCantidad()
          }
        }} /></label>
    </div>
    {reduccion && <dialog ref={confirmacion} className="horario-dialogo" aria-labelledby="horario-reducir-titulo"
      onCancel={evento => { evento.preventDefault(); cerrarReduccion(false) }}>
      <h2 id="horario-reducir-titulo">Reducir a {reduccion.plan.cantidad} períodos</h2>
      <p>Se eliminarán estos ajustes del borrador.</p>
      {reduccion.duracionesQuitadas.length > 0 && <p>Duraciones especiales de los períodos {reduccion.duracionesQuitadas.join(', ')}.</p>}
      {reduccion.pausasQuitadas.length > 0 && <ul>{reduccion.pausasQuitadas.map((pausa, i) =>
        <li key={i}>{pausa.nombre || pausa.tipo} después del período {pausa.despues}.</li>
      )}</ul>}
      <div className="horario-acciones">
        <button type="button" className="grades-secondary-button" autoFocus onClick={() => cerrarReduccion(false)}>Cancelar</button>
        <button type="button" className="grades-secondary-button grades-save" onClick={() => cerrarReduccion(true)}>Confirmar reducción</button>
      </div>
    </dialog>}
    <details><summary>Duración especial de un período</summary>
      <div className="horario-campos">{Array.from({ length: cantidad }, (_, i) => i + 1).map(i => (
        <label key={i}>Período {i}<input type="number" min={1} max={720} placeholder={String(plan.minutos)} value={plan.duraciones[i] ?? ''}
          onChange={e => {
            const duraciones = { ...plan.duraciones }
            if (e.target.value) duraciones[i] = e.target.valueAsNumber
            else delete duraciones[i]
            change({ ...plan, duraciones })
          }} /></label>
      ))}</div>
    </details>
    <h3>Recreos y otros bloques</h3>
    {plan.pausas.map((pausa, i) => <div className="horario-campos horario-pausa" key={i}>
      <label>Tipo<select value={pausa.tipo} onChange={e => editarPausa(i, { ...pausa, tipo: e.target.value as Pausa['tipo'] })}>
        <option value="recreo">Recreo</option><option value="libre">Espacio libre</option><option value="institucional">Actividad institucional</option>
      </select></label>
      <label>Nombre<input value={pausa.nombre} maxLength={80} onChange={e => editarPausa(i, { ...pausa, nombre: e.target.value })} /></label>
      <label>Ubicación<select value={pausa.despues} onChange={e => editarPausa(i, { ...pausa, despues: Number(e.target.value) })}>
        <option value={0}>Antes de las clases</option>
        {Array.from({ length: cantidad }, (_, period) => period + 1).map(n => <option key={n} value={n}>Después del período {n}</option>)}
      </select></label>
      <Numero label="Minutos" max={720} value={pausa.minutos} change={minutos => editarPausa(i, { ...pausa, minutos })} />
      <button className="grades-secondary-button" type="button" onClick={() => change({ ...plan, pausas: plan.pausas.filter((_, n) => i !== n) })}>Quitar bloque</button>
    </div>)}
    <button type="button" className="grades-secondary-button" disabled={plan.pausas.length >= 24}
      onClick={() => change({ ...plan, pausas: [...plan.pausas, { tipo: 'recreo', despues: 0, minutos: 1, nombre: '' }] })}>Agregar recreo o bloque</button>
  </>
}

export function VistaPrevia({ bloques }: { bloques: Bloque[] }) {
  const pedagogicos = bloques.filter(b => b.tipo === 'clase').reduce((total, b) => total + b.fin - b.inicio, 0)
  const descansos = bloques.filter(b => b.tipo === 'recreo').reduce((total, b) => total + b.fin - b.inicio, 0)
  const inicio = bloques[0]?.inicio ?? 0
  const fin = bloques.at(-1)?.fin ?? 0
  return <div>
    <h3>Vista previa</h3>
    <p>Ingreso {textoHora(inicio)} · Salida {textoHora(fin)} · {pedagogicos} min de clase · {descansos} min de recreo · {fin - inicio} min totales</p>
    <ol className="horario-bloques">{bloques.map((b, i) => <li key={i} data-tipo={b.tipo}>
      <strong>{b.nombre}</strong><span>{textoHora(b.inicio)}–{textoHora(b.fin)}</span><span>{b.fin - b.inicio} min</span>
    </li>)}</ol>
  </div>
}

export function JornadasPanel({ periodo, periodos, alCambiar }: {
  periodo: string; periodos: { id: string; nombre: string }[]; alCambiar?: () => void
}) {
  const [lista, setLista] = useState<Jornada[]>([])
  const [borrador, setBorrador] = useState(() => inicial(periodo))
  const [dia, setDia] = useState(0)
  const [busy, setBusy] = useState(false)
  const [feedback, setFeedback] = useState<{ error: boolean; texto: string }>()
  const [dirty, setDirty] = useState(false)
  const [version, setVersion] = useState(0)
  useEffect(() => {
    let actual = true
    void listarJornadas(periodo).then(data => { if (actual) setLista(data) },
      () => { if (actual) setFeedback({ error: true, texto: 'No se pudieron cargar las jornadas.' }) })
    return () => { actual = false }
  }, [periodo, version])

  function actualizar(data: Partial<Borrador>) {
    setDirty(true)
    setBorrador(value => ({ ...value, ...data }))
  }

  function cargar(j: Jornada) {
    const duplicada = j.estado === 'publicada'
    setBorrador({
      id: duplicada ? null : j.id, revision: duplicada ? null : j.revision, periodo: j.periodo_id, serie: j.serie,
      nombre: j.nombre, desde: duplicada ? hoyEcuador() : j.desde, hasta: duplicada ? null : j.hasta, configuracion: j.configuracion,
    })
    setDia(0)
    setDirty(duplicada)
  }

  const { configuracion: config } = borrador
  const plan = dia ? config.especiales[dia] ?? config.base : config.base
  let bloques: Bloque[] = []
  let validacion = ''
  try {
    bloques = bloquesJornada(plan)
    if (!config.dias.length) validacion = 'Selecciona al menos un día laborable.'
  } catch (error) {
    validacion = error instanceof Error ? error.message : 'Configuración no válida.'
  }

  async function efectuar(tarea: () => Promise<void | boolean>, exito: string) {
    if (busy) return
    setBusy(true)
    setFeedback(undefined)
    try {
      if (await tarea() === false) return
      setFeedback({ error: false, texto: exito })
      setVersion(v => v + 1)
      alCambiar?.()
    } catch (error) {
      setFeedback({ error: true, texto: error && typeof error === 'object' && 'message' in error
        ? String(error.message) : 'No se pudo confirmar la operación.' })
    } finally {
      setBusy(false)
    }
  }

  function guardar(e: FormEvent) {
    e.preventDefault()
    if (validacion) return
    void efectuar(async () => {
      const guardada = await guardarJornada(borrador)
      cargar(guardada)
    }, 'Borrador guardado.')
  }

  const guardada = lista.find(j => j.id === borrador.id)
  return <section className="grades-directory horario-panel" aria-labelledby="horario-jornadas">
    <h2 id="horario-jornadas">Configuración de jornadas</h2>
    <ul className="horario-versiones">{lista.map(j => <li key={j.id}>
      <span><strong>{j.nombre}</strong> · {j.desde}{j.hasta ? ` hasta ${j.hasta} (excluido)` : ''} · {j.estado}</span>
      <button type="button" className="grades-secondary-button" onClick={() => cargar(j)}>{j.estado === 'borrador' ? 'Editar' : 'Copiar versión'}</button>
    </li>)}</ul>
    <button className="grades-secondary-button" type="button" onClick={() => { setBorrador(inicial(periodo)); setDia(0); setDirty(false) }}>Nueva jornada</button>
    <form onSubmit={guardar}>
      <fieldset disabled={busy}>
        <div className="horario-campos">
          <label>Nombre<input required value={borrador.nombre} maxLength={80} onChange={e => actualizar({ nombre: e.target.value })} /></label>
          <label>Período de destino<select disabled={Boolean(borrador.id)} value={borrador.periodo} onChange={e => actualizar({ periodo: e.target.value })}>
            {periodos.map(p => <option key={p.id} value={p.id}>{p.nombre}</option>)}</select></label>
          <label>Vigente desde<input type="date" required value={borrador.desde} onChange={e => actualizar({ desde: e.target.value })} /></label>
          <label>Hasta, excluido<input type="date" value={borrador.hasta ?? ''} onChange={e => actualizar({ hasta: e.target.value || null })} /></label>
        </div>
        <div className="horario-dias">{diasSemana.map((nombre, i) => {
          const n = i + 1
          return <label key={nombre}><input type="checkbox" checked={config.dias.includes(n)} onChange={e => {
            const dias = e.target.checked ? [...config.dias, n].sort((a, b) => a - b) : config.dias.filter(d => d !== n)
            const especiales = { ...config.especiales }
            if (!e.target.checked) { delete especiales[n]; if (dia === n) setDia(0) }
            actualizar({ configuracion: { ...config, dias, especiales } })
          }} />{nombre}</label>
        })}</div>
        <label>Configuración para<select value={dia} onChange={e => setDia(Number(e.target.value))}>
          <option value={0}>Horario habitual</option>
          {config.dias.map(d => <option key={d} value={d}>{diasSemana[d - 1]}</option>)}
        </select></label>
        {dia > 0 && config.especiales[dia] && <button className="grades-secondary-button" type="button" onClick={() => {
          const especiales = { ...config.especiales }; delete especiales[dia]
          actualizar({ configuracion: { ...config, especiales } })
        }}>Restaurar el horario habitual</button>}
        <PlanEditor plan={plan} change={value => actualizar({ configuracion: dia
          ? { ...config, especiales: { ...config.especiales, [dia]: value } } : { ...config, base: value } })} />
        {validacion ? <p role="alert">{validacion}</p> : <VistaPrevia bloques={bloques} />}
      </fieldset>
      <div className="horario-acciones">
        <button className="grades-secondary-button" type="submit" disabled={busy || Boolean(validacion)}>Guardar borrador</button>
        <button className="grades-secondary-button" type="button" disabled={busy || dirty || !guardada} onClick={() => {
          if (!guardada) return
          void efectuar(async () => {
            const impacto = await preverActivacion(guardada.id)
            if (impacto.incompatibles || impacto.con_asistencia) {
              throw new Error(`Bloques sin correspondencia: ${impacto.incompatibles}. Bloques con asistencia: ${impacto.con_asistencia}.`)
            }
            if (!window.confirm(`Se trasladarán ${impacto.afectados} bloques futuros por número de período. ¿Publicar si la validación transaccional confirma que no hay conflictos?`)) {
              return false
            }
            await activarJornada(guardada)
            setBorrador(inicial(periodo))
            setDia(0)
            return true
          }, 'Jornada publicada.')
        }}>Activar configuración</button>
      </div>
    </form>
    {feedback && <p role={feedback.error ? 'alert' : 'status'}>{feedback.texto}</p>}
  </section>
}
