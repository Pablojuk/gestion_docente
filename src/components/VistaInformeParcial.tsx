import { useEffect, useState } from 'react'
import { nombreCurso, type Asignacion, type Institucion, type Periodo, type Trimestre } from '../features/boletines/datos'
import {
  cargarDatosParcial, cargarNominaParcial, generarInformeParcial, guardarTextoParcial, sugerenciaParcial,
  type AlumnoParcial, type DatosParcial, type TextoParcial,
} from '../features/boletines/parcial'
import { cargosCertificado, firmaRectorado } from '../features/documentos/firmas'
import type { Parcial } from '../lib/cuaderno-insumos'
import { ErrorDeCarga, SelectorDocumento } from './FiltrosDocumento'
import { FirmasDocumento, useFirmas, useTutorSugerido } from './FirmasDocumento'
import { useLogos } from './LogosProvider'
import { PanelDocumento, type Carga } from './PanelDocumento'

type Seleccion = { periodo: Periodo; trimestre: Trimestre; grupo: Asignacion; parcial: Parcial; institucion: Institucion }
const mensaje = (causa: unknown) => causa instanceof Error ? causa.message : 'Intenta nuevamente.'

export function VistaInformeParcial(seleccion: Seleccion) {
  const { periodo, grupo } = seleccion
  const [alumnos, setAlumnos] = useState<Carga<AlumnoParcial[]>>({ estado: 'cargando' })
  const [elegido, setElegido] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    const solicitud = new AbortController()
    setAlumnos({ estado: 'cargando' })
    void cargarNominaParcial(periodo.id_periodo, grupo, solicitud.signal).then(datos => {
      if (!solicitud.signal.aborted) setAlumnos({ estado: 'lista', datos })
    }, error => { if (!solicitud.signal.aborted) setAlumnos({ estado: 'error', mensaje: mensaje(error) }) })
    return () => solicitud.abort()
  }, [periodo.id_periodo, grupo, version])

  if (alumnos.estado === 'cargando') return <p className="grades-message" role="status">Cargando nómina del informe…</p>
  if (alumnos.estado === 'error') return <ErrorDeCarga mensaje={alumnos.mensaje} reintentar={() => setVersion(n => n + 1)} />
  const alumno = alumnos.datos.find(a => a.id === elegido) ?? (alumnos.datos.length === 1 ? alumnos.datos[0] : undefined)
  return <>
    <div className="grades-directory boletines-filtros">
      <SelectorDocumento etiqueta="Estudiante" opciones={alumnos.datos.map(a => ({ id: a.id, nombre: a.nombre }))}
        valor={alumno?.id ?? ''} cambiar={setElegido} />
    </div>
    {alumno ? <InformeDelAlumno key={alumno.id} {...seleccion} alumno={alumno} />
      : <p className="grades-message">{alumnos.datos.length
        ? 'Selecciona un estudiante para preparar el informe.' : 'No hay estudiantes con matrícula activa en el grupo.'}</p>}
  </>
}

