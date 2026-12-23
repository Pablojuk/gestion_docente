import { compararCursos } from '../lib/orden-cursos'
import { useEffect, useState, type FormEvent } from 'react'
import { BookOpenCheck, Plus, RotateCw } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { TutoresCurso } from './TutoresCurso'
import './distributivo.css'

import { etiquetaPeriodo } from '../lib/periodo-lectivo'

type Periodo = { id_periodo: string; anio_inicio: number; anio_fin: number; estado: string; modelo_evaluacion?: string | null }
type Curso = { id_curso: string; nombre: string; activo: boolean }
type Paralelo = { id_paralelo: string; nombre: string; activo: boolean }
type Asignatura = { id_asignatura: string; nombre: string; activo: boolean }
type Docente = { id_docente: string; nombres: string; apellidos: string; activo: boolean }
type Malla = { curso_id: string; asignatura_id: string }
type Asignacion = {
  id_asignacion: string
  docente_id: string
  curso_id: string
  paralelo_id: string
  asignatura_id: string
  activo: boolean
  horas_semanales: number | null
}
type Solicitud = {
  id_solicitud: string
  docente_id: string
  curso_id: string
  paralelo_id: string
  asignatura_id: string
  estado: 'pendiente' | 'aprobada' | 'rechazada'
  motivo: string
  aplicacion_automatica: boolean
}
export type Catalogos = {
  periodos: Periodo[]
  cursos: Curso[]
  paralelos: Paralelo[]
  asignaturas: Asignatura[]
  docentes: Docente[]
  malla: Malla[]
}
type Aviso = { tipo: 'error' | 'ok'; mensaje: string }
const emptyCatalogos: Catalogos = { periodos: [], cursos: [], paralelos: [], asignaturas: [], docentes: [], malla: [] }
const estadosSolicitud = { pendiente: 'Pendiente', aprobada: 'Aprobada', rechazada: 'Rechazada' }

