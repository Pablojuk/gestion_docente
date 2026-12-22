import { resultadoDeFila, type Insumo, type Notas, type Parcial } from './cuaderno-insumos'

export type ObservacionesParciales = Partial<Record<Parcial, Notas>>

export function resultadoComportamientoTrimestral(
  insumos: Insumo[], observaciones: ObservacionesParciales | undefined, matricula: string,
) {
  const primero = resultadoDeFila('comportamiento', insumos, observaciones?.[1]?.[matricula] ?? {}).resultado
  const segundo = resultadoDeFila('comportamiento', insumos, observaciones?.[2]?.[matricula] ?? {}).resultado
  // Ambas capturas contienen cuatro frecuencias. Se normalizan a la escala vigente sin redondear.
  const resultado = primero === null || segundo === null ? null : (primero + segundo) / 2
  return { promAportes: null, resultado, completo: resultado !== null }
}
