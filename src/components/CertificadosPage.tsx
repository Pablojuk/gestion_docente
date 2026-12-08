import { useCallback, useEffect, useState } from 'react'
import { esCursoDeDesarrollo, perfilDeDesarrollo } from '../lib/cuaderno-desarrollo'
import { cargarAsignaciones, cargarDesarrollo, cargarPeriodos, nombrePeriodo,
  type Alumno, type Institucion, type Periodo } from '../features/boletines/datos'
import { generarBoletinDesarrollo } from '../features/boletines/desarrollo'
import { cargarAlumnosCertificado, cargarCertificado, gruposDisponibles, type GrupoCertificado } from '../features/certificados/datos'
import { generarCertificado } from '../features/certificados/documento'
import { ErrorDeCarga, SelectorDocumento } from './FiltrosDocumento'
import { PanelDocumento, type Carga, type DocumentoImprimible } from './PanelDocumento'
import './calificaciones.css'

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

export default function CertificadosPage({ institucion }: { institucion: Institucion }) {
  const [periodoId, setPeriodoId] = useState('')
  const [carga, actualizar] = useCargar(useCallback(signal => cargarPeriodos(institucion, signal), [institucion]))
  const periodos = carga.estado === 'lista' ? carga.datos.periodos : []
  const periodo = periodos.find(p => p.id_periodo === periodoId) ?? periodos.find(p => p.estado === 'activo') ?? periodos[0]
  return <section>
    <div className="page-heading">
      <div><h1>Certificados</h1><p>Consulta e imprime las calificaciones guardadas de cada estudiante.</p></div>
    </div>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando períodos lectivos…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : periodo ? <>
        <div className="grades-directory boletines-filtros">
          <SelectorDocumento etiqueta="Período lectivo" opciones={periodos.map(p => ({ id: p.id_periodo, nombre: nombrePeriodo(p) }))}
            valor={periodo.id_periodo} cambiar={setPeriodoId} />
        </div>
        <CertificadosPeriodo key={periodo.id_periodo} periodo={periodo} institucion={carga.datos.institucion} />
      </> : <p className="grades-message">No hay períodos lectivos configurados.</p>}
  </section>
}

type Catalogo = Awaited<ReturnType<typeof cargarAsignaciones>>

