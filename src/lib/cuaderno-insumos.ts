import {
  CIVICA, COMPORTAMIENTO, LECTURA, cursosConCuadernoCompleto, cursosElementales, perteneceAComportamiento,
} from './cuaderno-elemental'

export type Perfil = 'elemental' | 'numerico' | 'lectura' | 'civica' | 'comportamiento'
export type TipoInsumo = 'aporte' | 'proyecto' | 'evaluacion'
export type Insumo = { id: string; titulo: string; tipo: TipoInsumo }
export type Notas = Record<string, Record<string, number>>
export type Hoja = { insumos: Insumo[]; notas: Notas; revision: number }

const numerico = new Set(Array.from({ length: 9 }, (_, i) => 'CUR-00' + (i + 1)))
const materias = new Set(['ASIG-EPC', ...Array.from({ length: 13 }, (_, i) => 'ASIG-' + String(i + 1).padStart(3, '0'))])

export function perfilDelCuaderno(inicio: number, fin: number, curso: string, materia: string): Perfil | undefined {
  if (cursosConCuadernoCompleto.has(curso)) {
    if (materia === CIVICA) return 'civica'
    if (materia === COMPORTAMIENTO) return 'comportamiento'
    if (materia === LECTURA) return 'lectura'
    if (materias.has(materia)) return cursosElementales.has(curso) ? 'elemental' : 'numerico'
  }
  if (inicio === 2027 && fin === 2028 && numerico.has(curso) && materias.has(materia)) return 'numerico'
}

export const esSocioemocional = (perfil: Perfil) => perfil === 'civica' || perfil === 'comportamiento'

export const tipos: { id: TipoInsumo; nombre: string }[] = [
  { id: 'aporte', nombre: 'Aportes formativos' },
  { id: 'proyecto', nombre: 'Proyecto interdisciplinar' },
  { id: 'evaluacion', nombre: 'Evaluaciones' },
]

export const escalaElemental = ['E-', 'E+', 'D-', 'D+', 'C-', 'C+', 'B-', 'B+', 'A-', 'A+'] as const
export const aLetra = (centavos: number) => escalaElemental[Math.floor((centavos + 50) / 100) - 1]

export function leerNota(texto: string): number | null | undefined {
  const limpio = texto.trim()
  if (limpio === '') return null
  if (!/^\d{1,2}(?:[.,]\d{1,2})?$/.test(limpio)) return undefined
  const [entero, decimal = ''] = limpio.split(/[.,]/)
  const n = Number(entero) * 100 + Number(decimal.padEnd(2, '0'))
  return n >= 100 && n <= 1000 ? n : undefined
}

export function conNota(notas: Notas, matricula: string, columna: string, valor: number | null): Notas {
  const copia = { ...notas }
  const fila = { ...copia[matricula] }
  if (valor === null) delete fila[columna]
  else fila[columna] = valor
  if (Object.keys(fila).length === 0) delete copia[matricula]
  else copia[matricula] = fila
  return copia
}

export function promedio(notas: number[]): number | null {
  return notas.length ? Math.floor(notas.reduce((sum, nota) => sum + nota, 0) / notas.length) : null
}

export function resultadoDeFila(perfil: Perfil, insumos: Insumo[], fila: Record<string, number>) {
  if (esSocioemocional(perfil)) {
    const enUso = perfil === 'comportamiento' ? insumos.filter(i => perteneceAComportamiento(i.id)) : insumos
    const valores = enUso.map(i => fila[i.id])
    const completo = valores.length === (perfil === 'comportamiento' ? 4 : 9)
      && valores.every(valor => [100, 200, 300, 400].includes(valor))
    return {
      promAportes: null, completo,
      resultado: completo ? valores.reduce((suma, valor) => suma + valor / 100, 0) : null,
    }
  }
  const disponibles = insumos.filter(insumo => fila[insumo.id] !== undefined)
  const aportes = disponibles.filter(item => item.tipo === 'aporte').map(item => fila[item.id])
  const promAportes = promedio(aportes)
  if (perfil === 'elemental' || perfil === 'lectura') return {
    promAportes, resultado: promAportes, completo: disponibles.length === insumos.length && insumos.length > 0,
  }
  const sumativas = disponibles.filter(item => item.tipo !== 'aporte').map(item => fila[item.id])
  if (disponibles.length !== insumos.length || !aportes.length || !sumativas.length
    || !insumos.some(item => item.tipo === 'proyecto') || !insumos.some(item => item.tipo === 'evaluacion')) {
    return { promAportes, resultado: null, completo: false }
  }
  const sumaAportes = aportes.reduce((sum, n) => sum + n, 0)
  const sumaSumativas = sumativas.reduce((sum, n) => sum + n, 0)
  const resultado = Math.floor((70 * sumaAportes * sumativas.length + 30 * sumaSumativas * aportes.length)
    / (100 * aportes.length * sumativas.length))
  return { promAportes, resultado, completo: true }
}

const decimal = new Intl.NumberFormat('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const notaVisible = (nota: number) => decimal.format(nota / 100)

export function csvCelda(valor: string) {
  const seguro = /^[\s]*[=+\-@]|^[\t\r\n]/.test(valor) ? "'" + valor : valor
  return '"' + seguro.replaceAll('"', '""') + '"'
}
