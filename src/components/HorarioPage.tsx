import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { HorariosAdminPanel } from './HorariosAdminPanel'
import { JornadasPanel } from './JornadasPanel'
import './calificaciones.css'
import './horario.css'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string }

export default function HorarioPage() {
  const [periodos, setPeriodos] = useState<Periodo[]>([])
  const [periodo, setPeriodo] = useState('')
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  useEffect(() => {
    let vigente = true
    void supabase?.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado')
      .order('anio_inicio', { ascending: false }).then(({ data, error: fallo }) => {
        if (!vigente) return
        if (fallo) { setError('No se pudieron consultar los períodos lectivos.'); return }
        setPeriodos(data ?? [])
        setPeriodo(data?.find(p => p.estado === 'activo')?.id_periodo ?? data?.[0]?.id_periodo ?? '')
      })
    return () => { vigente = false }
  }, [])
  return <section className="grades-page horario-page">
    <header className="grades-heading"><div><h1>Horario de clases</h1><p>Jornadas institucionales por período lectivo.</p></div></header>
    {error && <p role="alert">{error}</p>}
    <label>Período lectivo <select value={periodo} onChange={e => setPeriodo(e.target.value)}>
      {!periodos.length && <option value="">Sin período seleccionado</option>}
      {periodos.map(p => <option key={p.id_periodo} value={p.id_periodo}>{p.anio_inicio}–{p.anio_fin} · {p.estado}</option>)}
    </select></label>
    {periodo && <><JornadasPanel key={periodo} periodo={periodo} periodos={periodos.map(p => ({
      id: p.id_periodo, nombre: `${p.anio_inicio}–${p.anio_fin}`,
    }))} alCambiar={() => setRevision(r => r + 1)} /><HorariosAdminPanel key={periodo} periodo={periodo} revision={revision} /></>}
  </section>
}