function CertificadosPeriodo({ periodo, institucion }: { periodo: Periodo; institucion: Institucion }) {
  const periodoId = periodo.id_periodo
  const [carga, actualizar] = useCargar(useCallback(signal => cargarAsignaciones(periodoId, true, signal), [periodoId]))
  const [cursoId, setCursoId] = useState('')
  const [paraleloId, setParaleloId] = useState('')
  if (carga.estado === 'cargando') return <p className="grades-message" role="status">Cargando grupos y trimestres…</p>
  if (carga.estado === 'error') return <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />

  const catalogo = carga.datos
  const grupos = gruposDisponibles(catalogo.plantillas)
  const cursos = [...new Map(grupos.map(g => [g.curso_id, { id: g.curso_id, nombre: g.curso_nombre }])).values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
  const curso = cursoId || (cursos.length === 1 ? cursos[0].id : '')
  const paralelos = grupos.filter(g => g.curso_id === curso)
  const grupo = paralelos.find(g => g.paralelo_id === paraleloId) ?? (paralelos.length === 1 ? paralelos[0] : undefined)
  return <>
    <div className="grades-directory boletines-filtros">
      <SelectorDocumento etiqueta="Curso" opciones={cursos} valor={curso} cambiar={id => { setCursoId(id); setParaleloId('') }} />
      <SelectorDocumento etiqueta="Paralelo" opciones={paralelos.map(g => ({ id: g.paralelo_id, nombre: g.paralelo_nombre }))}
        valor={grupo?.paralelo_id ?? ''} cambiar={setParaleloId} />
    </div>
    {grupo && catalogo.trimestres.length ? <CertificadosGrupo key={JSON.stringify([grupo.curso_id, grupo.paralelo_id])}
      grupo={grupo} catalogo={catalogo} periodo={periodo} institucion={institucion} />
      : <p className="grades-message">{!cursos.length ? 'No hay grupos con matrícula para este período.'
        : !catalogo.trimestres.length ? 'Configura los trimestres para generar certificados.'
        : 'Elige el curso y el paralelo para consultar la nómina.'}</p>}
  </>
}

function CertificadosGrupo({ grupo, catalogo, periodo, institucion }: {
  grupo: GrupoCertificado; catalogo: Catalogo; periodo: Periodo; institucion: Institucion
}) {
  const [carga, actualizar] = useCargar(useCallback(signal =>
    cargarAlumnosCertificado(periodo.id_periodo, grupo, signal), [periodo.id_periodo, grupo]))
  const [alumnoId, setAlumnoId] = useState('')
  const [corteId, setCorteId] = useState('')
  const desarrollo = esCursoDeDesarrollo(grupo.curso_id)
  const cortes = catalogo.trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre }))
  if (desarrollo) cortes.push({ id: 'anual', nombre: 'Anual' })
  const corte = cortes.find(t => t.id === corteId) ?? cortes[0]
  const alumnos = carga.estado === 'lista' ? carga.datos : []
  const alumno = alumnos.find(a => a.id === alumnoId)
  return <>
    <div className="grades-directory boletines-filtros">
      <SelectorDocumento etiqueta="Corte del certificado" opciones={cortes} valor={corte.id} cambiar={setCorteId} />
      <SelectorDocumento etiqueta="Estudiante" opciones={alumnos} valor={alumno?.id ?? ''} cambiar={setAlumnoId} />
    </div>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando estudiantes…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
      : alumno ? <VistaCertificado key={JSON.stringify([alumno.id, corte.id])} grupo={grupo} periodo={periodo}
        alumno={alumno} institucion={institucion} catalogo={catalogo} corteId={corte.id} />
      : <p className="grades-message">{alumnos.length
        ? 'Elige un estudiante para preparar su certificado.' : 'No hay estudiantes matriculados en este grupo.'}</p>}
  </>
}

function VistaCertificado({ grupo, periodo, alumno, institucion, catalogo, corteId }: {
  grupo: GrupoCertificado; periodo: Periodo; alumno: Alumno; institucion: Institucion; catalogo: Catalogo; corteId: string
}) {
  const [carga, actualizar] = useCargar(useCallback(async (signal): Promise<DocumentoImprimible> => {
    const corte = catalogo.trimestres.find(t => t.id_trimestre === corteId)
    const asignaciones = catalogo.asignaciones.filter(a => a.curso_id === grupo.curso_id && a.paralelo_id === grupo.paralelo_id)
    if (esCursoDeDesarrollo(grupo.curso_id)) {
      const disponibles = asignaciones.filter(a => perfilDeDesarrollo(a.curso_id, a.asignatura_id))
      if (!disponibles.length) throw new Error('Este grupo no tiene ámbitos de aprendizaje configurados.')
      const trimestres = corte ? [corte] : catalogo.trimestres
      const datos = await cargarDesarrollo(periodo.id_periodo, disponibles, trimestres, signal)
      return generarBoletinDesarrollo(disponibles, institucion, periodo, trimestres, !corte, datos, alumno)
    }
    if (!corte) throw new Error('Selecciona un trimestre.')
    const ofrecidas = new Set(asignaciones.map(a => a.asignatura_id))
    const datos = await cargarCertificado(periodo, grupo, alumno, catalogo.trimestres, corte, catalogo.plantillas, ofrecidas, signal)
    return generarCertificado(grupo, alumno, institucion, periodo, corte, datos)
  }, [grupo, periodo, alumno, institucion, catalogo, corteId]))
  return <PanelDocumento titulo="Certificado individual" detalle={alumno.nombre}
    estado={esCursoDeDesarrollo(grupo.curso_id) ? 'Informe cualitativo de desarrollo y aprendizaje.'
      : 'Calificaciones guardadas hasta el corte seleccionado.'} carga={carga} actualizar={actualizar} />
}
