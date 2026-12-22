import { supabase } from '../lib/supabase'
import { agregarTextosAlDocumento, sugerenciaDesarrollo, sugerenciaGeneral, textoDocumentoGeneral,
  type ContenidoTexto, type TextoGeneral } from '../features/informes/textos-generales'
import { TextoDocumentoGeneral } from './TextoDocumentoGeneral'
import { prepararInstantanea, type Instantanea } from '../features/certificados/instantanea'
import { compararCursos } from '../lib/orden-cursos'
import { useLogos } from './LogosProvider'
import { FirmasDocumento, useFirmas, useTutorSugerido } from './FirmasDocumento'
import { cargosCertificado, firmaRectorado, type Firmas } from '../features/documentos/firmas'
import { useCallback, useEffect, useState } from 'react'
import { esCursoDeDesarrollo, perfilDeDesarrollo } from '../lib/cuaderno-desarrollo'
import { cargarAsignaciones, cargarDesarrollo, cargarPeriodos, nombrePeriodo,
  nombreMateria, type Alumno, type Institucion, type Periodo, type Plantilla } from '../features/boletines/datos'
import { generarBoletinDesarrollo } from '../features/boletines/desarrollo'
import { cargarAlumnosCertificado, cargarNotasCertificados, gruposDisponibles, notasDelCertificado,
  type GrupoCertificado } from '../features/certificados/datos'
import { unirCertificados } from '../features/certificados/lote'
import { nombreDePdf } from '../features/boletines/plantilla'
import { CompartirCertificado } from './CompartirCertificado'
import type { SeleccionFirmas } from '../features/certificados/enlaces'
import { nominaInformes } from '../features/informes/documentos'
import { VistaInformeAprendizaje } from './VistaInformeAprendizaje'
import VistaDetalle from './DetalleNotasPage'
import { generarCertificado } from '../features/certificados/documento'
import { ErrorDeCarga, SelectorDocumento } from './FiltrosDocumento'
import { PanelDocumento, type Carga, type DocumentoImprimible } from './PanelDocumento'
import './calificaciones.css'
import './certificados.css'

function useCargar<T>(cargar: (signal: AbortSignal) => Promise<T>) {
  const [carga, setCarga] = useState<Carga<T>>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const request = new AbortController()
    setCarga({ estado: 'cargando' })
    void cargar(request.signal).then(datos => {
      if (!request.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!request.signal.aborted) setCarga({ estado: 'error', mensaje: error instanceof Error ? error.message : 'Intenta nuevamente.' })
    })
    return () => request.abort()
  }, [cargar, version])
  return [carga, () => setVersion(v => v + 1)] as const
}

export default function CertificadosPage({ institucion, canManage }: { institucion: Institucion; canManage: boolean }) {
  const [periodoId, setPeriodoId] = useState('')
  const [carga, actualizar] = useCargar(useCallback(signal => cargarPeriodos(institucion, signal), [institucion]))
  const periodos = carga.estado === 'lista' ? carga.datos.periodos : []
  const periodo = periodos.find(p => p.id_periodo === periodoId) ?? periodos.find(p => p.estado === 'activo') ?? periodos[0]
  return <section className="documentos-page certificados-page">
    <div className="page-heading">
      <div><h1>Certificados</h1><p>{canManage ? 'Consulta e imprime las calificaciones guardadas de cada estudiante.'
        : 'Consulta las calificaciones de tus asignaturas en cada grupo.'}</p></div>
    </div>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando períodos lectivos…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : periodo ? <>
        <div className="grades-directory boletines-filtros">
          <SelectorDocumento etiqueta="Período lectivo" opciones={periodos.map(p => ({ id: p.id_periodo, nombre: nombrePeriodo(p) }))}
            valor={periodo.id_periodo} cambiar={setPeriodoId} />
        </div>
        <CertificadosPeriodo key={periodo.id_periodo} periodo={periodo} institucion={carga.datos.institucion} canManage={canManage} />
      </> : <p className="grades-message">No hay períodos lectivos configurados.</p>}
  </section>
}

type Catalogo = Awaited<ReturnType<typeof cargarAsignaciones>>

