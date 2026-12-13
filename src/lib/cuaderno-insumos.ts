import {
  CIVICA, COMPORTAMIENTO, LECTURA, OVP, cursosBachillerato, cursosConCuadernoCompleto, cursosElementales, cursosSuperior,
  lecturaDelCurso, perteneceAComportamiento,
} from './cuaderno-elemental'
import { orientacionDelCurso, puntajeOvp } from './cuaderno-ovp'

export type Perfil = 'elemental' | 'numerico' | 'lectura' | 'civica' | 'comportamiento' | 'ovp'
export type TipoInsumo = 'aporte' | 'proyecto' | 'evaluacion'
export type Insumo = { id: string; titulo: string; tipo: TipoInsumo }
export type Notas = Record<string, Record<string, number>>
export type Hoja = { insumos: Insumo[]; notas: Notas; mejoras: Notas; revision: number; proyecto_individual?: Record<string, number> }

export function reglaDeMejora(tipo: TipoInsumo, base: number | undefined) {
  if (base === undefined) return
  if (tipo === 'aporte') return base < 700 ? { nombre: 'Refuerzo formativo', tope: 1000 } : undefined
  if (base < 700) return { nombre: 'Mejora con refuerzo pedagógico', tope: 700 }
  if (base > 700 && base < 900) return { nombre: 'Mejora directa', tope: 900 }
}

export const notaConMejora = (base: number, adicional: number, tope: number) =>
  Math.min(tope, Math.floor((base + adicional) / 2))

export function notasAplicadas(insumos: Insumo[], notas: Record<string, number>, mejoras: Record<string, number>) {
  const aplicadas = { ...notas }
  for (const { id, tipo } of insumos) {
    const regla = reglaDeMejora(tipo, notas[id])
    if (regla && mejoras[id] !== undefined) aplicadas[id] = notaConMejora(notas[id], mejoras[id], regla.tope)
  }
  return aplicadas
}

const materias = new Set(['ASIG-EPC', ...Array.from({ length: 13 }, (_, i) => 'ASIG-' + String(i + 1).padStart(3, '0'))])
const materiasAdicionalesBgu = new Set(['ASIG-CYT', 'ASIG-MATS', 'ASIG-PSI', 'ASIG-QUIS', 'ASIG-RC'])

export function perfilDelCuaderno(curso: string, materia: string): Perfil | undefined {
  if (!cursosConCuadernoCompleto.has(curso)) return
  const esBachillerato = cursosBachillerato.has(curso)
  if (materia === CIVICA) return 'civica'
  if (materia === COMPORTAMIENTO) return 'comportamiento'
  if (materia === LECTURA && !esBachillerato) return 'lectura'
  if (materia === OVP && cursosSuperior.has(curso)) return 'ovp'
  if (materias.has(materia) || (esBachillerato && materiasAdicionalesBgu.has(materia))) {
    return cursosElementales.has(curso) ? 'elemental' : 'numerico'
  }
}

export const usaProyectoInterdisciplinar = (curso: string, asignatura: string) =>
  materias.has(asignatura) && perfilDelCuaderno(curso, asignatura) === 'numerico'

export const esSocioemocional = (perfil: Perfil) => perfil === 'civica' || perfil === 'comportamiento'

export const tipos: { id: TipoInsumo; nombre: string }[] = [
  { id: 'aporte', nombre: 'Aportes formativos' },
  { id: 'proyecto', nombre: 'Proyecto interdisciplinar' },
  { id: 'evaluacion', nombre: 'Evaluaciones' },
]

export const escalaElemental = ['E-', 'E+', 'D-', 'D+', 'C-', 'C+', 'B-', 'B+', 'A-', 'A+'] as const
export const aLetra = (centavos: number) => escalaElemental[Math.floor((centavos + 50) / 100) - 1]

export const equivalenciasAcademicas = [
  { minimo: 900, codigo: 'DA', descripcion: 'Domina los aprendizajes requeridos', rango: '9,00–10,00' },
  { minimo: 700, codigo: 'AA', descripcion: 'Alcanza los aprendizajes requeridos', rango: '7,00–8,99' },
  { minimo: 401, codigo: 'PA', descripcion: 'Está próximo a alcanzar los aprendizajes requeridos', rango: '4,01–6,99' },
  { minimo: 100, codigo: 'NA', descripcion: 'No alcanza los aprendizajes requeridos', rango: 'Hasta 4,00' },
] as const

export const equivalenciaAcademica = (nota: number) => equivalenciasAcademicas.find(e => nota >= e.minimo)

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

export const pesoFormativa = 70
export const pesoSumativa = 30
export const pesoProyectoPredeterminado = 15

