const fechaEcuador = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Guayaquil', dateStyle: 'short' })

export const fechaLocal = () => fechaEcuador.format(new Date())

export const cuentaPresentePorDefecto = (fecha: string, hoy: string) => fecha <= hoy