function InformeDelAlumno({ periodo, trimestre, grupo, alumno, parcial, institucion }: Seleccion & { alumno: AlumnoParcial }) {
  const [datos, setDatos] = useState<Carga<DatosParcial>>({ estado: 'cargando' })
  const [reporte, setReporte] = useState<Carga<Awaited<ReturnType<typeof generarInformeParcial>>>>({ estado: 'cargando' })
  const [borrador, setBorrador] = useState<TextoParcial | null>(null)
  const [version, setVersion] = useState(0)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ error: boolean; texto: string }>()
  const tutor = useTutorSugerido(periodo.id_periodo, grupo)
  const controlFirmas = useFirmas({ tutor, rector: firmaRectorado(institucion.rector) })
  const { logos } = useLogos()
  const firmas = controlFirmas.firmas
  const editable = periodo.estado === 'activo' || periodo.estado === 'planificado'

  useEffect(() => {
    const solicitud = new AbortController()
    setDatos({ estado: 'cargando' })
    void cargarDatosParcial({ periodo, trimestre, grupo, alumno, parcial }, solicitud.signal).then(registros => {
      if (!solicitud.signal.aborted) {
        setDatos({ estado: 'lista', datos: registros })
        setBorrador(registros.texto)
      }
    }, error => { if (!solicitud.signal.aborted) setDatos({ estado: 'error', mensaje: mensaje(error) }) })
    return () => solicitud.abort()
  }, [periodo, trimestre, grupo, alumno, parcial, version])

  useEffect(() => {
    if (datos.estado !== 'lista') return
    let vigente = true
    setReporte({ estado: 'cargando' })
    void generarInformeParcial({ periodo, trimestre, grupo, alumno, parcial }, institucion, datos.datos, firmas, logos)
      .then(doc => { if (vigente) setReporte({ estado: 'lista', datos: doc }) },
        error => { if (vigente) setReporte({ estado: 'error', mensaje: mensaje(error) }) })
    return () => { vigente = false }
  }, [periodo, trimestre, grupo, alumno, parcial, institucion, datos, firmas, logos])

  const textoGuardado = datos.estado === 'lista' ? datos.datos.texto : null
  const cambios = borrador && textoGuardado && (borrador.observaciones !== textoGuardado.observaciones
    || borrador.recomendaciones !== textoGuardado.recomendaciones)

  async function guardar() {
    if (!editable || guardando || !borrador || !cambios) return
    setGuardando(true)
    setAviso(undefined)
    try {
      const nuevo = await guardarTextoParcial({ periodo, trimestre, grupo, alumno, parcial }, borrador)
      setDatos(anterior => anterior.estado === 'lista' ? { estado: 'lista', datos: { ...anterior.datos, texto: nuevo } } : anterior)
      setBorrador(nuevo)
      setAviso({ error: false, texto: 'Texto guardado para este estudiante y parcial.' })
    } catch (error) {
      setAviso({ error: true, texto: mensaje(error) })
    } finally {
      setGuardando(false)
    }
  }

  const sugerencia = datos.estado === 'lista' && sugerenciaParcial(datos.datos, grupo.curso_id, parcial)
  return <>
    <FirmasDocumento cargos={cargosCertificado} control={controlFirmas} />
    {editable && borrador && textoGuardado && <div className="grades-directory boletines-filtros">
      <label><span>Observaciones académicas</span><textarea className="grades-filter" rows={3} maxLength={1500}
        value={borrador.observaciones} disabled={guardando}
        onChange={e => setBorrador({ ...borrador, observaciones: e.target.value })} /></label>
      <label><span>Recomendaciones de aprendizaje</span><textarea className="grades-filter" rows={3} maxLength={1500}
        value={borrador.recomendaciones} disabled={guardando}
        onChange={e => setBorrador({ ...borrador, recomendaciones: e.target.value })} /></label>
      <div className="boletines-acciones">
        {sugerencia && <button type="button" className="grades-secondary-button"
          disabled={guardando || Boolean(borrador.recomendaciones.trim())}
          onClick={() => setBorrador({ ...borrador, recomendaciones: sugerencia })}>Usar sugerencia académica</button>}
        <button type="button" className="grades-secondary-button" disabled={guardando || !cambios}
          onClick={() => setBorrador(textoGuardado)}>Descartar edición</button>
        <button type="button" className="teachers-primary-button" disabled={guardando || !cambios}
          onClick={() => void guardar()}>Guardar observaciones y recomendaciones</button>
      </div>
      {aviso && <p className="grades-message" role={aviso.error ? 'alert' : 'status'}>{aviso.texto}</p>}
    </div>}
    <PanelDocumento titulo="Informe individual de aprendizaje"
      detalle={`${nombreCurso(grupo)} · ${grupo.paralelo.nombre} · ${trimestre.nombre} · Parcial ${parcial}`}
      carga={datos.estado === 'lista' ? reporte : datos}
      estado={cambios ? 'Guarda o descarta la edición para emitir el informe.' : 'Vista previa con los registros del parcial seleccionado.'}
      soloConsulta={Boolean(cambios) || guardando}
      actualizar={cambios || guardando ? undefined : () => { setAviso(undefined); setVersion(v => v + 1) }} />
  </>
}