export const proyectoConsolidado: Insumo = { id: '@proyecto-consolidado', titulo: 'Promedio del curso', tipo: 'proyecto' }

export function aplicarProyectoConsolidado(
  insumos: Insumo[], notas: Record<string, number>, peso: number | null, proyecto?: number,
) {
  if (proyecto === undefined) return { insumos, notas, peso }
  return {
    insumos: [...insumos.filter(i => i.tipo !== 'proyecto'), proyectoConsolidado],
    notas: { ...notas, [proyectoConsolidado.id]: proyecto },
    peso: peso ?? pesoProyectoPredeterminado,
  }
}

export function resultadoDeFila(
  perfil: Perfil, insumos: Insumo[], fila: Record<string, number>, pesoProyecto: number | null = null,
) {
  if (perfil === 'ovp') {
    const resultado = puntajeOvp(insumos.map(insumo => fila[insumo.id]))
    return { promAportes: null, completo: resultado !== null, resultado }
  }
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
  const proyectos = disponibles.filter(item => item.tipo === 'proyecto')
  const evaluaciones = disponibles.filter(item => item.tipo === 'evaluacion')
  const sumaAportes = aportes.reduce((sum, n) => sum + n, 0)
  const sumaProyectos = proyectos.reduce((sum, item) => sum + fila[item.id], 0)
  const sumaEvaluaciones = evaluaciones.reduce((sum, item) => sum + fila[item.id], 0)
  const cantidadAportes = insumos.filter(item => item.tipo === 'aporte').length
  const cantidadSumativas = proyectos.length + evaluaciones.length
  const formativaCompleta = aportes.length > 0 && aportes.length === cantidadAportes
  const sumativaCompleta = cantidadSumativas === insumos.length - cantidadAportes && proyectos.length > 0 && evaluaciones.length > 0

  // Los períodos anteriores conservan su promedio por insumo hasta fijar los pesos por componente.
  const denominadorSumativo = pesoProyecto === null ? cantidadSumativas : proyectos.length * evaluaciones.length
  const numeradorSumativo = pesoProyecto === null ? pesoSumativa * (sumaProyectos + sumaEvaluaciones)
    : pesoProyecto * sumaProyectos * evaluaciones.length
      + (pesoSumativa - pesoProyecto) * sumaEvaluaciones * proyectos.length
  const numeradorFormativo = pesoFormativa * sumaAportes
  const ponderacion = {
    formativa: formativaCompleta ? Math.floor(numeradorFormativo / (100 * aportes.length)) : null,
    sumativa: sumativaCompleta ? Math.floor(numeradorSumativo / (100 * denominadorSumativo)) : null,
  }
  const promSumativas = sumativaCompleta ? Math.floor(numeradorSumativo / (pesoSumativa * denominadorSumativo)) : null
  if (!formativaCompleta || !sumativaCompleta) return { promAportes, promSumativas, ponderacion, resultado: null, completo: false }

  // Truncar la nota después de sumar los dos aportes sin truncar.
  const resultado = Math.floor((numeradorFormativo * denominadorSumativo + numeradorSumativo * aportes.length)
    / (100 * aportes.length * denominadorSumativo))
  return { promAportes, promSumativas, ponderacion, resultado, completo: true }
}

const decimal = new Intl.NumberFormat('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const notaVisible = (nota: number) => decimal.format(nota / 100)

export function csvCelda(valor: string) {
  const seguro = /^[\s]*[=+\-@]|^[\t\r\n]/.test(valor) ? "'" + valor : valor
  return '"' + seguro.replaceAll('"', '""') + '"'
}

const hojaVacia: Hoja = { insumos: [], notas: {}, mejoras: {}, revision: 0 }

export function plantillaCuaderno(perfil: Perfil, curso: string): Hoja {
  const rubrica = perfil === 'lectura' ? lecturaDelCurso(curso) : perfil === 'ovp' ? orientacionDelCurso(curso) : undefined
  if (rubrica) return { ...hojaVacia, insumos: rubrica.flatMap(g => g.indicadores.map(({ id, titulo }): Insumo => ({ id, titulo, tipo: 'aporte' }))) }
  if (esSocioemocional(perfil)) return hojaVacia
  const insumos: Insumo[] = [{ id: 'aporte-1', titulo: 'Aporte 1', tipo: 'aporte' }]
  if (perfil === 'numerico') insumos.push(
    { id: 'proyecto-1', titulo: 'Proyecto 1', tipo: 'proyecto' },
    { id: 'evaluacion-1', titulo: 'Evaluación 1', tipo: 'evaluacion' },
  )
  return { ...hojaVacia, insumos }
}
