import { conMotivo, solicitarMotivo } from '../lib/rectificaciones'
import { compararCursos } from '../lib/orden-cursos'
import { etiquetaPeriodo } from '../lib/periodo-lectivo'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { CalendarPlus, Check, Clock, Download, FileText, StickyNote, Trash2, X } from 'lucide-react'
import { csvCelda } from '../lib/cuaderno-insumos'
import { aplicabilidadAsistencia, cuentaPresentePorDefecto, fechaLocal, fechasEntre, esDiaLaborable, rangoTrimestre } from '../lib/asistencia'
import { supabase } from '../lib/supabase'
import { useActualizacionVisible } from '../lib/use-actualizacion-visible'
import {
  cargarMatrizAsistencia, cambiarAsistencia, guardarAsistenciaHorario, prepararMesAsistencia,
  type AlumnoAsistencia, type ContextoAsistencia, type MarcaAsistencia, type SesionAsistencia,
} from '../features/asistencia/repository'
import { descargarArchivo } from '../platform/descargas'
import { AusenciaJornada } from './AusenciaJornada'
import { CalendarioTrimestre } from './CalendarioTrimestre'
import './calificaciones.css'
import './asistencia.css'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null; fecha_inicio: string | null; fecha_fin: string | null }
type Trimestre = { id_trimestre: string; nombre: string; fecha_inicio: string | null; fecha_fin: string | null }
type Grupo = { curso_id: string; curso_nombre: string; paralelo_id: string; paralelo_nombre: string; asignatura_id: string; asignatura_nombre: string }
const estados = [
  { id: 'P', nombre: 'Presente', icono: Check },
  { id: 'FI', nombre: 'Falta injustificada', icono: X },
  { id: 'AT', nombre: 'Atraso', icono: Clock },
  { id: 'FJ', nombre: 'Falta justificada', icono: FileText },
] as const
type Estado = typeof estados[number]['id']
type Marca = MarcaAsistencia
const presentePorDefecto: Marca = { estado: 'P', observacion: '' }
const sinAlumnos: AlumnoAsistencia[] = []
const sinSesiones: Sesion[] = []
type Sesion = SesionAsistencia & { provisional?: boolean }
const horarios = ['07:15', '08:00', '08:45', '09:50', '10:35', '11:20', '12:05']
const formatoFechaCorta = new Intl.DateTimeFormat('es-EC', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' })
const fechaCorta = (fecha: string) => formatoFechaCorta.format(new Date(fecha + 'T00:00:00Z'))
const diasLaborables = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes']
const formatoMes = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const fechaIso = (fecha: Date) => fecha.toISOString().slice(0, 10)
const ultimoDia = (mes: string) => {
  const fecha = new Date(mes + '-01T00:00:00Z')
  fecha.setUTCMonth(fecha.getUTCMonth() + 1, 0)
  return fechaIso(fecha)
}
const limitarFecha = (fecha: string, desde?: string, hasta?: string) =>
  desde && fecha < desde ? desde : hasta && fecha > hasta ? hasta : fecha
const grupoKey = (g: Grupo) => JSON.stringify([g.curso_id, g.paralelo_id, g.asignatura_id])
const grupoNombre = (g: Grupo) => `${g.curso_nombre} «${g.paralelo_nombre}» — ${g.asignatura_nombre}`
type Carga<T> = { estado: 'cargando' } | { estado: 'error' } | { estado: 'ok'; valor: T }

function Dialogo({ titulo, cerrar, children }: { titulo: string; cerrar: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="asistencia-dialogo" onCancel={event => { event.preventDefault(); cerrar() }} aria-labelledby="asistencia-dialogo-titulo">
    <div className="asistencia-dialogo-cabecera"><h2 id="asistencia-dialogo-titulo">{titulo}</h2>
      <button type="button" className="grades-secondary-button" aria-label="Cerrar" onClick={cerrar}><X size={18} /></button>
    </div>
    {children}
  </dialog>
}

function PrepararMes({ desde, hasta, guardando, cerrar, guardar, alerta }: {
  desde: string; hasta: string; guardando: boolean; cerrar: () => void
  guardar: (fechas: string[], hora: number) => void; alerta: ReactNode
}) {
  const [inicio, setInicio] = useState(desde)
  const [fin, setFin] = useState(hasta)
  const [dias, setDias] = useState([1, 2, 3, 4, 5])
  const [excluidas, setExcluidas] = useState<string[]>([])
  const fechas: string[] = []
  if (inicio >= desde && fin <= hasta && inicio <= fin) {
    const fecha = new Date(inicio + 'T00:00:00Z')
    while (fechaIso(fecha) <= fin) {
      if (dias.includes(fecha.getUTCDay())) fechas.push(fechaIso(fecha))
      fecha.setUTCDate(fecha.getUTCDate() + 1)
    }
  }
  const elegidas = fechas.filter(f => !excluidas.includes(f))
  return <Dialogo titulo="Preparar mes de asistencia" cerrar={cerrar}>
    <form onSubmit={event => {
      event.preventDefault()
      guardar(elegidas, Number(new FormData(event.currentTarget).get('hora')))
    }}>
      <fieldset disabled={guardando}>
        <div className="asistencia-campos">
          <label>Fecha de inicio<input type="date" required min={desde} max={fin || hasta} value={inicio}
            onChange={event => setInicio(event.target.value)} /></label>
          <label>Fecha de fin<input type="date" required min={inicio || desde} max={hasta} value={fin}
            onChange={event => setFin(event.target.value)} /></label>
        </div>
        <label>Hora pedagógica<select name="hora">{horarios.map((h, i) => <option key={h} value={i + 1}>{i + 1}.ª hora ({h})</option>)}</select></label>
        <div role="group" aria-label="Días de clase" className="asistencia-dias">
          {diasLaborables.map((nombre, i) => <label key={nombre} className="asistencia-casilla">
            <input type="checkbox" checked={dias.includes(i + 1)}
              onChange={event => setDias(event.target.checked ? [...dias, i + 1] : dias.filter(d => d !== i + 1))} />
            {nombre}
          </label>)}
        </div>
        {!!fechas.length && <details><summary>Elegir fechas u omitir feriados</summary>
          <div className="asistencia-dias">
            {fechas.map(fecha => <label key={fecha} className="asistencia-casilla">
              <input type="checkbox" checked={!excluidas.includes(fecha)}
                onChange={event => setExcluidas(event.target.checked ? excluidas.filter(f => f !== fecha) : [...excluidas, fecha])} />
              {fechaCorta(fecha)}
            </label>)}
          </div>
        </details>}
      </fieldset>
      <p className="asistencia-ayuda-rango" role="status">{elegidas.length} {elegidas.length === 1 ? 'fecha seleccionada' : 'fechas seleccionadas'}</p>
      {alerta}
      <div className="asistencia-acciones">
        <button className="grades-secondary-button" type="button" disabled={guardando} onClick={cerrar}>Cancelar</button>
        <button className="grades-secondary-button grades-save" type="submit" disabled={guardando || !elegidas.length}>Generar fechas</button>
      </div>
    </form>
  </Dialogo>
}

export default function AsistenciaPage({ canManage }: { canManage: boolean }) {
  const [periodos, setPeriodos] = useState<Carga<Periodo[]>>({ estado: 'cargando' })
  const [idPeriodo, setIdPeriodo] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!supabase) { setPeriodos({ estado: 'error' }); return }
    let activo = true
    void supabase.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion,fecha_inicio,fecha_fin')
      .order('anio_inicio', { ascending: false }).overrideTypes<Periodo[], { merge: false }>()
      .then(({ data, error }) => { if (activo) setPeriodos(error ? { estado: 'error' } : { estado: 'ok', valor: data ?? [] }) },
        () => { if (activo) setPeriodos({ estado: 'error' }) })
    return () => { activo = false }
  }, [version])

  const lista = periodos.estado === 'ok' ? periodos.valor : []
  const periodo = lista.find(p => p.id_periodo === idPeriodo) ?? lista.find(p => p.estado === 'activo') ?? lista[0]
  return <section className="grades-page asistencia">
    <header className="grades-heading"><div><h1>Control de asistencia</h1><p>Registra la asistencia por materia y consulta el consolidado del trimestre.</p></div></header>
    {periodo ? <AsistenciaPeriodo key={periodo.id_periodo} periodo={periodo} periodos={lista} cambiarPeriodo={setIdPeriodo} canManage={canManage} />
      : periodos.estado === 'error' ? <div role="alert" className="grades-directory grades-message">No se pudieron cargar los períodos.
        <button className="grades-secondary-button" type="button" onClick={() => setVersion(v => v + 1)}>Reintentar</button></div>
      : <p className="grades-directory grades-message" role="status">{periodos.estado === 'cargando' ? 'Cargando períodos…' : 'No hay períodos lectivos configurados.'}</p>}
  </section>
}

