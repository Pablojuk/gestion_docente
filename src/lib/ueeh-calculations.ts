/**
 * Port of the pure calculation functions in UEEH/src/domain/calculations.py.
 * Keep these rules separate from CERTI_UEEH until its own calculation flow is ported.
 */

export type QualitativeScale = 'DA' | 'AA' | 'PA' | 'NA'

export type GradeWithImprovement = {
  grade: number
  improvement?: number | null
}

function assertFinite(value: number, label: string): void {
  if (!Number.isFinite(value)) throw new Error(`${label} debe ser un número finito.`)
}

/** Decimal ROUND_DOWN: truncates toward zero to two decimal places. */
export function truncar2Decimales(value: number): number {
  assertFinite(value, 'El valor')
  if (value === 0) return 0

  const sign = value < 0 ? -1 : 1
  const [coefficient, exponentPart] = Math.abs(value).toString().toLowerCase().split('e')
  const exponent = exponentPart ? Number(exponentPart) : 0
  const [integerPart, fractionPart = ''] = coefficient.split('.')
  const digits = BigInt(integerPart + fractionPart)
  const scale = fractionPart.length - exponent
  const hundred = 100n

  const truncated = scale <= 2
    ? digits * (10n ** BigInt(2 - scale))
    : digits / (10n ** BigInt(scale - 2))

  return sign * Number(truncated) / Number(hundred)
}

/** When improvement is higher, the result is the truncated average of both grades. */
export function resolverMejora(base: number, improvement?: number | null): number {
  assertFinite(base, 'La nota base')
  if (improvement === null || improvement === undefined) return base
  assertFinite(improvement, 'La nota de mejora')
  if (improvement > base) return truncar2Decimales((base + improvement) / 2)
  return base
}

function promedioResuelto(records: GradeWithImprovement[]): number {
  if (records.length === 0) return 0
  const total = records.reduce((sum, item) => sum + resolverMejora(item.grade, item.improvement), 0)
  return truncar2Decimales(total / records.length)
}

export function calcularPromedioFormativo(records: GradeWithImprovement[]): number {
  return promedioResuelto(records)
}

export function calcularPromedioSumativo(records: GradeWithImprovement[]): number {
  return promedioResuelto(records)
}

export function calcularNotaTrimestral(formativeAverage: number, summativeAverage: number): number {
  assertFinite(formativeAverage, 'El promedio formativo')
  assertFinite(summativeAverage, 'El promedio sumativo')
  return truncar2Decimales((formativeAverage * 0.7) + (summativeAverage * 0.3))
}

export function calcularPromedioAnual(t1: number, t2: number, t3: number): number {
  ;[t1, t2, t3].forEach((value, index) => assertFinite(value, `La nota del trimestre ${index + 1}`))
  return truncar2Decimales((t1 + t2 + t3) / 3)
}

export function calcularEscalaCualitativa(value: number | null | undefined): QualitativeScale | '' {
  if (value === null || value === undefined) return ''
  assertFinite(value, 'La nota')
  if (value >= 9) return 'DA'
  if (value >= 7) return 'AA'
  if (value > 4) return 'PA'
  return 'NA'
}

export function calcularCualitativo(value: number): string {
  assertFinite(value, 'El promedio final')
  const thresholds: Array<[number, string]> = [
    [9.5, 'A+'], [8.5, 'A-'], [7.5, 'B+'], [6.5, 'B-'], [5.5, 'C+'],
    [4.5, 'C-'], [3.5, 'D+'], [2.5, 'D-'], [1.5, 'E+'], [0.5, 'E-'],
  ]
  return thresholds.find(([threshold]) => value >= threshold)?.[1] ?? 'SIN_ESCALA'
}

export function calcularResultadoConSupletorio(finalGrade: number, supplementaryGrade?: number | null): number {
  assertFinite(finalGrade, 'La nota final')
  if (finalGrade >= 7) return truncar2Decimales(finalGrade)
  if (supplementaryGrade !== null && supplementaryGrade !== undefined) {
    assertFinite(supplementaryGrade, 'La nota del supletorio')
    if (supplementaryGrade >= 7) return 7
  }
  return truncar2Decimales(finalGrade)
}

export function calcularValoracionAcompanamiento(
  siempre: number,
  frecuentemente: number,
  ocasionalmente: number,
  nunca: number,
): string {
  const counts = [siempre, frecuentemente, ocasionalmente, nunca]
  counts.forEach((value, index) => {
    if (!Number.isInteger(value) || value < 0) throw new Error(`El conteo ${index + 1} debe ser un entero no negativo.`)
  })
  const score = (siempre * 4) + (frecuentemente * 3) + (ocasionalmente * 2) + (nunca * 1)
  if (score >= 35 && score <= 36) return 'A+'
  if (score >= 33 && score <= 34) return 'A-'
  if (score >= 30 && score <= 32) return 'B+'
  if (score >= 27 && score <= 29) return 'B-'
  if (score >= 20 && score <= 26) return 'C+'
  if (score >= 18 && score <= 19) return 'C-'
  if (score >= 15 && score <= 17) return 'D+'
  if (score >= 13 && score <= 14) return 'D-'
  if (score >= 11 && score <= 12) return 'E+'
  if (score >= 9 && score <= 10) return 'E-'
  return ''
}
