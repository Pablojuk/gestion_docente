import { compararCursos } from '../lib/orden-cursos'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { UserRoundCheck } from 'lucide-react'
import { supabase } from '../lib/supabase'
import type { Catalogos } from './DistributivoPage'

type Tutor = { curso_id: string; paralelo_id: string; docente_id: string }
type Carga = { estado: 'cargando' | 'error' } | { estado: 'lista'; filas: Tutor[] }
type Props = Pick<Catalogos, 'cursos' | 'paralelos' | 'docentes'> & {
  periodoId: string
  permiteEdicion: boolean
}
const columnas = 'curso_id,paralelo_id,docente_id'

export function TutoresCurso({ periodoId, permiteEdicion, cursos, paralelos, docentes }: Props) {
  const [carga, setCarga] = useState<Carga>({ estado: 'cargando' })
  const [version, setVersion] = useState(0)
  const [curso, setCurso] = useState('')
  const [paralelo, setParalelo] = useState('')
  const [elegido, setElegido] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)
  const [aviso, setAviso] = useState<{ mensaje: string; error: boolean } | null>(null)
  const campoCurso = useRef<HTMLSelectElement>(null)

  useEffect(() => {
    const cliente = supabase
    if (!cliente) return
    const solicitud = new AbortController()
    const cargar = async () => {
      try {
        const { data, error } = await cliente.from('tutores_curso').select(columnas)
          .eq('periodo_id', periodoId).abortSignal(solicitud.signal)
        if (!solicitud.signal.aborted) setCarga(error ? { estado: 'error' } : { estado: 'lista', filas: data ?? [] })
      } catch {
        if (!solicitud.signal.aborted) setCarga({ estado: 'error' })
      }
    }
    void cargar()
    return () => solicitud.abort()
  }, [periodoId, version])

  const filas = carga.estado === 'lista' ? carga.filas : []
  const esGrupo = (t: Tutor) => t.curso_id === curso && t.paralelo_id === paralelo
  const actual = filas.find(esGrupo)
  const docente = elegido ?? actual?.docente_id ?? ''
  const cursoNombre = (id: string) => cursos.find(c => c.id_curso === id)?.nombre ?? id
  const paraleloNombre = (id: string) => paralelos.find(p => p.id_paralelo === id)?.nombre ?? id
  const docenteNombre = (d: Props['docentes'][number]) => d.apellidos + ', ' + d.nombres
  const docentesPorId = new Map(docentes.map(d => [d.id_docente, d]))
  const anterior = actual ? docentesPorId.get(actual.docente_id) : undefined
  const cursosActivos = cursos.filter(c => c.activo)
  const paralelosActivos = paralelos.filter(p => p.activo)
  const docentesActivos = docentes.filter(d => d.activo)
  const guardable = curso && paralelo && docentesPorId.get(docente)?.activo && docente !== actual?.docente_id

  function seleccionar(cursoId: string, paraleloId: string) {
    setCurso(cursoId)
    setParalelo(paraleloId)
    setElegido(null)
    setAviso(null)
  }

  async function guardar(quitar: boolean) {
    const cliente = supabase
    if (!cliente || !permiteEdicion || guardando || carga.estado !== 'lista' || (quitar ? !actual : !guardable)) return
    setGuardando(true)
    setAviso(null)
    try {
      const grupo = { periodo_id: periodoId, curso_id: curso, paralelo_id: paralelo }
      const solicitud = quitar ? cliente.from('tutores_curso').delete().match(grupo)
        : cliente.from('tutores_curso').upsert({ ...grupo, docente_id: docente }, { onConflict: 'periodo_id,curso_id,paralelo_id' })
      const { data, error } = await solicitud.select(columnas).single()
      if (error) throw error
      const nuevas = filas.filter(t => !esGrupo(t))
      if (!quitar) nuevas.push(data)
      setCarga({ estado: 'lista', filas: nuevas })
      setElegido(null)
      setAviso({ mensaje: quitar ? 'Tutor retirado del grupo.' : 'Tutor guardado.', error: false })
    } catch {
      setAviso({ mensaje: 'No se pudo actualizar la tutoría. Verifica que el período permita cambios o actualiza la página.', error: true })
    } finally {
      setGuardando(false)
    }
  }

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    void guardar(false)
  }

  return <section className="distributivo-panel distributivo-tutores" aria-labelledby="distributivo-tutores-titulo">
    <h2 id="distributivo-tutores-titulo"><UserRoundCheck size={19} /> Tutor de curso</h2>
    {carga.estado === 'cargando' ? <p role="status">Cargando tutores…</p>
      : carga.estado === 'error' ? <div className="distributivo-acciones">
          <p role="alert">No se pudieron cargar los tutores del período.</p>
          <button type="button" className="teachers-secondary-button" onClick={() => {
            setCarga({ estado: 'cargando' })
            setVersion(v => v + 1)
          }}>Reintentar</button>
        </div> : <>
          {permiteEdicion && <form onSubmit={enviar}>
            <fieldset disabled={guardando} className="distributivo-fields">
              <label><span>Curso</span><select ref={campoCurso} aria-label="Curso" required value={curso} onChange={e => seleccionar(e.target.value, paralelo)}>
                <option value="">Selecciona un curso</option>
                {cursosActivos.map(c => <option key={c.id_curso} value={c.id_curso}>{c.nombre}</option>)}
              </select></label>
              <label><span>Paralelo</span><select aria-label="Paralelo" required value={paralelo} onChange={e => seleccionar(curso, e.target.value)}>
                <option value="">Selecciona un paralelo</option>
                {paralelosActivos.map(p => <option key={p.id_paralelo} value={p.id_paralelo}>{p.nombre}</option>)}
              </select></label>
              <label><span>Docente tutor</span><select aria-label="Docente tutor" required disabled={!curso || !paralelo} value={docente} onChange={e => setElegido(e.target.value)}>
                <option value="">Selecciona un docente</option>
                {actual && !anterior?.activo &&
                  <option value={actual.docente_id} disabled>{anterior ? docenteNombre(anterior) + ' (inactivo)' : 'Tutor anterior'}</option>}
                {docentesActivos.map(d => <option key={d.id_docente} value={d.id_docente}>{docenteNombre(d)}</option>)}
              </select></label>
            </fieldset>
            <div className="distributivo-acciones">
              <button type="submit" className="teachers-primary-button" disabled={guardando || !guardable}>Guardar tutor</button>
              {actual && <button type="button" className="teachers-secondary-button" disabled={guardando}
                onClick={() => void guardar(true)}>Quitar tutor</button>}
            </div>
          </form>}
          {aviso && <p role={aviso.error ? 'alert' : 'status'} className={'distributivo-aviso' + (aviso.error ? ' error' : '')}>{aviso.mensaje}</p>}
          {filas.length ? <div className="distributivo-tabla">
            <table aria-label="Tutores del período">
              <thead><tr><th scope="col">Curso y paralelo</th><th scope="col">Tutor</th>{permiteEdicion && <th scope="col">Acciones</th>}</tr></thead>
              <tbody>{[...filas].sort((a, b) => compararCursos(a.curso_id, b.curso_id)
                || paraleloNombre(a.paralelo_id).localeCompare(paraleloNombre(b.paralelo_id), 'es')).map(t => {
                const grupo = cursoNombre(t.curso_id) + ' · ' + paraleloNombre(t.paralelo_id)
                const persona = docentesPorId.get(t.docente_id)
                const puedeEditar = cursosActivos.some(c => c.id_curso === t.curso_id) && paralelosActivos.some(p => p.id_paralelo === t.paralelo_id)
                return <tr key={JSON.stringify([t.curso_id, t.paralelo_id])}>
                  <td>{grupo}</td>
                  <td>{persona ? docenteNombre(persona) + (persona.activo ? '' : ' (inactivo)') : 'Tutor registrado'}</td>
                  {permiteEdicion && <td>{puedeEditar && <button type="button" className="teachers-secondary-button"
                    aria-label={'Editar tutor de ' + grupo} disabled={guardando}
                    onClick={() => {
                      seleccionar(t.curso_id, t.paralelo_id)
                      campoCurso.current?.focus()
                    }}>Editar</button>}</td>}
                </tr>
              })}</tbody>
            </table>
          </div> : <p>Este período todavía no tiene tutores asignados.</p>}
        </>}
  </section>
}