export function DistributivoPage({ canManage }: { canManage: boolean }) {
  const [catalogos, setCatalogos] = useState<Catalogos>(emptyCatalogos)
  const [periodoId, setPeriodoId] = useState('')
  const [docenteId, setDocenteId] = useState('')
  const [cursoId, setCursoId] = useState('')
  const [paraleloId, setParaleloId] = useState('')
  const [materias, setMaterias] = useState<string[]>([])
  const [mostrarTodas, setMostrarTodas] = useState(false)
  const [asignaciones, setAsignaciones] = useState<Asignacion[]>([])
  const [tutorias, setTutorias] = useState<{ curso_id: string; paralelo_id: string; docente_id: string }[]>([])
  const [solicitudes, setSolicitudes] = useState<Solicitud[]>([])
  const [docenteFiltro, setDocenteFiltro] = useState('')
  const [catalogoVersion, setCatalogoVersion] = useState(0)
  const [registrosVersion, setRegistrosVersion] = useState(0)
  const [cargandoCatalogos, setCargandoCatalogos] = useState(true)
  const [cargandoRegistros, setCargandoRegistros] = useState(false)
  const [errorCatalogos, setErrorCatalogos] = useState(false)
  const [errorRegistros, setErrorRegistros] = useState(false)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<Aviso | null>(null)
  const [anioInicio, setAnioInicio] = useState('')
  const [anioFin, setAnioFin] = useState('')

  useEffect(() => {
    const client = supabase
    if (!client) return
    let vigentes = true
    const cargar = async () => {
      setCargandoCatalogos(true)
      setErrorCatalogos(false)
      const [periodos, cursos, paralelos, asignaturas, docentes, malla] = await Promise.all([
        client.from('periodos_lectivos').select('id_periodo,anio_inicio,anio_fin,estado,modelo_evaluacion').order('anio_inicio', { ascending: false }),
        client.from('cursos').select('id_curso,nombre,activo'),
        client.from('paralelos').select('id_paralelo,nombre,activo').order('nombre'),
        client.from('asignaturas').select('id_asignatura,nombre,activo').order('nombre'),
        client.from('docentes').select('id_docente,nombres,apellidos,activo').order('apellidos').order('nombres'),
        client.from('asignaturas_por_curso').select('curso_id,asignatura_id'),
      ])
      if (!vigentes) return
      if ([periodos, cursos, paralelos, asignaturas, docentes, malla].some(resultado => resultado.error)) {
        setErrorCatalogos(true)
      } else {
        const lista = periodos.data ?? []
        setCatalogos({
          periodos: lista, cursos: (cursos.data ?? []).sort((a, b) => compararCursos(a.id_curso, b.id_curso)), paralelos: paralelos.data ?? [],
          asignaturas: asignaturas.data ?? [], docentes: docentes.data ?? [], malla: malla.data ?? [],
        })
        setPeriodoId(actual => lista.some(p => p.id_periodo === actual) ? actual : (
          lista.find(p => p.estado === 'activo')?.id_periodo ?? lista[0]?.id_periodo ?? ''
        ))
      }
      setCargandoCatalogos(false)
    }
    void cargar()
    return () => { vigentes = false }
  }, [catalogoVersion])

  useEffect(() => {
    const client = supabase
    if (!client || !periodoId) return
    let vigente = true
    const cargar = async () => {
      setCargandoRegistros(true)
      setErrorRegistros(false)
      const [asignacionesResult, solicitudesResult, tutoriasResult] = await Promise.all([
        client.from('asignaciones_docente')
          .select('id_asignacion,docente_id,curso_id,paralelo_id,asignatura_id,activo,horas_semanales')
          .eq('periodo_id', periodoId).order('curso_id').order('paralelo_id').order('asignatura_id'),
        canManage ? client.from('solicitudes_distributivo')
          .select('id_solicitud,docente_id,curso_id,paralelo_id,asignatura_id,estado,motivo,aplicacion_automatica')
          .eq('periodo_id', periodoId).order('solicitada_en', { ascending: false }) : Promise.resolve({ data: [], error: null }),
        client.from('tutores_curso').select('curso_id,paralelo_id,docente_id').eq('periodo_id', periodoId),
      ])
      if (!vigente) return
      setAsignaciones(asignacionesResult.data ?? [])
      setSolicitudes(solicitudesResult.data ?? [])
      setTutorias(tutoriasResult.data ?? [])
      setErrorRegistros(Boolean(asignacionesResult.error || solicitudesResult.error || tutoriasResult.error))
      setCargandoRegistros(false)
    }
    void cargar()
    return () => { vigente = false }
  }, [periodoId, registrosVersion, canManage])

  const { periodos, cursos, paralelos, asignaturas, docentes, malla } = catalogos
  const periodo = periodos.find(p => p.id_periodo === periodoId)
  const permiteEdicion = Boolean(periodo && periodo.estado !== 'cerrado')
  const materiasSugeridas = new Set(malla.filter(item => item.curso_id === cursoId).map(item => item.asignatura_id))
  const materiasDisponibles = asignaturas.filter(item =>
    item.activo && (mostrarTodas || !materiasSugeridas.size || materiasSugeridas.has(item.id_asignatura)),
  )
  const filas = asignaciones.filter(item => (canManage || item.activo) && (!docenteFiltro || item.docente_id === docenteFiltro))
    .sort((a, b) => compararCursos(a.curso_id, b.curso_id))
  const cursoNombre = (id: string) => cursos.find(c => c.id_curso === id)?.nombre ?? id
  const paraleloNombre = (id: string) => paralelos.find(p => p.id_paralelo === id)?.nombre ?? id
  const materiaNombre = (id: string) => asignaturas.find(a => a.id_asignatura === id)?.nombre ?? id
  const docenteNombre = (id: string) => {
    const docente = docentes.find(d => d.id_docente === id)
    return docente ? docente.apellidos + ', ' + docente.nombres : 'Docente'
  }

  function elegirCurso(value: string) {
    setCursoId(value)
    setMostrarTodas(false)
    setMaterias([])
  }

  function alternarMateria(id: string, selected: boolean) {
    setMaterias(actual => selected ? [...actual, id] : actual.filter(item => item !== id))
  }

  function informar(mensaje: string, error = false) {
    setAviso({ tipo: error ? 'error' : 'ok', mensaje })
  }

  async function mutar(operacion: () => Promise<void>) {
    if (guardando) return
    setGuardando(true)
    setAviso(null)
    try {
      await operacion()
    } catch {
      informar('No se pudo completar la operación. Vuelve a intentarlo.', true)
    } finally {
      setGuardando(false)
    }
  }

  async function registrarPeriodo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !canManage) return
    const cliente = supabase
    const inicio = Number(anioInicio)
    const fin = Number(anioFin)
    if (!Number.isInteger(inicio) || !Number.isInteger(fin) || inicio < 2000 || fin > 2200 || fin < inicio) {
      informar('Ingresa años válidos. El año final debe ser igual o posterior al inicial.', true)
      return
    }
    if (periodos.some(item => item.anio_inicio === inicio && item.anio_fin === fin)) {
      informar('Este período ya existe. Selecciónalo en la lista.', true)
      return
    }

    await mutar(async () => {
      const id = 'PER-' + inicio + '-' + fin
      const { error } = await cliente.from('periodos_lectivos')
        .insert({ id_periodo: id, anio_inicio: inicio, anio_fin: fin, estado: 'planificado' })
      if (error) {
        informar('No se pudo crear el período. Actualiza la lista y verifica si ya existe.', true)
        return
      }
      setPeriodoId(id)
      setAnioInicio('')
      setAnioFin('')
      setCatalogoVersion(version => version + 1)
      informar('Período creado. Ya puedes preparar su distributivo.')
    })
  }

  async function activarPeriodo() {
    if (!supabase || !canManage || periodo?.estado !== 'planificado') return
    const cliente = supabase
    await mutar(async () => {
      const { error } = await cliente.from('periodos_lectivos').update({ estado: 'activo' })
        .eq('id_periodo', periodoId).eq('estado', 'planificado').select('id_periodo').single()
      if (error) {
        informar('No se pudo activar el período.', true)
        return
      }
      setCatalogoVersion(version => version + 1)
      informar('Período activado.')
    })
  }

  async function guardarAsignacion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || !canManage || !permiteEdicion || !cursoId || !paraleloId || !materias.length) return
    const cliente = supabase
    await mutar(async () => {
      if (!docenteId) return
      const seleccion = materias.map(asignatura_id => ({
        docente_id: docenteId, curso_id: cursoId, paralelo_id: paraleloId,
        asignatura_id, periodo_id: periodoId, activo: true,
      }))
      const { error } = await cliente.from('asignaciones_docente').upsert(seleccion, {
        onConflict: 'docente_id,asignatura_id,curso_id,paralelo_id,periodo_id',
      })
      if (error) {
        informar('No se pudo guardar el distributivo. Verifica los datos seleccionados.', true)
        return
      }
      informar(seleccion.length === 1 ? 'Asignación guardada.' : 'Asignaciones guardadas.')
      setMaterias([])
      setRegistrosVersion(version => version + 1)
    })
  }

  async function cambiarCarga(event: FormEvent<HTMLFormElement>, fila: Asignacion) {
    event.preventDefault()
    const cliente = supabase
    if (!cliente || !canManage || !permiteEdicion) return
    const horas = String(new FormData(event.currentTarget).get('horas') ?? '')
    await mutar(async () => {
      const { error } = await cliente.from('asignaciones_docente').update({ horas_semanales: horas ? Number(horas) : null })
        .eq('id_asignacion', fila.id_asignacion).select('id_asignacion').single()
      if (error) { informar('No se pudo actualizar la carga horaria.', true); return }
      informar('Carga horaria actualizada.')
      setRegistrosVersion(version => version + 1)
    })
  }

  async function cambiarEstado(asignacion: Asignacion) {
    if (!supabase || !canManage || !permiteEdicion) return
    const cliente = supabase
    await mutar(async () => {
      const { error } = await cliente.from('asignaciones_docente')
        .update({ activo: !asignacion.activo }).eq('id_asignacion', asignacion.id_asignacion)
        .select('id_asignacion').single()
      if (error) {
        informar(error.code === '23514' ? error.message : 'No se pudo cambiar el estado de la asignación.', true)
        return
      }
      informar(asignacion.activo ? 'Asignación desactivada.' : 'Asignación reactivada.')
      setRegistrosVersion(version => version + 1)
    })
  }

  async function eliminarAsignacion(fila: Asignacion) {
    if (!supabase || !canManage || !permiteEdicion || fila.activo) return
    const nombre = `${materiaNombre(fila.asignatura_id)} · ${cursoNombre(fila.curso_id)} ${paraleloNombre(fila.paralelo_id)} · ${docenteNombre(fila.docente_id)}`
    if (!window.confirm(`¿Eliminar esta asignación inactiva?\n${nombre}`)) return
    const cliente = supabase
    await mutar(async () => {
      const { error } = await cliente.rpc('eliminar_asignacion_inactiva', { p_asignacion: fila.id_asignacion })
      if (error) {
        informar(error.code === 'P0001' ? error.message : 'No se pudo eliminar la asignación.', true)
        return
      }
      informar('Asignación eliminada.')
      setRegistrosVersion(version => version + 1)
    })
  }

  async function resolver(id: string, aprobar: boolean) {
    if (!supabase || !canManage) return
    const cliente = supabase
    await mutar(async () => {
      const { error } = await cliente.rpc('resolver_solicitud_distributivo', { p_solicitud: id, p_aprobar: aprobar })
      if (error) {
        informar(error.code === 'P0001' ? error.message : 'No se pudo resolver la solicitud.', true)
        return
      }
      informar(aprobar ? 'Solicitud aprobada. La asignatura se agregó al distributivo.' : 'Solicitud rechazada.')
      setRegistrosVersion(version => version + 1)
    })
  }

  function actualizar() {
    setCatalogoVersion(version => version + 1)
    setRegistrosVersion(version => version + 1)
  }

  return (
    <section className="distributivo-page">
      <header className="page-heading">
        <div>
          <h1>{canManage ? 'Distributivo docente' : 'Mis asignaciones'}</h1>
          <p>{canManage ? 'Asigna materias y tutores por período lectivo.' : 'Consulta tus materias y designaciones de tutoría.'}</p>
        </div>
        <button type="button" className="teachers-secondary-button" disabled={guardando || cargandoCatalogos || cargandoRegistros} onClick={actualizar}>
          <RotateCw size={15} /> Actualizar
        </button>
      </header>

      {aviso && <p role={aviso.tipo === 'error' ? 'alert' : 'status'} className={'distributivo-aviso ' + aviso.tipo}>{aviso.mensaje}</p>}
      {cargandoCatalogos && <p role="status">Cargando catálogos…</p>}
      {errorCatalogos && <p role="alert">No se pudieron cargar los catálogos del distributivo.</p>}

      {!cargandoCatalogos && !errorCatalogos && (
        <>
          <div className="distributivo-panel">
            <h2>Período lectivo</h2>
            {periodos.length ? (
              <div className="distributivo-toolbar">
                <label>
                  <span>Seleccionar período</span>
                  <select value={periodoId} disabled={guardando} onChange={event => {
                    setCargandoRegistros(true)
                    setAsignaciones([])
                    setSolicitudes([])
                    setPeriodoId(event.target.value)
                  }}>
                    {periodos.map(p => <option key={p.id_periodo} value={p.id_periodo}>{etiquetaPeriodo(p)}</option>)}
                  </select>
                </label>
                {canManage && periodo?.estado === 'planificado' && (
                  <button type="button" className="teachers-secondary-button" disabled={guardando} onClick={() => void activarPeriodo()}>
                    Activar período
                  </button>
                )}
              </div>
            ) : <p>Rectorado debe crear el período lectivo para habilitar las asignaciones.</p>}
            {canManage && (
              <details className="distributivo-periodo">
                <summary>Crear período</summary>
                <form className="distributivo-toolbar" onSubmit={registrarPeriodo}>
                  <label><span>Año de inicio</span><input type="number" min="2000" max="2200" step="1" required value={anioInicio} onChange={event => setAnioInicio(event.target.value)} /></label>
                  <label><span>Año de finalización</span><input type="number" min="2000" max="2200" step="1" required value={anioFin} onChange={event => setAnioFin(event.target.value)} /></label>
                  <button type="submit" className="teachers-primary-button" disabled={guardando}><Plus size={15} /> Crear</button>
                </form>
              </details>
            )}
          </div>

          {permiteEdicion && canManage && (
            <form className="distributivo-panel" onSubmit={guardarAsignacion}>
              <h2><BookOpenCheck size={19} /> Asignar materias</h2>
              <fieldset disabled={guardando} className="distributivo-fields">
                {canManage && <label><span>Docente</span><select required value={docenteId} onChange={event => setDocenteId(event.target.value)}>
                  <option value="">Selecciona un docente</option>
                  {docentes.filter(d => d.activo).map(d => <option key={d.id_docente} value={d.id_docente}>{docenteNombre(d.id_docente)}</option>)}
                </select></label>}
                <label><span>Curso</span><select required value={cursoId} onChange={event => elegirCurso(event.target.value)}>
                  <option value="">Selecciona un curso</option>
                  {cursos.filter(c => c.activo).map(c => <option key={c.id_curso} value={c.id_curso}>{c.nombre}</option>)}
                </select></label>
                <label><span>Paralelo</span><select required value={paraleloId} onChange={event => setParaleloId(event.target.value)}>
                  <option value="">Selecciona un paralelo</option>
                  {paralelos.filter(p => p.activo).map(p => <option key={p.id_paralelo} value={p.id_paralelo}>{p.nombre}</option>)}
                </select></label>
              </fieldset>
              {cursoId && (
                <fieldset disabled={guardando} className="distributivo-materias">
                  <legend>Materias</legend>
                  {materiasSugeridas.size > 0 && <label className="distributivo-check">
                    <input type="checkbox" checked={mostrarTodas} onChange={event => {
                      setMostrarTodas(event.target.checked)
                      if (!event.target.checked) setMaterias(actual => actual.filter(id => materiasSugeridas.has(id)))
                    }} /> Mostrar todo el catálogo
                  </label>}
                    <div className="distributivo-materias-grid">
                      {materiasDisponibles.map(materia => <label key={materia.id_asignatura} className="distributivo-check">
                        <input type="checkbox" checked={materias.includes(materia.id_asignatura)}
                          onChange={event => alternarMateria(materia.id_asignatura, event.target.checked)} />
                        {materia.nombre}
                      </label>)}
                    </div>
                </fieldset>
              )}
              <button type="submit" className="teachers-primary-button" disabled={guardando || !materias.length}>
                Guardar asignaciones
              </button>
            </form>
          )}

          {canManage && periodo && <TutoresCurso key={periodoId} periodoId={periodoId}
            permiteEdicion={permiteEdicion} cursos={cursos} paralelos={paralelos} docentes={docentes} />}

          {periodo && (
            <>
              {cargandoRegistros && <p role="status">Cargando asignaciones…</p>}
              {errorRegistros && <p role="alert">No se pudieron cargar los registros del período.</p>}
              {!cargandoRegistros && !errorRegistros && (
                <>
                  <div className="distributivo-panel">
                    <h2>Asignaciones del período</h2>
                    {canManage && asignaciones.length > 0 && <label className="distributivo-filtro">
                      <span>Filtrar por docente</span><select value={docenteFiltro} onChange={event => setDocenteFiltro(event.target.value)}>
                        <option value="">Todos los docentes</option>
                        {docentes.map(d => <option key={d.id_docente} value={d.id_docente}>{docenteNombre(d.id_docente)}</option>)}
                      </select>
                    </label>}
                    {filas.length > 0 ? (
                      <div className="distributivo-tabla">
                        <table className={canManage ? 'distributivo-tabla-gestion' : undefined}>
                          <thead><tr>{canManage && <th>Docente</th>}<th>Grupo</th><th>Asignatura</th><th>Horas semanales</th>{canManage ? <th>Estado</th> : <th>Tutoría</th>}</tr></thead>
                          <tbody>{filas.map(fila => <tr key={fila.id_asignacion}>
                            {canManage && <td>{docenteNombre(fila.docente_id)}</td>}
                            <td>{cursoNombre(fila.curso_id)} · {paraleloNombre(fila.paralelo_id)}</td>
                            <td>{materiaNombre(fila.asignatura_id)}</td>
                            <td>{canManage && permiteEdicion ? <form onSubmit={event => void cambiarCarga(event, fila)}>
                              <input name="horas" type="number" min={1} max={40} defaultValue={fila.horas_semanales ?? ''}
                                aria-label={'Horas semanales de ' + materiaNombre(fila.asignatura_id) + ' · ' + docenteNombre(fila.docente_id)} />
                              <button type="submit" className="teachers-secondary-button" disabled={guardando}>Guardar</button>
                            </form> : fila.horas_semanales ?? '—'}</td>
                            {!canManage && <td>{tutorias.some(t => t.docente_id === fila.docente_id && t.curso_id === fila.curso_id
                              && t.paralelo_id === fila.paralelo_id) ? 'Tutor' : '—'}</td>}
                            {canManage && <td><div className="distributivo-estado">
                              <span>{fila.activo ? 'Activa' : 'Inactiva'}</span>
                              {permiteEdicion && <button type="button" className="teachers-secondary-button" disabled={guardando}
                                aria-label={(fila.activo ? 'Desactivar ' : 'Reactivar ') + materiaNombre(fila.asignatura_id) + ' · ' + docenteNombre(fila.docente_id)}
                                onClick={() => void cambiarEstado(fila)}>{fila.activo ? 'Desactivar' : 'Reactivar'}</button>}
                              {permiteEdicion && !fila.activo && <button type="button" className="teachers-secondary-button"
                                disabled={guardando} aria-label={'Eliminar ' + materiaNombre(fila.asignatura_id) + ' · ' + docenteNombre(fila.docente_id)}
                                onClick={() => void eliminarAsignacion(fila)}>Eliminar</button>}
                            </div></td>}
                          </tr>)}</tbody>
                        </table>
                      </div>
                    ) : <p>Sin asignaciones para esta selección.</p>}
                  </div>
                  {canManage && <div className="distributivo-panel">
                    <h2>Solicitudes de corrección</h2>
                    {solicitudes.length ? (
                      <ul className="distributivo-solicitudes">
                        {solicitudes.map(solicitud => <li key={solicitud.id_solicitud}>
                          <div>
                            <strong>{materiaNombre(solicitud.asignatura_id)} · {cursoNombre(solicitud.curso_id)} {paraleloNombre(solicitud.paralelo_id)}</strong>
                            <p>{canManage && docenteNombre(solicitud.docente_id) + ' · '}{estadosSolicitud[solicitud.estado]}{solicitud.aplicacion_automatica && ' · Aplicación automática'}</p>
                            <p>{solicitud.motivo}</p>
                          </div>
                          {canManage && solicitud.estado === 'pendiente' && (
                            <div className="distributivo-acciones">
                              <button type="button" className="teachers-primary-button" disabled={guardando || !permiteEdicion} onClick={() => void resolver(solicitud.id_solicitud, true)}>Aprobar</button>
                              <button type="button" className="teachers-secondary-button" disabled={guardando} onClick={() => void resolver(solicitud.id_solicitud, false)}>Rechazar</button>
                            </div>
                          )}
                        </li>)}
                      </ul>
                    ) : <p>Sin solicitudes en este período.</p>}
                  </div>}
                </>
              )}
            </>
          )}
        </>
      )}
    </section>
  )
}
