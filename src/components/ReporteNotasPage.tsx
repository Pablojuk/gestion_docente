import { useCallback, useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { perfilDelCuaderno, type Parcial } from '../lib/cuaderno-insumos'
import { Share2 } from 'lucide-react'
import { CompartirReporteAsignatura } from './CompartirReporteAsignatura'
import { CompartirDocumentoPublico } from './CompartirDocumentoPublico'
import { cargarNominaAsistencia, type AlumnoAsistencia } from '../features/asistencia/repository'
import { renderizarReporteAsignatura, resumirReporte, type ReporteAsignatura } from '../features/informes/reporte-asignatura'
import { renderizarConsolidadoAsignatura } from '../features/informes/consolidado-asignatura'
import { cargarDetalleNotas, notasPublicasQa } from '../features/detalle-notas/datos'
import { gestionarNotasPublicas } from '../features/detalle-notas/enlaces-qa'
import { PanelDocumento, type Carga } from './PanelDocumento'
import { useLogos } from './LogosProvider'
import './calificaciones.css'
import './asistencia.css'
import './reporte-notas.css'

import { etiquetaPeriodo } from '../lib/periodo-lectivo'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null }
type Trimestre = { id_trimestre: string; nombre: string }
type Opcion = { id: string; nombre: string }
type Asignacion = { curso: Opcion; paralelo: Opcion; materia: Opcion }
type Alcance = 'parcial' | 'trimestral' | 'anual'

function opciones(asignaciones: Asignacion[], campo: keyof Asignacion) {
  return [...new Map(asignaciones.map(a => [a[campo].id, a[campo]])).values()]
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
}

function Selector({ titulo, valor, lista, elegir }: { titulo: string; valor: string; lista: Opcion[]; elegir: (valor: string) => void }) {
  return <label>{titulo}<select aria-label={titulo} value={valor} onChange={event => elegir(event.target.value)} disabled={!lista.length}>
    <option value="">Seleccionar</option>{lista.map(opcion => <option key={opcion.id} value={opcion.id}>{opcion.nombre}</option>)}
  </select></label>
}

export default function ReporteNotasPage() {
  const [periodos, setPeriodos] = useState<Periodo[]>([])
  const [periodo, setPeriodo] = useState('')
  const [estado, setEstado] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    void supabase?.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion')
      .order('anio_inicio', { ascending: false }).abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (controller.signal.aborted) return
        if (error) { setEstado('No se pudieron cargar los períodos lectivos.'); return }
        setPeriodos(data ?? [])
        setPeriodo(data?.find(p => p.estado === 'activo')?.id_periodo ?? data?.[0]?.id_periodo ?? '')
        if (!data?.length) setEstado('No hay períodos lectivos disponibles.')
      })
    return () => controller.abort()
  }, [])
  const usaParciales = periodos.find(p => p.id_periodo === periodo)?.modelo_evaluacion === 'costa_2027'
  return <section className="grades-page asistencia">
    <header className="grades-heading"><div><h1>Reporte de notas</h1><p>Consulta los resultados de un estudiante por asignatura y corte.</p></div></header>
    <div className="grades-directory asistencia-filtros">
      <Selector titulo="Período lectivo" valor={periodo} elegir={setPeriodo} lista={periodos.map(p => ({
        id: p.id_periodo, nombre: etiquetaPeriodo(p),
      }))} />
    </div>
    {estado && <p role="status">{estado}</p>}
    {periodo && <ReportePeriodo key={periodo} periodo={periodo} usaParciales={usaParciales} />}
  </section>
}

