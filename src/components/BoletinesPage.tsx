import { compararCursos } from '../lib/orden-cursos'
import { useLogos } from './LogosProvider'
import { cargosCertificado, cargosDocenteRector, firmaDocente, firmaRectorado, type Firmas } from '../features/documentos/firmas'
import { FirmasDocumento, useFirmas, useTutorSugerido } from './FirmasDocumento'
import { useEffect, useMemo, useState } from 'react'
import { esCursoDeDesarrollo, perfilDeDesarrollo } from '../lib/cuaderno-desarrollo'
import { COMPORTAMIENTO } from '../lib/cuaderno-elemental'
import { cargarAsignaciones, cargarDesarrollo, cargarPeriodos, cargarReporte, nombreCurso, nombreDocente, nombreMateria, nombrePeriodo, SIN_DOCENTE,
  type Alumno, type Asignacion, type DatosDesarrollo, type Institucion, type Periodo, type TipoReporte, type Trimestre } from '../features/boletines/datos'
import { generarBoletinDesarrollo } from '../features/boletines/desarrollo'
import { generarConsolidadoDesarrollo } from '../features/boletines/consolidado-desarrollo'
import { cargosDelBoletin, generarReporte } from '../features/boletines/reporte'
import { perfilDelCuaderno, type Parcial } from '../lib/cuaderno-insumos'
import './calificaciones.css'
import './boletines.css'
import { VistaInformeParcial } from './VistaInformeParcial'
import { PanelDocumento, type Carga } from './PanelDocumento'
import { ErrorDeCarga, SelectorDocumento as Selector } from './FiltrosDocumento'

type Option = { id: string; nombre: string }
const mensajeError = (error: unknown) => error instanceof Error ? error.message : 'Intenta nuevamente.'
const sinTrimestres: Trimestre[] = []
const estadosPeriodo: Record<string, string> = { activo: 'Activo', planificado: 'Planificado', cerrado: 'Cerrado' }

