import { useEffect, useRef, useState } from 'react'
import { Printer, RefreshCw } from 'lucide-react'
import { esCursoDeDesarrollo, perfilDeDesarrollo } from '../lib/cuaderno-desarrollo'
import { COMPORTAMIENTO } from '../lib/cuaderno-elemental'
import { cargarAsignaciones, cargarDesarrollo, cargarPeriodos, cargarReporte, nombreCurso, nombreDocente, nombreMateria, nombrePeriodo, SIN_DOCENTE,
  type Alumno, type Asignacion, type DatosDesarrollo, type Institucion, type Periodo, type TipoReporte, type Trimestre } from '../features/boletines/datos'
import { generarBoletinDesarrollo } from '../features/boletines/desarrollo'
import { generarReporte } from '../features/boletines/reporte'
import { perfilDelCuaderno } from '../lib/cuaderno-insumos'
import './calificaciones.css'
import './boletines.css'

type Option = { id: string; nombre: string }
type Carga<T> = { estado: 'cargando' } | { estado: 'error'; mensaje: string } | { estado: 'lista'; datos: T }
const mensajeError = (error: unknown) => error instanceof Error ? error.message : 'Intenta nuevamente.'
const estadosPeriodo: Record<string, string> = { activo: 'Activo', planificado: 'Planificado', cerrado: 'Cerrado' }

function opciones(asignaciones: Asignacion[], convertir: (a: Asignacion) => Option) {
  return [...new Map(asignaciones.map(a => { const o = convertir(a); return [o.id, o] })).values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}
const seleccionar = (disponibles: Option[], id: string) => disponibles.some(o => o.id === id) ? id
  : disponibles.length === 1 ? disponibles[0].id : ''

function Selector({ etiqueta, opciones, valor, cambiar }: {
  etiqueta: string; opciones: Option[]; valor: string; cambiar: (id: string) => void
}) {
  return <label>
    <span>{etiqueta}</span>
    <select className="grades-filter" aria-label={etiqueta} value={valor} onChange={e => cambiar(e.target.value)} disabled={!opciones.length}>
      {!valor && <option value="">Selecciona {etiqueta.toLowerCase()}</option>}
      {opciones.map(o => <option key={o.id} value={o.id}>{o.nombre}</option>)}
    </select>
  </label>
}

function ErrorDeCarga({ mensaje, reintentar }: { mensaje: string; reintentar: () => void }) {
  return <div className="grades-message boletines-error" role="alert">
    {mensaje} <button type="button" className="grades-secondary-button" onClick={reintentar}>Reintentar</button>
  </div>
}

export default function BoletinesPage({ institucion, canManage }: { institucion: Institucion; canManage: boolean }) {
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof cargarPeriodos>>>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [id, setId] = useState('')
  const nombre = institucion.nombre
  const codigo = institucion.codigo_amie
  useEffect(() => {
    const request = new AbortController()
    setCarga({ estado: 'cargando' })
    void cargarPeriodos({ nombre, codigo_amie: codigo }, request.signal).then(datos => {
      if (!request.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!request.signal.aborted) setCarga({ estado: 'error', mensaje: mensajeError(error) })
    })
    return () => request.abort()
  }, [nombre, codigo, version])

  const periodos = carga.estado === 'lista' ? carga.datos.periodos : []
  const periodo = periodos.find(p => p.id_periodo === id) ?? periodos.find(p => p.estado === 'activo') ?? periodos[0]
  return <section className="boletines-page">
    <div className="page-heading">
      <div><h1>Boletines PDF</h1><p>Consulta e imprime los reportes trimestrales y anuales por asignatura.</p></div>
    </div>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando períodos lectivos…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={() => setVersion(v => v + 1)} />
      : periodo ? <BoletinesPeriodo key={periodo.id_periodo} periodo={periodo} periodos={periodos}
        cambiarPeriodo={setId} institucion={carga.datos.institucion} canManage={canManage} />
      : <p className="grades-message">Crea un período lectivo desde Distributivo docente para consultar los boletines.</p>}
  </section>
}

