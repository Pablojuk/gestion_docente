import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, Coffee, Minus, Search, X } from 'lucide-react'
import { consultarHorario, type ClaseHorario } from '../features/horario/repository'
import { diasSemana, diaDeSemana, fechaMas, hoyEcuador, textoHora } from '../features/horario/jornadas'
import { distribuirIntervalos, fechasEntre, mesDesplazado } from '../features/horario/presentacion'
import { MatrizAsistencia } from './AsistenciaPage'

type Periodo = {
  id_periodo: string; anio_inicio: number; anio_fin: number; estado: string
  fecha_inicio: string | null; fecha_fin: string | null
}
type Vista = 'dia' | 'semana' | 'mes'
type PausaAgenda = ClaseHorario['pausas'][number]
type Evento = ClaseHorario | PausaAgenda
type RetornoAsistencia = {
  entrada: string
  activador: HTMLButtonElement
  x: number
  y: number
  scrollRestoration: ScrollRestoration
  cerrando: boolean
}
const fechaMinima = '2000-01-01'
const fechaMaxima = '2099-12-31'
const formatoDia = new Intl.DateTimeFormat('es-EC', { weekday: 'short', day: '2-digit', month: 'short', timeZone: 'UTC' })
const formatoMes = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const horaEcuador = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
const tituloDia = (fecha: string) => formatoDia.format(new Date(fecha + 'T12:00:00Z'))
const tituloMes = (fecha: string) => formatoMes.format(new Date(fecha + 'T12:00:00Z'))
const primerDiaMes = (fecha: string) => fecha.slice(0, 7) + '-01'
const ultimoDiaMes = (fecha: string) => fechaMas(mesDesplazado(primerDiaMes(fecha), 1), -1)
const diaNumero = (fecha: string) => Number(fecha.slice(-2))
const fechaValida = (fecha: string) => fecha >= fechaMinima && fecha <= fechaMaxima
const clave = (clase: ClaseHorario) => clase.bloque_id + ':' + clase.fecha
const esPausa = (evento: Evento): evento is PausaAgenda => 'tipo' in evento
const horasEvento = (evento: Evento) => textoHora(evento.inicio) + '–' + textoHora(evento.fin)
const curso = (clase: ClaseHorario) => clase.curso_nombre + ' «' + clase.paralelo_nombre + '»'
const estados = { sin_sesion: 'Sin sesión', sesion_creada: 'Sesión creada', con_marcas: 'Con marcas registradas' }

function tonoClase(clase: ClaseHorario) {
  let indice = 0
  for (const letra of clase.asignatura_id) indice = (indice * 31 + letra.charCodeAt(0)) % 5
  return indice
}

function agruparClases(clases: ClaseHorario[]) {
  const grupos = new Map<string, ClaseHorario[]>()
  for (const clase of clases) {
    const existentes = grupos.get(clase.fecha)
    if (existentes) existentes.push(clase)
    else grupos.set(clase.fecha, [clase])
  }
  return grupos
}

function eventosDelDia(clases: ClaseHorario[]): Evento[] {
  const pausas = [...new Map(clases.flatMap(c => c.pausas).map(p => [JSON.stringify(p), p])).values()]
  return [...clases, ...pausas].sort((a, b) => a.inicio - b.inicio)
}

function CalendarioAuxiliar({ mes, fecha, desde, hasta, clases, guardando, mover, elegir }: {
  mes: string; fecha: string; desde: string; hasta: string; clases: Map<string, ClaseHorario[]>; guardando: boolean
  mover: (mes: string) => void; elegir: (fecha: string) => void
}) {
  const primero = primerDiaMes(mes)
  return <section className="horario-lateral-tarjeta" aria-label="Calendario auxiliar">
    <header><h3>{tituloMes(mes)}</h3><div className="horario-flechas">
      {[-1, 1].map(paso => {
        const destino = mesDesplazado(primero, paso)
        return <button key={paso} type="button" className="horario-icono"
          disabled={guardando || !fechaValida(destino)} aria-label={paso < 0 ? 'Mes anterior del calendario' : 'Mes siguiente del calendario'}
          onClick={() => mover(destino)}>{paso < 0 ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}</button>
      })}
    </div></header>
    <div className="horario-mini-calendario">
      {diasSemana.map(dia => <span key={dia} aria-hidden="true">{dia[0]}</span>)}
      {fechasEntre(primero, ultimoDiaMes(mes)).map(dia => <button key={dia} type="button"
        style={dia === primero ? { gridColumnStart: diaDeSemana(dia) } : undefined}
        disabled={guardando || !fechaValida(dia)} aria-label={tituloDia(dia)} aria-pressed={fecha === dia}
        data-rango={dia >= desde && dia <= hasta} data-clases={clases.has(dia)} onClick={() => elegir(dia)}>{diaNumero(dia)}</button>)}
    </div>
  </section>
}

