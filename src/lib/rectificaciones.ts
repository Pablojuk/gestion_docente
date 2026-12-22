export function solicitarMotivo(esAdministracion: boolean) {
  if (!esAdministracion) return ''
  const entrada = window.prompt('Motivo de la rectificación administrativa')
  const motivo = entrada?.trim() ?? ''
  if (!motivo || motivo.length > 500) return null
  return btoa(Array.from(new TextEncoder().encode(motivo), byte => String.fromCharCode(byte)).join(''))
}

export function conMotivo<T extends { setHeader: (nombre: string, valor: string) => T }>(consulta: T, motivo: string) {
  return motivo ? consulta.setHeader('X-Gestion-Motivo', motivo) : consulta
}
