import { frecuencias } from './cuaderno-elemental'

export const frecuenciasOvp = frecuencias.filter(opcion => opcion.id !== 'N')

const rubricas = {
  'CUR-004': {
    nombre: 'Autoconocimiento',
    titulos: [
      'Reconoce sus fortalezas y desafíos',
      'Entiende y habla de sus necesidades y sentimientos',
      'Reconoce las necesidades y sentimientos de otras personas',
      'Se da cuenta de cómo su comportamiento afecta a los demás',
      'Aprende de sus errores y mira posibilidades de crecimiento',
    ],
  },
  'CUR-005': {
    nombre: 'Información',
    titulos: [
      'Conoce cómo acceder a información necesaria',
      'Conoce las opciones de estudio, posibles ocupaciones y planes de carrera',
      'Encuentra la solución a problemas tomando en cuenta otros criterios',
      'Comparte y expresa información de diferentes áreas de conocimiento',
      'Explora las posibilidades de sus áreas de interés en los ámbitos personal, académico, social, entre otros',
    ],
  },
  'CUR-006': {
    nombre: 'Toma de decisiones',
    titulos: [
      'Expresa motivación para la toma de decisiones con respecto a su plan de vida',
      'Identifica soluciones alternativas',
      'Identifica la decisión que se debe tomar',
      'Revisa los pros y contras cuando debe tomar una decisión',
      'Expresa seguridad y autonomía en la toma de decisiones',
    ],
  },
}

export function orientacionDelCurso(curso: string) {
  const rubrica = Object.hasOwn(rubricas, curso) ? rubricas[curso as keyof typeof rubricas] : undefined
  if (!rubrica) return []
  return [{
    id: 'ovp',
    nombre: rubrica.nombre,
    indicadores: rubrica.titulos.map((titulo, posicion) => ({ id: 'ovp-' + (posicion + 1), titulo })),
  }]
}

export function puntajeOvp(valores: number[]) {
  if (valores.length !== 5 || !valores.every(valor => frecuenciasOvp.some(opcion => opcion.valor === valor))) return null
  return valores.reduce((total, valor) => total + (valor / 100 - 1), 0)
}

export function valoracionOvp(puntaje: number) {
  if (puntaje >= 14) return 'A+'
  if (puntaje >= 10) return 'A-'
  return 'B+'
}
