import { supabase } from '../../lib/supabase'

export type Cargo = 'docente' | 'coordinador' | 'tutor' | 'rector'
export type Firmas = Partial<Record<Cargo, string>>
export type DocenteFirmante = { nombres: string; apellidos: string; titulo?: string | null }

const abreviaturas: Record<string, string | undefined> = {
  LICENCIADO: 'LCDO.', LCDO: 'LCDO.', LICENCIADA: 'LCDA.', LCDA: 'LCDA.', LIC: 'LIC.',
  PROFESOR: 'PROF.', PROFESORA: 'PROF.', PROF: 'PROF.', PROFA: 'PROF.',
  INGENIERO: 'ING.', INGENIERA: 'ING.', ING: 'ING.',
  ECONOMISTA: 'ECON.', ECON: 'ECON.', ECO: 'ECON.',
  MAGISTER: 'MGS.', MGS: 'MGS.', MG: 'MGS.', MSC: 'MSC.',
  DOCTOR: 'DR.', DR: 'DR.', DOCTORA: 'DRA.', DRA: 'DRA.',
  ABOGADO: 'ABG.', ABOGADA: 'ABG.', ABG: 'ABG.',
  ARQUITECTO: 'ARQ.', ARQUITECTA: 'ARQ.', ARQ: 'ARQ.',
  PSICOLOGO: 'PSIC.', PSICOLOGA: 'PSIC.', PSIC: 'PSIC.',
  TECNICO: 'TÉC.', TECNICA: 'TÉC.', TEC: 'TÉC.',
  TECNOLOGO: 'TECNOL.', TECNOLOGA: 'TECNOL.', TECNOL: 'TECNOL.',
}

function abreviarTitulo(titulo?: string | null) {
  const grado = titulo?.trim().split(/[\s,;:/()–—-]+/, 1)[0]
  const clave = grado?.replaceAll('.', '').normalize('NFD').replace(/\p{M}/gu, '').toLocaleUpperCase('es') ?? ''
  return abreviaturas[clave]
}

export const firmaDocente = (docente?: DocenteFirmante | null) => docente
  ? [abreviarTitulo(docente.titulo), docente.nombres.trim(), docente.apellidos.trim()].filter(Boolean).join(' ').toLocaleUpperCase('es')
  : ''

export const firmaRectorado = (nombre?: string | null) => (nombre ?? '')
  .replace(/\s*[-–—,]\s*(?:(?:rector|director)(?:a|\/a|ado)?)(?:\s*\([^)]*\))?\s*$/i, '')
  .trim()
  .replace(/^\S+(?=\s)/, titulo => abreviarTitulo(titulo) ?? titulo)
  .toLocaleUpperCase('es')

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
