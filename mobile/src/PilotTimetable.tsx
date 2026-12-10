import { useEffect, useState } from 'react'
import { aplicabilidadAsistencia, fechaLocal, type EstadoAsistencia } from '../../src/lib/asistencia'
import { textoHora } from '../../src/features/horario/jornadas'
import type { AttendanceDraft, AuthorizedAttendanceConnection, PilotClassEditor, PilotScheduleClass } from './localAttendance'

const marks: Record<EstadoAsistencia, string> = {
  P: 'Presente', AT: 'Atraso', FI: 'Falta injustificada', FJ: 'Falta justificada',
}
const outcomes = {
  unavailable: 'El servidor no confirmó la operación. El borrador guardado sigue en este dispositivo.',
  rejected: 'El servidor rechazó la operación. Revisa los permisos y la vigencia.',
  conflict: 'La sesión cambió. Consulta la clase para cotejar el guardado antes de volver a enviar.',
}

export function PilotTimetable({ storage, online }: { storage: AuthorizedAttendanceConnection; online: boolean }) {
  const [day, setDay] = useState(fechaLocal)
  const [rows, setRows] = useState<PilotScheduleClass[]>([])
  const [drafts, setDrafts] = useState<Awaited<ReturnType<typeof storage.classDrafts>> | null>(null)
  const [selected, setSelected] = useState<PilotClassEditor | null>(null)
  const [values, setValues] = useState<AttendanceDraft['marks']>({})
  const [editable, setEditable] = useState(true)
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    let live = true
    void storage.classDrafts().then(list => { if (live) setDrafts(list) }).catch(() => undefined)
    return () => { live = false }
  }, [storage])

  async function run(task: () => Promise<void>) {
    setBusy(true)
    try { await task() }
    catch { setNotice('Android cerró el acceso o no pudo completar la operación.') }
    finally { setBusy(false) }
  }

  async function consult() {
    const result = await storage.agenda(day)
    if (result.status === 'received') {
      setRows(result.clases)
      setNotice(result.clases.length ? 'Horario consultado.' : 'No hay clases en la fecha consultada.')
    } else {
      setRows([])
      setNotice(outcomes[result.status])
    }
  }

  async function open(request: Promise<PilotClassEditor | { status: keyof typeof outcomes }>) {
    const result = await request
    if (result.status !== 'received') {
      setNotice(outcomes[result.status])
      return
    }
    setSelected(result)
    setValues(result.marcas ?? {})
    setSaved(result.estado !== undefined)
    setEditable(result.estado !== 'pending')
    setNotice(result.reconciled ? 'El servidor confirma el registro que estaba pendiente.'
      : result.estado === 'pending' ? 'Pendiente de envío o de confirmación del servidor.'
      : result.estado === 'local' ? 'Borrador local recuperado.' : 'Clase consultada.')
  }

  async function save(editor: PilotClassEditor) {
    const result = await storage.saveClassDraft(editor.id, values)
    setSaved(true)
    setEditable(result === 'local')
    setDrafts(await storage.classDrafts())
    setNotice(result === 'local' ? 'Borrador local guardado.' : 'Pendiente de confirmación del servidor.')
  }

  async function send(editor: PilotClassEditor) {
    const result = await storage.submitClassDraft(editor.id)
    setEditable(false)
    if (result.status !== 'confirmed') {
      setNotice(outcomes[result.status])
      setDrafts(await storage.classDrafts())
      return
    }
    setSelected(null)
    setDrafts(await storage.classDrafts())
    const refreshed = await storage.agenda(day)
    if (refreshed.status === 'received') setRows(refreshed.clases)
    setNotice('Registro confirmado por el servidor.')
  }

  const current = selected?.contexto
  return (
    <section aria-label="Horario académico Android">
      <h2>Horario académico</h2>
      <p role="status" data-testid="pilot-timetable">{notice}</p>
      {!selected && <>
        <label>Fecha en Ecuador<input type="date" value={day} onChange={event => {
          setDay(event.currentTarget.value)
          setRows([])
        }} /></label>
        <button type="button" disabled={!online || !day || busy} onClick={() => void run(consult)}>Consultar horario</button>
        {rows.map(row => <article key={row.bloque_id} className="pilot-panel">
          <h3>{row.asignatura_nombre} · {row.curso_nombre} {row.paralelo_nombre}</h3>
          <p>Hora {row.ordinal} · {textoHora(row.inicio)}–{textoHora(row.fin)} · {row.fin - row.inicio} min</p>
          <p>{row.motivo ?? (row.sesion_id ? 'Sesión oficial registrada' : 'Sin sesión oficial')}</p>
          {row.pausas.map(p => <small key={p.inicio}>{p.nombre || p.tipo} · {textoHora(p.inicio)}–{textoHora(p.fin)} </small>)}
          <button type="button" disabled={busy || !online || !row.habilitada}
            onClick={() => void run(() => open(storage.openClass(row)))}>Abrir clase {row.ordinal}</button>
        </article>)}
        {drafts?.length === 0 && <p>Sin borradores de clase guardados.</p>}
        {!!drafts?.length && <h3>Borradores de este dispositivo</h3>}
        {drafts?.map(draft => <button type="button" key={draft.id} disabled={busy}
          onClick={() => void run(() => open(storage.openClassDraft(draft.id)))}>
          Recuperar borrador · {draft.asignatura} · {draft.fecha} · Hora {draft.ordinal}
        </button>)}
      </>}
      {selected && current && <>
        <p>{current.clase.asignatura_nombre} · {current.clase.fecha} · Hora {current.clase.ordinal}</p>
        {current.alumnos.map(student => {
          const eligible = aplicabilidadAsistencia(student.vigencias, current.clase.fecha)
          const official = current.oficial?.marcas_asistencia.find(mark => mark.matricula_id === student.id)
          const mark = values[student.id]
          return <fieldset key={student.id} disabled={busy || !editable || !student.editable || eligible !== 'vigente'}>
            <legend>{student.nombre}</legend>
            <p>{eligible !== 'vigente' ? 'Fecha no aplicable o vigencia sin confirmar'
              : official ? 'Marca oficial: ' + marks[official.estado] : 'Sin marca oficial explícita'}</p>
            <label>Marca de la clase
              <select aria-label={'Marca de ' + student.nombre} value={mark?.estado ?? ''} onChange={event => {
                const value = event.currentTarget.value
                const next = { ...values }
                if (value in marks) next[student.id] = { estado: value as EstadoAsistencia, observacion: mark?.observacion ?? '' }
                else delete next[student.id]
                setValues(next)
                setSaved(false)
              }}>
                <option value="">Sin cambio</option>
                {Object.entries(marks).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            {mark && <label>Observación del borrador<textarea value={mark.observacion} maxLength={160}
              onChange={event => {
                setValues({ ...values, [student.id]: { ...mark, observacion: event.currentTarget.value } })
                setSaved(false)
              }} /></label>}
          </fieldset>
        })}
        <button type="button" disabled={busy || !editable || !Object.keys(values).length}
          onClick={() => void run(() => save(selected))}>Guardar borrador de clase</button>
        <button type="button" disabled={busy || !online || !saved}
          onClick={() => void run(() => send(selected))}>Enviar registro al servidor</button>
        <button type="button" disabled={busy} onClick={() => { setSelected(null); setNotice('') }}>Volver al horario académico</button>
      </>}
    </section>
  )
}