function ReportePeriodo({ periodo, usaParciales }: { periodo: string; usaParciales: boolean }) {
  const [asignaciones, setAsignaciones] = useState<Asignacion[]>([])
  const [trimestres, setTrimestres] = useState<Trimestre[]>([])
  const [alumnos, setAlumnos] = useState<AlumnoAsistencia[]>([])
  const [curso, setCurso] = useState('')
  const [paralelo, setParalelo] = useState('')
  const [materia, setMateria] = useState('')
  const [alumno, setAlumno] = useState('')
  const [trimestre, setTrimestre] = useState('')
  const [parcial, setParcial] = useState<Parcial>(1)
  const [alcance, setAlcance] = useState<Alcance>(usaParciales ? 'parcial' : 'trimestral')
  const [error, setError] = useState('')
  const [estadoNomina, setEstadoNomina] = useState('')
  useEffect(() => {
    const client = supabase
    if (!client) return
    const controller = new AbortController()
    async function cargar() {
      if (!client) return
      const terminos = await client.from('trimestres').select('id_trimestre,nombre').eq('periodo_id', periodo)
        .in('numero', [1, 2, 3]).order('numero').abortSignal(controller.signal)
      if (terminos.error) throw terminos.error
      setTrimestres(terminos.data)
      setTrimestre(terminos.data[0]?.id_trimestre ?? '')
      const disponibles: Asignacion[] = []
      const limite = 500
      for (let desde = 0; ; desde += limite) {
        const { data, error: fallo } = await client.from('asignaciones_docente')
          .select('curso:cursos!inner(id:id_curso,nombre),paralelo:paralelos!inner(id:id_paralelo,nombre),materia:asignaturas!inner(id:id_asignatura,nombre),docente:docentes!inner(activo)')
          .eq('periodo_id', periodo).eq('activo', true).eq('docente.activo', true)
          .order('id_asignacion').range(desde, desde + limite - 1).abortSignal(controller.signal)
          .overrideTypes<Asignacion[], { merge: false }>()
        if (fallo) throw fallo
        disponibles.push(...data.filter(a => ['elemental', 'numerico'].includes(perfilDelCuaderno(a.curso.id, a.materia.id) ?? '')))
        if (data.length < limite) break
      }
      if (controller.signal.aborted) return
      setAsignaciones(disponibles)
      if (!disponibles.length) setError('No hay asignaturas disponibles para este período.')
    }
    void cargar().catch(() => {
      if (!controller.signal.aborted) setError('No se pudieron cargar las asignaciones y los trimestres.')
    })
    return () => controller.abort()
  }, [periodo])

  useEffect(() => {
    if (!curso || !paralelo || !materia) return
    const controller = new AbortController()
    setEstadoNomina('Cargando estudiantes…')
    void cargarNominaAsistencia(periodo, curso, paralelo, materia, controller.signal).then(datos => {
      if (controller.signal.aborted) return
      const activos = datos.filter(a => a.editable)
      setAlumnos(activos)
      setEstadoNomina(activos.length ? '' : 'No hay estudiantes con matrícula activa.')
    }, () => { if (!controller.signal.aborted) setEstadoNomina('No se pudo cargar la nómina del grupo.') })
    return () => controller.abort()
  }, [periodo, curso, paralelo, materia])

  function limpiarAlumno() {
    setAlumno('')
    setAlumnos([])
    setEstadoNomina('')
  }
  const grupo = asignaciones.filter(a => a.curso.id === curso)
  const perfil = perfilDelCuaderno(curso, materia)
  const cortes = useMemo(() => alcance === 'anual' ? trimestres : trimestres.filter(t => t.id_trimestre === trimestre),
    [alcance, trimestres, trimestre])
  return <>
    <div className="grades-directory asistencia-filtros">
      <Selector titulo="Curso" valor={curso} lista={opciones(asignaciones, 'curso')} elegir={v => {
        setCurso(v); setParalelo(''); setMateria(''); limpiarAlumno()
      }} />
      <Selector titulo="Paralelo" valor={paralelo} lista={opciones(grupo, 'paralelo')} elegir={v => {
        setParalelo(v); setMateria(''); limpiarAlumno()
      }} />
      <Selector titulo="Asignatura" valor={materia} lista={opciones(grupo.filter(a => a.paralelo.id === paralelo), 'materia')} elegir={v => {
        setMateria(v); limpiarAlumno()
      }} />
      <Selector titulo="Estudiante" valor={alumno} lista={alumnos} elegir={setAlumno} />
      <label>Tipo de reporte<select aria-label="Tipo de reporte" value={alcance} onChange={e => setAlcance(e.target.value as Alcance)}>
        {usaParciales && <option value="parcial">Por parcial</option>}
        <option value="trimestral">Trimestral</option>
        <option value="anual" disabled={trimestres.length !== 3}>Consolidado anual</option>
      </select></label>
      {alcance !== 'anual' && <Selector titulo="Trimestre" valor={trimestre}
        lista={trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre }))} elegir={setTrimestre} />}
      {alcance === 'parcial' && <label>Parcial<select aria-label="Parcial" value={parcial} onChange={e => setParcial(e.target.value === '2' ? 2 : 1)}>
        <option value="1">Parcial 1</option><option value="2">Parcial 2</option>
      </select></label>}
    </div>
    {error && <p role="status">{error}</p>}
    {estadoNomina && <p role="status">{estadoNomina}</p>}
    {alcance === 'parcial' && alumno && materia && trimestre && <VistaReporte key={JSON.stringify([alumno, materia, trimestre, parcial])}
      matricula={alumno} asignatura={materia} trimestre={trimestre} parcial={parcial} />}
    {alcance !== 'parcial' && alumno && materia && perfil && cortes.length > 0 && <VistaConsolidada
      key={JSON.stringify([alumno, materia, alcance, cortes.map(t => t.id_trimestre)])}
      matricula={alumno} asignatura={materia} cortes={cortes} perfil={perfil} anual={alcance === 'anual'} />}
  </>
}