function opciones(asignaciones: Asignacion[], convertir: (a: Asignacion) => Option) {
  return [...new Map(asignaciones.map(a => { const o = convertir(a); return [o.id, o] })).values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}
const seleccionar = (disponibles: Option[], id: string) => disponibles.some(o => o.id === id) ? id
  : disponibles.length === 1 ? disponibles[0].id : ''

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
  return <section className="documentos-page boletines-page">
    <div className="page-heading">
      <div><h1>Boletines PDF</h1><p>Consulta e imprime reportes de asignaturas y de desarrollo y aprendizaje.</p></div>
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
  const [informe, setInforme] = useState('trimestral')
  const periodoId = periodo.id_periodo
  const costa = periodo.modelo_evaluacion === 'costa_2027'
  useEffect(() => {
    const request = new AbortController()
    setCarga({ estado: 'cargando' })
    void cargarAsignaciones(periodoId, canManage, request.signal, false, costa).then(datos => {
      if (!request.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!request.signal.aborted) setCarga({ estado: 'error', mensaje: mensajeError(error) })
    })
    return () => request.abort()
  }, [periodoId, canManage, version, costa])

  const lista = carga.estado === 'lista' ? carga.datos.asignaciones : []
  const asignaciones = tipo === 'asistencia' ? lista.filter(a => !a.solo_tutoria && a.asignatura_id !== COMPORTAMIENTO && a.docente_id !== SIN_DOCENTE) : lista
  const docentes = opciones(asignaciones, a => ({ id: a.docente_id, nombre: nombreDocente(a) }))
  const docenteId = seleccionar(docentes, docente)
  const porDocente = asignaciones.filter(a => a.docente_id === docenteId)
  const cursos = opciones(porDocente, a => ({ id: a.curso_id, nombre: nombreCurso(a) })).sort((a, b) => compararCursos(a.id, b.id))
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
  const trimestres = carga.estado === 'lista' ? carga.datos.trimestres : sinTrimestres
  const partes = [...trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre })), { id: 'anual', nombre: 'Anual' }]
  const opcion = partes.find(o => o.id === eleccion) ?? partes[0]
  const anual = opcion.id === 'anual'
  const terminoId = opcion.id
  const terminos = useMemo(() => anual ? trimestres : trimestres.filter(t => t.id_trimestre === terminoId), [anual, trimestres, terminoId])
  const formatoOpcional = Boolean(anual && tipo === 'notas' && asignacion && perfilDelCuaderno(asignacion.curso_id, asignacion.asignatura_id) === 'elemental')
  const perfil = asignacion && perfilDelCuaderno(asignacion.curso_id, asignacion.asignatura_id)
  const tutor = carga.estado === 'lista' && carga.datos.tutorias.some(t => t.curso_id === cursoId && t.paralelo_id === paraleloId)
  const admiteParcial = costa && !anual && tipo === 'notas' && Boolean(terminos.length) && (canManage || tutor)
    && (perfil === 'numerico' || perfil === 'elemental' || perfil === 'comportamiento' || perfil === 'civica')
  const parcial: Parcial | null = admiteParcial && (informe === '1' || informe === '2') ? (informe === '1' ? 1 : 2) : null
  const llaveReporte = JSON.stringify([docenteId, cursoId, paraleloId, materiaId, opcion.id, tipo, parcial])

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
          {admiteParcial && <Selector etiqueta="Informe correspondiente a" opciones={[
            { id: '1', nombre: 'Parcial 1' }, { id: '2', nombre: 'Parcial 2' }, { id: 'trimestral', nombre: 'Trimestral' },
          ]} valor={informe} cambiar={setInforme} />}
          {formatoOpcional && <Selector etiqueta="Formato anual" opciones={[
            { id: 'egb', nombre: 'Elemental' }, { id: 'compacto', nombre: 'Elemental con observaciones' },
          ]} valor={compacto ? 'compacto' : 'egb'} cambiar={id => setCompacto(id === 'compacto')} />}
        </div>
        {parcial && asignacion
          ? <VistaInformeParcial key={llaveReporte} periodo={periodo} grupo={asignacion} trimestre={terminos[0]}
            parcial={parcial} institucion={institucion} />
          : ambitos.length > 0 && terminos.length > 0
          ? <VistaDesarrollo key={llaveReporte} periodo={periodo} asignaciones={ambitos} institucion={institucion}
            trimestres={terminos} anual={anual} todosLosAmbitos={materiaId === 'todos'} />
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
  const { logos } = useLogos()
  const [registros, setRegistros] = useState<Carga<Awaited<ReturnType<typeof cargarReporte>>>>({ estado: 'cargando' })
  const [reporte, setReporte] = useState<Carga<Awaited<ReturnType<typeof generarReporte>>>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const tutor = useTutorSugerido(periodo.id_periodo, asignacion)
  const controlFirmas = useFirmas({
    docente: asignacion.docente_id === SIN_DOCENTE ? '' : firmaDocente(asignacion.docente),
    tutor, rector: firmaRectorado(institucion.rector),
  })
  const firmas = controlFirmas.firmas
  const periodoId = periodo.id_periodo
  const costa = periodo.modelo_evaluacion === 'costa_2027'
  useEffect(() => {
    const request = new AbortController()
    setRegistros({ estado: 'cargando' })
    void cargarReporte(periodoId, asignacion, tipo, anual, trimestres, request.signal, costa).then(datos => {
      if (!request.signal.aborted) setRegistros({ estado: 'lista', datos })
    }, error => {
      if (!request.signal.aborted) setRegistros({ estado: 'error', mensaje: mensajeError(error) })
    })
    return () => request.abort()
  }, [periodoId, asignacion, trimestres, anual, tipo, version, costa])

  useEffect(() => {
    if (registros.estado !== 'lista') return
    let vigente = true
    setReporte({ estado: 'cargando' })
    void generarReporte({ asignacion, periodo, institucion, trimestres, anual, compacto, tipo, datos: registros.datos, firmas, logos }).then(datos => {
      if (vigente) setReporte({ estado: 'lista', datos })
    }, error => {
      if (vigente) setReporte({ estado: 'error', mensaje: mensajeError(error) })
    })
    return () => { vigente = false }
  }, [periodo, asignacion, institucion, trimestres, anual, compacto, tipo, registros, firmas, logos])
  const carga = registros.estado === 'lista' ? reporte : registros

  const estado = tipo === 'asistencia' ? 'Consolidado de sesiones registradas.'
    : carga.estado === 'lista' && carga.datos.cerrado ? 'Reporte del cierre anual definitivo.'
    : 'Reporte provisional con los registros guardados. Los resultados pendientes se muestran con un guion.'
  return <>
    <FirmasDocumento cargos={cargosDelBoletin(asignacion, tipo)} control={controlFirmas} />
    <PanelDocumento titulo={nombreMateria(asignacion)} detalle={`${nombreCurso(asignacion)} · ${asignacion.paralelo.nombre} · ${nombreDocente(asignacion)}`}
      carga={carga} estado={estado} actualizar={() => setVersion(v => v + 1)} />
  </>
}

