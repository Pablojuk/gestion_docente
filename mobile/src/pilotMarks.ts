import type { EstadoAsistencia } from '../../src/lib/asistencia'

export const markLabels: Record<EstadoAsistencia, string> = {
  P: 'Presente',
  FI: 'Falta injustificada',
  AT: 'Atraso',
  FJ: 'Falta justificada',
}

export const markOrder = ['P', 'FI', 'AT', 'FJ'] as const

export function nextPilotMark(mark: EstadoAsistencia | undefined) {
  return markOrder[(markOrder.findIndex(entry => entry === mark) + 1) % markOrder.length]
}
