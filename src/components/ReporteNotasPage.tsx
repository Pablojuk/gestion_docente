import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { perfilDelCuaderno, type Parcial } from '../lib/cuaderno-insumos'
import { prefijoInformeAprendizaje } from '../lib/rutas-compartidas'
import { cargarNominaAsistencia, type AlumnoAsistencia } from '../features/asistencia/repository'
import { renderizarReporteAsignatura, resumirReporte, type ReporteAsignatura } from '../features/informes/reporte-asignatura'
import type { Representante } from '../features/informes/documentos'
import { PanelDocumento, type Carga } from './PanelDocumento'
import { useLogos } from './LogosProvider'
import './calificaciones.css'
import './asistencia.css'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string }
type Trimestre = { id_trimestre: string; nombre: string }
type Opcion = { id: string; nombre: string }
type Asignacion = { curso: Opcion; paralelo: Opcion; materia: Opcion }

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
    void supabase?.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado')
      .eq('modelo_evaluacion', 'costa_2027').order('anio_inicio', { ascending: false }).abortSignal(controller.signal)
      .then(({ data, error }) => {
        if (controller.signal.aborted) return
        if (error) { setEstado('No se pudieron cargar los períodos lectivos.'); return }
        setPeriodos(data ?? [])
        setPeriodo(data?.find(p => p.estado === 'activo')?.id_periodo ?? data?.[0]?.id_periodo ?? '')
        if (!data?.length) setEstado('No hay períodos con registro por parciales.')
      })
    return () => controller.abort()
  }, [])
  return <section className="grades-page asistencia">
    <header className="grades-heading"><div><h1>Reporte de notas</h1><p>Consulta los aportes formativos de un estudiante por asignatura y parcial.</p></div></header>
    <div className="grades-directory asistencia-filtros">
      <Selector titulo="Período lectivo" valor={periodo} elegir={setPeriodo} lista={periodos.map(p => ({
        id: p.id_periodo, nombre: `${p.anio_inicio}–${p.anio_fin} · ${p.estado}`,
      }))} />
    </div>
    {estado && <p role="status">{estado}</p>}
    {periodo && <ReportePeriodo key={periodo} periodo={periodo} />}
  </section>
}