function CertificadosPeriodo({ periodo, institucion, canManage }: { periodo: Periodo; institucion: Institucion; canManage: boolean }) {
  const periodoId = periodo.id_periodo
  const [carga, actualizar] = useCargar(useCallback(signal => cargarAsignaciones(periodoId, canManage, signal, false, true), [periodoId, canManage]))
  const [cursoId, setCursoId] = useState('')
  const [paraleloId, setParaleloId] = useState('')
  if (carga.estado === 'cargando') return <p className="grades-message" role="status">Cargando grupos y trimestres…</p>
  if (carga.estado === 'error') return <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />

  const catalogo = carga.datos
  const porMateria = new Map<string, Plantilla>()
  for (const p of catalogo.plantillas) porMateria.set(JSON.stringify([p.curso_id, p.paralelo_id, p.asignatura_id]), p)
  for (const a of catalogo.asignaciones.filter(a => !a.solo_tutoria)) {
    const clave = JSON.stringify([a.curso_id, a.paralelo_id, a.asignatura_id])
    if (porMateria.has(clave)) continue
    porMateria.set(clave, {
      curso_id: a.curso_id, curso_nombre: a.curso.nombre, paralelo_id: a.paralelo_id, paralelo_nombre: a.paralelo.nombre,
      asignatura_id: a.asignatura_id, asignatura_nombre: a.asignatura.nombre,
    })
  }
  const malla = [...porMateria.values()]
  const grupos = gruposDisponibles([...(canManage ? malla : []), ...catalogo.tutorias.map(t => ({
    curso_id: t.curso_id, curso_nombre: t.curso.nombre, paralelo_id: t.paralelo_id, paralelo_nombre: t.paralelo.nombre,
  }))])
  const cursos = [...new Map(grupos.map(g => [g.curso_id, { id: g.curso_id, nombre: g.curso_nombre }])).values()]
    .sort((a, b) => compararCursos(a.id, b.id))
  const curso = cursos.some(c => c.id === cursoId) ? cursoId : (cursos.length === 1 ? cursos[0].id : '')
  const paralelos = grupos.filter(g => g.curso_id === curso)
    .sort((a, b) => a.paralelo_nombre.localeCompare(b.paralelo_nombre, 'es', { numeric: true }))
  const grupo = paralelos.find(g => g.paralelo_id === paraleloId) ?? (paralelos.length === 1 ? paralelos[0] : undefined)
  return <>
    <div className="grades-directory boletines-filtros">
      <SelectorDocumento etiqueta="Curso" opciones={cursos} valor={curso} cambiar={id => { setCursoId(id); setParaleloId('') }} />
      <SelectorDocumento etiqueta="Paralelo" opciones={paralelos.map(g => ({ id: g.paralelo_id, nombre: g.paralelo_nombre }))}
        valor={grupo?.paralelo_id ?? ''} cambiar={setParaleloId} />
    </div>
    {grupo && catalogo.trimestres.length ? <CertificadosGrupo key={JSON.stringify([grupo.curso_id, grupo.paralelo_id])}
      grupo={grupo} catalogo={{ ...catalogo, plantillas: malla }} periodo={periodo} institucion={institucion} canManage={canManage} />
      : <p className="grades-message">{!cursos.length ? (canManage ? 'No hay grupos con matrícula o asignaciones para este período.' : 'No tienes grupos de tutoría asignados para este período.')
        : !catalogo.trimestres.length ? 'Configura los trimestres para generar certificados.'
        : 'Elige el curso y el paralelo para consultar la nómina.'}</p>}
  </>
}

