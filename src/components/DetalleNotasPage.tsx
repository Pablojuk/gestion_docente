import { compararCursos } from '../lib/orden-cursos'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link2, Copy, RefreshCw } from 'lucide-react'
import { cargarPeriodos, nombrePeriodo, type Institucion } from '../features/boletines/datos'
import { NOMBRE_CIVICA, CIVICA } from '../lib/cuaderno-elemental'
import {
  cargarCatalogoNotas, cargarNominaNotas, cargarDetalleNotas, generarEnlaceNotas, revocarEnlaceNotas,
} from '../features/detalle-notas/datos'
import { ErrorDeCarga, SelectorDocumento as Selector } from './FiltrosDocumento'
import { fechaEnlaceNotas, InformeDetalleNotas } from './InformeDetalleNotas'
import type { Carga } from './PanelDocumento'
import { useEleccionDocumento, useEntornoDocumento } from './DocumentoEntorno'
import './calificaciones.css'
import './boletines.css'

type Opcion = { id: string; nombre: string }
const opcionesUnicas = (opciones: Opcion[]) => [...new Map(opciones.map(o => [o.id, o])).values()]
  .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
const elegido = (opciones: Opcion[], id: string) => opciones.find(o => o.id === id)?.id ?? (opciones.length === 1 ? opciones[0].id : '')
const mensaje = (error: unknown) => error instanceof Error ? error.message : 'Intenta nuevamente.'

function useConsulta<T>(consultar: (signal: AbortSignal) => Promise<T>) {
  const [carga, setCarga] = useState<Carga<T>>({ estado: 'cargando' })
  const [intento, setIntento] = useState(0)
  useEffect(() => {
    const solicitud = new AbortController()
    void consultar(solicitud.signal).then(datos => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'lista', datos })
    }, error => {
      if (!solicitud.signal.aborted) setCarga({ estado: 'error', mensaje: mensaje(error) })
    })
    return () => solicitud.abort()
  }, [consultar, intento])
  return [carga, () => {
    setCarga({ estado: 'cargando' })
    setIntento(n => n + 1)
  }] as const
}

export default function DetalleNotasPage({ institucion }: { institucion: Institucion }) {
  const entorno = useEntornoDocumento()
  const [id, setId] = useEleccionDocumento('detalle-periodo')
  const [carga, reintentar] = useConsulta(useCallback(signal => cargarPeriodos(institucion, signal), [institucion]))
  const periodos = carga.estado === 'lista' ? carga.datos.periodos : []
  const periodo = periodos.find(p => p.id_periodo === id) ?? periodos.find(p => p.estado === 'activo') ?? periodos[0]
  return <section className="documentos-page detalle-notas-page">
    <div className="page-heading"><div><h1>Detalle de notas</h1><p>{entorno ? 'Consulta las notas del trimestre por estudiante y asignatura.' : 'Consulta y comparte las notas del trimestre por estudiante y asignatura.'}</p></div></div>
    {carga.estado === 'cargando' ? <p className="grades-message" role="status">Cargando períodos…</p>
      : carga.estado === 'error' ? <ErrorDeCarga mensaje={carga.mensaje} reintentar={reintentar} />
        : periodo ? <>
          <div className="grades-directory boletines-filtros">
            <Selector etiqueta="Período lectivo" opciones={periodos.map(p => ({ id: p.id_periodo, nombre: nombrePeriodo(p) }))}
              valor={periodo.id_periodo} cambiar={setId} />
          </div>
          <DetalleDelPeriodo key={periodo.id_periodo} periodo={periodo.id_periodo} />
        </> : <p className="grades-message">No hay períodos lectivos disponibles.</p>}
  </section>
}