function ReportePeriodo({ periodo }: { periodo: string }) {
  const [asignaciones, setAsignaciones] = useState<Asignacion[]>([])
  const [trimestres, setTrimestres] = useState<Trimestre[]>([])
  const [alumnos, setAlumnos] = useState<AlumnoAsistencia[]>([])
  const [curso, setCurso] = useState('')
  const [paralelo, setParalelo] = useState('')
  const [materia, setMateria] = useState('')
  const [alumno, setAlumno] = useState('')
  const [trimestre, setTrimestre] = useState('')
  const [parcial, setParcial] = useState<Parcial>(1)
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
      if (!disponibles.length) setError('No hay asignaturas con registro por parciales para este período.')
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
      <Selector titulo="Trimestre" valor={trimestre} lista={trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre }))} elegir={setTrimestre} />
      <label>Parcial<select value={parcial} onChange={e => setParcial(e.target.value === '2' ? 2 : 1)}>
        <option value="1">Parcial 1</option><option value="2">Parcial 2</option>
      </select></label>
    </div>
    {error && <p role="status">{error}</p>}
    {estadoNomina && <p role="status">{estadoNomina}</p>}
    {alumno && materia && trimestre && <VistaReporte key={JSON.stringify([alumno, materia, trimestre, parcial])}
      matricula={alumno} asignatura={materia} trimestre={trimestre} parcial={parcial} />}
  </>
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
  const [destinatarios, setDestinatarios] = useState<Representante[]>([])
  const [persona, setPersona] = useState('')
  const [enlace, setEnlace] = useState('')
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
    void operar(contexto, 'representantes').abortSignal(controller.signal).then(({ data, error }) => {
      if (controller.signal.aborted) return
      if (error) setAviso('No se pudieron consultar los representantes verificados.')
      else setDestinatarios(data ?? [])
    })
    return () => controller.abort()
  }, [matricula, asignatura, trimestre, parcial, version])
  const informe = carga.estado === 'lista' ? carga.datos.informe : null
  const revision = carga.estado === 'lista' ? carga.datos.revision : null
  const resumen = informe && resumirReporte(informe)
  const documento = informe ? renderizarReporteAsignatura(informe, logos) : null

  async function ejecutar(accion: string, argumentos: Record<string, string>) {
    if (ocupado) return
    setOcupado(true)
    setAviso('')
    try {
      const { data, error } = await operar({ matricula, asignatura, trimestre, parcial }, accion, argumentos)
      if (error) throw new Error(error.message)
      if (accion === 'crear') {
        const url = new URL(window.location.pathname, window.location.origin)
        url.hash = prefijoInformeAprendizaje + data.token
        setEnlace(url.href)
        setAviso('Enlace emitido. Caduca en siete días.')
      } else if (accion === 'revocar') {
        setEnlace('')
        setAviso(data ? 'Enlace revocado.' : 'No hay un enlace vigente para este representante.')
      } else {
        setVersion(v => v + 1)
        setAviso(accion === 'guardar_textos' ? 'Textos guardados.' : 'Sugerencias automáticas restablecidas.')
      }
    } catch (error) {
      setAviso(error instanceof Error ? error.message : 'No se pudo completar la operación.')
    } finally {
      setOcupado(false)
    }
  }

  async function copiar(texto: string) {
    try {
      await navigator.clipboard.writeText(texto)
      setAviso('Copiado al portapapeles.')
    } catch { setAviso('No se pudo copiar automáticamente. Puedes seleccionar el enlace y copiarlo.') }
  }

  return <>
    {informe && <details className="grades-directory asistencia-filtros">
      <summary>Observaciones, recomendaciones y enlace para el representante</summary>
      <fieldset disabled={ocupado || !informe.editable}>
        <legend>Textos pedagógicos</legend>
        <label>Observación<textarea maxLength={1500} value={textos.observacion}
          onChange={e => setTextos(t => ({ ...t, observacion: e.target.value }))} /></label>
        <label>Recomendación<textarea maxLength={1500} value={textos.recomendacion}
          onChange={e => setTextos(t => ({ ...t, recomendacion: e.target.value }))} /></label>
        <button className="grades-secondary-button" type="button" onClick={() => void ejecutar('guardar_textos', {
          p_revision: String(informe.textos?.revision ?? 0), p_observacion: textos.observacion, p_recomendacion: textos.recomendacion,
        })}>Guardar textos</button>
        {informe.textos && <button className="grades-secondary-button" type="button"
          onClick={() => void ejecutar('restablecer_textos', { p_revision: String(informe.textos?.revision) })}>Restablecer sugerencia</button>}
      </fieldset>
      {informe.textos && resumen && <details><summary>Ver sugerencia según los resultados actuales</summary>
        <p>{resumen.sugerencia.observacion}</p><p>{resumen.sugerencia.recomendacion}</p>
      </details>}
      <fieldset disabled={ocupado}>
        <legend>Compartición protegida</legend>
        {destinatarios.length ? <>
          <Selector titulo="Representante verificado" valor={persona}
            lista={destinatarios.map(r => ({ id: r.id, nombre: r.correo }))} elegir={valor => { setPersona(valor); setEnlace('') }} />
          <button type="button" className="grades-secondary-button" disabled={!persona || !revision}
            onClick={() => void ejecutar('crear', { p_representante: persona, p_revision: revision ?? '' })}>Generar enlace</button>
          <button type="button" className="grades-secondary-button" disabled={!persona}
            onClick={() => void ejecutar('revocar', { p_representante: persona })}>Revocar enlace</button>
        </> : <p>Rectorado debe vincular un representante verificado a esta matrícula.</p>}
        {enlace && <>
          <label>Enlace protegido<input readOnly value={enlace} /></label>
          <button type="button" className="grades-secondary-button" onClick={() => void copiar(enlace)}>Copiar enlace</button>
          <button type="button" className="grades-secondary-button" onClick={() => void copiar(
            `Estimado representante, consulte el reporte de notas con su cuenta autorizada. El enlace vence en siete días: ${enlace}`,
          )}>Copiar mensaje para WhatsApp</button>
        </>}
      </fieldset>
      {aviso && <p role="status">{aviso}</p>}
    </details>}
    <PanelDocumento titulo="Vista previa" detalle="Reporte individual por asignatura" tipo="informe"
      estado={resumen?.completo ? 'Registro completo' : 'Registro pendiente de completar'} actualizar={() => setVersion(v => v + 1)}
      carga={documento ? { estado: 'lista', datos: { ...documento, nombrePdf: documento.archivo } }
        : carga.estado === 'error' ? carga : { estado: 'cargando' }} />
  </>
}
