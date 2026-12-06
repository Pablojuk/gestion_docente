import type { SheetData } from 'read-excel-file/browser'

export const maxStudentRows = 2000
export const maxWorkbookBytes = 5 * 1024 * 1024

export type NameOrder = '' | 'apellidos_primero' | 'nombres_primero'
export type CatalogOption = { id: string; nombre: string }
export type ImportRow = {
  fila: number
  identificacion: string
  nombres: string
  apellidos: string
  curso_id: string
  paralelo_id: string
}
export type DraftRow = ImportRow & {
  nombreOriginal: string
  cursoOriginal: string
  paraleloOriginal: string
  revisarNombre: boolean
}
type WorkbookRow = {
  fila: number
  identificacion: string
  nombres: string
  apellidos: string
  nombreOriginal: string
  curso: string
  paralelo: string
}
export type StudentWorkbook = { rows: WorkbookRow[]; combinedNames: boolean }

function key(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim()
}

function courseKey(value: string) {
  return key(value).replace(/\b(?:de|del)\b/g, ' ')
    .replace(/\b(?:bachillerato general unificado|bachillerato)\b/g, 'bgu')
    .replace(/\beducacion general basica\b/g, 'egb').replace(/\s+/g, ' ').trim()
}

function readCell(value: unknown) {
  return typeof value === 'string' || typeof value === 'number'
    ? String(value).trim().replace(/\s+/g, ' ') : ''
}

export function parseStudentWorkbook(sheet: SheetData): StudentWorkbook {
  const [header, ...body] = sheet
  const labels = (header ?? []).map(cell => key(readCell(cell)))
  const column = (...options: string[]) => labels.findIndex(label => options.includes(label))
  const doc = column('cedula', 'identificacion', 'nro de cedula', 'numero de cedula')
  const course = column('curso', 'grado')
  const parallel = column('paralelo', 'seccion')
  const fullName = column('nombres completos', 'nombre completo', 'nombres y apellidos', 'apellidos y nombres')
  const firstNames = column('nombres', 'nombre')
  const lastNames = column('apellidos', 'apellido')
  const combinedNames = firstNames < 0 || lastNames < 0
  if ([doc, course, parallel].some(index => index < 0) || (combinedNames && fullName < 0)) {
    throw new Error('En la fila 1 de la primera hoja incluye Curso, Paralelo, Cédula y Nombres completos, o Nombres y Apellidos en columnas separadas.')
  }

  const rows = body.flatMap((cells, index) => {
    if (!cells.some(cell => readCell(cell))) return []
    return [{
      fila: index + 2,
      identificacion: readCell(cells[doc]),
      nombres: combinedNames ? '' : readCell(cells[firstNames]),
      apellidos: combinedNames ? '' : readCell(cells[lastNames]),
      nombreOriginal: combinedNames ? readCell(cells[fullName]) : '',
      curso: readCell(cells[course]),
      paralelo: readCell(cells[parallel]),
    }]
  })
  if (!rows.length || rows.length > maxStudentRows) {
    throw new Error('El Excel debe contener entre 1 y 2.000 filas de estudiantes.')
  }
  return { rows, combinedNames }
}

function resolveCatalog<T extends CatalogOption>(value: string, catalog: T[], normalize: (value: string) => string) {
  if (!value) return ''
  const matches = catalog.filter(item => item.id === value || normalize(item.nombre) === normalize(value))
  return matches.length === 1 ? matches[0].id : ''
}

export function prepareStudentRows(
  workbook: StudentWorkbook, order: NameOrder, courses: CatalogOption[], parallels: CatalogOption[],
): DraftRow[] {
  return workbook.rows.map(({ curso, paralelo, ...row }) => {
    const words = row.nombreOriginal.split(/\s+/).filter(Boolean)
    let { nombres, apellidos } = row
    if (workbook.combinedNames && order && words.length >= 2) {
      const surnameCount = words.length === 2 ? 1 : 2
      const split = order === 'apellidos_primero' ? surnameCount : words.length - surnameCount
      const first = words.slice(0, split).join(' ')
      const second = words.slice(split).join(' ')
      nombres = order === 'apellidos_primero' ? second : first
      apellidos = order === 'apellidos_primero' ? first : second
    }
    return {
      ...row,
      nombres,
      apellidos,
      curso_id: resolveCatalog(curso, courses, courseKey),
      paralelo_id: resolveCatalog(paralelo, parallels, key),
      cursoOriginal: curso,
      paraleloOriginal: paralelo,
      revisarNombre: workbook.combinedNames && Boolean(order) && (
        words.length !== 4 || words.some(word => /^(?:de|del|la|las|los)$/i.test(word))
      ),
    }
  })
}

export function validateStudentRows(rows: DraftRow[]) {
  const documents = new Map<string, number>()
  for (const row of rows) {
    const document = row.identificacion.trim()
    documents.set(document, (documents.get(document) ?? 0) + 1)
  }
  const issues = new Map<number, string[]>()
  for (const row of rows) {
    const errors: string[] = []
    const document = row.identificacion.trim()
    if (!/^\d{10}$/.test(document)) errors.push('Verifica la cédula de 10 dígitos.')
    else if ((documents.get(document) ?? 0) > 1) errors.push('Cédula repetida en el Excel.')
    const names = [row.nombres.trim(), row.apellidos.trim()]
    if (names.some(value => !value || value.length > 100)) errors.push('Completa nombres y apellidos.')
    if (row.revisarNombre) errors.push('Revisa la separación del nombre completo.')
    if (!row.curso_id || !row.paralelo_id) errors.push('Selecciona el curso y el paralelo.')
    if (errors.length) issues.set(row.fila, errors)
  }
  return issues
}