function CertificadosGrupo({ grupo, catalogo, periodo, institucion, canManage }: {
  grupo: GrupoCertificado; catalogo: Catalogo; periodo: Periodo; institucion: Institucion; canManage: boolean
}) {
  const [alumnoId, setAlumnoId] = useState('')
  const [cursoCompleto, setCursoCompleto] = useState(false)
  const [corteId, setCorteId] = useState('')
  const [tipo, setTipo] = useState('')
  const [materiaId, setMateriaId] = useState('')
  const [parcial, setParcial] = useState<1 | 2>(1)
  const desarrollo = esCursoDeDesarrollo(grupo.curso_id)
  const tutorDelGrupo = catalogo.tutorias.some(t => t.curso_id === grupo.curso_id && t.paralelo_id === grupo.paralelo_id)
  const puedeInformar = canManage || tutorDelGrupo
  const tipos = [{ id: 'certificado', nombre: 'Certificado de calificaciones' }]
  if (puedeInformar) {
    tipos.unshift({ id: 'trimestral', nombre: 'Informe individual trimestral' }, { id: 'anual', nombre: 'Informe individual anual' })
    if (!desarrollo && periodo.modelo_evaluacion === 'costa_2027') {
      tipos.unshift({ id: 'parcial', nombre: 'Informe individual por parcial' })
    }
  }
  tipos.push({ id: 'detalle', nombre: 'Detalle de notas por asignatura' })
  const elegido = tipos.find(opcion => opcion.id === tipo)?.id ?? 'certificado'
  const informe = elegido === 'parcial' || elegido === 'trimestral' || elegido === 'anual'
  const [carga, actualizar] = useCargar(useCallback(async (signal): Promise<(Alumno & { codigo?: string })[]> => {
    if (informe || !canManage) return nominaInformes(periodo.id_periodo, grupo, signal)
    return cargarAlumnosCertificado(periodo.id_periodo, grupo, canManage, signal)
  }, [periodo.id_periodo, grupo, canManage, informe]))
  const tutor = useTutorSugerido(periodo.id_periodo, grupo, canManage)
  const controlFirmas = useFirmas({ tutor, rector: firmaRectorado(institucion.rector) }, canManage && elegido === 'certificado')
  const cortes = catalogo.trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre }))
  if (desarrollo && elegido === 'certificado') cortes.push({ id: 'anual', nombre: 'Anual' })
  const corte = cortes.find(t => t.id === corteId) ?? (elegido === 'certificado' && !desarrollo ? cortes.at(-1)! : cortes[0])
  const alumnos = carga.estado === 'lista' ? carga.datos : []
  const alumno = alumnos.find(a => a.id === alumnoId) ?? (informe && alumnos.length === 1 ? alumnos[0] : undefined)
  const materias = [...new Map(catalogo.asignaciones.filter(a => a.curso_id === grupo.curso_id && a.paralelo_id === grupo.paralelo_id && !a.solo_tutoria)
    .map(a => [a.asignatura_id, { id: a.asignatura_id, nombre: nombreMateria(a) }])).values()]
  const materia = materias.find(a => a.id === materiaId) ?? (materias.length === 1 ? materias[0] : undefined)
  const contexto = { matricula: alumno?.id ?? '', periodo: periodo.id_periodo,
    trimestre: elegido === 'anual' ? null : corte.id, parcial: elegido === 'parcial' ? parcial : 0 } as const
  const llave = JSON.stringify(contexto)

  return <>
    <div className="grades-directory boletines-filtros">
      <SelectorDocumento etiqueta="Tipo de documento" opciones={tipos} valor={elegido} cambiar={id => {
        setTipo(id)
        setCursoCompleto(false)
      }} />
      {elegido !== 'anual' && <SelectorDocumento etiqueta={elegido === 'certificado' ? 'Corte del certificado' : 'Trimestre'}
        opciones={cortes} valor={corte.id} cambiar={setCorteId} />}
      {elegido === 'parcial' && <SelectorDocumento etiqueta="Parcial"
        opciones={[{ id: '1', nombre: 'Parcial 1' }, { id: '2', nombre: 'Parcial 2' }]}
        valor={String(parcial)} cambiar={id => setParcial(id === '2' ? 2 : 1)} />}
      {elegido === 'detalle' && <SelectorDocumento etiqueta="Asignatura" opciones={materias}
        valor={materia?.id ?? ''} cambiar={setMateriaId} />}
      <div className="certificado-modos">
        <SelectorDocumento etiqueta="Estudiante" opciones={alumnos} valor={alumno?.id ?? ''}
          cambiar={id => { setAlumnoId(id); setCursoCompleto(false) }} />
        {elegido === 'certificado' && canManage && alumnos.length > 0 && <button type="button" className="grades-secondary-button"
          aria-pressed={cursoCompleto} onClick={() => { setAlumnoId(''); setCursoCompleto(true) }}>Certificados del curso</button>}
      </div>
    </div>
    {elegido === 'certificado' && canManage && <FirmasDocumento cargos={cargosCertificado} control={controlFirmas} />}
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando estudiantes…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : informe && alumno && alumno.codigo !== undefined ? <VistaInformeAprendizaje key={llave} contexto={contexto}
        alumno={{ ...alumno, codigo: alumno.codigo }} grupo={grupo} institucion={institucion} canManage={canManage} />
      : elegido === 'detalle' && alumno && materia ? <VistaDetalle key={JSON.stringify([llave, materia.id])}
        estudiante={alumno.id} trimestre={corte.id} materia={materia.id} />
      : elegido === 'certificado' && alumno && !canManage ?
        <CertificadoTutoria key={llave} matricula={alumno.id} corte={corte.id} nombre={alumno.nombre} />
      : elegido === 'certificado' && (alumno || (cursoCompleto && alumnos.length)) ?
        <VistaCertificado key={llave} grupo={grupo} periodo={periodo} alumnos={alumnos} alumno={alumno}
          institucion={institucion} catalogo={catalogo} corteId={corte.id} firmas={controlFirmas.firmas}
          elecciones={controlFirmas.elecciones} canManage={canManage} />
      : <p className="grades-message">{alumnos.length
        ? (elegido === 'detalle' ? 'Elige un estudiante y una asignatura del grupo.'
          : elegido === 'certificado' && canManage ? 'Elige un estudiante o prepara los certificados de todo el curso.'
            : 'Elige un estudiante del grupo.') : 'No hay estudiantes matriculados en este grupo.'}</p>}
  </>
}

