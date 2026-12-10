import { supabase } from '../../lib/supabase'
import type { ConfiguracionJornada, Jornada } from './jornadas'

function cliente() {
  if (!supabase) throw new Error('La conexión no está configurada.')
  return supabase
}

export async function listarJornadas(periodo: string) {
  const { data, error } = await cliente().from('jornadas_horario').select('*').eq('periodo_id', periodo)
    .order('desde', { ascending: false }).overrideTypes<Jornada[], { merge: false }>()
  if (error) throw error
  return data ?? []
}

export async function guardarJornada(input: {
  id: string | null; revision: number | null; periodo: string; serie: string | null
  nombre: string; desde: string; hasta: string | null; configuracion: ConfiguracionJornada
}) {
  const { data, error } = await cliente().rpc('guardar_jornada_horario', {
    p_id: input.id, p_revision: input.revision, p_periodo: input.periodo, p_serie: input.serie,
    p_nombre: input.nombre, p_desde: input.desde, p_hasta: input.hasta, p_configuracion: input.configuracion,
  })
  if (error) throw error
  return data as Jornada
}

export async function activarJornada(jornada: Jornada) {
  const { error } = await cliente().rpc('activar_jornada_horario', { p_id: jornada.id, p_revision: jornada.revision })
  if (error) throw error
}