function DetalleDelPeriodo({ periodo }: { periodo: string }) {
  const [curso, setCurso] = useEleccionDocumento('detalle-curso-' + periodo)
  const [paralelo, setParalelo] = useEleccionDocumento('detalle-paralelo-' + periodo)
  const [materia, setMateria] = useEleccionDocumento('detalle-materia-' + periodo)
  const [trimestre, setTrimestre] = useEleccionDocumento('detalle-trimestre-' + periodo)
  const [carga, reintentar] = useConsulta(useCallback(signal => cargarCatalogoNotas(periodo, signal), [periodo]))
  if (carga.estado === 'cargando') return <p className="grades-message" role="status">Cargando asignaturas…</p>
  if (carga.estado === 'error') return <ErrorDeCarga mensaje={carga.mensaje} reintentar={reintentar} />
  const { opciones, trimestres } = carga.datos
  if (!opciones.length) return <p className="grades-message">No hay asignaturas disponibles para este período lectivo.</p>
  if (!trimestres.length) return <p className="grades-message">Este período todavía no tiene trimestres configurados.</p>

  const cursos = opcionesUnicas(opciones.map(a => ({
    id: a.curso_id, nombre: a.curso_id === 'CUR-PREP' ? 'Preparatoria (1.º de EGB)' : a.curso.nombre,
  }))).sort((a, b) => compararCursos(a.id, b.id))
  const cursoId = elegido(cursos, curso)
  const porCurso = opciones.filter(a => a.curso_id === cursoId)
  const paralelos = opcionesUnicas(porCurso.map(a => ({ id: a.paralelo_id, nombre: a.paralelo.nombre })))
  const paraleloId = elegido(paralelos, paralelo)
  const materias = opcionesUnicas(porCurso.filter(a => a.paralelo_id === paraleloId).map(a => ({
    id: a.asignatura_id, nombre: a.asignatura_id === CIVICA ? NOMBRE_CIVICA : a.asignatura.nombre,
  })))
  const materiaId = elegido(materias, materia)
  const trimestreId = trimestre || trimestres[0].id_trimestre

  return <>
    <div className="grades-directory boletines-filtros">
      <Selector etiqueta="Curso" opciones={cursos} valor={cursoId} cambiar={id => { setCurso(id); setParalelo(''); setMateria('') }} />
      <Selector etiqueta="Paralelo" opciones={paralelos} valor={paraleloId} cambiar={id => { setParalelo(id); setMateria('') }} />
      <Selector etiqueta="Asignatura" opciones={materias} valor={materiaId} cambiar={setMateria} />
      <Selector etiqueta="Trimestre" opciones={trimestres.map(t => ({ id: t.id_trimestre, nombre: t.nombre }))}
        valor={trimestreId} cambiar={setTrimestre} />
    </div>
    {cursoId && paraleloId && materiaId
      ? <DetalleDelGrupo key={JSON.stringify([cursoId, paraleloId])} periodo={periodo} curso={cursoId} paralelo={paraleloId}
          materia={materiaId} trimestre={trimestreId} />
      : <p className="grades-message">Selecciona el curso, el paralelo y la asignatura para consultar las notas.</p>}
  </>
}

function DetalleDelGrupo({ periodo, curso, paralelo, materia, trimestre }: {
  periodo: string; curso: string; paralelo: string; materia: string; trimestre: string
}) {
  const [estudiante, setEstudiante] = useEleccionDocumento(JSON.stringify(['detalle-estudiante', periodo, curso, paralelo]))
  const [carga, reintentar] = useConsulta(useCallback(signal => cargarNominaNotas(periodo, {
    curso_id: curso, paralelo_id: paralelo,
  }, signal), [periodo, curso, paralelo]))
  if (carga.estado === 'cargando') return <p className="grades-message" role="status">Cargando estudiantes…</p>
  if (carga.estado === 'error') return <ErrorDeCarga mensaje={carga.mensaje} reintentar={reintentar} />
  const alumnos = carga.datos
  if (!alumnos.length) return <p className="grades-message">Este grupo no tiene estudiantes matriculados.</p>

  return <>
    <div className="grades-directory boletines-filtros">
      <Selector etiqueta="Estudiante" opciones={alumnos} valor={estudiante} cambiar={setEstudiante} />
    </div>
    {estudiante && <VistaDetalle key={JSON.stringify([estudiante, trimestre, materia])} estudiante={estudiante} trimestre={trimestre} materia={materia} />}
  </>
}

