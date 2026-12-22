import { conMotivo, solicitarMotivo } from '../lib/rectificaciones'
import { useEffect, useState } from 'react'
import { ChevronDown, Save } from 'lucide-react'
import { supabase } from '../lib/supabase'

export type EstudianteDelCuaderno = {
  id_estudiante: string
  codigo: string
  apellidos: string
  nombres: string
  matriculas: { id_matricula: string }[]
}

type Valoracion = 'A+' | 'A-' | 'B+' | 'B-' | 'C+' | 'C-' | 'D+' | 'D-' | 'E+' | 'E-'
type Registro = { matricula_id: string; valoracion: Valoracion | null; revision: number }

const escala: { nombre: string; valores: Valoracion[] }[] = [
  { nombre: 'Aprendizaje alcanzado', valores: ['A+', 'A-', 'B+', 'B-'] },
  { nombre: 'Aprendizaje en proceso', valores: ['C+', 'C-'] },
  { nombre: 'Aprendizaje iniciado', valores: ['D+', 'D-', 'E+', 'E-'] },
]

const significado = new Map(escala.flatMap(grupo => grupo.valores.map(valor => [valor, grupo.nombre])))

export function RegistroCualitativo({ cuadernoId, trimestreId, estudiantes, editable, desde, onDraftChange, auditoriaAdministrativa = false }: {
  auditoriaAdministrativa?: boolean
  cuadernoId: string
  trimestreId: string
  estudiantes: EstudianteDelCuaderno[]
  desde: number
  editable: boolean
  onDraftChange: (dirty: boolean) => void
}) {
  const [registros, setRegistros] = useState<Registro[]>([])
  const [borrador, setBorrador] = useState<Record<string, Valoracion | null>>({})
  const [estado, setEstado] = useState<'cargando' | 'listo' | 'error'>('cargando')
  const [guardando, setGuardando] = useState(false)
  const [version, setVersion] = useState(0)
  const [aviso, setAviso] = useState<{ tipo: 'error' | 'ok'; mensaje: string } | null>(null)
  const dirty = Object.keys(borrador).length > 0

  useEffect(() => {
    onDraftChange(dirty)
    return () => { onDraftChange(false) }
  }, [dirty, onDraftChange])

  useEffect(() => {
    const client = supabase
    if (!client) { setEstado('error'); return }
    const ids = estudiantes.flatMap(e => e.matriculas.map(m => m.id_matricula))
    if (ids.length === 0) { setEstado('listo'); setRegistros([]); return }
    let vigente = true
    setEstado('cargando')
    void client.from('calificaciones_cualitativas').select('matricula_id,valoracion,revision')
      .eq('cuaderno_id', cuadernoId).eq('trimestre_id', trimestreId).in('matricula_id', ids)
      .overrideTypes<Registro[], { merge: false }>()
      .then(({ data, error }) => {
        if (!vigente) return
        if (error) { setEstado('error'); return }
        setRegistros(data ?? [])
        setEstado('listo')
      }, () => { if (vigente) setEstado('error') })
    return () => { vigente = false }
  }, [cuadernoId, trimestreId, estudiantes, version])

  const anteriores = new Map(registros.map(registro => [registro.matricula_id, registro]))
  const cambios = Object.entries(borrador).map(([matricula_id, valoracion]) => ({
    matricula_id, valoracion, revision: anteriores.get(matricula_id)?.revision ?? 0,
  }))

  function editar(matriculaId: string, valoracion: Valoracion | null) {
    setAviso(null)
    setBorrador(anterior => {
      const siguiente = { ...anterior }
      if ((anteriores.get(matriculaId)?.valoracion ?? null) === valoracion) delete siguiente[matriculaId]
      else siguiente[matriculaId] = valoracion
      return siguiente
    })
  }

  function descartar() {
    setBorrador({})
    setAviso(null)
    setVersion(actual => actual + 1)
  }

  async function guardar() {
    if (!supabase || guardando || cambios.length === 0) return
    const motivo = solicitarMotivo(auditoriaAdministrativa && cambios.some(cambio => cambio.revision > 0))
    if (motivo === null) return
    setGuardando(true)
    setAviso(null)
    try {
      const { data, error } = await conMotivo(supabase.rpc('guardar_borrador_cualitativo', {
        p_cuaderno: cuadernoId, p_trimestre: trimestreId, p_cambios: cambios,
      }), motivo)
      const actualizados: Registro[] = Array.isArray(data) ? data : []
      if (error || actualizados.length !== cambios.length || cambios.some(cambio =>
        !actualizados.some(registro => registro.matricula_id === cambio.matricula_id
          && registro.valoracion === cambio.valoracion && registro.revision === cambio.revision + 1),
      )) {
        const mensaje = error?.code === '40001'
          ? 'Otra persona guardó cambios en este cuaderno. Usa Descartar y recargar para ver la versión actual.'
          : 'No se pudo guardar el borrador. Revisa la conexión y tus permisos antes de reintentar.'
        setAviso({ tipo: 'error', mensaje })
        return
      }
      setRegistros(previos => {
        const merged = new Map(previos.map(registro => [registro.matricula_id, registro]))
        for (const registro of actualizados) merged.set(registro.matricula_id, registro)
        return [...merged.values()]
      })
      setBorrador({})
      setAviso({ tipo: 'ok', mensaje: 'Borrador guardado.' })
    } catch {
      setAviso({ tipo: 'error', mensaje: 'No se pudo confirmar el guardado. Revisa la conexión antes de reintentar.' })
    } finally {
      setGuardando(false)
    }
  }

  if (estado === 'cargando') return <p className="grades-message" role="status">Cargando valoraciones del trimestre…</p>
  if (estado === 'error') return (
    <div className="grades-message" role="alert">
      <p>No se pudieron cargar las valoraciones del trimestre.</p>
      <button type="button" className="grades-secondary-button" onClick={descartar}>Reintentar</button>
    </div>
  )

  return (
    <div>
      <div className="grades-register-tools">
        <p>Valoraciones cualitativas del trimestre en borrador.</p>
        {editable && <div>
          {dirty && <button type="button" className="grades-secondary-button" onClick={descartar} disabled={guardando}>
            Descartar y recargar
          </button>}
          <button type="button" className="grades-secondary-button grades-save" disabled={!dirty || guardando}
            onClick={() => void guardar()}>
            <Save size={15} /> {guardando ? 'Guardando…' : dirty ? `Guardar borrador (${cambios.length})` : 'Guardar borrador'}
          </button>
        </div>}
      </div>
      {aviso && <p className={'grades-message grades-feedback ' + aviso.tipo}
        role={aviso.tipo === 'error' ? 'alert' : 'status'}>{aviso.mensaje}</p>}
      <div className="grades-table-wrap">
        <table className="grades-table grades-qualitative" aria-label="Valoraciones del cuaderno">
          <thead><tr><th scope="col" className="grades-numero">N.º</th><th scope="col">Estudiante</th><th scope="col">Código institucional</th><th scope="col">Valoración</th></tr></thead>
          <tbody>{estudiantes.map((e, i) => {
            const id = e.matriculas[0]?.id_matricula
            if (!id) return null
            const nombre = `${e.apellidos}, ${e.nombres}`
            const valor = Object.hasOwn(borrador, id) ? borrador[id] : anteriores.get(id)?.valoracion
            return <tr key={id}>
              <td className="grades-numero">{desde + i + 1}</td><td>{nombre}</td><td className="grades-code">{e.codigo}</td>
              <td>{editable ? (
                <div className="grades-select grades-value-select">
                  <span aria-hidden="true">{valor ? `${valor} · ${significado.get(valor)}` : 'Sin valorar'}</span>
                  <select className="grades-filter" aria-label={`Valoración de ${nombre}`}
                    value={valor ?? ''} disabled={guardando}
                    onChange={event => editar(id, (event.target.value || null) as Valoracion | null)}>
                    <option value="">Sin valorar</option>
                    {escala.map(grupo => <optgroup key={grupo.nombre} label={grupo.nombre}>
                      {grupo.valores.map(nivel => <option key={nivel} value={nivel}>{nivel}</option>)}
                    </optgroup>)}
                  </select>
                  <ChevronDown size={15} aria-hidden="true" />
                </div>
              ) : valor ? `${valor} · ${significado.get(valor)}` : 'Sin valorar'}</td>
            </tr>
          })}</tbody>
        </table>
      </div>
    </div>
  )
}
