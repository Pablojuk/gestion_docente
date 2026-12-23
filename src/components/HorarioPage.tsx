import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { HorarioAgenda } from './HorarioAgenda'
import { HorariosAdminPanel } from './HorariosAdminPanel'
import { JornadasPanel } from './JornadasPanel'
import './calificaciones.css'
import './horario.css'

import { etiquetaPeriodo } from '../lib/periodo-lectivo'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null; fecha_inicio: string | null; fecha_fin: string | null }

export default function HorarioPage({ canManage }: { canManage: boolean }) {
  const [periodos, setPeriodos] = useState<Periodo[]>([])
  const [periodo, setPeriodo] = useState('')
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [administrar, setAdministrar] = useState(false)
  const [docentes, setDocentes] = useState<{ id_docente: string; nombres: string; apellidos: string }[]>([])
  const [docente, setDocente] = useState('')
  const [errorDocentes, setErrorDocentes] = useState(false)
  const [intentoDocentes, setIntentoDocentes] = useState(0)
  useEffect(() => {
    let vigente = true
    void supabase?.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion,fecha_inicio,fecha_fin')
      .order('anio_inicio', { ascending: false }).then(({ data, error: fallo }) => {
        if (!vigente) return
        if (fallo) { setError('No se pudieron consultar los períodos lectivos.'); return }
        setPeriodos(data ?? [])
        setPeriodo(data?.find(p => p.estado === 'activo')?.id_periodo ?? data?.[0]?.id_periodo ?? '')
      })
    return () => { vigente = false }
  }, [])
  useEffect(() => {
    const client = supabase
    if (!canManage || !client) return
    const control = new AbortController()
    async function cargar() {
      if (!client) return
      const lista: typeof docentes = []
      const limite = 500
      for (let inicio = 0; ; inicio += limite) {
        const { data, error } = await client.from('docentes').select('id_docente,nombres,apellidos')
          .order('apellidos').order('nombres').order('id_docente')
          .range(inicio, inicio + limite - 1).abortSignal(control.signal)
        if (error) throw error
        lista.push(...data)
        if (data.length < limite) break
      }
      if (!control.signal.aborted) setDocentes(lista)
    }
    setErrorDocentes(false)
    void cargar().catch(() => { if (!control.signal.aborted) setErrorDocentes(true) })
    return () => control.abort()
  }, [canManage, intentoDocentes])
  const elegido = periodos.find(p => p.id_periodo === periodo)
  return <section className="grades-page horario-page">
    <header className="grades-heading"><div><h1>Horario de clases</h1><p>Consulta las clases programadas y su asistencia.</p></div></header>
    {error && <p role="alert">{error}</p>}
    <div className="horario-contexto-page">
      <label>Período lectivo <select value={periodo} disabled={guardando} onChange={e => setPeriodo(e.target.value)}>
        {!periodos.length && <option value="">Sin período seleccionado</option>}
        {periodos.map(p => <option key={p.id_periodo} value={p.id_periodo}>{etiquetaPeriodo(p)}</option>)}
      </select></label>
      {canManage && !administrar && <label>Docente
        <select aria-label="Docente" value={docente} disabled={guardando || !docentes.length}
          onChange={event => setDocente(event.target.value)}>
          <option value="">Selecciona un docente</option>
          {docentes.map(d => <option key={d.id_docente} value={d.id_docente}>{d.apellidos}, {d.nombres}</option>)}
        </select>
      </label>}
      {canManage && <button type="button" className="grades-secondary-button" disabled={guardando}
        aria-expanded={administrar} onClick={() => setAdministrar(v => !v)}>Administrar jornadas y horarios</button>}
    </div>
    {canManage && !administrar && errorDocentes && <p role="alert">No se pudo cargar el directorio.
      {' '}<button className="grades-secondary-button" type="button" onClick={() => setIntentoDocentes(n => n + 1)}>Reintentar</button></p>}
    {elegido && !administrar && (canManage && !docente
      ? <p className="grades-message">Selecciona un docente para consultar su horario.</p>
      : <HorarioAgenda key={periodo} periodo={elegido} revision={revision}
        docente={canManage ? docente : undefined} canManage={canManage} onBusy={setGuardando} />)}
    {periodo && canManage && administrar && <><JornadasPanel key={'jornadas:' + periodo} periodo={periodo} periodos={periodos.map(p => ({
      id: p.id_periodo, nombre: etiquetaPeriodo(p),
    }))} alCambiar={() => setRevision(r => r + 1)} /><HorariosAdminPanel key={'bloques:' + periodo} periodo={periodo} revision={revision} /></>}
  </section>
}