function CertificadoTutoria({ matricula, corte, nombre }: { matricula: string; corte: string; nombre: string }) {
  const { logos } = useLogos()
  const [bloqueado, setBloqueado] = useState(false)
  const [carga, recargar] = useCargar(useCallback(async (signal: AbortSignal) => {
    if (!supabase) throw new Error('Conexión sin configurar.')
    const { data, error } = await supabase.rpc('consultar_certificado_tutoria', {
      p_matricula: matricula, p_corte: corte,
    }).abortSignal(signal)
    if (error || !data) throw new Error(error?.message ?? 'No se pudo preparar el certificado.')
    const instantanea = data as Instantanea
    return { documento: await prepararInstantanea(instantanea, logos), instantanea }
  }, [matricula, corte, logos]))
  function actualizar() { setBloqueado(false); recargar() }
  const vista = carga.estado === 'lista' ? carga.datos : null
  return <>
    {vista && vista.instantanea.periodo.estado !== 'cerrado' && 'sugerencia' in vista.documento && vista.documento.sugerencia
      && <TextoDocumentoGeneral matricula={matricula} corte={corte} tipo="certificado"
        texto={vista.instantanea.texto_general ?? null} sugerencia={vista.documento.sugerencia}
        actualizar={actualizar} bloquear={setBloqueado} />}
    <PanelDocumento tipo="certificado" titulo="Certificado individual" detalle={nombre}
      estado={bloqueado ? 'Guarda o descarta la edición antes de imprimir.' : 'Calificaciones guardadas hasta el corte seleccionado.'}
      carga={carga.estado === 'lista' ? { estado: 'lista', datos: carga.datos.documento } : carga}
      soloConsulta={bloqueado} actualizar={bloqueado ? undefined : actualizar} />
  </>
}

