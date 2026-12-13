import { useEffect, useRef, useState, type MutableRefObject } from 'react'
import { CalendarDays, ClipboardCheck } from 'lucide-react'
import { bandasDeDesarrollo, escalaDesarrollo, perfilDeDesarrollo } from '../../src/lib/cuaderno-desarrollo'
import { aLetra, aplicarProyectoConsolidado, esSocioemocional, leerNota, notasAplicadas, notaVisible, perfilDelCuaderno,
  plantillaCuaderno, reglaDeMejora, resultadoDeFila, tipos, usaProyectoInterdisciplinar, type Insumo } from '../../src/lib/cuaderno-insumos'
import { perteneceAComportamiento, frecuencias, gruposHabilidades, nombreFrecuencia, resultadoSocioemocional } from '../../src/lib/cuaderno-elemental'
import { frecuenciasOvp, valoracionOvp } from '../../src/lib/cuaderno-ovp'
import type { GradeCapture, GradeCatalog, GradeContext, GradeFields, GradeFieldsValue, GradeMode, GradePatch,
  GradePortal, GradeSelection, GradeValue } from './gradesContext'
import type { PilotIdentity } from './pilotAuthentication'

const labels: Record<string, string> = {
  queued: 'Pendiente de sincronización', sending: 'Sincronizando', confirmed: 'Calificaciones confirmadas',
  retry: 'Error recuperable', conflict: 'Conflicto de revisión', rejected: 'Registro rechazado',
  expired: 'Operación vencida', review: 'Revisión requerida', draft: 'Borrador cifrado guardado',
  draftWithPending: 'Borrador guardado. La operación anterior sigue pendiente.',
  captureTooLarge: 'El registro es demasiado grande', resolved: 'Versión oficial conservada',
}
const fieldLabels: Record<GradeFields, string> = {notes: 'Calificación', improvements: 'Mejora', projects: 'Proyecto individual', direct: 'Valoración'}
const categories: GradeFields[] = ['notes','improvements','projects','direct']

function values(patch: GradePatch, field: GradeFields, student: string) {
  return patch[field]?.[student]
}

function scalar(patch: GradePatch | null, field: GradeFields, student: string, id?: string): GradeValue | undefined {
  if (!patch) return undefined
  const item = values(patch,field,student)
  if (field === 'direct') return (item as GradeFieldsValue | undefined)?.value
  if (id) return (item as Record<string, GradeValue> | undefined)?.[id]
  return item as GradeValue | undefined
}

function display(value: GradeValue | undefined) {
  return typeof value === 'number' ? notaVisible(value) : value ?? 'Sin registro'
}

function writePatch(patch: GradePatch, field: GradeFields, student: string, value: GradeValue, column?: string, revision?: number) {
  const group = { ...patch[field] }
  if (column) group[student] = { ...(group[student] as Record<string, GradeValue> | undefined), [column]: value }
  else group[student] = field === 'direct' ? {value,revision} : value
  return { ...patch, [field]: group }
}

