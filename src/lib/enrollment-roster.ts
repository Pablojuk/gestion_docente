import { useEffect, useState } from 'react'
import { studentSearchFilter } from './student-search'
import { supabase } from './supabase'

export type EnrollmentState = 'activa' | 'retirada'
export type RosterStudent = {
  id_estudiante: string
  codigo: string
  apellidos: string
  nombres: string
  activo: boolean
  matriculas?: { id_matricula: string }[]
}

export const ROSTER_PAGE_SIZE = 20
export const rosterStudentName = (item: RosterStudent) => item.apellidos + ', ' + item.nombres

export function useEnrollmentRoster(periodId: string, courseId: string, parallelId: string,
  page: number, search: string, version: number, enrollmentState: EnrollmentState = 'activa',
  includeInactive = false,
) {
  const [list, setList] = useState({ rows: [] as RosterStudent[], total: 0, error: false, loading: true })

  useEffect(() => {
    const client = supabase
    if (!client) {
      setList({ rows: [], total: 0, error: true, loading: false })
      return
    }

    let current = true
    const columns = 'id_estudiante,codigo,apellidos,nombres,activo'
    let request = client.from('estudiantes')
      .select(columns + (courseId ? ',matriculas!inner(id_matricula)' : ',matriculas()'), { count: 'exact' })
      .eq('matriculas.periodo_id', periodId)
      .order('apellidos').order('nombres').order('id_estudiante')
      .range(page * ROSTER_PAGE_SIZE, (page + 1) * ROSTER_PAGE_SIZE - 1)
    if (!includeInactive) request = request.eq('activo', true)
    request = courseId
      ? request.eq('matriculas.curso_id', courseId).eq('matriculas.paralelo_id', parallelId).eq('matriculas.estado', enrollmentState)
      : request.is('matriculas', null)
    const searchFilter = studentSearchFilter(search)
    if (searchFilter) request = request.or(searchFilter)
    setList(previous => ({ ...previous, loading: true }))
    void request.overrideTypes<RosterStudent[], { merge: false }>().then(({ data, count, error }) => {
      if (current) setList({ rows: data ?? [], total: count ?? 0, error: Boolean(error), loading: false })
    }, () => {
      if (current) setList({ rows: [], total: 0, error: true, loading: false })
    })
    return () => { current = false }
  }, [periodId, courseId, parallelId, page, search, version, enrollmentState, includeInactive])

  return list
}