function BoletinesPeriodo({ periodo, periodos, cambiarPeriodo, institucion, canManage }: {
  periodo: Periodo; periodos: Periodo[]; cambiarPeriodo: (id: string) => void; institucion: Institucion; canManage: boolean
}) {
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof cargarAsignaciones>>>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [docente, setDocente] = useState('')
  const [curso, setCurso] = useState('')
  const [paralelo, setParalelo] = useState('')
  const [materia, setMateria] = useState('')
  const [tipo, setTipo] = useState<TipoReporte>('notas')
  const [eleccion, setEleccion] = useState('')
  const [compacto, setCompacto] = useState(false)
  const periodoId = periodo.id_periodo
  useEffect(() => {
    const request = new AbortController()
    setCarga({ estado: 'cargando' })
    void cargarAsignaciones(periodoId, canManage, request.signal).then(datos => {
      if (!request.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!request.signal.aborted) setCarga({ estado: 'error', mensaje: mensajeError(error) })
    })
    return () => request.abort()
  }, [periodoId, canManage, version])

  const lista = carga.estado === 'lista' ? carga.datos.asignaciones : []
  const asignaciones = tipo === 'asistencia' ? lista.filter(a => a.asignatura_id !== COMPORTAMIENTO && a.docente_id !== SIN_DOCENTE) : lista
  const docentes = opciones(asignaciones, a => ({ id: a.docente_id, nombre: nombreDocente(a) }))
  const docenteId = seleccionar(docentes, docente)
  const porDocente = asignaciones.filter(a => a.docente_id === docenteId)
  const cursos = opciones(porDocente, a => ({ id: a.curso_id, nombre: nombreCurso(a) }))
  const cursoId = seleccionar(cursos, curso)
  const porCurso = porDocente.filter(a => a.curso_id === cursoId)
  const paralelos = opciones(porCurso, a => ({ id: a.paralelo_id, nombre: a.paralelo.nombre }))
  const paraleloId = seleccionar(paralelos, paralelo)
  const porParalelo = porCurso.filter(a => a.paralelo_id === paraleloId)
  const materias = opciones(porParalelo, a => ({ id: a.asignatura_id, nombre: nombreMateria(a) }))
  const desarrollo = esCursoDeDesarrollo(cursoId) && tipo === 'notas' && Boolean(paraleloId)
  if (desarrollo) materias.unshift({ id: 'todos', nombre: 'Todos los ámbitos' })
  const materiaId = seleccionar(materias, materia) || (desarrollo ? 'todos' : '')
  const asignacion = porParalelo.find(a => a.asignatura_id === materiaId)
  const ambitos = desarrollo && materiaId === 'todos' ? lista.filter(a =>
    a.curso_id === cursoId && a.paralelo_id === paraleloId && perfilDeDesarrollo(a.curso_id, a.asignatura_id))
    : desarrollo && asignacion ? [asignacion] : []
  const trimestres = carga.estado === 'lista' ? carga.datos.trimestres : []
  const partes = [...trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre })), { id: 'anual', nombre: 'Anual' }]
  const opcion = partes.find(o => o.id === eleccion) ?? partes[0]
  const anual = opcion.id === 'anual'
  const terminos = anual ? trimestres : trimestres.filter(t => t.id_trimestre === opcion.id)
  const formatoOpcional = Boolean(anual && tipo === 'notas' && asignacion && perfilDelCuaderno(asignacion.curso_id, asignacion.asignatura_id) === 'elemental')
  const llaveReporte = JSON.stringify([docenteId, cursoId, paraleloId, materiaId, opcion.id, tipo, formatoOpcional && compacto])

  return <>
    <div className="grades-directory boletines-filtros">
      <Selector etiqueta="Período lectivo" opciones={periodos.map(p => ({
        id: p.id_periodo, nombre: `${nombrePeriodo(p)} · ${estadosPeriodo[p.estado] ?? p.estado}`,
      }))} valor={periodoId} cambiar={cambiarPeriodo} />
      {canManage && <Selector etiqueta="Docente" opciones={docentes} valor={docenteId}
        cambiar={id => { setDocente(id); setCurso(''); setParalelo(''); setMateria('') }} />}
      <Selector etiqueta="Curso" opciones={cursos} valor={cursoId}
        cambiar={id => { setCurso(id); setParalelo(''); setMateria('') }} />
      <Selector etiqueta="Paralelo" opciones={paralelos} valor={paraleloId}
        cambiar={id => { setParalelo(id); setMateria('') }} />
      <Selector etiqueta="Asignatura" opciones={materias} valor={materiaId} cambiar={setMateria} />
    </div>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando distributivo…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={() => setVersion(v => v + 1)} />
      : !lista.length ? <p className="grades-message">No hay grupos con boletines disponibles para este período.</p>
      : <>
        <div className="grades-directory boletines-filtros">
          <Selector etiqueta="Tipo de reporte" opciones={[{ id: 'notas', nombre: 'Calificaciones' }, { id: 'asistencia', nombre: 'Asistencia' }]}
            valor={tipo} cambiar={id => setTipo(id as TipoReporte)} />
          <Selector etiqueta="Período del reporte" opciones={partes} valor={opcion.id} cambiar={setEleccion} />
          {formatoOpcional && <Selector etiqueta="Formato anual" opciones={[
            { id: 'egb', nombre: 'Elemental' }, { id: 'compacto', nombre: 'Elemental con observaciones' },
          ]} valor={compacto ? 'compacto' : 'egb'} cambiar={id => setCompacto(id === 'compacto')} />}
        </div>
        {ambitos.length > 0 && terminos.length > 0
          ? <VistaDesarrollo key={llaveReporte} periodo={periodo} asignaciones={ambitos} institucion={institucion}
            trimestres={terminos} anual={anual} />
          : asignacion && terminos.length
          ? <VistaBoletin key={llaveReporte} periodo={periodo} asignacion={asignacion} institucion={institucion}
            trimestres={terminos} anual={anual}
            compacto={formatoOpcional && compacto} tipo={tipo} />
          : <p className="grades-message">{trimestres.length
            ? !docenteId && docentes.length > 1
              ? 'Elige un docente o Sin docente asignado para consultar los grupos del período.'
              : 'Selecciona el grupo y la asignatura para ver el boletín.'
            : 'Configura los trimestres del período lectivo para generar los boletines.'}</p>}
      </>}
  </>
}