function VistaDesarrollo({ periodo, asignaciones, institucion, trimestres, anual, todosLosAmbitos }: {
  periodo: Periodo; asignaciones: Asignacion[]; institucion: Institucion; trimestres: Trimestre[]; anual: boolean
  todosLosAmbitos: boolean
}) {
  const [carga, setCarga] = useState<Carga<DatosDesarrollo>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [estudiante, setEstudiante] = useState('')
  const [formato, setFormato] = useState('individual')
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
  const trimestre = todosLosAmbitos && !anual ? trimestres[0] : undefined
  const alumnos = carga.estado === 'lista' ? carga.datos.alumnos : []
  const alumno = alumnos.find(a => a.id === estudiante)
  const verConsolidado = trimestre && formato === 'consolidado'
  const tutor = useTutorSugerido(periodo.id_periodo, grupo, Boolean(trimestre))
  const docente = [...new Set(asignaciones.filter(a => a.docente_id !== SIN_DOCENTE).map(a => firmaDocente(a.docente)))].join(' · ')
  const controlFirmas = useFirmas({ docente, tutor, rector: firmaRectorado(institucion.rector) })
  return <>
    {(trimestre || alumnos.length > 0) && <div className="grades-directory boletines-filtros">
      {trimestre && <Selector etiqueta="Formato del informe" opciones={[
        { id: 'individual', nombre: 'Individual por estudiante' },
        { id: 'consolidado', nombre: 'Consolidado del curso' },
      ]} valor={formato} cambiar={setFormato} />}
      {!verConsolidado && alumnos.length > 0 && <Selector etiqueta="Estudiante" opciones={alumnos.map(a => ({ id: a.id, nombre: a.nombre }))}
        valor={alumno?.id ?? ''} cambiar={setEstudiante} />}
    </div>}
    {(verConsolidado || alumno) && <FirmasDocumento cargos={verConsolidado ? cargosCertificado : cargosDocenteRector} control={controlFirmas} />}
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando valoraciones de desarrollo…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : verConsolidado ? <DocumentoConsolidado grupo={grupo} institucion={institucion} periodo={periodo}
        trimestre={trimestre} datos={carga.datos} firmas={controlFirmas.firmas} actualizar={actualizar} />
      : alumno ? <DocumentoDesarrollo key={alumno.id} asignaciones={asignaciones} institucion={institucion}
        periodo={periodo} trimestres={trimestres} anual={anual} datos={carga.datos} alumno={alumno} firmas={controlFirmas.firmas} actualizar={actualizar} />
      : <div className="grades-directory"><p className="grades-message">{alumnos.length
        ? 'Elige un estudiante para preparar su informe.'
        : `No hay estudiantes matriculados en ${nombreCurso(grupo)} · ${grupo.paralelo.nombre}.`}</p></div>}
  </>
}

function DocumentoConsolidado({ grupo, institucion, periodo, trimestre, datos, firmas, actualizar }: {
  grupo: Asignacion; institucion: Institucion; periodo: Periodo; trimestre: Trimestre
  datos: DatosDesarrollo; firmas: Firmas; actualizar: () => void
}) {
  const { logos } = useLogos()
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof generarConsolidadoDesarrollo>>>>({ estado: 'cargando' })
  useEffect(() => {
    const solicitud = new AbortController()
    setCarga({ estado: 'cargando' })
    void generarConsolidadoDesarrollo(grupo, institucion, periodo, trimestre, datos, firmas, logos)
      .then(documento => {
        if (!solicitud.signal.aborted) setCarga({ estado: 'lista', datos: documento })
      }, error => {
        if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: mensajeError(error) })
      })
    return () => solicitud.abort()
  }, [grupo, institucion, periodo, trimestre, datos, firmas, logos])
  return <PanelDocumento titulo="Informe de aprendizaje trimestral"
    detalle={`${nombreCurso(grupo)} · ${grupo.paralelo.nombre} · ${trimestre.nombre}`}
    carga={carga} actualizar={actualizar}
    estado="Una valoración por ámbito y estudiante, calculada con las destrezas evaluadas en los cuadernos disponibles." />
}

function DocumentoDesarrollo({ asignaciones, institucion, periodo, trimestres, anual, datos, alumno, firmas, actualizar }: {
  asignaciones: Asignacion[]; institucion: Institucion; periodo: Periodo; trimestres: Trimestre[]; anual: boolean
  datos: DatosDesarrollo; alumno: Alumno; firmas: Firmas; actualizar: () => void
}) {
  const { logos } = useLogos()
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof generarBoletinDesarrollo>>>>({ estado: 'cargando' })
  useEffect(() => {
    let vigente = true
    setCarga({ estado: 'cargando' })
    void generarBoletinDesarrollo(asignaciones, institucion, periodo, trimestres, anual, datos, alumno, firmas, logos)
      .then(documento => {
        if (vigente) setCarga({ estado: 'lista', datos: documento })
      }, error => {
        if (vigente) setCarga({ estado: 'error', mensaje: mensajeError(error) })
      })
    return () => { vigente = false }
  }, [asignaciones, institucion, periodo, trimestres, anual, datos, alumno, firmas, logos])
  const grupo = asignaciones[0]
  return <PanelDocumento titulo="Informe de desarrollo y aprendizaje"
    detalle={`${nombreCurso(grupo)} · ${grupo.paralelo.nombre}`} carga={carga} actualizar={actualizar}
    estado="Valoraciones y observaciones guardadas por ámbito. El guion indica que no hay un registro para esa destreza en el trimestre." />
}
