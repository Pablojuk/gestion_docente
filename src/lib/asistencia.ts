const fechaEcuador = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil', dateStyle: 'short' })

export const fechaLocal = () => fechaEcuador.format(new Date())

export const cuentaPresentePorDefecto = (fecha: string, hoy: string) => fecha <= hoy

export type FechasLectivas = { fecha_inicio: string | null; fecha_fin: string | null }
export type EstadoAsistencia = 'P' | 'AT' | 'FI' | 'FJ'

export function rangoTrimestre(periodo: FechasLectivas, trimestre: FechasLectivas) {
  if (!trimestre.fecha_inicio || !trimestre.fecha_fin) return null
  const inicio = [trimestre.fecha_inicio, periodo.fecha_inicio ?? ''].sort()[1]
  const fin = [trimestre.fecha_fin, periodo.fecha_fin ?? trimestre.fecha_fin].sort()[0]
  return inicio <= fin ? { inicio, fin } : null
}

export function fechasEntre(inicio: string, fin: string) {
  const fechas: string[] = []
  const actual = new Date(inicio + 'T00:00:00Z')
  const ultimo = new Date(fin + 'T00:00:00Z').getTime()
  while (actual.getTime() <= ultimo) {
    fechas.push(actual.toISOString().slice(0, 10))
    actual.setUTCDate(actual.getUTCDate() + 1)
  }
  return fechas
}

export const esDiaLaborable = (fecha: string) => {
  const dia = new Date(fecha + 'T00:00:00Z').getUTCDay()
  return dia >= 1 && dia <= 5
}

export type VigenciaAsistencia = { desde: string | null; hasta: string | null }

export function aplicabilidadAsistencia(vigencias: readonly VigenciaAsistencia[], fecha: string) {
  if (vigencias.some(v => v.desde !== null && v.desde <= fecha && (v.hasta === null || fecha < v.hasta))) return 'vigente'
  if (vigencias.length === 0 || vigencias.some(v => v.desde === null && v.hasta !== null && fecha < v.hasta)) return 'sin_verificar'
  return 'fuera'
}