function VistaCertificado({ grupo, periodo, alumno, alumnos, institucion, catalogo, corteId, firmas, elecciones, canManage }: {
  grupo: GrupoCertificado; periodo: Periodo; alumno?: Alumno; alumnos: Alumno[]; institucion: Institucion;
  catalogo: Catalogo; corteId: string; firmas: Firmas; elecciones: SeleccionFirmas; canManage: boolean
}) {
  const { logos } = useLogos()
  const corte = catalogo.trimestres.find(t => t.id_trimestre === corteId)
  const esDesarrollo = esCursoDeDesarrollo(grupo.curso_id)
  const [registros, actualizar] = useCargar(useCallback(async (signal: AbortSignal) => {
    const asignaciones = catalogo.asignaciones.filter(a => a.curso_id === grupo.curso_id && a.paralelo_id === grupo.paralelo_id)
    if (esDesarrollo) {
      const disponibles = asignaciones.filter(a => perfilDeDesarrollo(a.curso_id, a.asignatura_id))
      if (!disponibles.length) throw new Error('Este grupo no tiene ámbitos de aprendizaje configurados.')
      const trimestres = corte ? [corte] : catalogo.trimestres
      const datos = await cargarDesarrollo(periodo.id_periodo, disponibles, trimestres, signal)
      return { tipo: 'desarrollo' as const, disponibles, trimestres, datos }
    }
    if (!corte) throw new Error('Selecciona un trimestre.')
    const ofrecidas = new Set(asignaciones.map(a => a.asignatura_id))
    const datos = await cargarNotasCertificados(periodo, grupo, catalogo.trimestres, corte, catalogo.plantillas, alumno, canManage, signal)
    return { tipo: 'notas' as const, datos, ofrecidas, corte }
  }, [grupo, periodo, catalogo, corte, esDesarrollo, alumno, canManage]))
  const [editor, setEditor] = useState<{ texto: TextoGeneral | null; sugerencia: ContenidoTexto } | null>(null)
  const [bloqueado, setBloqueado] = useState(false)
  const [versionTexto, setVersionTexto] = useState(0)
  const [documento, setDocumento] = useState<Carga<DocumentoImprimible>>({ estado: 'cargando' })
  useEffect(() => {
    if (registros.estado !== 'lista') return
    const controller = new AbortController()
    setEditor(null)
    setDocumento({ estado: 'cargando' })
    const registro = registros.datos
    const seleccion = alumno ? [alumno] : alumnos
    const preparar = async () => {
      let textoIndividual: { texto: TextoGeneral | null; sugerencia: ContenidoTexto } | null = null
      const documentos = await Promise.all(seleccion.map(async persona => {
        const texto = await textoDocumentoGeneral(persona.id, corteId, 'certificado', controller.signal)
        const generar = async () => {
          if (registro.tipo === 'desarrollo') return {
            documento: await generarBoletinDesarrollo(registro.disponibles, institucion, periodo, registro.trimestres,
              !corte, registro.datos, persona, firmas, logos, 'certificado'),
            sugerencia: sugerenciaDesarrollo,
          }
          const notas = notasDelCertificado(registro.datos, periodo, grupo, persona, catalogo.trimestres, registro.corte, registro.ofrecidas)
          return {
            documento: await generarCertificado(grupo, persona, institucion, periodo, registro.corte, notas, firmas, logos),
            sugerencia: sugerenciaGeneral(notas.materias, registro.corte.numero),
          }
        }
        const { documento, sugerencia } = await generar()
        if (alumno) textoIndividual = { texto, sugerencia }
        return agregarTextosAlDocumento(documento, texto && !texto.automatico ? texto : sugerencia)
      }))
      const nombre = nombreDePdf('Certificados', grupo.curso_nombre + ' ' + grupo.paralelo_nombre,
        corte?.nombre ?? 'Anual', nombrePeriodo(periodo))
      return { documento: alumno ? documentos[0] : await unirCertificados(documentos, nombre), textoIndividual }
    }
    void preparar().then(({ documento: datos, textoIndividual }) => {
      if (!controller.signal.aborted) { setDocumento({ estado: 'lista', datos }); setEditor(textoIndividual) }
    }, error => {
      if (!controller.signal.aborted) setDocumento({ estado: 'error', mensaje: error instanceof Error ? error.message : 'Intenta nuevamente.' })
    })
    return () => controller.abort()
  }, [grupo, periodo, alumno, alumnos, institucion, catalogo, corte, corteId, registros, firmas, logos, versionTexto])
  const carga = registros.estado === 'lista' ? documento : registros

  return <>
    {alumno && editor && periodo.estado !== 'cerrado' && <TextoDocumentoGeneral matricula={alumno.id} corte={corteId}
      tipo="certificado" texto={editor.texto} sugerencia={editor.sugerencia} bloquear={setBloqueado}
      actualizar={() => { setBloqueado(false); setVersionTexto(v => v + 1) }} />}
    {canManage && alumno && !bloqueado && carga.estado === 'lista' && <CompartirCertificado matricula={alumno.id} corte={corteId} firmas={elecciones} />}
    <PanelDocumento tipo="certificado" titulo={!canManage ? 'Consulta de calificaciones' : alumno ? 'Certificado individual' : 'Certificados del curso'}
      detalle={alumno?.nombre ?? (alumnos.length + (alumnos.length === 1 ? ' estudiante' : ' estudiantes'))}
      estado={!alumno ? 'Cada certificado empieza en una página nueva del PDF.'
        : esDesarrollo ? 'Informe cualitativo de desarrollo y aprendizaje.' : 'Calificaciones guardadas hasta el corte seleccionado.'}
      carga={carga} actualizar={bloqueado ? undefined : actualizar} soloConsulta={!canManage || bloqueado} />
  </>
}
