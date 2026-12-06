export const OVP = 'ASIG-000'
export const CIVICA = 'ASIG-00A'
export const LECTURA = 'ASIG-00B'
export const COMPORTAMIENTO = 'ASIG-00C'
export const NOMBRE_CIVICA = 'Cívica y Acompañamiento Integral en el Aula'
export const cursosElementales = new Set(['CUR-000', 'CUR-00A', 'CUR-00B'])
export const cursosMedia = new Set(['CUR-001', 'CUR-002', 'CUR-003'])
export const cursosSuperior = new Set(['CUR-004', 'CUR-005', 'CUR-006'])
export const cursosBachillerato = new Set(['CUR-007', 'CUR-008', 'CUR-009'])
export const cursosCuantitativosCompletos = new Set([...cursosMedia, ...cursosSuperior, ...cursosBachillerato])
export const cursosConCuadernoCompleto = new Set([...cursosElementales, ...cursosCuantitativosCompletos])

export const gruposHabilidades = [
  { id: 'cognitivas', nombre: 'Cognitivas', cupo: 4, habilidades: [
    { id: 'autoconocimiento', titulo: 'Autoconocimiento', obligatoria: true },
    { id: 'pensamiento_critico', titulo: 'Pensamiento crítico', obligatoria: true },
    { id: 'toma_decisiones', titulo: 'Toma de decisiones', obligatoria: true },
    { id: 'manejo_problemas', titulo: 'Manejo de problemas' },
    { id: 'pensamiento_creativo', titulo: 'Pensamiento creativo' },
  ] },
  { id: 'sociales', nombre: 'Sociales', cupo: 4, habilidades: [
    { id: 'manejo_conflictos', titulo: 'Manejo de conflictos', obligatoria: true },
    { id: 'trabajo_equipo', titulo: 'Trabajo en equipo' },
    { id: 'conciencia_social', titulo: 'Conciencia social' },
    { id: 'pensamiento_etico', titulo: 'Pensamiento ético' },
    { id: 'empatia', titulo: 'Empatía' },
    { id: 'relaciones_interpersonales', titulo: 'Relaciones interpersonales' },
    { id: 'comunicacion_efectiva_asertiva', titulo: 'Comunicación efectiva y asertiva' },
    { id: 'conciencia_global', titulo: 'Ciudadanía global' },
  ] },
  { id: 'emocionales', nombre: 'Emocionales', cupo: 1, habilidades: [
    { id: 'manejo_emociones_sentimientos', titulo: 'Manejo de emociones y sentimientos' },
    { id: 'manejo_estres_tension', titulo: 'Manejo del estrés y las tensiones' },
  ] },
]

export const perteneceAComportamiento = (id: string) => gruposHabilidades
  .filter(grupo => grupo.id !== 'cognitivas')
  .some(grupo => grupo.habilidades.some(h => h.id === id && !h.obligatoria))

export const gruposLectura = [
  { id: 'generos', nombre: 'Géneros y comprensión', indicadores: [
    { id: 'lectura-1', titulo: 'Lee y escucha diversos géneros literarios' },
    { id: 'lectura-2', titulo: 'Comprende ideas principales y secundarias' },
  ] },
  { id: 'cotidianidad', nombre: 'Relación con su vida cotidiana', indicadores: [
    { id: 'lectura-3', titulo: 'Relaciona lo leído con su experiencia y entorno' },
  ] },
  { id: 'vocabulario', nombre: 'Conceptos y vocabulario', indicadores: [
    { id: 'lectura-4', titulo: 'Usa el contexto para comprender palabras, conceptos y expresiones' },
  ] },
  { id: 'participacion', nombre: 'Participación y gusto lector', indicadores: [
    { id: 'lectura-5', titulo: 'Participa activamente en los ejercicios de lectura' },
    { id: 'lectura-6', titulo: 'Elige textos de su interés y desarrolla su gusto lector' },
  ] },
  { id: 'expresion', nombre: 'Expresión oral y escrita', indicadores: [
    { id: 'lectura-7', titulo: 'Expresa oralmente su opinión sobre la lectura' },
    { id: 'lectura-8', titulo: 'Expresa por escrito su opinión sobre la lectura' },
  ] },
]

// Rúbrica de Básica Media del cuaderno de Animación a la Lectura de UEEH.
const gruposLecturaMedia = [
  { id: 'emociones', nombre: 'Expresión de emociones y sentimientos en torno a la lectura', indicadores: [
    { id: 'lectura-media-1', titulo: 'Muestra seguridad al expresar sus emociones y sentimientos durante actividades lectoras' },
    { id: 'lectura-media-2', titulo: 'Demuestra empatía y comprensión hacia sus pares' },
    { id: 'lectura-media-3', titulo: 'Evidencia en comentarios conexión emocional con los textos' },
  ] },
  { id: 'fluidez', nombre: 'Lectura fluida, comprensión y expresividad', indicadores: [
    { id: 'lectura-media-4', titulo: 'Lee con fluidez y entonación adecuada' },
    { id: 'lectura-media-5', titulo: 'Demuestra comprensión y la expresa durante la lectura en voz alta' },
    { id: 'lectura-media-6', titulo: 'Relaciona el lenguaje verbal y no verbal a través de la lectura' },
  ] },
  { id: 'narrativa', nombre: 'Reconocimiento y expresión de opiniones sobre la narrativa', indicadores: [
    { id: 'lectura-media-7', titulo: 'Reconoce y expresa su opinión sobre el punto de vista del autor' },
    { id: 'lectura-media-8', titulo: 'Desarrolla la conciencia narrativa y la capacidad de organizar sucesos' },
  ] },
  { id: 'comprension', nombre: 'Conocimientos lingüísticos y estrategias cognitivas', indicadores: [
    { id: 'lectura-media-9', titulo: 'Aplica sus conocimientos lingüísticos para comprender el contenido literal' },
    { id: 'lectura-media-10', titulo: 'Aplica sus conocimientos lingüísticos para generar inferencias' },
  ] },
  { id: 'gusto', nombre: 'Gusto personal, selección activa y recomendación de textos', indicadores: [
    { id: 'lectura-media-11', titulo: 'Refleja un gusto personal y una selección activa de textos' },
    { id: 'lectura-media-12', titulo: 'Lee en distintos momentos, lugares y formatos' },
    { id: 'lectura-media-13', titulo: 'Es capaz de recordar las lecturas que más le gustaron' },
    { id: 'lectura-media-14', titulo: 'Es capaz de recomendar textos a sus compañeras y compañeros' },
  ] },
]

