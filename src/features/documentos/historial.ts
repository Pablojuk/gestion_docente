import { supabase } from '../../lib/supabase'

export type TipoDocumento = 'boletin' | 'certificado' | 'informe'
type AccionDocumento = 'pdf' | 'excel' | 'compartir' | 'revocar'
export type EventoDocumento = {
  id: string; creado_en: string; tipo: TipoDocumento; accion: AccionDocumento; documento: string
}
export const paginaHistorial = 25

export async function registrarDocumento(tipo: TipoDocumento, accion: AccionDocumento, documento: string) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { error } = await supabase.from('historial_documental').insert({ tipo, accion, documento: documento.slice(0, 500) })
  if (error) throw new Error('No se pudo registrar la actividad en el historial.')
}

export async function cargarHistorial(pagina: number, tipo: string, signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const desde = pagina * paginaHistorial
  const consulta = supabase.from('historial_documental').select('id,creado_en,tipo,accion,documento')
    .order('creado_en', { ascending: false }).order('id', { ascending: false }).range(desde, desde + paginaHistorial).abortSignal(signal)
  const { data, error } = await (tipo ? consulta.eq('tipo', tipo) : consulta)
  if (error) throw new Error('No se pudo cargar el historial documental.')
  const filas = (data ?? []) as EventoDocumento[]
  return { filas: filas.slice(0, paginaHistorial), siguiente: filas.length > paginaHistorial }
}
