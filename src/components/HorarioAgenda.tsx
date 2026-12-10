import { useEffect, useState } from 'react'
import { consultarHorario, type ClaseHorario } from '../features/horario/repository'
import { diasSemana, diaDeSemana, fechaMas, hoyEcuador, textoHora } from '../features/horario/jornadas'
import { MatrizAsistencia } from './AsistenciaPage'

type Periodo = {
  id_periodo: string; anio_inicio: number; anio_fin: number; estado: string
  fecha_inicio: string | null; fecha_fin: string | null
}
const formatoDia = new Intl.DateTimeFormat('es-EC', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' })
const horaEcuador = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const tituloDia = (fecha: string) => formatoDia.format(new Date(fecha + 'T12:00:00Z'))
const clave = (clase: ClaseHorario) => clase.bloque_id + ':' + clase.fecha
const esPausa = (e: ClaseHorario | ClaseHorario['pausas'][number]): e is ClaseHorario['pausas'][number] => 'tipo' in e
const estados = { sin_sesion: 'Sin sesión', sesion_creada: 'Sesión creada', con_marcas: 'Con marcas registradas' }

export function HorarioAgenda({ periodo, revision, canManage, onBusy }: {
  periodo: Periodo; revision: number; canManage: boolean; onBusy: (valor: boolean) => void
}) {
  const [fecha, setFecha] = useState(hoyEcuador)
  const [vista, setVista] = useState('dia')
  const [clases, setClases] = useState<ClaseHorario[]>([])
  const [filtro, setFiltro] = useState('')
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [actualizacion, setActualizacion] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [momento, setMomento] = useState(() => new Date())
  const mes = fecha.slice(0, 7)
  const ultimo = new Date(Date.UTC(Number(fecha.slice(0, 4)), Number(fecha.slice(5, 7)), 0)).toISOString().slice(0, 10)
  const desde = vista === 'mes' ? mes + '-01' : vista === 'semana' ? fechaMas(fecha, 1 - diaDeSemana(fecha)) : fecha
  const hasta = vista === 'mes' ? ultimo : vista === 'semana' ? fechaMas(desde, 6) : fecha
  const idPeriodo = periodo.id_periodo

  useEffect(() => {
    const request = new AbortController()
    setCargando(true)
    setError(false)
    void consultarHorario(idPeriodo, desde, hasta, request.signal).then(datos => {
      if (!request.signal.aborted) { setClases(datos); setCargando(false) }
    }, () => {
      if (!request.signal.aborted) { setClases([]); setError(true); setCargando(false) }
    })
    return () => request.abort()
  }, [idPeriodo, desde, hasta, revision, actualizacion])
  useEffect(() => {
    const intervalo = window.setInterval(() => setMomento(new Date()), 30_000)
    return () => window.clearInterval(intervalo)
  }, [])
  useEffect(() => {
    onBusy(guardando)
    if (!guardando) return
    const proteger = (evento: BeforeUnloadEvent) => { evento.preventDefault(); evento.returnValue = true }
    window.addEventListener('beforeunload', proteger)
    return () => { window.removeEventListener('beforeunload', proteger); onBusy(false) }
  }, [guardando, onBusy])

  const visibles = clases.filter(c => !filtro || [c.docente_nombre, c.curso_nombre, c.paralelo_nombre, c.asignatura_nombre]
    .join(' ').toLocaleLowerCase('es').includes(filtro.trim().toLocaleLowerCase('es')))
  const clase = clases.find(c => clave(c) === seleccion)
  const [hora, minuto] = horaEcuador.format(momento).split(':').map(Number)
  const ahora = hora * 60 + minuto
  const hoy = hoyEcuador()
  const siguiente = visibles.find(c => c.fecha === hoy && c.habilitada && c.inicio > ahora)?.inicio
  const fechas: string[] = []
  for (let cursor = desde; cursor <= hasta; cursor = fechaMas(cursor, 1)) fechas.push(cursor)
  const elegirFecha = (valor: string) => {
    if (valor) { setFecha(valor); setSeleccion(null) }
  }

  return <section className="grades-directory horario-agenda">
    <h2>{canManage ? 'Consulta del horario' : 'Mi horario'}</h2>
    <div className="horario-controles">
      <label>Fecha del horario<input type="date" value={fecha} min="2000-01-01" max="2099-12-31" disabled={guardando} onChange={e => elegirFecha(e.target.value)} /></label>
      <button className="grades-secondary-button" type="button" disabled={guardando} onClick={() => elegirFecha(hoy)}>Hoy</button>
      <label>Vista<select value={vista} disabled={guardando} onChange={e => { setVista(e.target.value); setSeleccion(null) }}>
        <option value="dia">Día</option><option value="semana">Semana</option><option value="mes">Calendario mensual</option>
      </select></label>
      <label>Filtrar clases<input type="search" value={filtro} onChange={e => setFiltro(e.target.value)} placeholder={canManage ? 'Docente, grado o materia' : 'Grado, paralelo o materia'} /></label>
    </div>
    {cargando && <p role="status">Consultando horario…</p>}
    {error && <p role="alert">No se pudo consultar el horario. <button type="button" className="grades-secondary-button" onClick={() => setActualizacion(v => v + 1)}>Reintentar</button></p>}
    {!cargando && !error && <>
      <div className={vista === 'mes' ? 'horario-agenda-mes' : 'horario-agenda-dias'}>
        {vista === 'mes' && diasSemana.map(dia => <strong key={dia}>{dia.slice(0, 3)}</strong>)}
        {fechas.map(dia => {
          const delDia = visibles.filter(c => c.fecha === dia)
          if (vista === 'mes') return <button key={dia} type="button" className="horario-cartilla" disabled={guardando}
            style={dia === desde ? { gridColumnStart: diaDeSemana(dia) } : undefined}
            aria-current={dia === hoy ? 'date' : undefined} onClick={() => { elegirFecha(dia); setVista('dia') }}>
            <strong>{tituloDia(dia)}</strong><span>{delDia.length} {delDia.length === 1 ? 'clase' : 'clases'}</span>
          </button>
          const pausas = [...new Map(delDia.flatMap(c => c.pausas).map(p => [JSON.stringify(p), p])).values()]
          const eventos = [...delDia, ...pausas].sort((a, b) => a.inicio - b.inicio)
          return <section key={dia} aria-label={tituloDia(dia)}><h3>{tituloDia(dia)}</h3>
            {!eventos.length && <p>Sin clases programadas.</p>}
            {eventos.map(evento => {
              const horas = textoHora(evento.inicio) + '–' + textoHora(evento.fin)
              if (esPausa(evento)) return <p key={JSON.stringify(evento)} className="horario-pausa">{horas} · {evento.nombre}</p>
              const enCurso = dia === hoy && evento.habilitada && evento.inicio <= ahora && ahora < evento.fin
              const proxima = dia === hoy && evento.habilitada && evento.inicio === siguiente
              const finalizada = dia < hoy || (dia === hoy && evento.fin <= ahora)
              const estadoClase = evento.suspendida ? 'Suspendida' : enCurso ? 'En curso' : proxima ? 'Próxima'
                : finalizada ? 'Finalizada' : 'Programada'
              return <article key={clave(evento)} className="horario-cartilla">
                <strong>{evento.asignatura_nombre} · {evento.curso_nombre} «{evento.paralelo_nombre}»</strong>
                <span>{horas} · {evento.fin - evento.inicio} min · {evento.ordinal}.º período · {estadoClase}</span>
                {canManage && <span>{evento.docente_nombre}</span>}
                {evento.motivo && <span>{evento.motivo}</span>}
                <span>{evento.ordinal > 7 ? 'Período de planificación' : evento.habilitada || evento.sesion_id
                  ? estados[evento.estado_asistencia] : 'Registro no habilitado'}</span>
                {!!evento.trimestre_id && (evento.habilitada || evento.sesion_id) && <button type="button"
                  className="grades-secondary-button" disabled={guardando} aria-expanded={seleccion === clave(evento)}
                  onClick={() => setSeleccion(clave(evento))}>{evento.habilitada ? 'Abrir asistencia' : 'Consultar asistencia'}</button>}
              </article>
            })}
          </section>
        })}
      </div>
    </>}
    {clase?.trimestre_id && <section className="horario-asistencia" aria-label="Asistencia de la clase seleccionada">
      <div className="horario-controles"><h3>Asistencia · {tituloDia(clase.fecha)} · {textoHora(clase.inicio)}–{textoHora(clase.fin)}</h3>
        <button type="button" className="grades-secondary-button" disabled={guardando} onClick={() => setSeleccion(null)}>Volver al horario</button>
      </div>
      <MatrizAsistencia key={clave(clase)} periodo={periodo} grupo={clase} onBusy={setGuardando}
        trimestre={{ id_trimestre: clase.trimestre_id, nombre: clase.trimestre_nombre ?? 'Trimestre',
          fecha_inicio: clase.trimestre_inicio, fecha_fin: clase.trimestre_fin }}
        clase={{ id: clase.bloque_id, fecha: clase.fecha, hora: clase.ordinal, habilitada: clase.habilitada,
          onRefresh: () => setActualizacion(v => v + 1) }} />
    </section>}
  </section>
}