function VistaBoletin({ periodo, asignacion, institucion, trimestres, anual, compacto, tipo }: {
  periodo: Periodo; asignacion: Asignacion; institucion: Institucion; trimestres: Trimestre[]
  anual: boolean; compacto: boolean; tipo: TipoReporte
}) {
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof generarReporte>>>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    setCarga({ estado: 'cargando' })
    void cargarReporte(periodo.id_periodo, asignacion, tipo, anual, trimestres, request.signal)
      .then(datos => request.signal.aborted ? undefined : generarReporte({
        asignacion, periodo, institucion, trimestres, anual, compacto, tipo, datos,
      })).then(datos => {
        if (datos && !request.signal.aborted) setCarga({ estado: 'lista', datos })
      }, error => {
        if (!request.signal.aborted) setCarga({ estado: 'error', mensaje: mensajeError(error) })
      })
    return () => request.abort()
  }, [periodo, asignacion, institucion, trimestres, anual, compacto, tipo, version])

  const estado = tipo === 'asistencia' ? 'Consolidado de sesiones registradas.'
    : carga.estado === 'lista' && carga.datos.cerrado ? 'Reporte del cierre anual definitivo.'
    : 'Reporte provisional con los registros guardados. Los resultados pendientes se muestran con un guion.'
  return <PanelBoletin titulo={nombreMateria(asignacion)} detalle={`${nombreCurso(asignacion)} · ${asignacion.paralelo.nombre} · ${nombreDocente(asignacion)}`}
    carga={carga} estado={estado} actualizar={() => setVersion(v => v + 1)} />
}

const GRUPO_COMPLETO = 'grupo'

function VistaDesarrollo({ periodo, asignaciones, institucion, trimestres, anual }: {
  periodo: Periodo; asignaciones: Asignacion[]; institucion: Institucion; trimestres: Trimestre[]; anual: boolean
}) {
  const [carga, setCarga] = useState<Carga<DatosDesarrollo>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [estudiante, setEstudiante] = useState('')
  useEffect(() => {
    const request = new AbortController()
    setCarga({ estado: 'cargando' })
    void cargarDesarrollo(periodo.id_periodo, asignaciones, trimestres, request.signal).then(datos => {
      if (!request.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!request.signal.aborted) setCarga({ estado: 'error', mensaje: mensajeError(error) })
    })
    return () => request.abort()
  }, [periodo.id_periodo, asignaciones, trimestres, version])
  const actualizar = () => setVersion(v => v + 1)
  const grupo = asignaciones[0]
  const alumnos = carga.estado === 'lista' ? carga.datos.alumnos : []
  const seleccion = estudiante === GRUPO_COMPLETO ? alumnos : alumnos.filter(a => a.id === estudiante)
  return <>
    {alumnos.length > 0 && <div className="grades-directory boletines-filtros">
      <Selector etiqueta="Estudiante" opciones={[...alumnos.map(a => ({ id: a.id, nombre: a.nombre })),
        { id: GRUPO_COMPLETO, nombre: 'Grupo completo · consolidado del curso' }]}
        valor={seleccion.length ? estudiante : ''} cambiar={setEstudiante} />
    </div>}
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando valoraciones de desarrollo…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : seleccion.length > 0 ? <DocumentoDesarrollo key={estudiante} asignaciones={asignaciones} institucion={institucion}
        periodo={periodo} trimestres={trimestres} anual={anual} datos={carga.datos} alumnos={seleccion} completo={estudiante === GRUPO_COMPLETO} actualizar={actualizar} />
      : <div className="grades-directory"><p className="grades-message">{alumnos.length
        ? 'Elige un estudiante o el grupo completo para preparar el informe.'
        : `No hay estudiantes matriculados en ${nombreCurso(grupo)} · ${grupo.paralelo.nombre}.`}</p></div>}
  </>
}