function Resumen({ clases, vista }: { clases: ClaseHorario[]; vista: Vista }) {
  const suspendidas = clases.filter(clase => clase.suspendida).length
  const conMarcas = clases.filter(clase => !clase.suspendida && clase.estado_asistencia === 'con_marcas').length
  const filas = [
    { texto: 'Clases programadas', total: clases.length, Icono: CalendarDays, color: 'lavanda' },
    { texto: 'Con marcas de asistencia', total: conMarcas, Icono: Check, color: 'menta' },
    { texto: 'Sin marcas de asistencia', total: clases.length - conMarcas - suspendidas, Icono: Clock3, color: 'crema' },
    { texto: 'Suspendidas', total: suspendidas, Icono: Minus, color: 'rosa' },
  ]
  return <section className="horario-lateral-tarjeta" aria-label="Resumen de clases">
    <h3>{vista === 'dia' ? 'Resumen del día' : vista === 'semana' ? 'Resumen semanal' : 'Resumen mensual'}</h3>
    <dl className="horario-resumen">{filas.map(({ texto, total, Icono, color }) =>
      <div key={texto} data-color={color}><dt><Icono size={15} aria-hidden="true" />{texto}</dt><dd>{total}</dd></div>
    )}</dl>
  </section>
}

function CuadriculaSemanal({ fechas, fecha, dias, guardando, canManage, elegirDia, abrirDetalle }: {
  fechas: string[]; fecha: string; dias: Map<string, ClaseHorario[]>; guardando: boolean; canManage: boolean
  elegirDia: (fecha: string) => void; abrirDetalle: (clase: ClaseHorario) => void
}) {
  const columnas = fechas.map(dia => distribuirIntervalos(eventosDelDia(dias.get(dia) ?? [])))
  const eventos = columnas.flat()
  if (!eventos.length) return <p className="horario-vacio">Sin clases programadas.</p>
  const inicio = Math.floor(Math.min(...eventos.map(({ evento }) => evento.inicio)) / 60) * 60
  const fin = Math.ceil(Math.max(...eventos.map(({ evento }) => evento.fin)) / 60) * 60
  const escala = 1.35
  const anchuras = columnas.map(columna => `minmax(${Math.max(103, ...columna.map(celda => celda.total * 79))}px, 1fr)`)
  const estilo = {
    gridTemplateColumns: ['48px', ...anchuras].join(' '),
    '--horario-alto': (fin - inicio) * escala + 'px', '--horario-paso': 60 * escala + 'px',
  } as CSSProperties
  return <div className="horario-cuadricula-scroll" role="region" aria-label="Cuadrícula horaria semanal" tabIndex={0}>
    <div className="horario-cuadricula" style={estilo}>
      <div className="horario-cabecera-dia"><Clock3 size={15} aria-label="Horas" /></div>
      {fechas.map(dia => <button type="button" key={dia} className="horario-cabecera-dia" aria-label={tituloDia(dia)}
        data-seleccion={dia === fecha} disabled={guardando || !fechaValida(dia)} onClick={() => elegirDia(dia)}>
        <span>{diasSemana[diaDeSemana(dia) - 1].slice(0, 3)}</span><strong>{diaNumero(dia)}</strong>
      </button>)}
      <div className="horario-eje" aria-label="Horas de la jornada">
        {Array.from({ length: (fin - inicio) / 60 }, (_, i) =>
          <span key={i} style={{ top: i * 60 * escala }}>{textoHora(inicio + i * 60)}</span>)}
      </div>
      {columnas.map((columna, i) => <div className="horario-columna" key={fechas[i]} data-seleccion={fechas[i] === fecha}
        aria-label={tituloDia(fechas[i])}>
        {columna.map(({ evento, carril, total }) => {
          const ancho = 100 / total
          const posicion = {
            top: (evento.inicio - inicio) * escala,
            height: Math.max(1, (evento.fin - evento.inicio) * escala - 1),
            insetInlineStart: `calc(${carril * ancho}% + 3px)`,
            width: `calc(${ancho}% - 6px)`,
          }
          if (esPausa(evento)) return <div key={JSON.stringify(evento)} className="horario-bloque pausa"
            style={posicion} title={horasEvento(evento) + ' · ' + evento.nombre}>
            <Coffee size={12} aria-hidden="true" /><span>{evento.nombre}</span>
          </div>
          const titulo = [evento.asignatura_nombre, curso(evento), horasEvento(evento), canManage && evento.docente_nombre,
            evento.suspendida && 'Suspendida'].filter(Boolean).join(' · ')
          return <button key={clave(evento)} type="button" className="horario-bloque" style={posicion}
            data-tono={tonoClase(evento)} data-suspendida={evento.suspendida} disabled={guardando}
            aria-label={titulo} title={titulo} onClick={() => abrirDetalle(evento)}>
            <strong>{evento.asignatura_nombre}</strong><span>{curso(evento)}</span>
            <span>{evento.suspendida ? 'Suspendida' : horasEvento(evento)}</span>
            {canManage && <span>{evento.docente_nombre}</span>}
          </button>
        })}
      </div>)}
    </div>
  </div>
}