function VistaConsolidada({ matricula, asignatura, cortes, perfil, anual }: {
  matricula: string; asignatura: string; cortes: Trimestre[]
  perfil: NonNullable<ReturnType<typeof perfilDelCuaderno>>; anual: boolean
}) {
  const { logos } = useLogos()
  const [version, setVersion] = useState(0)
  const [carga, setCarga] = useState<Carga<Awaited<ReturnType<typeof cargarDetalleNotas>>[]>>({ estado: 'cargando' })
  useEffect(() => {
    const controller = new AbortController()
    setCarga({ estado: 'cargando' })
    void Promise.all(cortes.map(t => cargarDetalleNotas({
      p_matricula: matricula, p_asignatura: asignatura, p_trimestre: t.id_trimestre,
    }, controller.signal))).then(datos => {
      if (!controller.signal.aborted) setCarga({ estado: 'lista', datos })
    }, fallo => {
      if (!controller.signal.aborted) setCarga({ estado: 'error', mensaje: fallo instanceof Error ? fallo.message : 'No se pudo consultar el reporte.' })
    })
    return () => controller.abort()
  }, [matricula, asignatura, cortes, version])
  const documento = carga.estado === 'lista'
    ? renderizarConsolidadoAsignatura(carga.datos.map(v => v.informe), perfil, anual, logos) : null
  const trimestre = anual ? null : cortes[0].id_trimestre
  const contexto = useMemo(() => ({ p_matricula: matricula, p_asignatura: asignatura,
    p_trimestre: trimestre, p_tipo: 'reporte' as const }), [matricula, asignatura, trimestre])
  const consultar = useCallback(async () => {
    const enlace = await gestionarNotasPublicas(contexto, 'estado')
    return enlace && { url: enlace.url, venceEn: enlace.vence_en }
  }, [contexto])
  return <PanelDocumento titulo="Vista previa" detalle="Reporte individual por asignatura" tipo="informe"
    estado={documento?.completo ? 'Resultados de los cortes guardados' : 'Registro pendiente de completar'}
    actualizar={() => setVersion(v => v + 1)}
    carga={documento ? { estado: 'lista', datos: documento } : carga.estado === 'error' ? carga : { estado: 'cargando' }}
    acciones={documento && <>
      {notasPublicasQa && carga.estado === 'lista' && <CompartirDocumentoPublico documento="reporte" disponible
        consultar={consultar}
        crear={async () => {
          const enlace = await gestionarNotasPublicas(contexto, 'crear', carga.datos.map(v => v.version))
          return enlace && { url: enlace.url, venceEn: enlace.vence_en }
        }}
        revocar={() => gestionarNotasPublicas(contexto, 'revocar')} />}
      <a className="grades-secondary-button" href="https://web.whatsapp.com/" target="_blank" rel="noopener noreferrer"
        title="Guarda el PDF y adjúntalo al chat elegido">Abrir WhatsApp para adjuntar PDF</a>
    </>} />
}

type Contexto = { matricula: string; asignatura: string; trimestre: string; parcial: Parcial }
type Vista = { informe: ReporteAsignatura; revision: string }
function operar(contexto: Contexto, accion: string, argumentos: Record<string, string> = {}) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  return supabase.rpc('gestionar_reporte_asignatura', {
    p_matricula: contexto.matricula, p_asignatura: contexto.asignatura, p_trimestre: contexto.trimestre,
    p_parcial: contexto.parcial, p_accion: accion, ...argumentos,
  })
}

