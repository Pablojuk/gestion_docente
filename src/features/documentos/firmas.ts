import { supabase } from '../../lib/supabase'

export type Cargo = 'docente' | 'coordinador' | 'tutor' | 'rector'
export type Firmas = Partial<Record<Cargo, string>>
export type DocenteFirmante = { nombres: string; apellidos: string; titulo?: string | null }

export const firmaDocente = (docente?: DocenteFirmante | null) => docente
  ? [docente.titulo, docente.nombres, docente.apellidos].map(valor => valor?.trim()).filter(Boolean).join(' ').toLocaleUpperCase('es')
  : ''

export const firmaRectorado = (nombre?: string | null) => (nombre ?? '')
  .replace(/\s*[-–—,]\s*(?:(?:rector|director)(?:a|\/a|ado)?)(?:\s*\([^)]*\))?\s*$/i, '')
  .trim().toLocaleUpperCase('es')

export async function cargarFirmantes(signal: AbortSignal) {
  if (!supabase) throw new Error('Conexión sin configurar.')
  const { data, error } = await supabase.rpc('listar_firmantes_documentos').abortSignal(signal)
    .overrideTypes<(DocenteFirmante & { id: string })[], { merge: false }>()
  if (error) throw new Error('No se pudo cargar la lista de docentes para las firmas.')
  const docentes: (DocenteFirmante & { id: string })[] = Array.isArray(data) ? data : []
  return docentes.map(docente => ({ id: docente.id, nombre: firmaDocente(docente) }))
}

export const cargosCertificado = ['tutor', 'rector'] as const
export const cargosDocenteRector = ['docente', 'rector'] as const
