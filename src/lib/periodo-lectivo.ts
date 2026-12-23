type PeriodoVisible = {
  anio_inicio: number
  anio_fin: number
  estado: string
  regimen?: string | null
  modelo_evaluacion?: string | null
}

const estados: Record<string, string> = {
  activo: 'Activo',
  planificado: 'Planificado',
  cerrado: 'Cerrado',
}

export function etiquetaPeriodo(periodo: PeriodoVisible) {
  // El modelo de evaluación identifica Costa 2027 cuando está registrado,
  // pero los períodos sin régimen explícito no permiten inferirlo.
  const contexto = periodo.regimen?.trim()
    || (periodo.modelo_evaluacion === 'costa_2027' ? 'Modelo Costa 2027' : '')
  return [`${periodo.anio_inicio}–${periodo.anio_fin}`, contexto, estados[periodo.estado] ?? periodo.estado]
    .filter(Boolean).join(' · ')
}
