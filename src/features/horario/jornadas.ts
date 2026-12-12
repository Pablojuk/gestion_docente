export const diasSemana = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
export type Pausa = { tipo: 'recreo' | 'libre' | 'institucional'; despues: number; minutos: number; nombre: string }
export type Plan = { inicio: number; cantidad: number; minutos: number; duraciones: Record<number, number>; pausas: Pausa[] }
export type ConfiguracionJornada = { dias: number[]; base: Plan; especiales: Record<number, Plan> }
export type Jornada = {
  id: string; serie: string; periodo_id: string; nombre: string; desde: string; hasta: string | null
  estado: 'borrador' | 'publicada'; revision: number; configuracion: ConfiguracionJornada
}
export type Bloque = { tipo: 'clase' | Pausa['tipo']; ordinal: number | null; nombre: string; inicio: number; fin: number }

export const textoHora = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`

function entero(n: number, min: number, max: number) {
  return Number.isInteger(n) && n >= min && n <= max
}

export function cambioCantidadPeriodos(plan: Plan, cantidad: number) {
  if (!entero(cantidad, 1, 24)) return null
  const duracionesQuitadas = Object.keys(plan.duraciones).map(Number)
    .filter(ordinal => ordinal > cantidad).sort((a, b) => a - b)
  const pausasQuitadas = plan.pausas.filter(pausa => pausa.despues > cantidad)
  const duraciones = { ...plan.duraciones }
  for (const ordinal of duracionesQuitadas) delete duraciones[ordinal]
  return {
    plan: { ...plan, cantidad, duraciones, pausas: plan.pausas.filter(pausa => pausa.despues <= cantidad) },
    duracionesQuitadas,
    pausasQuitadas,
  }
}

export function bloquesJornada(plan: Plan): Bloque[] {
  if (!entero(plan.inicio, 0, 1439) || !entero(plan.cantidad, 1, 24) || !entero(plan.minutos, 1, 720) ||
      Object.entries(plan.duraciones).some(([i, m]) => !entero(Number(i), 1, plan.cantidad) || !entero(m, 1, 720)) ||
      plan.pausas.length > 24 || plan.pausas.some(p => !entero(p.despues, 0, plan.cantidad) || !entero(p.minutos, 1, 720))) {
    throw new Error('Revisa el número de períodos y la duración de clases y pausas.')
  }
  let minuto = plan.inicio
  const resultado: Bloque[] = []
  const agregar = (tipo: Bloque['tipo'], ordinal: number | null, nombre: string, duracion: number) => {
    resultado.push({ tipo, ordinal, nombre, inicio: minuto, fin: minuto + duracion })
    minuto += duracion
  }
  for (let i = 0; i <= plan.cantidad; i++) {
    if (i) agregar('clase', i, `Período ${i}`, plan.duraciones[i] ?? plan.minutos)
    for (const pausa of plan.pausas.filter(p => p.despues === i)) {
      agregar(pausa.tipo, null, pausa.nombre.trim() || pausa.tipo, pausa.minutos)
    }
  }
  if (minuto > 1440) throw new Error('La jornada rebasa la medianoche.')
  return resultado
}

export function planDelDia(config: ConfiguracionJornada, dia: number) {
  return config.dias.includes(dia) ? config.especiales[dia] ?? config.base : null
}

export function hoyEcuador() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil', dateStyle: 'short' }).format(new Date())
}

export function fechaMas(fecha: string, dias: number) {
  const date = new Date(`${fecha}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + dias)
  return date.toISOString().slice(0, 10)
}

export function diaDeSemana(fecha: string) {
  return new Date(`${fecha}T00:00:00Z`).getUTCDay() || 7
}