function VistaDetalle({ estudiante, trimestre, materia }: { estudiante: string; trimestre: string; materia: string }) {
  const entorno = useEntornoDocumento()
  const [carga, actualizar] = useConsulta(useCallback(signal => cargarDetalleNotas({
    p_matricula: estudiante, p_trimestre: trimestre, p_asignatura: materia,
  }, signal), [estudiante, trimestre, materia]))
  if (carga.estado === 'cargando') return <p className="grades-message" role="status">Cargando notas del estudiante…</p>
  if (carga.estado === 'error') return <ErrorDeCarga mensaje={carga.mensaje} reintentar={actualizar} />
  return <>
    {!entorno && <CompartirDetalleNotas vista={carga.datos} seleccion={{ p_matricula: estudiante, p_trimestre: trimestre, p_asignatura: materia }}
      actualizar={actualizar} />}
    <InformeDetalleNotas informe={carga.datos.informe} />
  </>
}

function CompartirDetalleNotas({ vista, seleccion, actualizar }: {
  vista: Awaited<ReturnType<typeof cargarDetalleNotas>>
  seleccion: Parameters<typeof cargarDetalleNotas>[0]
  actualizar: () => void
}) {
  const [enlace, setEnlace] = useState<string | null>(null)
  const [vence, setVence] = useState(vista.vence_en)
  const [ocupado, setOcupado] = useState(false)
  const [estado, setEstado] = useState<{ error: boolean; texto: string } | null>(null)
  const campo = useRef<HTMLInputElement>(null)

  async function cambiar(accion: 'generar' | 'desactivar') {
    setOcupado(true)
    setEstado(null)
    try {
      if (accion === 'generar') {
        const creado = await generarEnlaceNotas(seleccion, vista.version)
        setEnlace(creado.url)
        setVence(creado.vence_en)
      } else {
        await revocarEnlaceNotas(seleccion)
        setEnlace(null)
        setVence(null)
      }
      setEstado({ error: false, texto: accion === 'generar' ? 'Enlace listo para compartir.' : 'Enlace desactivado.' })
    } catch (e) {
      setEstado({ error: true, texto: mensaje(e) })
    } finally {
      setOcupado(false)
    }
  }

  async function copiar() {
    if (!enlace) return
    try {
      await navigator.clipboard.writeText(enlace)
      setEstado({ error: false, texto: 'Enlace copiado.' })
    } catch {
      campo.current?.focus()
      campo.current?.select()
      setEstado({ error: false, texto: 'El enlace está seleccionado para copiarlo manualmente.' })
    }
  }

  return <section className="grades-directory detalle-notas-compartir">
    <header className="grades-directory-header boletines-cabecera">
      <div><h2>Compartir con el representante</h2><p>El enlace muestra una copia de estas notas y vence en siete días.</p></div>
      <button type="button" className="grades-secondary-button" disabled={ocupado} onClick={actualizar}><RefreshCw size={16} /> Actualizar notas</button>
    </header>
    <div className="detalle-notas-acciones">
      <button type="button" className="teachers-primary-button" disabled={ocupado} onClick={() => void cambiar('generar')}>
        <Link2 size={16} /> {vence ? 'Generar nuevo enlace' : 'Generar enlace'}
      </button>
      {vence && <button type="button" className="grades-secondary-button" disabled={ocupado}
        onClick={() => void cambiar('desactivar')}>Desactivar enlace</button>}
    </div>
    {enlace && <div className="detalle-notas-acciones">
      <input ref={campo} aria-label="Enlace para el representante" value={enlace} readOnly onFocus={e => e.currentTarget.select()} />
      <button type="button" className="grades-secondary-button" onClick={() => void copiar()}><Copy size={16} /> Copiar enlace</button>
    </div>}
    {vence && <p className="grades-message">Vigente hasta el {fechaEnlaceNotas(vence)} (hora de Ecuador continental). Un enlace nuevo desactiva el anterior.</p>}
    {estado && <p className="grades-message" role={estado.error ? 'alert' : 'status'}>{estado.texto}</p>}
  </section>
}
