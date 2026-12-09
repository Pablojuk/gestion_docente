import { useEffect, useMemo, useState } from 'react'
import { cargarFirmantes, type Cargo, type Firmas } from '../features/documentos/firmas'
import { ErrorDeCarga } from './FiltrosDocumento'
import { cargarTutorDelCurso } from '../features/boletines/datos'

const etiquetas: Record<Cargo, string> = {
  docente: 'Docente de la asignatura',
  coordinador: 'Coordinación de área',
  tutor: 'Tutoría del curso',
  rector: 'Rectorado',
}

export function useFirmas(sugeridas: Firmas, habilitado = true) {
  const [directorio, setDirectorio] = useState<{ id: string; nombre: string }[]>([])
  const [elecciones, setElecciones] = useState<Partial<Record<Cargo, string>>>({})
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0)
  useEffect(() => {
    if (!habilitado) return
    const request = new AbortController()
    setCargando(true)
    setError('')
    void cargarFirmantes(request.signal).then(lista => {
      if (!request.signal.aborted) setDirectorio(lista)
    }, causa => {
      if (!request.signal.aborted) setError(causa instanceof Error ? causa.message : 'No se pudo cargar la lista de docentes.')
    }).finally(() => { if (!request.signal.aborted) setCargando(false) })
    return () => request.abort()
  }, [version, habilitado])

  const { docente, coordinador, tutor, rector } = sugeridas
  const firmas = useMemo(() => {
    const actuales: Firmas = { docente, coordinador, tutor, rector }
    for (const [cargo, id] of Object.entries(elecciones) as [Cargo, string][]) {
      if (id) actuales[cargo] = directorio.find(firmante => firmante.id === id)?.nombre ?? actuales[cargo]
    }
    return actuales
  }, [docente, coordinador, tutor, rector, elecciones, directorio])

  return { firmas, directorio, sugeridas, elecciones, setElecciones, cargando, error, reintentar: () => setVersion(v => v + 1) }
}

export function useTutorSugerido(periodo: string, grupo: { curso_id: string; paralelo_id: string }, habilitado = true) {
  const [tutor, setTutor] = useState('')
  const { curso_id, paralelo_id } = grupo
  useEffect(() => {
    if (!habilitado) return
    const request = new AbortController()
    void cargarTutorDelCurso(periodo, { curso_id, paralelo_id }, request.signal).then(nombre => {
      if (!request.signal.aborted) setTutor(nombre ?? '')
    }, () => { if (!request.signal.aborted) setTutor('') })
    return () => request.abort()
  }, [periodo, curso_id, paralelo_id, habilitado])
  return tutor
}

export function FirmasDocumento({ cargos, control }: {
  cargos: readonly Cargo[]
  control: ReturnType<typeof useFirmas>
}) {
  return <section className="grades-directory boletines-filtros firmas-documento" aria-label="Firmas del documento">
    {cargos.map(cargo => <label key={cargo}>
      <span>{etiquetas[cargo]}</span>
      <select className="grades-filter" aria-label={etiquetas[cargo]} value={control.elecciones[cargo] ?? ''}
        disabled={control.cargando || !control.directorio.length}
        onChange={event => control.setElecciones(anteriores => ({ ...anteriores, [cargo]: event.target.value }))}>
        <option value="">{control.sugeridas[cargo] || 'Selecciona un docente'}</option>
        {control.directorio.map(firmante => <option key={firmante.id} value={firmante.id}>{firmante.nombre}</option>)}
      </select>
    </label>)}
    {control.error && <ErrorDeCarga mensaje={control.error} reintentar={control.reintentar} />}
  </section>
}