export function HorarioAgenda({ periodo, revision, canManage, docente, onBusy }: {
  periodo: Periodo; revision: number; canManage: boolean; docente?: string; onBusy: (valor: boolean) => void
}) {
  const [fecha, setFecha] = useState(hoyEcuador)
  const [mesAuxiliar, setMesAuxiliar] = useState(() => primerDiaMes(hoyEcuador()))
  const [vista, setVista] = useState<Vista>('dia')
  const [resultado, setResultado] = useState<{ docente?: string; clases: ClaseHorario[] }>({ clases: [] })
  const clases = resultado.docente === docente ? resultado.clases : []
  const [filtro, setFiltro] = useState('')
  const [clase, setClase] = useState<ClaseHorario | null>(null)
  const [detalle, setDetalle] = useState<ClaseHorario | null>(null)
  const [actualizacion, setActualizacion] = useState(0)
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [momento, setMomento] = useState(() => new Date())
  const fechaControl = useRef<HTMLInputElement>(null)
  const panelAsistencia = useRef<HTMLDialogElement>(null)
  const tituloAsistencia = useRef<HTMLHeadingElement>(null)
  const dialogoClase = useRef<HTMLDialogElement>(null)
  const retornoAsistencia = useRef<RetornoAsistencia | null>(null)
  const asistenciaOcupada = useRef(false)
  const refrescarAlVolver = useRef(false)
  const refrescoSilencioso = useRef(false)
  const protegerAsistencia = useCallback((ocupada: boolean) => {
    asistenciaOcupada.current = ocupada
    setGuardando(ocupada)
  }, [])
  const desde = vista === 'mes' ? primerDiaMes(fecha) : vista === 'semana' ? fechaMas(fecha, 1 - diaDeSemana(fecha)) : fecha
  const hasta = vista === 'mes' ? ultimoDiaMes(fecha) : vista === 'semana' ? fechaMas(desde, 6) : fecha
  const idPeriodo = periodo.id_periodo

  useEffect(() => {
    const request = new AbortController()
    if (!refrescoSilencioso.current) setCargando(true)
    refrescoSilencioso.current = false
    setError(false)
    void consultarHorario(idPeriodo, desde, hasta, request.signal, docente).then(datos => {
      if (!request.signal.aborted) { setResultado({ docente, clases: datos }); setCargando(false) }
    }, () => {
      if (!request.signal.aborted) { setResultado({ docente, clases: [] }); setError(true); setCargando(false) }
    })
    return () => request.abort()
  }, [idPeriodo, desde, hasta, revision, actualizacion, docente])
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
  useEffect(() => {
    if (detalle) dialogoClase.current?.showModal()
  }, [detalle])
  useEffect(() => {
    if (!clase) return
    const panel = panelAsistencia.current
    const retorno = retornoAsistencia.current
    if (!panel || !retorno) return
    panel.showModal()
    tituloAsistencia.current?.focus({ preventScroll: true })

    function volver(evento: PopStateEvent) {
      if (!retorno || evento.state?.gestionDocenteAsistencia === retorno.entrada) return
      if (asistenciaOcupada.current) {
        // El botón Atrás del navegador no es cancelable. Recuperar su entrada conserva el formulario.
        window.history.pushState({ ...evento.state, gestionDocenteAsistencia: retorno.entrada }, '')
        retorno.cerrando = false
        return
      }
      panel?.close()
      setClase(null)
      retornoAsistencia.current = null
      window.scrollTo(retorno.x, retorno.y)
      const destino = retorno.activador.isConnected ? retorno.activador : fechaControl.current
      destino?.focus({ preventScroll: true })
      if (refrescarAlVolver.current) {
        refrescarAlVolver.current = false
        refrescoSilencioso.current = true
        setActualizacion(v => v + 1)
      }
    }
    window.addEventListener('popstate', volver)
    return () => {
      window.removeEventListener('popstate', volver)
      window.history.scrollRestoration = retorno.scrollRestoration
    }
  }, [clase])

  const visibles = clases.filter(c => [c.docente_nombre, c.curso_nombre, c.paralelo_nombre, c.asignatura_nombre]
    .join(' ').toLocaleLowerCase('es').includes(filtro.trim().toLocaleLowerCase('es')))
  const grupos = agruparClases(visibles)
  const [hora, minuto] = horaEcuador.format(momento).split(':').map(Number)
  const ahora = hora * 60 + minuto
  const hoy = hoyEcuador()
  const siguiente = visibles.find(c => c.fecha === hoy && c.habilitada && c.inicio > ahora)?.inicio
  const fechas = fechasEntre(desde, hasta)
  const diasSemanales = fechas.filter((dia, i) => i < 5 || grupos.has(dia) || dia === fecha)
  const tituloRango = vista === 'mes' ? tituloMes(fecha) : vista === 'semana' ? `${tituloDia(desde)} – ${tituloDia(hasta)}` : tituloDia(fecha)

  function elegirFecha(valor: string, nuevaVista: Vista = vista) {
    if (!fechaValida(valor)) return
    setFecha(valor)
    setMesAuxiliar(primerDiaMes(valor))
    setVista(nuevaVista)
  }

  function estadoClase(evento: ClaseHorario) {
    if (evento.suspendida) return 'Suspendida'
    if (evento.fecha === hoy && evento.habilitada && evento.inicio <= ahora && ahora < evento.fin) return 'En curso'
    if (evento.fecha === hoy && evento.habilitada && evento.inicio === siguiente) return 'Próxima'
    if (evento.fecha < hoy || (evento.fecha === hoy && evento.fin <= ahora)) return 'Finalizada'
    return 'Programada'
  }

  function abrirAsistencia(evento: ClaseHorario, activador: HTMLButtonElement) {
    if (retornoAsistencia.current) return
    const entrada = crypto.randomUUID()
    retornoAsistencia.current = {
      entrada, activador, x: window.scrollX, y: window.scrollY,
      scrollRestoration: window.history.scrollRestoration, cerrando: false,
    }
    window.history.scrollRestoration = 'manual'
    window.history.pushState({ ...window.history.state, gestionDocenteAsistencia: entrada }, '')
    setClase(evento)
  }

  function cerrarAsistencia() {
    const retorno = retornoAsistencia.current
    if (!retorno || retorno.cerrando || asistenciaOcupada.current) return
    retorno.cerrando = true
    window.history.back()
  }

  function botonAsistencia(evento: ClaseHorario) {
    if (!evento.trimestre_id || (!evento.habilitada && !evento.sesion_id)) return null
    return <button type="button" className="grades-secondary-button" disabled={guardando}
      aria-haspopup="dialog" onClick={clic => abrirAsistencia(evento, clic.currentTarget)}>
      {evento.habilitada ? 'Abrir asistencia' : 'Consultar asistencia'}
    </button>
  }

  function datosClase(evento: ClaseHorario) {
    return <>
      <span>{horasEvento(evento)} · {evento.fin - evento.inicio} min · {evento.ordinal}.º período · {estadoClase(evento)}</span>
      {canManage && <span>{evento.docente_nombre}</span>}
      {evento.motivo && <span>{evento.motivo}</span>}
      <span>{evento.ordinal > 7 ? 'Período de planificación' : evento.habilitada || evento.sesion_id
        ? estados[evento.estado_asistencia] : 'Registro no habilitado'}</span>
    </>
  }

  function agendaDia(dia: string) {
    const eventos = eventosDelDia(grupos.get(dia) ?? [])
    return <section className="horario-agenda-dia" aria-label={tituloDia(dia)}>
      {!eventos.length && <p className="horario-vacio">Sin clases programadas.</p>}
      {eventos.map(evento => esPausa(evento)
        ? <p key={JSON.stringify(evento)} className="horario-pausa"><Coffee size={15} aria-hidden="true" />{horasEvento(evento)} · {evento.nombre}</p>
        : <article key={clave(evento)} className="horario-cartilla" data-tono={tonoClase(evento)} data-suspendida={evento.suspendida}>
          <strong>{evento.asignatura_nombre} · {curso(evento)}</strong>
          {datosClase(evento)}
          {botonAsistencia(evento)}
        </article>)}
    </section>
  }

  return <section className="horario-agenda" aria-label={canManage ? 'Consulta del horario' : 'Mi horario'}>
    <div className="horario-distribucion">
      <div className="grades-directory horario-visor">
        <header className="horario-cabecera-visor">
          <div><h2>{tituloRango}</h2><p>{canManage ? 'Consulta del horario' : 'Mi horario'}</p></div>
          <div className="horario-flechas">
            {[-1, 1].map(paso => {
              const destino = vista === 'mes' ? mesDesplazado(fecha, paso) : fechaMas(fecha, paso * (vista === 'semana' ? 7 : 1))
              return <button key={paso} className="horario-icono" type="button" disabled={guardando || !fechaValida(destino)}
                aria-label={paso < 0 ? 'Rango anterior' : 'Rango siguiente'} onClick={() => elegirFecha(destino)}>
                {paso < 0 ? <ChevronLeft size={17} /> : <ChevronRight size={17} />}
              </button>
            })}
            <button className="grades-secondary-button" type="button" disabled={guardando} onClick={() => elegirFecha(hoy)}>Hoy</button>
          </div>
        </header>
        <div className="horario-controles">
          <label>Fecha del horario<input ref={fechaControl} type="date" value={fecha} min={fechaMinima} max={fechaMaxima} disabled={guardando}
            onChange={e => elegirFecha(e.target.value)} /></label>
          <label>Vista<select value={vista} disabled={guardando} onChange={e => elegirFecha(fecha, e.target.value as Vista)}>
            <option value="dia">Día</option><option value="semana">Semana</option><option value="mes">Calendario mensual</option>
          </select></label>
          <label className="horario-filtro">Filtrar clases<span><Search size={15} aria-hidden="true" />
            <input type="search" value={filtro} onChange={e => setFiltro(e.target.value)}
              placeholder={canManage ? 'Docente, grado o materia' : 'Grado, paralelo o materia'} />
          </span></label>
        </div>
        {cargando && <p role="status">Consultando horario…</p>}
        {error && <p role="alert">No se pudo consultar el horario. <button type="button" className="grades-secondary-button"
          onClick={() => setActualizacion(v => v + 1)}>Reintentar</button></p>}
        {!cargando && !error && <>
          {vista === 'dia' && agendaDia(fecha)}
          {vista === 'semana' && <>
            <div className="horario-semana-escritorio"><CuadriculaSemanal fechas={diasSemanales} fecha={fecha} dias={grupos}
              elegirDia={dia => elegirFecha(dia, 'dia')} guardando={guardando} canManage={canManage} abrirDetalle={setDetalle} /></div>
            <div className="horario-semana-movil">
              <div className="horario-selector-dias" aria-label="Días de la semana">
                {diasSemanales.map(dia => <button type="button" key={dia} className="horario-cabecera-dia" aria-label={tituloDia(dia)}
                  aria-pressed={dia === fecha} disabled={guardando || !fechaValida(dia)} onClick={() => elegirFecha(dia)}>
                  <span>{diasSemana[diaDeSemana(dia) - 1].slice(0, 3)}</span><strong>{diaNumero(dia)}</strong>
                </button>)}
              </div>
              {agendaDia(fecha)}
            </div>
          </>}
          {vista === 'mes' && <div className="horario-agenda-mes">
            {diasSemana.map(dia => <strong key={dia}>{dia.slice(0, 3)}</strong>)}
            {fechas.map(dia => {
              const cantidad = grupos.get(dia)?.length ?? 0
              return <button key={dia} type="button" className="horario-cartilla" disabled={guardando}
                style={dia === desde ? { gridColumnStart: diaDeSemana(dia) } : undefined}
                aria-current={dia === hoy ? 'date' : undefined} onClick={() => elegirFecha(dia, 'dia')}>
                <strong>{tituloDia(dia)}</strong><span>{cantidad} {cantidad === 1 ? 'clase' : 'clases'}</span>
              </button>
            })}
          </div>}
        </>}
      </div>
      <aside className="horario-lateral">
        <CalendarioAuxiliar mes={mesAuxiliar} fecha={fecha} desde={desde} hasta={hasta}
          clases={cargando || error ? new Map() : grupos} guardando={guardando} mover={setMesAuxiliar} elegir={elegirFecha} />
        {!cargando && !error && <Resumen clases={visibles} vista={vista} />}
      </aside>
    </div>
    {detalle && <dialog ref={dialogoClase} className="horario-dialogo" aria-labelledby="horario-detalle-titulo" onClose={() => setDetalle(null)}>
      <h2 id="horario-detalle-titulo">{detalle.asignatura_nombre}</h2>
      <strong>{curso(detalle)} · {tituloDia(detalle.fecha)}</strong>
      {datosClase(detalle)}
      <div className="horario-acciones">
        <button type="button" className="grades-secondary-button" onClick={() => dialogoClase.current?.close()}>Cerrar</button>
        {botonAsistencia(detalle)}
      </div>
    </dialog>}
    {clase?.trimestre_id && <dialog ref={panelAsistencia} className="horario-asistencia-pantalla"
      aria-labelledby="horario-asistencia-titulo" onCancel={evento => {
        if (evento.target === evento.currentTarget) {
          evento.preventDefault()
          cerrarAsistencia()
        }
      }}>
      <header className="horario-asistencia-cabecera">
        <div>
          <h2 id="horario-asistencia-titulo" tabIndex={-1} ref={tituloAsistencia}>{clase.asignatura_nombre}</h2>
          <p>{curso(clase)} · {tituloDia(clase.fecha)} · {horasEvento(clase)} · {clase.ordinal}.º período</p>
          <button type="button" className="grades-secondary-button" disabled={guardando} onClick={cerrarAsistencia}>
            <ChevronLeft size={16} aria-hidden="true" /> Volver al horario
          </button>
        </div>
        <button type="button" className="horario-icono horario-asistencia-cerrar" aria-label="Cerrar asistencia"
          disabled={guardando} onClick={cerrarAsistencia}><X size={22} aria-hidden="true" /></button>
      </header>
      <div className="horario-asistencia-contenido">
        <MatrizAsistencia auditoriaAdministrativa={canManage} key={clave(clase)} periodo={periodo} grupo={clase} onBusy={protegerAsistencia}
          trimestre={{ id_trimestre: clase.trimestre_id, nombre: clase.trimestre_nombre ?? 'Trimestre',
            fecha_inicio: clase.trimestre_inicio, fecha_fin: clase.trimestre_fin }}
          clase={{ id: clase.bloque_id, fecha: clase.fecha, hora: clase.ordinal, habilitada: clase.habilitada,
            onRefresh: () => { refrescarAlVolver.current = true } }} />
      </div>
    </dialog>}
  </section>
}