function AsistenciaPeriodo({ periodo, periodos, cambiarPeriodo, canManage }: {
  periodo: Periodo; periodos: Periodo[]; cambiarPeriodo: (id: string) => void; canManage: boolean
}) {
  const [datos, setDatos] = useState<Carga<{ grupos: Grupo[]; trimestres: Trimestre[]; parcial: boolean }>>({ estado: 'cargando' })
  const [idCurso, setIdCurso] = useState('')
  const [idParalelo, setIdParalelo] = useState('')
  const [idAsignatura, setIdAsignatura] = useState('')
  const [idTrimestre, setIdTrimestre] = useState('')
  const [tutorias, setTutorias] = useState<{ curso_id: string; paralelo_id: string; curso: { nombre: string }; paralelo: { nombre: string } }[]>([])
  const [jornada, setJornada] = useState(false)
  const [fechasGuardadas, setFechasGuardadas] = useState<Record<string, { fecha_inicio: string; fecha_fin: string }>>({})
  const [ocupado, setOcupado] = useState(false)
  const [version, setVersion] = useState(0)
  const pid = periodo.id_periodo
  useEffect(() => {
    const client = supabase
    if (!client) return
    let activo = true
    void Promise.all([
      client.from('asignaciones_docente').select('curso_id,paralelo_id,asignatura_id,curso:cursos!inner(nombre),paralelo:paralelos!inner(nombre),asignatura:asignaturas!inner(nombre),docente:docentes!inner(activo)')
        .eq('periodo_id', pid).eq('activo', true).eq('docente.activo', true).overrideTypes<(Pick<Grupo, 'curso_id' | 'paralelo_id' | 'asignatura_id'> & {
          curso: { nombre: string }; paralelo: { nombre: string }; asignatura: { nombre: string }
        })[], { merge: false }>(),
      client.from('trimestres').select('id_trimestre,nombre,fecha_inicio,fecha_fin').eq('periodo_id', pid)
        .order('numero').overrideTypes<Trimestre[], { merge: false }>(),
      canManage ? client.rpc('listar_plantillas_calificaciones', { p_periodo: pid }) : { data: [], error: null },
      canManage ? { data: [], error: null } : client.from('tutores_curso').select('curso_id,paralelo_id,curso:cursos!inner(nombre),paralelo:paralelos!inner(nombre)')
        .eq('periodo_id', pid).overrideTypes<typeof tutorias, { merge: false }>(),
    ]).then(([asignaciones, trimestres, malla, gruposTutoria]) => {
      if (!activo) return
      if (trimestres.error || (asignaciones.error && (!canManage || malla.error))) { setDatos({ estado: 'error' }); return }
      const grupos: Grupo[] = [...(Array.isArray(malla.data) ? malla.data as Grupo[] : []), ...(asignaciones.data ?? []).map(g => ({
        curso_id: g.curso_id, paralelo_id: g.paralelo_id, asignatura_id: g.asignatura_id,
        curso_nombre: g.curso.nombre, paralelo_nombre: g.paralelo.nombre, asignatura_nombre: g.asignatura.nombre,
      }))]
      setTutorias(gruposTutoria.data ?? [])
      setDatos({ estado: 'ok', valor: {
        grupos: [...new Map(grupos.map(g => [grupoKey(g), g])).values()].sort((a, b) => grupoNombre(a).localeCompare(grupoNombre(b), 'es', { numeric: true })),
        trimestres: trimestres.data ?? [], parcial: !!(malla.error || asignaciones.error || gruposTutoria.error),
      } })
    }, () => { if (activo) setDatos({ estado: 'error' }) })
    return () => { activo = false }
  }, [pid, canManage, version])
  const grupos = datos.estado === 'ok' ? datos.valor.grupos : []
  const trimestres = datos.estado === 'ok' ? datos.valor.trimestres.map(t => ({ ...t, ...fechasGuardadas[t.id_trimestre] })) : []
  const gruposConsulta = [...grupos, ...tutorias.map(t => ({
    curso_id: t.curso_id, curso_nombre: t.curso.nombre, paralelo_id: t.paralelo_id, paralelo_nombre: t.paralelo.nombre,
  }))]
  const cursos = [...new Map(gruposConsulta.map(g => [g.curso_id, g.curso_nombre])).entries()]
    .sort(([a], [b]) => compararCursos(a, b))
  const curso = cursos.some(([id]) => id === idCurso) ? idCurso : cursos.length === 1 ? cursos[0][0] : ''
  const delCurso = grupos.filter(g => g.curso_id === curso)
  const paralelos = [...new Map(gruposConsulta.filter(g => g.curso_id === curso).map(g => [g.paralelo_id, g.paralelo_nombre])).entries()]
  const paralelo = paralelos.some(([id]) => id === idParalelo) ? idParalelo : paralelos.length === 1 ? paralelos[0][0] : ''
  const asignaturas = delCurso.filter(g => g.paralelo_id === paralelo)
  const grupo = asignaturas.find(g => g.asignatura_id === idAsignatura) ?? (asignaturas.length === 1 ? asignaturas[0] : undefined)
  const parcial = datos.estado === 'ok' && datos.valor.parcial

  function reintentar() {
    setDatos({ estado: 'cargando' }); setVersion(v => v + 1)
  }
  const hoy = fechaLocal()
  const trimestre = trimestres.find(t => t.id_trimestre === idTrimestre)
    ?? trimestres.find(t => t.fecha_inicio && t.fecha_fin && t.fecha_inicio <= hoy && hoy <= t.fecha_fin) ?? trimestres[0]

  const rangoJornada = trimestre && rangoTrimestre(periodo, trimestre)
  const jornadaGrupo = !grupo && Boolean(curso && paralelo)
    && (canManage || tutorias.some(t => t.curso_id === curso && t.paralelo_id === paralelo))
    && ['activo', 'planificado'].includes(periodo.estado)

  const selectorTrimestre = trimestres.length > 0 && <label className="asistencia-mes">Trimestre
    <select aria-label="Trimestre" value={trimestre?.id_trimestre ?? ''} disabled={ocupado} onChange={e => setIdTrimestre(e.target.value)}>
      {trimestres.map(t => <option key={t.id_trimestre} value={t.id_trimestre}>{t.nombre}</option>)}
    </select>
  </label>

  return <>
    <section className="grades-directory asistencia-filtros">
      <label>Período lectivo<select value={pid} onChange={e => cambiarPeriodo(e.target.value)} disabled={ocupado}>
        {periodos.map(p => <option key={p.id_periodo} value={p.id_periodo}>{etiquetaPeriodo(p)}</option>)}
      </select></label>
      <label>Curso<select aria-label="Curso" value={curso} onChange={e => { setIdCurso(e.target.value); setIdParalelo(''); setIdAsignatura('') }}
        disabled={ocupado || !cursos.length}>
        {cursos.length !== 1 && <option value="">Selecciona un curso</option>}
        {cursos.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
      </select></label>
      {paralelos.length > 1 && <label>Paralelo<select value={paralelo}
        onChange={e => { setIdParalelo(e.target.value); setIdAsignatura('') }} disabled={ocupado}>
        <option value="">Selecciona un paralelo</option>
        {paralelos.map(([id, nombre]) => <option key={id} value={id}>{nombre}</option>)}
      </select></label>}
      <label>Asignatura<select aria-label="Asignatura" value={grupo?.asignatura_id ?? ''} onChange={e => setIdAsignatura(e.target.value)}
        disabled={ocupado || !asignaturas.length}>
        {asignaturas.length !== 1 && <option value="">{paralelo ? 'Selecciona una asignatura' : 'Selecciona el curso y su paralelo'}</option>}
        {asignaturas.map(g => <option key={g.asignatura_id} value={g.asignatura_id}>{g.asignatura_nombre}</option>)}
      </select></label>
    </section>
    {!grupo && selectorTrimestre}
    {jornadaGrupo && rangoJornada && rangoJornada.inicio <= hoy && <>
      <button type="button" className="grades-secondary-button" onClick={() => setJornada(true)}>
        Registrar ausencia de jornada completa
      </button>
      {jornada && <AusenciaSinAsignatura periodo={pid} curso={curso} paralelo={paralelo} desde={rangoJornada.inicio}
        hasta={rangoJornada.fin < hoy ? rangoJornada.fin : hoy} cerrar={() => setJornada(false)} />}
    </>}
    {trimestre && <CalendarioTrimestre key={trimestre.id_trimestre} periodo={periodo} trimestre={trimestre}
      editable={canManage && ['activo', 'planificado'].includes(periodo.estado)} ocupado={ocupado}
      alGuardar={(inicio, fin) => setFechasGuardadas(anteriores => ({
        ...anteriores, [trimestre.id_trimestre]: { fecha_inicio: inicio, fecha_fin: fin },
      }))} />}
    {parcial && <div className="grades-directory grades-message" role="status">
      Se cargaron las opciones disponibles. Una parte del catálogo quedó pendiente. <button className="grades-secondary-button" type="button"
        disabled={ocupado} onClick={reintentar}>Reintentar</button>
    </div>}
    {datos.estado === 'error' ? <div className="grades-directory grades-message" role="alert">
      No se pudieron cargar los grupos y trimestres. <button className="grades-secondary-button" type="button"
        onClick={reintentar}>Reintentar</button>
    </div> : grupo && trimestre ? <MatrizAsistencia key={grupoKey(grupo) + trimestre.id_trimestre}
      periodo={periodo} grupo={grupo} trimestre={trimestre} auditoriaAdministrativa={canManage} selectorTrimestre={selectorTrimestre} onBusy={setOcupado} />
      : <p className="grades-directory grades-message" role="status">{datos.estado === 'cargando' ? 'Cargando grupos y trimestres…'
        : !grupos.length ? 'Todavía no hay grupos disponibles para tu cuenta en este período.'
          : !trimestres.length ? 'Este período aún no tiene trimestres configurados.' : !curso ? 'Selecciona un curso.' : !paralelo ? 'Selecciona un paralelo.' : 'Selecciona una asignatura.'}</p>}
  </>
}

function AusenciaSinAsignatura({ periodo, curso, paralelo, desde, hasta, cerrar }: {
  periodo: string; curso: string; paralelo: string; desde: string; hasta: string; cerrar: () => void
}) {
  const [nomina, setNomina] = useState<Carga<Pick<AlumnoAsistencia, 'id' | 'nombre'>[]>>({ estado: 'cargando' })
  useEffect(() => {
    const controller = new AbortController()
    void supabase?.rpc('listar_estudiantes_jornada', {
      p_periodo: periodo, p_curso: curso, p_paralelo: paralelo,
    }).abortSignal(controller.signal).then(({ data, error }) => {
      if (!controller.signal.aborted) setNomina(error ? { estado: 'error' } : { estado: 'ok', valor: data ?? [] })
    })
    return () => controller.abort()
  }, [periodo, curso, paralelo])
  return <Dialogo titulo="Registrar ausencia de jornada completa" cerrar={cerrar}>
    {nomina.estado === 'ok'
      ? <AusenciaJornada alumnos={nomina.valor} desde={desde} hasta={hasta} alCambiar={() => {}} />
      : <p role={nomina.estado === 'error' ? 'alert' : 'status'}>
        {nomina.estado === 'error' ? 'No se pudo cargar el grupo de tutoría.' : 'Cargando estudiantes…'}
      </p>}
  </Dialogo>
}

export function MatrizAsistencia({ periodo, grupo, trimestre, onBusy, clase, selectorTrimestre, auditoriaAdministrativa = false }: {
  auditoriaAdministrativa?: boolean
  selectorTrimestre?: ReactNode
  clase?: { id: string; fecha: string; hora: number; habilitada: boolean; onRefresh: () => void }
  periodo: Periodo; grupo: Grupo; trimestre: Trimestre; onBusy: (busy: boolean) => void
}) {
  const [datos, setDatos] = useState<Carga<{ alumnos: AlumnoAsistencia[]; sesiones: Sesion[] }>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [guardando, setGuardando] = useState(false)
  const [mensaje, setMensaje] = useState<{ error: boolean; texto: string } | null>(null)
  const [mesElegido, setMesElegido] = useState('')
  const [verTrimestre, setVerTrimestre] = useState(false)
  const [modal, setModal] = useState<{ tipo: 'nueva' | 'mes' | 'jornada' } | { tipo: 'detalle'; sesion: Sesion; id: string; nombre: string }
    | { tipo: 'borrar'; sesion: Sesion } | null>(null)
  const { curso_id, paralelo_id, asignatura_id } = grupo
  const periodoId = periodo.id_periodo
  const trimestreId = trimestre.id_trimestre
  useEffect(() => {
    onBusy(guardando || modal !== null)
    return () => { onBusy(false) }
  }, [guardando, modal, onBusy])
  const contexto = useMemo<ContextoAsistencia>(() => ({
    p_periodo: periodoId, p_trimestre: trimestreId, p_curso: curso_id, p_paralelo: paralelo_id, p_asignatura: asignatura_id,
  }), [periodoId, trimestreId, curso_id, paralelo_id, asignatura_id])
  const fechaClase = clase?.fecha
  const horaClase = clase?.hora
  useEffect(() => {
    const request = new AbortController()
    const fechaHora = fechaClase && horaClase ? { fecha: fechaClase, hora: horaClase } : undefined
    void cargarMatrizAsistencia(contexto, request.signal, fechaHora).then(valor => {
      if (!request.signal.aborted) { setDatos({ estado: 'ok', valor }); setGuardando(false) }
    }, () => {
      if (!request.signal.aborted) { setDatos({ estado: 'error' }); setGuardando(false) }
    })
    return () => request.abort()
  }, [contexto, version, fechaClase, horaClase])

  const libre = datos.estado === 'ok' && !guardando && modal === null
  const puedeActualizar = useRef(libre)
  useLayoutEffect(() => { puedeActualizar.current = libre }, [libre])
  useActualizacionVisible(JSON.stringify([contexto, fechaClase, horaClase]), libre, async signal => {
    const fechaHora = fechaClase && horaClase ? { fecha: fechaClase, hora: horaClase } : undefined
    const valor = await cargarMatrizAsistencia(contexto, signal, fechaHora)
    if (!signal.aborted && puedeActualizar.current) setDatos(prev => prev.estado === 'ok' &&
      JSON.stringify(prev.valor) === JSON.stringify(valor) ? prev : { estado: 'ok', valor })
  }, 30_000)

  function recargar() {
    setDatos({ estado: 'cargando' })
    setVersion(v => v + 1)
    clase?.onRefresh()
  }

  async function aplicarCambio(enviar: () => PromiseLike<{ error: { code: string; message: string } | null }>, confirmar: () => string) {
    if (guardando) return
    setGuardando(true)
    setMensaje(null)
    try {
      const { error } = await enviar()
      if (error) {
        setMensaje({ error: true, texto: ['P0001', '22023', '40001'].includes(error.code) ? error.message : 'No se pudo guardar la asistencia.' })
        setGuardando(false)
        return
      }
      setModal(null)
      setMensaje({ error: false, texto: confirmar() })
      setVersion(v => v + 1)
    } catch {
      setMensaje({ error: true, texto: 'No se pudo confirmar el guardado. Recarga la asistencia.' })
      setGuardando(false)
    }
  }

  function guardar(accion: 'crear' | 'marcar' | 'eliminar',
    sesion: Omit<Sesion, 'marcas_asistencia'> & Partial<Pick<Sesion, 'marcas_asistencia'>>, marcas: Record<string, Marca> = {}) {
    if ((accion !== 'marcar' && !auditoriaAdministrativa) || (clase && accion === 'eliminar')) return
    const modificaOtroRegistro = accion !== 'crear' && (sesion.revision > 0 || Boolean(sesion.marcas_asistencia?.length))
    const motivo = solicitarMotivo(auditoriaAdministrativa && modificaOtroRegistro)
    if (motivo === null) return
    void aplicarCambio(() => conMotivo(clase && accion !== 'eliminar'
      ? guardarAsistenciaHorario(clase.id, clase.fecha, accion, sesion, marcas)
      : cambiarAsistencia(contexto, accion, sesion, marcas), motivo), () => {
      clase?.onRefresh()
      if (accion === 'crear') setMesElegido(sesion.fecha.slice(0, 7))
      return accion === 'eliminar' ? 'Sesión eliminada.' : 'Asistencia guardada.'
    })
  }

  const alumnos = datos.estado === 'ok' ? datos.valor.alumnos : sinAlumnos
  const sesionesTrimestre = datos.estado === 'ok' ? datos.valor.sesiones : sinSesiones
  const rango = rangoTrimestre(periodo, trimestre)
  const desde = rango?.inicio
  const hasta = rango?.fin
  const hoy = fechaLocal()
  const mesActual = limitarFecha(hoy, desde, hasta).slice(0, 7)
  const meses: string[] = []
  if (rango) {
    const cursor = new Date(rango.inicio.slice(0, 7) + '-01T00:00:00Z')
    while (fechaIso(cursor).slice(0, 7) <= rango.fin.slice(0, 7)) {
      meses.push(fechaIso(cursor).slice(0, 7))
      cursor.setUTCMonth(cursor.getUTCMonth() + 1)
    }
  } else {
    meses.push(...new Set(sesionesTrimestre.map(s => s.fecha.slice(0, 7))))
  }
  const mes = meses.includes(mesElegido) ? mesElegido : meses.includes(mesActual) ? mesActual : meses.at(-1) ?? mesActual
  const inicioMes = mes + '-01'
  const finMes = ultimoDia(mes)
  const inicioRango = desde && desde > inicioMes ? desde : inicioMes
  const finRango = hasta && hasta < finMes ? hasta : finMes
  const sesionesEnRango = useMemo(() => sesionesTrimestre.filter(s => (!desde || s.fecha >= desde) && (!hasta || s.fecha <= hasta)),
    [sesionesTrimestre, desde, hasta])
  const sesiones = useMemo(() => fechaClase || verTrimestre ? sesionesEnRango : sesionesEnRango.filter(s => s.fecha.startsWith(mes)),
    [fechaClase, verTrimestre, sesionesEnRango, mes])
  const columnas = useMemo(() => {
    if (fechaClase && horaClase) return sesiones.length ? sesiones : [{
      id: fechaClase, fecha: fechaClase, hora: horaClase, tema: '', revision: 0, marcas_asistencia: [], provisional: true,
    }]
    if (verTrimestre || !desde || !hasta) return sesiones
    const porFecha = new Map<string, Sesion[]>()
    for (const sesion of sesiones) {
      const delDia = porFecha.get(sesion.fecha) ?? []
      delDia.push(sesion)
      porFecha.set(sesion.fecha, delDia)
    }
    return fechasEntre(inicioRango, finRango).flatMap(fecha => porFecha.get(fecha) ?? [{
      id: fecha, fecha, hora: 1, tema: '', revision: 0, marcas_asistencia: [], provisional: true,
    }])
  }, [fechaClase, horaClase, verTrimestre, desde, hasta, sesiones, inicioRango, finRango])
  const { mapas, filas, activas, marcasInforme, totales, res, totalAlertas, presentesPorSesion } = useMemo(() => {
    const mapas = new Map(sesiones.map(s => [s.id, new Map(s.marcas_asistencia.map(m => [m.matricula_id, m]))]))
    const conMarca = new Set(sesiones.flatMap(s => s.marcas_asistencia.map(m => m.matricula_id)))
    const filas = alumnos.filter(f => f.editable || f.vigencias.length > 0 || conMarca.has(f.id))
    const activas = filas.filter(f => f.editable)
    const marcasInforme = new Map(sesiones.map(s => {
      const explicitas = mapas.get(s.id)
      const marcas = new Map<string, Marca>()
      if (fechaClase && !cuentaPresentePorDefecto(s.fecha, hoy)) return [s.id, marcas]
      for (const f of filas) {
        const aplicabilidad = aplicabilidadAsistencia(f.vigencias, s.fecha)
        const guardada = explicitas?.get(f.id)
        if (aplicabilidad === 'fuera') continue
        if (guardada) marcas.set(f.id, guardada)
        else if (aplicabilidad === 'vigente' && cuentaPresentePorDefecto(s.fecha, hoy)) marcas.set(f.id, presentePorDefecto)
      }
      return [s.id, marcas]
    }))
    const totales = contar([])
    const presentesPorSesion = new Map<string, number>()
    for (const [id, marcas] of marcasInforme) {
      const conteos = contar(marcas.values())
      presentesPorSesion.set(id, conteos.P)
      for (const e of estados) totales[e.id] += conteos[e.id]
      totales.total += conteos.total
    }
    const res = filas.map(f => contar(sesiones.flatMap(s => {
      const marca = marcasInforme.get(s.id)?.get(f.id)
      return marca ? [marca] : []
    })))
    const totalAlertas = res.filter(r => r.total && r.FI / r.total > .10).length
    return { mapas, filas, activas, marcasInforme, totales, res, totalAlertas, presentesPorSesion }
  }, [alumnos, sesiones, hoy, fechaClase])

  if (datos.estado === 'cargando') return <p className="grades-directory grades-message" role="status">Cargando nómina y sesiones…</p>
  if (datos.estado === 'error') return <div className="grades-directory grades-message" role="alert">
    No se pudo cargar la asistencia. <button type="button" className="grades-secondary-button" onClick={recargar}>Reintentar</button>
  </div>
  const periodoEditable = ['planificado', 'activo'].includes(periodo.estado)
  const bloqueoClase = clase ? (
    !clase.habilitada ? 'La clase está disponible solo para consulta.' :
    !auditoriaAdministrativa && !sesiones.length ? 'Rectorado debe preparar la sesión antes de que puedas registrar asistencia.' :
    !periodoEditable ? 'El período lectivo está cerrado para edición.' :
    !rango || clase.fecha < rango.inicio || clase.fecha > rango.fin ? 'La fecha de la clase está fuera del calendario del trimestre.' :
    !cuentaPresentePorDefecto(clase.fecha, hoy) ? 'El registro de asistencia estará disponible desde la fecha de la clase.' : null
  ) : null
  const editable = Boolean(rango) && periodoEditable && !bloqueoClase
  const sinVigenciaClase = clase ? activas.filter(f => aplicabilidadAsistencia(f.vigencias, clase.fecha) === 'sin_verificar').length : 0
  const puedeMarcar = (f: AlumnoAsistencia, s: Sesion) => f.editable && aplicabilidadAsistencia(f.vigencias, s.fecha) === 'vigente'
  const todos = (sesion: Sesion): Record<string, Marca> => Object.fromEntries(activas.filter(f => puedeMarcar(f, sesion)).map(f => [
    f.id, { estado: 'P', observacion: mapas.get(sesion.id)?.get(f.id)?.observacion ?? '' },
  ]))

  function generarFechas(fechas: string[], hora: number) {
    let cantidad = 0
    void aplicarCambio(async () => {
      const { data, error } = await prepararMesAsistencia(contexto, inicioMes, fechas, hora)
      cantidad = Number(data ?? 0)
      return { error }
    }, () => {
      setMesElegido(mes)
      return cantidad ? `Sesiones nuevas: ${cantidad}. Las fechas quedan listas para registrar asistencia.` : 'Ya existían sesiones para las fechas y la hora elegidas.'
    })
  }

  function exportar() {
    const lineas = [['Estudiante', ...sesiones.flatMap(s => [
      `${s.fecha} · Hora ${s.hora}${s.tema ? ' · ' + s.tema : ''}`, `${s.fecha} · Hora ${s.hora} · Observación`,
    ]), 'P', 'FI', 'AT', 'FJ', '% asistencia'],
    ...filas.map((f, i) => [f.nombre, ...sesiones.flatMap(s => {
      const marca = marcasInforme.get(s.id)?.get(f.id)
      const aplicabilidad = aplicabilidadAsistencia(f.vigencias, s.fecha)
      return [marca?.estado ?? (aplicabilidad === 'fuera' ? 'No aplica' : aplicabilidad === 'sin_verificar' ? 'Sin fecha verificada' : ''),
        marca?.observacion ?? '']
    }), ...estados.map(e => String(res[i][e.id])), porcentaje(res[i])])]
    const blob = new Blob(['\ufeff' + lineas.map(l => l.map(csvCelda).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' })
    descargarArchivo(blob, `asistencia-${periodoId}-${curso_id}-${paralelo_id}-${asignatura_id}-${verTrimestre ? trimestreId : mes}.csv`)
  }

  function crear(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    void guardar('crear', { id: crypto.randomUUID(), fecha: String(f.get('fecha')), hora: horaClase ?? Number(f.get('hora')),
      tema: String(f.get('tema')).trim(), revision: 0 })
  }
  const filaDetalle = modal?.tipo === 'detalle' ? filas.find(f => f.id === modal.id) : undefined
  const editarDetalle = modal?.tipo === 'detalle' && filaDetalle && editable
    && (!modal.sesion.provisional || auditoriaAdministrativa) && puedeMarcar(filaDetalle, modal.sesion)
  const detalle = modal?.tipo === 'detalle' ? mapas.get(modal.sesion.id)?.get(modal.id)
    ?? (editarDetalle && (!modal.sesion.provisional || clase) && cuentaPresentePorDefecto(modal.sesion.fecha, hoy)
      ? presentePorDefecto : undefined)
    : undefined
  const cerrar = () => { if (!guardando) { setModal(null); setMensaje(null) } }
  const alerta = mensaje && <p role={mensaje.error ? 'alert' : 'status'} className={'grades-message grades-feedback ' + (mensaje.error ? 'error' : 'ok')}>
    {mensaje.texto}{mensaje.error && <button type="button" className="grades-secondary-button" onClick={() => { cerrar(); recargar() }}>Recargar</button>}
  </p>
  return <>
    <section className="grades-directory asistencia-herramientas">
      <div className="asistencia-contexto"><strong>{grupoNombre(grupo)}</strong><span>{trimestre.nombre}</span></div>
      {!clase && <>
        {editable && auditoriaAdministrativa && <div className="asistencia-acciones asistencia-acciones-registro">
          {!verTrimestre && <button className="grades-secondary-button grades-save" type="button"
            disabled={guardando || !activas.length || inicioRango > finRango}
            onClick={() => { setMensaje(null); setModal({ tipo: 'mes' }) }}><CalendarPlus size={16} />Preparar días de clase</button>}
          <button className="grades-secondary-button" type="button" disabled={guardando || !activas.length}
            onClick={() => { setMensaje(null); setModal({ tipo: 'nueva' }) }}><CalendarPlus size={16} />Nueva sesión / fecha</button>
        </div>}
        <div className="asistencia-barra">
        {selectorTrimestre}
        <label className="asistencia-mes">Mes
          <select aria-label="Mes de asistencia" value={meses.length ? mes : ''} disabled={guardando || verTrimestre || !meses.length}
            onChange={event => { setMesElegido(event.target.value); setMensaje(null) }}>
            {!meses.length && <option value="">Sin meses disponibles</option>}
            {meses.map(valor => <option key={valor} value={valor}>{formatoMes.format(new Date(valor + '-01T00:00:00Z'))}</option>)}
          </select>
        </label>
        <button type="button" className="grades-secondary-button" aria-pressed={verTrimestre} disabled={guardando}
          onClick={() => { setVerTrimestre(v => !v); setMensaje(null) }}>Ver trimestre completo</button>
        {editable && activas.length > 0 && desde && hasta && desde <= hoy && <button className="grades-secondary-button" type="button" disabled={guardando}
          onClick={() => { setMensaje(null); setModal({ tipo: 'jornada' }) }}>Registrar ausencia de jornada completa</button>}
        </div>
        <button className="grades-secondary-button" type="button" onClick={exportar} disabled={!sesiones.length}><Download size={16} />Exportar Excel (CSV)</button>
      </>}
    </section>
    <section className="asistencia-indicadores" aria-label={clase ? 'Resumen de la sesión' : verTrimestre ? 'Resumen del trimestre' : 'Resumen del mes'}>
      <div><span>Porcentaje de asistencia</span><strong>{porcentaje(totales)}</strong><small>{sesiones.length} sesiones</small></div>
      <div><span>Presentes</span><strong className="asistencia-verde">{totales.P}</strong><small>registros</small></div>
      <div><span>Atrasos y faltas justificadas</span><strong>{totales.AT} / {totales.FJ}</strong></div>
      <div><span>Seguimiento · más de 10 % FI</span><strong className="asistencia-rojo">{totalAlertas}</strong><small>estudiantes</small></div>
    </section>
    <div className="asistencia-leyenda">{estados.map(({ id, nombre, icono: Icono }) =>
      <span key={id}><i className={'asistencia-' + id}><Icono size={14} /></i>{nombre} ({id})</span>)}</div>
    {editable && auditoriaAdministrativa && !clase && !verTrimestre && <p className="asistencia-ayuda">Confirma los días de clase con «Preparar días de clase». Las fechas sin sesión quedan fuera de los totales.</p>}
    {sesionesEnRango.length < sesionesTrimestre.length && <p className="asistencia-ayuda" role="status">
      Hay sesiones guardadas fuera del calendario actual. Quedaron fuera de esta vista y de los informes.
    </p>}
    {!!sesiones.length && <p className="asistencia-ayuda">El presente por defecto cuenta desde la fecha de clase y solo durante la vigencia confirmada. N/A indica una fecha fuera de esa vigencia.{editable && ' Haz clic en la celda para cambiar el estado. Abre el detalle con el botón de la celda o con el clic derecho.'}</p>}
    {clase && (bloqueoClase || sinVigenciaClase > 0) && <div className="asistencia-aviso" role="status">
      {bloqueoClase && <p>{bloqueoClase}</p>}
      {sinVigenciaClase > 0 && <p>Matrículas activas sin vigencia confirmada para esta fecha: {sinVigenciaClase} de {activas.length}.
        Esas celdas se habilitan cuando se verifica la fecha efectiva de matrícula.</p>}
    </div>}
    {!modal && alerta}
    <section className="grades-directory">
      {!sesiones.length && <p className="grades-message">{activas.length
        ? clase ? (editable && activas.some(f => aplicabilidadAsistencia(f.vigencias, clase.fecha) === 'vigente')
          ? auditoriaAdministrativa ? 'P indica presente sugerido. Toca una celda habilitada para guardar la primera marca.' : 'Consulta la sesión cuando Rectorado la haya preparado.'
          : 'Aún no hay una sesión guardada para esta clase.')
          : verTrimestre ? 'Aún no hay sesiones en este trimestre.' : 'Aún no hay sesiones en este mes.'
        : 'El grupo no tiene matrículas activas.'}</p>}
      {!!filas.length && <div className="asistencia-scroll" tabIndex={0} role="region" aria-label="Matriz de asistencia desplazable">
        <table className="asistencia-tabla" aria-label="Matriz de asistencia">
          <thead><tr><th scope="col" className="asistencia-fijo">Estudiante</th>{columnas.map(s => <th scope="col" key={s.id}>
            <strong>{fechaCorta(s.fecha)}</strong><small>{s.provisional ? clase ? s.hora + '.ª hora · Sin sesión' : esDiaLaborable(s.fecha) ? 'Sin sesión' : 'Fin de semana' : s.hora + '.ª hora'}</small>{s.tema && <small>{s.tema}</small>}
            {editable && !s.provisional && <div className="asistencia-col-acciones"><button type="button" disabled={guardando || !activas.some(f => puedeMarcar(f, s))}
              onClick={() => void guardar('marcar', s, todos(s))} aria-label={'Marcar todos presentes · ' + s.fecha + ' · ' + s.hora}>
              <Check size={12} /> Todos</button>{!clase && auditoriaAdministrativa && <button type="button" disabled={guardando} onClick={() => { setMensaje(null); setModal({ tipo: 'borrar', sesion: s }) }}
                aria-label={'Eliminar sesión · ' + s.fecha + ' · ' + s.hora}><Trash2 size={13} /></button>}</div>}
          </th>)}{[...estados.map(e => e.id), '% asistencia'].map(n => <th key={n} scope="col" className="asistencia-total">{n}</th>)}</tr></thead>
          <tbody>{filas.map((f, i) => <tr key={f.id}><th scope="row" className="asistencia-fijo">{f.nombre}{!f.editable && <small>Historial del grupo</small>}</th>
            {columnas.map(s => {
              const guardada = mapas.get(s.id)?.get(f.id)
              const aplicabilidad = aplicabilidadAsistencia(f.vigencias, s.fecha)
              const sugerida = Boolean(clase && auditoriaAdministrativa && s.provisional && editable && puedeMarcar(f, s))
              const marca = guardada ?? (sugerida ? presentePorDefecto : marcasInforme.get(s.id)?.get(f.id))
              const estado = estados.find(e => e.id === marca?.estado)
              const nombreEstado = aplicabilidad === 'fuera' ? (guardada ? 'No aplica · marca histórica conservada' : 'No aplica')
                : aplicabilidad === 'sin_verificar' ? (guardada ? 'Marca histórica · sin fecha verificada' : 'Sin fecha verificada')
                : sugerida ? 'Presente sugerido · sin sesión'
                : marca === presentePorDefecto ? 'Presente por defecto' : estado?.nombre ?? 'Sin registro'
              const abrir = () => { setMensaje(null); setModal({ tipo: 'detalle', sesion: s, id: f.id, nombre: f.nombre }) }
              const detalleDisponible = !guardando && Boolean(guardada || aplicabilidad === 'vigente')
                && (!s.provisional || (auditoriaAdministrativa && editable && puedeMarcar(f, s) && (clase || esDiaLaborable(s.fecha))))
              return <td key={s.id} className={estado ? 'asistencia-' + estado.id : ''} data-sugerida={sugerida || undefined}>
                <button className="asistencia-celda" type="button" disabled={guardando || (!guardada && !puedeMarcar(f, s) && aplicabilidad !== 'vigente')
                    || Boolean(s.provisional && (!auditoriaAdministrativa || !editable || !puedeMarcar(f, s) || (!clase && !esDiaLaborable(s.fecha))))}
                  aria-label={`${f.nombre} · ${s.fecha} · hora ${s.hora} · ${nombreEstado}`}
                  title={marca?.observacion || nombreEstado}
                  onContextMenu={event => { event.preventDefault(); if (!guardando && (!s.provisional || auditoriaAdministrativa)) abrir() }}
                  onClick={() => {
                    if (s.provisional || !editable || !puedeMarcar(f, s)) { abrir(); return }
                    const indice = estados.findIndex(e => e.id === marca?.estado)
                    void guardar('marcar', s, { [f.id]: { estado: estados[(indice + 1) % estados.length].id, observacion: marca?.observacion ?? '' } })
                  }}>{estado ? <span className="asistencia-codigo"><estado.icono size={14} aria-hidden="true" />{estado.id}</span> : aplicabilidad === 'fuera' ? 'N/A' : '—'}{marca?.observacion && <StickyNote size={11} className="asistencia-nota" />}</button>
                {detalleDisponible && <button className="asistencia-abrir-detalle" type="button" onClick={abrir}
                  title="Abrir detalle individual" aria-label={`Detalle de ${f.nombre} · ${s.fecha} · hora ${s.hora}`}>
                  <FileText size={14} aria-hidden="true" />
                </button>}
              </td>
            })}
            {estados.map(e => <td key={e.id} className="asistencia-total">{res[i][e.id]}</td>)}
            <td className="asistencia-total">{porcentaje(res[i])}</td>
          </tr>)}</tbody>
          {!!sesiones.length && <tfoot><tr><th scope="row" className="asistencia-fijo">Presentes por sesión</th>
            {columnas.map(s => <td key={s.id}>{presentesPorSesion.get(s.id) ?? '—'}</td>)}
            {estados.map(e => <td key={e.id}>{totales[e.id]}</td>)}<td>{porcentaje(totales)}</td></tr></tfoot>}
        </table>
      </div>}
    </section>
    {modal?.tipo === 'jornada' && desde && hasta && <Dialogo titulo="Registrar ausencia de jornada completa" cerrar={cerrar}>
      <AusenciaJornada alumnos={activas} desde={desde} hasta={hasta < hoy ? hasta : hoy}
        alCambiar={() => setVersion(v => v + 1)} />
    </Dialogo>}
    {auditoriaAdministrativa && modal?.tipo === 'mes' && <PrepararMes desde={inicioRango} hasta={finRango} guardando={guardando} cerrar={cerrar}
      guardar={generarFechas} alerta={alerta} />}
    {auditoriaAdministrativa && modal?.tipo === 'nueva' && <Dialogo titulo="Registrar nueva sesión" cerrar={cerrar}>
      <form onSubmit={crear}>
        <div className="asistencia-campos">
          <label>Fecha de clase<input type="date" name="fecha" required min={desde} max={hasta}
            defaultValue={verTrimestre ? limitarFecha(hoy, desde, hasta) : limitarFecha(hoy, inicioRango, finRango)} /></label>
          <label>Hora pedagógica<select name="hora">{horarios.map((h, i) => <option key={h} value={i + 1}>{i + 1}.ª hora ({h})</option>)}</select></label>
        </div>
        <label>Tema o leccionario<input name="tema" maxLength={40} placeholder="Opcional" /></label>
        {alerta}
        <div className="asistencia-acciones"><button className="grades-secondary-button" type="button" disabled={guardando} onClick={cerrar}>Cancelar</button>
          <button className="grades-secondary-button grades-save" type="submit" disabled={guardando}>Crear sesión</button></div>
      </form>
    </Dialogo>}
    {modal?.tipo === 'detalle' && <Dialogo titulo="Detalle y justificación" cerrar={cerrar}>
      <p>{modal.nombre} · {fechaCorta(modal.sesion.fecha)}</p>
      {editarDetalle && clase && modal.sesion.provisional && <p>El primer guardado abre la sesión oficial de esta clase.</p>}
      <form onSubmit={e => {
        e.preventDefault()
        if (!editarDetalle) return
        const f = new FormData(e.currentTarget)
        const sesion = modal.sesion.provisional
          ? { ...modal.sesion, id: crypto.randomUUID(), hora: horaClase ?? Number(f.get('hora')) }
          : modal.sesion
        void guardar(modal.sesion.provisional ? 'crear' : 'marcar', sesion,
          { [modal.id]: { estado: f.get('estado') as Estado, observacion: String(f.get('observacion')).trim() } })
      }}>
        <fieldset disabled={!editarDetalle || guardando}>
          {modal.sesion.provisional && !clase && <label>Hora pedagógica<select name="hora">
            {horarios.map((h, i) => <option key={h} value={i + 1}>{i + 1}.ª hora ({h})</option>)}
          </select></label>}
          <div className="asistencia-estados" role="group" aria-label="Estado de asistencia">
            {estados.map(({ id, nombre, icono: Icono }) => <label key={id} className={'asistencia-' + id}>
              <input type="radio" name="estado" value={id} required defaultChecked={detalle?.estado === id} />
              <span><Icono size={14} /> {nombre}</span>
            </label>)}
          </div>
          <label>Observación o motivo de justificación<textarea name="observacion" rows={3} maxLength={160} defaultValue={detalle?.observacion ?? ''} /></label>
        </fieldset>
        {alerta}
        <div className="asistencia-acciones"><button className="grades-secondary-button" type="button" disabled={guardando} onClick={cerrar}>Cerrar</button>
          {editarDetalle && <button className="grades-secondary-button grades-save" type="submit" disabled={guardando}>Guardar detalle</button>}</div>
      </form>
    </Dialogo>}
    {auditoriaAdministrativa && modal?.tipo === 'borrar' && <Dialogo titulo="Eliminar sesión" cerrar={cerrar}>
      <p>Se eliminará la sesión del {fechaCorta(modal.sesion.fecha)} y sus registros de asistencia.</p>{alerta}
      <div className="asistencia-acciones"><button className="grades-secondary-button" type="button" disabled={guardando} onClick={cerrar}>Cancelar</button>
        <button className="grades-secondary-button asistencia-eliminar" type="button" disabled={guardando}
          onClick={() => void guardar('eliminar', modal.sesion)}>Eliminar sesión</button></div>
    </Dialogo>}
  </>
}

function contar(marcas: Iterable<Marca>) {
  const totales = { P: 0, FI: 0, AT: 0, FJ: 0, total: 0 }
  for (const marca of marcas) {
    totales[marca.estado]++
    totales.total++
  }
  return totales
}
function porcentaje(r: ReturnType<typeof contar>) {
  return r.total ? Math.round((r.P + r.AT) * 100 / r.total) + ' %' : '—'
}
