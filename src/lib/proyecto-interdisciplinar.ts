import { supabase } from './supabase'

export type ProyectoInterdisciplinar = {
  asignaturas: { id: string; nombre: string; pendientes: number }[]
  estudiantes: Record<string, { nota: number; entregadas: number }>
}

export async function cargarProyectoInterdisciplinar(
  periodo: string, trimestre: string, curso: string, paralelo: string, asignatura: string, signal?: AbortSignal,
) {
  if (!supabase) throw new Error('Conexión sin configurar')
  const consulta = supabase.rpc('consultar_proyecto_interdisciplinar', {
    p_periodo: periodo, p_trimestre: trimestre, p_curso: curso, p_paralelo: paralelo, p_asignatura: asignatura,
  })
  const { data, error } = await (signal ? consulta.abortSignal(signal) : consulta)
  if (error || !data) throw new Error('No se pudo cargar el proyecto interdisciplinar del curso.')
  return data as ProyectoInterdisciplinar
}
