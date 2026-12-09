const niveles = [
  'CUR-INI1', 'CUR-INI2', 'CUR-PREP', 'CUR-000', 'CUR-00A', 'CUR-00B',
  'CUR-001', 'CUR-002', 'CUR-003', 'CUR-004', 'CUR-005', 'CUR-006',
  'CUR-007', 'CUR-008', 'CUR-009',
]
const posiciones = new Map(niveles.map((id, posicion) => [id, posicion]))

export function compararCursos(idA: string, idB: string) {
  return (posiciones.get(idA) ?? niveles.length) - (posiciones.get(idB) ?? niveles.length)
    || idA.localeCompare(idB, 'es', { numeric: true })
}
