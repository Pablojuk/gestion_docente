import { fechaMas } from './jornadas'

type Intervalo = { inicio: number; fin: number }
type Posicion<T> = { evento: T; carril: number; total: number }

export function distribuirIntervalos<T extends Intervalo>(eventos: T[]): Posicion<T>[] {
  const ordenados = [...eventos].sort((a, b) => a.inicio - b.inicio || a.fin - b.fin)
  const salida: Posicion<T>[] = []
  let bloque: { evento: T; carril: number }[] = []
  let fines: number[] = []
  let finBloque = -Infinity

  function cerrarBloque() {
    const total = fines.length
    for (const posicion of bloque) salida.push({ ...posicion, total })
    bloque = []
    fines = []
    finBloque = -Infinity
  }

  for (const evento of ordenados) {
    if (evento.inicio >= finBloque) cerrarBloque()
    const libre = fines.findIndex(fin => fin <= evento.inicio)
    const carril = libre < 0 ? fines.length : libre
    fines[carril] = evento.fin
    bloque.push({ evento, carril })
    finBloque = Math.max(finBloque, evento.fin)
  }
  cerrarBloque()
  return salida
}

export function mesDesplazado(fecha: string, pasos: number) {
  const [anio, mes, dia] = fecha.split('-').map(Number)
  const ultimo = new Date(Date.UTC(anio, mes + pasos, 0)).getUTCDate()
  return new Date(Date.UTC(anio, mes - 1 + pasos, Math.min(dia, ultimo))).toISOString().slice(0, 10)
}

export function fechasEntre(desde: string, hasta: string) {
  const fechas: string[] = []
  for (let dia = desde; dia <= hasta; dia = fechaMas(dia, 1)) fechas.push(dia)
  return fechas
}
