export function studentSearchFilter(value: string) {
  const term = value.trim().replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim()
  return term ? ['codigo', 'apellidos', 'nombres', 'identificacion'].map(field => field + '.ilike.%' + term + '%').join(',') : ''
}