export function PilotGradebook({ portal, identity, online, navigation, dirtyChange, activeAssignment, requestedAssignment }: {
  portal: GradePortal | null; identity?: PilotIdentity; online: boolean
  navigation: MutableRefObject<(() => boolean) | null>; dirtyChange: (dirty: boolean) => void
  activeAssignment: Record<string,string>; requestedAssignment?: string
}) {
  const [assignment, setAssignment] = useState(requestedAssignment ?? '')
  const [term, setTerm] = useState('')
  const [catalog, setCatalog] = useState<GradeCatalog>()
  const [response, setResponse] = useState<{snapshot: number; remainingMs: number; context: GradeContext}>()
  const [mode, setMode] = useState<GradeMode>()
  const [student, setStudent] = useState('')
  const [capture, setCapture] = useState<GradeCapture>()
  const [confirmation, setConfirmation] = useState(false)
  const [compare, setCompare] = useState(false)
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const [marks, setMarks] = useState<GradePatch>({})
  const [editing, setEditing] = useState<Record<string, string>>({})
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [skills, setSkills] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const [stale, setStale] = useState(false)
  const refreshedReceipt = useRef<string | undefined>(undefined)
  const request = useRef(0)
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => { alive.current = false; request.current += 1 }
  }, [])
  useEffect(() => { dirtyChange(dirty) }, [dirty,dirtyChange])
  useEffect(() => () => dirtyChange(false), [dirtyChange])

  const context = response?.context
  const scope = response && mode ? {assignment,term,mode,snapshot: response.snapshot} : undefined
  const profile = context && perfilDelCuaderno(context.course, context.subject)
  const development = context && perfilDeDesarrollo(context.course,context.subject)
  const matrixColumns = context && profile ? (context.matrix.revision ? context.matrix.insumos as Insumo[]
    : profile === 'civica' ? gruposHabilidades.flatMap(group => group.habilidades.filter(skill => skills.includes(skill.id))
      .map(skill => ({id: skill.id,titulo: skill.titulo,tipo:'aporte' as const})))
      : plantillaCuaderno(profile,context.course).insumos) : []
  const devColumns = context && development ? bandasDeDesarrollo(context.course,context.subject).flatMap(band =>
    band.ambitos.flatMap(group => {
      const id = band.id + '-' + group.id
      return [...group.destrezas.map(item => ({...item,id: id + ':' + item.id})),
        ...context.matrix.insumos.filter(item => 'grupo' in item && item.grupo === id)
          .map(item => ({...item,id: id + ':' + item.id})),
        {id: id + ':observacion',titulo: 'Observación · ' + group.nombre}]
    })) : []

  function leave(action: () => void) {
    if (!dirty || window.confirm('Hay cambios sin guardar. ¿Deseas salir y conservar el último borrador?')) {
      setDirty(false)
      action()
    }
  }

  navigation.current = () => {
    if (compare) { setCompare(false); return true }
    if (!response) return false
    leave(() => { setResponse(undefined); setCapture(undefined); setMode(undefined); setTerm('') })
    return true
  }
  useEffect(() => () => { navigation.current = null }, [navigation])

  async function read(assignmentId: string, termId?: string, force = false) {
    if (!portal || !assignmentId || busy) return
    const version = ++request.current
    setBusy(true)
    setNotice('')
    try {
      let result = await portal.readGrades({assignment: assignmentId, term: termId, refresh: force})
      if (result.status !== 'ready' && !force && online) {
        result = await portal.readGrades({assignment: assignmentId, term: termId, refresh: true})
      }
      if (!alive.current || version !== request.current) return
      if (result.status !== 'ready') {
        setNotice('El cuaderno requiere una actualización autorizada.')
        return
      }
      setCatalog(result.context)
      if (!termId || !('students' in result.context)) return
      const latest = result.context
      const nextMode = mode ?? (perfilDeDesarrollo(latest.course,latest.subject) && latest.matrixAuthorized ? 'development'
        : perfilDelCuaderno(latest.course,latest.subject) && latest.matrixAuthorized ? 'matrix' : latest.direct ? 'direct' : undefined)
      setResponse({snapshot: result.snapshot,remainingMs: result.remainingMs,context: latest})
      setStale(false)
      if (!force) setSkills([])
      setMode(nextMode)
      setStudent(value => latest.students.some(item => item.id === value) ? value : latest.students[0]?.id ?? '')
      if (nextMode) await open({assignment: assignmentId,term: termId,mode: nextMode,snapshot: result.snapshot},force)
    } catch {
      if (alive.current && version===request.current) setNotice('No se pudo consultar el cuaderno.')
    } finally { if (alive.current && version===request.current) setBusy(false) }
  }

  async function open(key: GradeSelection, preserve = false) {
    if (!portal) return
    const data = await portal.gradeCapture(key)
    if (!alive.current) return
    setCapture(data)
    if (!preserve || !dirty) {
      setMarks(data.draft?.marks ?? {})
      setSkills(data.draft?.columns?.map(column => column.id) ?? [])
      setEditing({})
      setDirty(false)
    }
    setConfirmation(false)
  }

  useEffect(() => {
    if (portal && assignment && !catalog) void read(assignment)
  }, [portal,assignment,catalog])
  useEffect(() => {
    if (!portal || !scope || !compare && !['queued','sending','retry'].includes(capture?.status ?? '')) return
    let current = true
    const timer = window.setInterval(() => {
      if (busy) return
      void portal.gradeCapture(scope).then(value => { if (current) setCapture(value) }).catch(() => {
        if (current) setNotice('La copia del cuaderno requiere actualizarse.')
      })
    },1400)
    return () => { current=false; window.clearInterval(timer) }
  }, [portal,response,mode,compare,busy,capture?.status])

  useEffect(() => {
    if (!response) return
    const timer=window.setTimeout(() => setStale(true),response.remainingMs)
    return () => window.clearTimeout(timer)
  },[response])

  useEffect(() => {
    if (capture?.status !== 'confirmed' || !online || dirty || busy || !scope) return
    const key=[assignment,term,mode].join('/')
    if (refreshedReceipt.current===key) return
    refreshedReceipt.current=key
    void read(assignment,term,true)
  },[capture?.status,assignment,term,mode,online,dirty,busy])

  async function save(enqueue: boolean, proposal = marks, replaces?: string) {
    if (!portal || !context || !scope || busy) return
    setBusy(true)
    try {
      refreshedReceipt.current=undefined
      const result = await portal.saveGrades({...scope,marks: proposal,enqueue,replaces,reviewed: confirmation,
        columns: mode === 'matrix' ? matrixColumns : context.matrix.insumos})
      if (!alive.current) return
      setNotice(labels[result.status] ?? 'Revisa los campos, la vigencia y el estado del cuaderno.')
      if (['queued','draft','draftWithPending','confirmed'].includes(result.status)) {
        setDirty(false)
        setCompare(false)
        setConfirmation(false)
      }
      setCapture(await portal.gradeCapture(scope))
    } catch { if (alive.current) setNotice('No se pudo guardar el registro local.') }
    finally { if (alive.current) setBusy(false) }
  }

  async function resolve(accept: boolean) {
    if (!portal || !scope || !capture?.review) return
    try {
      const result = await portal.resolveGrades({...scope,operation: capture.review.operation,accept})
      if (!alive.current) return
      if (result.status === 'resolved') { setCompare(false); setMarks({}); setEditing({}); setDirty(false) }
      setCapture(await portal.gradeCapture(scope))
    } catch { if (alive.current) setNotice('No se pudo verificar el estado de la operación.') }
  }

  function edit(field: GradeFields, value: GradeValue, id?: string) {
    setMarks(valueBefore => writePatch(valueBefore,field,student,value,id,context?.ratings[student]?.revision ?? 0))
    setDirty(true)
    setNotice('')
  }

  function input(label: string, id: string, range: 'number' | 'frequency', field: GradeFields = 'notes') {
    const key = [student,field,id].join('/')
    const local = scalar(marks,field,student,id)
    const official = scalar(capture?.base ?? null,field,student,id)
    const value = local === undefined ? official : local
    if (range === 'frequency') {
      const options = profile === 'ovp' ? frecuenciasOvp : frecuencias
      return <label key={label}>{label}<select disabled={!context?.editable || busy} value={value ?? ''}
        onChange={event => edit(field,event.currentTarget.value ? Number(event.currentTarget.value) : null,id)}>
        <option value="">Sin registro</option>{options.map(option => <option key={option.valor} value={option.valor}>
          {profile === 'ovp' ? option.nombre : nombreFrecuencia(option.valor)}</option>)}</select></label>
    }
    return <label key={label}>{label}<input type="text" inputMode="decimal" disabled={!context?.editable || busy}
      placeholder="Sin registro" value={editing[key] ?? (typeof value === 'number' ? notaVisible(value) : '')}
      onChange={event => {
        const text = event.currentTarget.value
        setEditing(current => ({...current,[key]:text}))
        setDirty(true)
        const parsed = leerNota(text)
        if (parsed !== undefined) edit(field,parsed,id)
      }} /> {local !== undefined && <small>Cambio local</small>}</label>
  }

  const localRows = { ...context?.matrix.notas[student] }
  Object.entries((marks.notes?.[student] ?? {}) as Record<string, GradeValue>).forEach(([id,value]) => {
    if (value === null) delete localRows[id]
    else localRows[id] = value
  })
  const numeric = Object.fromEntries(Object.entries(localRows).filter(([,value]) => typeof value === 'number')) as Record<string,number>
  const upgrades = { ...context?.matrix.mejoras[student] }
  Object.entries((marks.improvements?.[student] ?? {}) as Record<string, number | null>).forEach(([id,value]) => {
    if (value === null) delete upgrades[id]
    else upgrades[id] = value
  })
  const project = context?.project?.estudiantes[student]?.nota
  const calculation = aplicarProyectoConsolidado(matrixColumns,notasAplicadas(matrixColumns,numeric,upgrades),
    context?.projectWeight ?? null,project)
  const summary = profile && resultadoDeFila(profile,calculation.insumos,calculation.notas,calculation.peso)
  const civicsSetup = mode==='matrix' && profile==='civica' && !context?.matrix.revision
  const civicsComplete = !civicsSetup || gruposHabilidades.every(group=>group.habilidades.filter(skill=>skills.includes(skill.id)).length===group.cupo)
  const directLimit = mode==='direct' && Object.keys(marks.direct ?? {}).length>100
  const invalid = Object.values(editing).some(value => leerNota(value) === undefined)
  const review = compare ? capture?.review : null
  const officialDraftMismatch = Boolean(capture?.draft && context && mode !== 'direct' &&
    capture.draft.revision !== context.matrix.revision)
  const [projectText, setProjectText] = useState<string>()
  useEffect(() => {setProjectText(undefined)},[student,response])
  if (!portal) return <p className="info-note">Desbloquea el almacenamiento autorizado para consultar tus cuadernos.</p>

  return <section className="card form-stack" aria-label="Cuadernos de calificaciones">
    <header className="app-heading"><div><h2><ClipboardCheck size={18} aria-hidden="true" /> Calificaciones</h2>
      {catalog && <p>{catalog.periodName} · {catalog.courseName} {catalog.parallelName} · {catalog.subjectName}</p>}</div></header>
    <label>Asignación<select disabled={busy} value={assignment} onChange={event => {
      const id = event.currentTarget.value
      leave(() => {setAssignment(id); setTerm(''); setCatalog(undefined); setResponse(undefined); setCapture(undefined); setMode(undefined)})
    }}>
      <option value="">Selecciona tu asignatura</option>
      {identity?.assignments.map(item => <option key={item.id} value={item.id}>{activeAssignment[item.id] ?? item.subject + ' · ' + item.course + ' ' + item.parallel}</option>)}
    </select></label>
    {catalog && <label>Trimestre<select disabled={busy} value={term} onChange={event => {
      const id=event.currentTarget.value
      leave(() => {setTerm(id); setResponse(undefined); setCapture(undefined); setMode(undefined); if (id) void read(assignment,id)})
    }}><option value="">Selecciona el trimestre</option>{catalog.terms.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
    <button className="secondary" disabled={!assignment || !online || busy || dirty} onClick={() => void read(assignment,term || undefined,true)}>
      <CalendarDays size={17} aria-hidden="true" /> Actualizar cuaderno</button>
    <p role="status">{notice || labels[capture?.status ?? ''] || (busy ? 'Consultando cuaderno…' : '')}</p>
    {stale && <p role="alert">La copia superó su vigencia. Actualiza el cuaderno para continuar.</p>}
    {!stale && context && scope && <>
      {context.direct && (profile || development) && <label>Cuaderno<select value={mode} disabled={busy} onChange={event => {
        const next = event.currentTarget.value as GradeMode
        leave(() => {setMode(next); setCompare(false); void open({...scope,mode:next})})
      }}>
        {context.matrixAuthorized && <option value={development ? 'development' : 'matrix'}>{development ? 'Desarrollo' : 'Insumos'}</option>}
        <option value="direct">Valoración directa</option>
      </select></label>}
      {!context.editable && <p>Período cerrado · consulta</p>}
      {!online && <p>Sin conexión · copia autorizada</p>}
      {capture?.review && <button className="secondary" disabled={dirty || busy} onClick={() => {
        setCompare(value => !value); setSelected({})
        if (!compare && online) void read(assignment,term,true)
      }}>Revisar sincronización</button>}
      {review ? <>
        {categories.flatMap(field => Object.entries(review.proposal[field] ?? {}).flatMap(([id,value]) => {
          const entries = field === 'notes' || field === 'improvements' ? Object.entries(value as Record<string,GradeValue>) : [[undefined,value]]
          return entries.map(([column,value]) => {
            const key = [field,id,column].join('/')
            const col = typeof column === 'string' ? column : undefined
            const before = scalar(review.original,field,id,col)
            const current = scalar(capture?.base ?? null,field,id,col)
            const proposed = field === 'direct' ? (value as GradeFieldsValue).value : value as GradeValue
            return <section className="card" key={key}><strong>{context.students.find(row=>row.id===id)?.name ?? 'Matrícula fuera del grupo'}</strong>
              <p>{fieldLabels[field]} {matrixColumns.find(item=>item.id===col)?.titulo ?? devColumns.find(item=>item.id===col)?.titulo}</p>
              <dl><dt>Original</dt><dd>{review.original ? display(before) : 'Contexto original no disponible'}</dd>
                <dt>Propuesta local</dt><dd>{display(proposed)}</dd><dt>Versión oficial</dt><dd>{display(current)}</dd></dl>
              <label><input type="checkbox" disabled={review.state !== 'review' || !context.editable || !context.students.some(row=>row.id===id)}
                checked={selected[key] ?? false} onChange={event=>{const checked=event.currentTarget.checked;setSelected(s=>({...s,[key]:checked}))}} />
                Aplicar este valor tras revisar la diferencia</label></section>
          })
        }))}
        {review.state !== 'review' ? <button className="primary" disabled={!online || busy} onClick={()=>void resolve(false)}>Consultar comprobante</button> : <>
          <button className="primary" disabled={!online || busy || !Object.values(selected).some(Boolean)} onClick={() => {
            let patch: GradePatch = {}
            for (const field of categories) for (const [id,value] of Object.entries(review.proposal[field] ?? {})) {
              if (field==='notes' || field==='improvements') {
                for (const [column,data] of Object.entries(value as Record<string,GradeValue>)) {
                  if (selected[[field,id,column].join('/')]) patch=writePatch(patch,field,id,data,column)
                }
              } else if (selected[[field,id,undefined].join('/')]) {
                patch=writePatch(patch,field,id,field==='direct' ? (value as GradeFieldsValue).value : value as GradeValue,
                  undefined,context.ratings[id]?.revision ?? 0)
              }
            }
            void save(true,patch,review.operation)
          }}>Confirmar nueva operación</button>
          <button className="secondary" disabled={busy} onClick={()=>void resolve(true)}>Conservar versión oficial</button>
        </>}
      </> : <>
        <label>Estudiante<select value={student} disabled={busy} onChange={event=>setStudent(event.currentTarget.value)}>
          {context.students.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
        </select></label>
        {student && mode==='direct' && <label>Valoración<select disabled={!context.editable || busy}
          value={scalar(marks,'direct',student) === undefined ? context.ratings[student]?.value ?? '' : scalar(marks,'direct',student) ?? ''}
          onChange={event=>edit('direct',event.currentTarget.value || null)}>
          <option value="">Sin registro</option>{['A+','A-','B+','B-','C+','C-','D+','D-','E+','E-'].map(value=><option key={value}>{value}</option>)}
        </select></label>}
        {student && mode==='development' && devColumns.map(column => {
          const local=scalar(marks,'notes',student,column.id)
          const current=local === undefined ? context.matrix.notas[student]?.[column.id] : local
          const change=(value: string)=>edit('notes',value || null,column.id)
          return <label key={column.id}>{column.titulo}{column.id.endsWith(':observacion')
            ? <textarea maxLength={500} disabled={!context.editable || busy} value={current ?? ''} onChange={event=>change(event.currentTarget.value)}/>
            : <select disabled={!context.editable || busy} value={current ?? ''} onChange={event=>change(event.currentTarget.value)}>
              <option value="">Sin registro</option>{escalaDesarrollo.flatMap(group=>group.valores.map(value=><option key={value}>{value}</option>))}
            </select>}</label>
        })}
        {civicsSetup && gruposHabilidades.map(group=><fieldset key={group.id}>
          <legend>{group.nombre} · selecciona {group.cupo}</legend>
          {group.habilidades.map(skill=><label key={skill.id}><input type="checkbox"
            disabled={busy || !context.editable} checked={skills.includes(skill.id)}
            onChange={event=>{const checked=event.currentTarget.checked;setSkills(prev=>checked ? [...prev,skill.id] : prev.filter(id=>id!==skill.id))}} />
            {skill.titulo}</label>)}
        </fieldset>)}
        {student && mode==='matrix' && profile && <>
          {matrixColumns.filter(column => (profile!=='comportamiento' || perteneceAComportamiento(column.id)) &&
            (column.tipo!=='proyecto' || !usaProyectoInterdisciplinar(context.course,context.subject))).map(column =>
            <section key={column.id}>
              {input(column.titulo + ' · ' + (tipos.find(tipo=>tipo.id===column.tipo)?.nombre ?? ''),column.id,
                esSocioemocional(profile) || profile==='ovp' ? 'frequency' : 'number')}
              {profile==='numerico' && reglaDeMejora(column.tipo,numeric[column.id]) && input('Mejora',column.id,'number','improvements')}
            </section>)}
          {usaProyectoInterdisciplinar(context.course,context.subject) && <><label>Proyecto individual<input inputMode="decimal"
            value={projectText ?? display(scalar(marks,'projects',student) === undefined
              ? context.matrix.proyecto_individual?.[student] : scalar(marks,'projects',student)).replace('Sin registro','')}
            disabled={!context.editable || busy} onChange={event=>{
              const value=event.currentTarget.value
              setProjectText(value)
              setEditing(current=>({...current,[student+'/project']:value}))
              const parsed=leerNota(value)
              if (parsed!==undefined) edit('projects',parsed)
            }}/></label><p>Proyecto consolidado oficial · {display(project)}</p></>}
          {summary?.resultado != null && <p>Resultado provisional · {esSocioemocional(profile) || profile === 'ovp'
            ? profile === 'ovp' ? valoracionOvp(summary.resultado) : resultadoSocioemocional(summary.resultado,profile === 'comportamiento') : profile==='elemental' || profile==='lectura' ? aLetra(summary.resultado) : notaVisible(summary.resultado)}</p>}
        </>}
        {officialDraftMismatch && <label><input type="checkbox" checked={confirmation}
          onChange={event=>setConfirmation(event.currentTarget.checked)} /> Revisé el borrador con la versión actual</label>}
        {directLimit && <p>La valoración directa admite hasta 100 estudiantes por guardado oficial.</p>}
        {invalid && <p role="alert">Revisa la escala y los decimales permitidos.</p>}
        <button className="primary" disabled={busy || !context.editable || !civicsComplete || directLimit || invalid || !Object.keys(marks).length || officialDraftMismatch && !confirmation}
          onClick={() => void save(true)}>Guardar calificaciones</button>
        <button className="secondary" disabled={busy || !context.editable || !civicsComplete || invalid || !Object.keys(marks).length}
          onClick={() => void save(false)}>Guardar solo como borrador</button>
      </>}
    </>}
  </section>
}