function VistaReporte({ matricula, asignatura, trimestre, parcial }: Contexto) {
  const { logos } = useLogos()
  const [carga, setCarga] = useState<Carga<Vista>>({ estado: 'cargando' })
  const [textos, setTextos] = useState({ observacion: '', recomendacion: '' })
  const [version, setVersion] = useState(0)
  const [compartir, setCompartir] = useState(false)
  const [aviso, setAviso] = useState('')
  const [ocupado, setOcupado] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    const contexto = { matricula, asignatura, trimestre, parcial }
    setCarga({ estado: 'cargando' })
    void operar(contexto, 'vista').abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return
      if (error || !data) { setCarga({ estado: 'error', mensaje: error?.message ?? 'No se pudo consultar el reporte.' }); return }
      const vista = data as Vista
      setTextos(vista.informe.textos ?? resumirReporte(vista.informe).sugerencia)
      setCarga({ estado: 'lista', datos: vista })
    })
    return () => controller.abort()
  }, [matricula, asignatura, trimestre, parcial, version])
  const informe = carga.estado === 'lista' ? carga.datos.informe : null
  const revision = carga.estado === 'lista' ? carga.datos.revision : null
  const resumen = informe && resumirReporte(informe)
  const fechaVista = useMemo(() => new Date().toISOString(), [informe])
  const documento = informe ? renderizarReporteAsignatura({ ...informe, emitido_en: fechaVista }, logos) : null
  const originales = informe?.textos ?? resumen?.sugerencia
  const pendiente = Boolean(originales && (textos.observacion !== originales.observacion || textos.recomendacion !== originales.recomendacion))
  const qa = import.meta.env.VITE_PREPRODUCCION === 'true'

  async function ejecutar(accion: string, argumentos: Record<string, string>) {
    if (ocupado) return
    setOcupado(true)
    setAviso('')
    try {
      const { error } = await operar({ matricula, asignatura, trimestre, parcial }, accion, argumentos)
      if (error) throw new Error(error.message)
      setVersion(v => v + 1)
      setAviso(accion === 'guardar_textos' ? 'Cambios guardados.' : 'Sugerencia automática restablecida.')
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'No se pudo completar la operación.')
    } finally {
      setOcupado(false)
    }
  }


  return <>
    {informe && <section className="grades-directory reporte-textos" aria-labelledby="reporte-textos-titulo">
      <header className="grades-directory-header">
        <div><h2 id="reporte-textos-titulo">Observaciones y recomendaciones</h2>
        <p>{informe.textos ? 'Texto personalizado guardado' : 'Sugerencias automáticas del parcial'}</p></div>
      </header>
      <fieldset disabled={ocupado || !informe.editable} aria-labelledby="reporte-textos-titulo">
        <div className="reporte-textos-campos">
          <label>Observaciones pedagógicas de la asignatura<textarea rows={5} maxLength={1500} value={textos.observacion}
            onChange={e => setTextos(t => ({ ...t, observacion: e.target.value }))} /></label>
          <label>Recomendaciones para el acompañamiento en casa<textarea rows={5} maxLength={1500} value={textos.recomendacion}
            onChange={e => setTextos(t => ({ ...t, recomendacion: e.target.value }))} /></label>
        </div>
        <div className="reporte-acciones">
          <button className="teachers-primary-button" type="button" disabled={!pendiente} onClick={() => void ejecutar('guardar_textos', {
            p_revision: String(informe.textos?.revision ?? 0), p_observacion: textos.observacion, p_recomendacion: textos.recomendacion,
          })}>Guardar cambios</button>
          <button className="grades-secondary-button" type="button" disabled={!informe.textos && !pendiente}
            onClick={() => {
              if (informe.textos) void ejecutar('restablecer_textos', { p_revision: String(informe.textos.revision) })
              else if (resumen) { setTextos(resumen.sugerencia); setAviso('Sugerencia automática restablecida.') }
            }}>Restablecer sugerencia automática</button>
        </div>
      </fieldset>
      {informe.textos && resumen && <details><summary>Consultar la sugerencia actual</summary>
        <p>{resumen.sugerencia.observacion}</p><p>{resumen.sugerencia.recomendacion}</p>
      </details>}
    </section>}
    {(aviso || pendiente || ocupado) && <p className="grades-message" role="status">
      {ocupado ? 'Guardando…' : pendiente ? [aviso, 'Hay cambios sin guardar. El documento muestra los textos guardados.'].filter(Boolean).join(' ') : aviso}
    </p>}
    <PanelDocumento titulo="Vista previa" detalle="Reporte individual por asignatura" tipo="informe"
      estado={resumen?.completo ? 'Registro completo' : 'Registro pendiente de completar'} actualizar={() => setVersion(v => v + 1)}
      acciones={qa && <button type="button" className="teachers-primary-button" disabled={!revision || ocupado || pendiente}
        onClick={() => setCompartir(true)}><Share2 size={16} /> Compartir reporte</button>}
      carga={documento ? { estado: 'lista', datos: { ...documento, nombrePdf: documento.archivo } }
        : carga.estado === 'error' ? carga : { estado: 'cargando' }} />
    {compartir && revision && <CompartirReporteAsignatura contexto={{ matricula, asignatura, trimestre, parcial }}
      revision={revision} cerrar={() => setCompartir(false)} />}
  </>
}