// Rúbrica de Básica Superior del cuaderno de Animación a la Lectura de UEEH.
const gruposLecturaSuperior = [
  { id: 'preferencias', nombre: 'Desarrollo de preferencias, gustos e intereses lectores', indicadores: [
    { id: 'lectura-superior-1', titulo: 'Conoce y es capaz de describir sus propias preferencias lectoras' },
    { id: 'lectura-superior-2', titulo: 'Aplica criterios para seleccionar textos para el ocio' },
    { id: 'lectura-superior-3', titulo: 'Aplica criterios para seleccionar textos para la investigación' },
    { id: 'lectura-superior-4', titulo: 'Aplica criterios para seleccionar textos para la reflexión' },
  ] },
  { id: 'conocimiento', nombre: 'Uso de la lectura para ampliar conocimiento', indicadores: [
    { id: 'lectura-superior-5', titulo: 'Utiliza la lectura para conocer cualquier temática de interés' },
    { id: 'lectura-superior-6', titulo: 'Utiliza la lectura para satisfacer necesidades de conocimiento académico' },
  ] },
  { id: 'comprension', nombre: 'Desempeño en comprensión lectora literal, inferencial y crítica', indicadores: [
    { id: 'lectura-superior-7', titulo: 'Demuestra mejora en interpretación literal' },
    { id: 'lectura-superior-8', titulo: 'Demuestra mejora en interpretación inferencial' },
    { id: 'lectura-superior-9', titulo: 'Demuestra mejora en el desarrollo de una postura crítica' },
  ] },
  { id: 'expresion', nombre: 'Participación en escritura y expresión oral sobre problemáticas', indicadores: [
    { id: 'lectura-superior-10', titulo: 'Participa en escritura creativa para problemáticas personales' },
    { id: 'lectura-superior-11', titulo: 'Participa en escritura creativa para problemáticas de su comunidad' },
    { id: 'lectura-superior-12', titulo: 'Participa en expresión oral para problemáticas personales' },
    { id: 'lectura-superior-13', titulo: 'Participa en expresión oral para problemáticas de su comunidad' },
  ] },
  { id: 'interpretacion', nombre: 'Interés, comprensión integral e interpretación personal del texto', indicadores: [
    { id: 'lectura-superior-14', titulo: 'Demuestra interés por el texto mediante preguntas o comentarios' },
    { id: 'lectura-superior-15', titulo: 'Logra una comprensión integral de lo leído' },
    { id: 'lectura-superior-16', titulo: 'Demuestra el desarrollo de una interpretación personal' },
    { id: 'lectura-superior-17', titulo: 'Fortalece su frecuencia de lectura' },
  ] },
]

export function lecturaDelCurso(curso: string) {
  if (cursosSuperior.has(curso)) return gruposLecturaSuperior
  return cursosMedia.has(curso) ? gruposLecturaMedia : gruposLectura
}

export const frecuencias = [
  { id: 'N', nombre: 'Nunca', valor: 100 },
  { id: 'O', nombre: 'Ocasionalmente', valor: 200 },
  { id: 'F', nombre: 'Frecuentemente', valor: 300 },
  { id: 'S', nombre: 'Siempre', valor: 400 },
]

export const abreviaturaFrecuencia = (valor: number) => frecuencias.find(opcion => opcion.valor === valor)?.id ?? ''
export const nombreFrecuencia = (valor: number) => frecuencias.find(opcion => opcion.valor === valor)?.nombre ?? ''

export function leerFrecuencia(texto: string): number | null | undefined {
  const limpio = texto.trim().toLocaleUpperCase('es')
  if (!limpio) return null
  return frecuencias.find(({ id, nombre, valor }) =>
    limpio === id || limpio === nombre.toLocaleUpperCase('es') || limpio === String(valor / 100))?.valor
}

// Umbrales de la aplicación de escritorio UEEH, con las nueve observaciones completas.
const escalaCivica = [
  [35, 'A+'], [33, 'A-'], [30, 'B+'], [27, 'B-'], [20, 'C+'],
  [18, 'C-'], [15, 'D+'], [13, 'D-'], [11, 'E+'], [9, 'E-'],
] as const

const escalaComportamiento = [
  [16, 'Transforma los desacuerdos en oportunidades de crecimiento y cooperación.'],
  [14, 'Se involucra y participa en iniciativas que favorecen la convivencia pacífica.'],
  [13, 'Demuestra habilidades para llegar a acuerdos y asumir compromisos.'],
  [6, 'Muestra limitaciones para llegar a acuerdos y asumir compromisos.'],
  [4, 'Requiere acompañamiento comportamental.'],
] as const

export function resultadoSocioemocional(puntaje: number, comportamiento: boolean) {
  return (comportamiento ? escalaComportamiento : escalaCivica).find(([minimo]) => puntaje >= minimo)?.[1] ?? ''
}
