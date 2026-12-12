import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { HorarioAgenda } from './HorarioAgenda'
import { HorariosAdminPanel } from './HorariosAdminPanel'
import { JornadasPanel } from './JornadasPanel'
import './calificaciones.css'
import './horario.css'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; fecha_inicio: string | null; fecha_fin: string | null }

export default function HorarioPage({ canManage }: { canManage: boolean }) {
  const [periodos, setPeriodos] = useState<Periodo[]>([])
  const [periodo, setPeriodo] = useState('')
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [administrar, setAdministrar] = useState(false)
  useEffect(() => {
    let vigente = true
    void supabase?.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,fecha_inicio,fecha_fin')
      .order('anio_inicio', { ascending: false }).then(({ data, error: fallo }) => {
        if (!vigente) return
        if (fallo) { setError('No se pudieron consultar los períodos lectivos.'); return }
        setPeriodos(data ?? [])
        setPeriodo(data?.find(p => p.estado === 'activo')?.id_periodo ?? data?.[0]?.id_periodo ?? '')
      })
    return () => { vigente = false }
  }, [])
  const elegido = periodos.find(p => p.id_periodo === periodo)
  return <section className="grades-page horario-page">
    <header className="grades-heading"><div><h1>Horario de clases</h1><p>Consulta las clases programadas y su asistencia.</p></div></header>
    {error && <p role="alert">{error}</p>}
    <div className="horario-contexto-page">
      <label>Período lectivo <select value={periodo} disabled={guardando} onChange={e => setPeriodo(e.target.value)}>
        {!periodos.length && <option value="">Sin período seleccionado</option>}
        {periodos.map(p => <option key={p.id_periodo} value={p.id_periodo}>{p.anio_inicio}–{p.anio_fin} · {p.estado}</option>)}
      </select></label>
      {canManage && <button type="button" className="grades-secondary-button" disabled={guardando}
        aria-expanded={administrar} onClick={() => setAdministrar(v => !v)}>Administrar jornadas y horarios</button>}
    </div>
    {elegido && !administrar && <HorarioAgenda key={periodo} periodo={elegido} revision={revision} canManage={canManage} onBusy={setGuardando} />}
    {periodo && canManage && administrar && <><JornadasPanel key={'jornadas:' + periodo} periodo={periodo} periodos={periodos.map(p => ({
      id: p.id_periodo, nombre: `${p.anio_inicio}–${p.anio_fin}`,
    }))} alCambiar={() => setRevision(r => r + 1)} /><HorariosAdminPanel key={'bloques:' + periodo} periodo={periodo} revision={revision} /></>}
  </section>
}