function DocumentoDesarrollo({ asignaciones, institucion, periodo, trimestres, anual, datos, alumnos, completo, actualizar }: {
  asignaciones: Asignacion[]; institucion: Institucion; periodo: Periodo; trimestres: Trimestre[]; anual: boolean
  datos: DatosDesarrollo; alumnos: Alumno[]; completo: boolean; actualizar: () => void
}) {
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof generarBoletinDesarrollo>>>>({ estado: 'cargando' })
  useEffect(() => {
    let vigente = true
    setCarga({ estado: 'cargando' })
    void generarBoletinDesarrollo(asignaciones, institucion, periodo, trimestres, anual, datos, alumnos, completo)
      .then(documento => {
        if (vigente) setCarga({ estado: 'lista', datos: documento })
      }, error => {
        if (vigente) setCarga({ estado: 'error', mensaje: mensajeError(error) })
      })
    return () => { vigente = false }
  }, [asignaciones, institucion, periodo, trimestres, anual, datos, alumnos, completo])
  const grupo = asignaciones[0]
  return <PanelBoletin titulo={completo ? "Consolidado de desarrollo y aprendizaje" : "Informe de desarrollo y aprendizaje"}
    detalle={`${nombreCurso(grupo)} · ${grupo.paralelo.nombre}`} carga={carga} actualizar={actualizar}
    estado="Valoraciones y observaciones guardadas por ámbito. El guion indica que no hay un registro para esa destreza en el trimestre." />
}

function PanelBoletin({ titulo, detalle, estado, carga, actualizar }: {
  titulo: string; detalle: string; estado: string
  carga: Carga<{ titulo: string; nombrePdf: string; html: string }>; actualizar: () => void
}) {
  const [listo, setListo] = useState(false)
  const iframe = useRef<HTMLIFrameElement>(null)
  const nombrePdf = carga.estado === 'lista' ? carga.datos.nombrePdf : null
  useEffect(() => {
    setListo(false)
    if (!nombrePdf) return
    // El diálogo de impresión puede tomar el nombre del título de la pestaña.
    const tituloAnterior = document.title
    document.title = nombrePdf
    return () => { document.title = tituloAnterior }
  }, [nombrePdf])

  return <section className="grades-directory">
    <header className="grades-directory-header boletines-cabecera">
      <div><h2>{titulo}</h2><p>{detalle}</p></div>
      <div className="boletines-acciones">
        <button type="button" className="grades-secondary-button" disabled={carga.estado === 'cargando'}
          onClick={() => { setListo(false); actualizar() }}><RefreshCw size={16} /> Actualizar</button>
        <button type="button" className="teachers-primary-button" disabled={!listo || carga.estado !== 'lista'}
          onClick={() => iframe.current?.contentWindow?.print()}><Printer size={16} /> Imprimir / Guardar PDF</button>
      </div>
    </header>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Preparando vista previa…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : <>
        <p className="grades-message boletines-estado">{estado}</p>
        <iframe className="boletines-vista" ref={iframe} title={carga.datos.titulo}
          sandbox="allow-same-origin allow-modals" srcDoc={carga.datos.html}
          onLoad={() => {
            const doc = iframe.current?.contentDocument
            if (doc) void doc.fonts.ready.then(() => { if (iframe.current?.contentDocument === doc) setListo(true) })
          }} />
      </>}
  </section>
}
