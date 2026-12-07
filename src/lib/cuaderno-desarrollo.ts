export type DestrezaDesarrollo = { id: string; titulo: string; codigo?: string }
export type DestrezaAgregada = DestrezaDesarrollo & { grupo: string }
export type HojaDesarrollo = { revision: number; insumos: DestrezaAgregada[]; notas: Record<string, Record<string, string>> }
export type AmbitoDesarrollo = { id: string; nombre: string; destrezas: DestrezaDesarrollo[] }
type BandaDesarrollo = { id: string; nombre: string; ambitos: AmbitoDesarrollo[] }

export const escalaDesarrollo = [
  { id: 'A', nombre: 'Alcanzado', valores: ['A', 'A+', 'A-', 'B+', 'B-'] },
  { id: 'EP', nombre: 'En proceso', valores: ['EP', 'C+', 'C-'] },
  { id: 'I', nombre: 'Iniciado', valores: ['I', 'D+', 'D-', 'E+', 'E-'] },
  { id: 'NE', nombre: 'No evaluado', valores: ['NE'] },
] as const

export function esCursoDeDesarrollo(curso: string) {
  return ['CUR-INI1', 'CUR-INI2', 'CUR-PREP'].includes(curso)
}

export function perfilDeDesarrollo(curso: string, asignatura: string) {
  return ((curso === 'CUR-INI1' || curso === 'CUR-INI2') && asignatura === 'ASIG-CIA')
    || (curso === 'CUR-PREP' && ['ASIG-CIA', 'ASIG-006', 'ASIG-007'].includes(asignatura))
}

export const fuentesDesarrollo = {
  'CUR-INI1': 'https://educacion.gob.ec/wp-content/uploads/downloads/2025/07/curriculo-nacional-primera-infancia.pdf#page=24',
  'CUR-INI2': 'https://educacion.gob.ec/wp-content/uploads/downloads/2025/07/Curriculo-priorizado-inicial.pdf#page=26',
  'CUR-PREP': 'https://educacion.gob.ec/wp-content/uploads/downloads/2025/07/Curriculo-Priorizado-Preparatoria.pdf#page=20',
} as Record<string, string>

const nombresPrimeraInfancia = [
  ['vinculo', 'Vinculación emocional y social'],
  ['civica', 'Cívica y Acompañamiento Integral'],
  ['entorno', 'Descubrimiento del medio natural y cultural'],
  ['lenguaje', 'Manifestación del lenguaje verbal y no verbal'],
  ['motricidad', 'Exploración del cuerpo y motricidad'],
] as const

const nombresInicial = [
  ['identidad', 'Identidad y Autonomía'],
  ['convivencia', 'Convivencia'],
  ['civica', 'Cívica y Acompañamiento Integral'],
  ['entorno', 'Relaciones con el medio natural y cultural'],
  ['matematica', 'Relaciones lógico-matemáticas'],
  ['lenguaje', 'Comprensión y expresión del lenguaje'],
  ['arte', 'Expresión artística'],
  ['motricidad', 'Expresión corporal y motricidad'],
] as const

// Descriptores breves de referencia. La docente puede agregar las destrezas de su planificación.
function inicial(
  id: string, nombre: string, ambitos: readonly (readonly [string, string])[], descriptores: string[][],
): BandaDesarrollo {
  return { id, nombre, ambitos: ambitos.map(([ambito, etiqueta], i) => ({
    id: ambito, nombre: etiqueta,
    destrezas: descriptores[i].map((titulo, pos) => ({ id: 'd' + (pos + 1), titulo })),
  })) }
}

const primeraInfancia = [
  inicial('23', '2 a 3 años', nombresPrimeraInfancia, [
    ['Dice cómo se llama cuando le preguntan', 'Nombra a las personas de su familia', 'Participa en su aseo con supervisión', 'Comunica sus gustos y busca consuelo cuando lo necesita'],
    ['Cuenta lo ocurrido con sus propios gestos o palabras', 'Practica hábitos sencillos de convivencia y cortesía', 'Cuida materiales y espacios durante el juego grupal'],
    ['Investiga las cualidades de objetos cercanos', 'Agrupa materiales de uso familiar', 'Reconoce animales y plantas de su entorno', 'Cuenta en orden hasta cinco durante el juego'],
    ['Se comunica con frases sencillas', 'Sigue indicaciones breves en una rutina', 'Nombra personajes u objetos de un cuento ilustrado', 'Disfruta y acompaña canciones o rimas sencillas'],
    ['Corre y cambia de dirección con mayor control', 'Salta con los dos pies', 'Ensarta piezas grandes y manipula objetos pequeños', 'Traza marcas con distintos materiales'],
  ]),
  inicial('12', '1 a 2 años', nombresPrimeraInfancia, [
    ['Repite su nombre al oírlo', 'Identifica a personas cercanas', 'Intenta asearse con ayuda'],
    ['Imita saludos y otras rutinas compartidas', 'Muestra afecto en juegos con otras personas', 'Señala o expresa cómo se siente'],
    ['Busca un objeto en su lugar habitual', 'Experimenta con sonidos y texturas de objetos', 'Explora elementos de su entorno con acompañamiento'],
    ['Combina gestos con palabras para pedir ayuda', 'Imita vocalizaciones y palabras familiares', 'Responde a indicaciones de una acción'],
    ['Da pasos con creciente independencia', 'Traslada y apila objetos', 'Toma objetos pequeños usando los dedos'],
  ]),
  inicial('612', '6 meses a 1 año', nombresPrimeraInfancia, [
    ['Reacciona cuando oye su nombre', 'Distingue a quienes lo cuidan', 'Busca ayuda o contacto ante una incomodidad'],
    ['Comunica necesidades mediante el llanto y otras señales'],
    ['Intenta recuperar un objeto que vio esconder', 'Agita o golpea un objeto para explorar su sonido'],
    ['Balbucea en interacción con otras personas', 'Responde con gestos al lenguaje familiar'],
    ['Se sienta con mayor estabilidad', 'Se desplaza hacia objetos de interés', 'Pasa juguetes de una mano a otra'],
  ]),
  inicial('06', 'Hasta 6 meses', nombresPrimeraInfancia, [
    ['Mira o mueve el cuerpo al escuchar su nombre', 'Responde a voces y rostros habituales', 'Expresa comodidad o malestar mediante su cuerpo'],
    ['Usa el llanto para comunicar necesidades'],
    ['Sigue con la mirada objetos que se mueven', 'Explora objetos cercanos con sus sentidos'],
    ['Emite sonidos durante el intercambio con una persona adulta', 'Reacciona a sonidos del entorno cercano'],
    ['Sostiene la cabeza progresivamente', 'Intenta alcanzar objetos al mover sus brazos'],
  ]),
]

const educacionInicial = [
  inicial('34', '3 a 4 años', nombresInicial, [
    ['Dice su nombre, edad y datos de su familia', 'Se reconoce por sus rasgos físicos', 'Manifiesta gustos y emociones con gestos o palabras', 'Realiza rutinas de aseo con ayuda cuando la necesita'],
    ['Se integra a juegos con otras niñas y niños', 'Practica turnos y reglas de convivencia sencillas', 'Reconoce diferencias y brinda ayuda a otras personas'],
    ['Saluda y da las gracias en su vida cotidiana', 'Nombra emociones y pide apoyo', 'Cuida los materiales que comparte'],
    ['Distingue plantas y animales cercanos', 'Reconoce alimentos habituales y participa en su cuidado', 'Colabora en acciones sencillas para cuidar el entorno'],
    ['Agrupa objetos por una característica', 'Identifica colores y algunas figuras', 'Cuenta objetos en situaciones de juego', 'Imita secuencias sencillas'],
    ['Se expresa con frases comprensibles', 'Sigue instrucciones de dos acciones', 'Describe imágenes y relata partes de un cuento', 'Disfruta rimas, canciones y juegos de palabras'],
    ['Representa situaciones en el juego simbólico', 'Prueba materiales para crear dibujos o figuras', 'Se mueve o canta siguiendo ritmos sencillos'],
    ['Salta, corre y se desplaza con coordinación', 'Mantiene el equilibrio en recorridos sencillos', 'Usa manos y dedos para manipular y ensartar materiales'],
  ]),
  inicial('45', '4 a 5 años', nombresInicial, [
    ['Comunica sus datos personales y de su familia', 'Explica lo que siente y por qué', 'Elige actividades y explica sus preferencias', 'Se ocupa de su higiene y sus pertenencias con autonomía creciente'],
    ['Sigue acuerdos y asume roles en juegos grupales', 'Propone reglas para jugar con otras personas', 'Reconoce necesidades ajenas y ofrece apoyo'],
    ['Propone acuerdos para resolver desacuerdos', 'Identifica formas respetuosas de expresar emociones', 'Colabora en el cuidado de recursos compartidos'],
    ['Compara características y necesidades de seres vivos', 'Reconoce manifestaciones culturales locales', 'Participa en acciones de protección del ambiente'],
    ['Continúa patrones de objetos o figuras', 'Relaciona cantidades y numerales en el juego', 'Agrupa y compara objetos por varias propiedades', 'Usa nociones de tiempo y espacio en sus rutinas'],
    ['Relata de manera ordenada experiencias y cuentos', 'Sigue indicaciones de varias acciones', 'Juega con rimas, sílabas y sonidos iniciales', 'Comunica ideas mediante dibujos y marcas propias'],
    ['Dramatiza historias con otras personas', 'Experimenta con técnicas gráficas y plásticas', 'Acompaña canciones con movimiento, percusión o ritmo'],
    ['Coordina su movimiento en circuitos y juegos', 'Lanza y recibe objetos con mayor control', 'Usa su mano con precisión en recortes y trazos', 'Distingue posiciones y lados durante el movimiento'],
  ]),
]

function codificado(id: string, nombre: string, items: [string, string][]): AmbitoDesarrollo {
  return { id, nombre, destrezas: items.map(([codigo, titulo], i) => ({ id: 'd' + (i + 1), codigo, titulo })) }
}

const artePreparatoria = codificado('arte', 'Educación Cultural y Artística', [
  ['ECA.1.1.1', 'Juega con movimientos y expresa cómo se siente'],
  ['ECA.1.1.5', 'Explora sabores, texturas, imágenes y sonidos en su entorno'],
  ['ECA.1.3.2', 'Comparte ideas y sentimientos sobre expresiones culturales de su comunidad'],
  ['ECA.1.3.4', 'Habla del significado de imágenes de su cultura visual'],
  ['ECA.1.1.2', 'Representa emociones e identidad al elegir personajes para jugar'],
  ['ECA.1.1.4', 'Crea imágenes para expresar experiencias personales'],
  ['ECA.1.6.7', 'Crea relatos sobre transporte que ayuda a cuidar el ambiente'],
  ['ECA.1.2.1', 'Dramatiza historias e imagina cómo se siente otro personaje'],
  ['ECA.1.2.5', 'Participa en construcciones para un espacio compartido'],
  ['ECA.1.2.7', 'Reconoce la imagen del grupo mediante juegos de observación'],
])

const fisicaPreparatoria = codificado('fisica', 'Educación Física', [
  ['EF.1.1.2', 'Reconoce reglas y roles y acuerda cómo jugar en grupo'],
  ['EF.1.1.4', 'Ajusta sus movimientos a los desafíos de los juegos'],
  ['EF.1.7.8', 'Participa en actividades corporales de expresión respetando acuerdos'],
  ['EF.1.2.1', 'Nombra las posiciones y posibilidades de movimiento de su cuerpo'],
  ['EF.1.2.3', 'Prueba varias maneras de desplazarse y coordinar sus movimientos'],
  ['EF.1.2.5', 'Acuerda medidas de cuidado durante las actividades motrices'],
  ['EF.1.3.1', 'Expresa sensaciones y emociones usando el cuerpo'],
  ['EF.1.3.2', 'Comunica con gestos, posturas y ritmos'],
  ['EF.1.3.5', 'Crea e interpreta mensajes corporales propios y de sus pares'],
  ['EF.1.3.6', 'Establece acuerdos para participar con bienestar en la expresión corporal'],
  ['EF.1.5.2', 'Explica cómo cambia lo que siente al moverse y al descansar'],
  ['EF.1.5.1', 'Descubre cómo puede mover distintas partes de su cuerpo'],
  ['EF.1.6.1', 'Reconoce cómo cuidar su cuerpo antes, durante y después del ejercicio'],
])

const integradaPreparatoria = [
  codificado('identidad', 'Identidad y Autonomía', [
    ['CS.1.1.7', 'Adopta hábitos de alimentación e higiene que le ayudan a cuidarse'],
    ['CS.1.1.8', 'Participa con iniciativa en actividades cotidianas'],
    ['CS.1.1.9', 'Asume responsabilidades en actividades individuales y compartidas'],
    ['CS.1.1.10', 'Reconoce situaciones de riesgo en espacios cotidianos'],
    ['CS.1.1.11', 'Aplica reglas de seguridad del centro educativo'],
    ['EFL.1.1.1', 'Responde en inglés preguntas sencillas sobre sí mismo'],
  ]),
  codificado('convivencia', 'Convivencia', [
    ['CS.1.2.4', 'Distingue conductas que favorecen o perjudican la convivencia'],
    ['CS.1.2.5', 'Practica acuerdos de respeto en distintos espacios'],
    ['CS.1.2.6', 'Reconoce y respeta diferencias entre personas'],
    ['CS.1.2.7', 'Reconoce responsabilidades y derechos propios y ajenos'],
    ['CS.1.2.10', 'Dialoga para resolver desacuerdos con ayuda cuando la necesita'],
  ]),
  codificado('civica', 'Cívica y Acompañamiento Integral', [
    ['CAI.1.2.1', 'Habla de los valores y creencias que conoce en su familia'],
    ['CAI.1.2.2', 'Reconoce qué hace bien y lo usa para adaptarse a nuevos retos'],
    ['CAI.1.2.3', 'Expresa sus emociones y practica maneras de regularlas durante el día'],
  ]),
  codificado('entorno', 'Descubrimiento y comprensión del medio natural y cultural', [
    ['CN.1.3.1', 'Diferencia seres vivos de objetos sin vida'],
    ['CN.1.3.3', 'Distingue animales domésticos y silvestres del entorno'],
    ['CN.1.3.4', 'Reconoce plantas de su entorno mediante la observación'],
    ['CN.1.3.5', 'Propone cuidados para los espacios donde viven plantas y animales'],
    ['CS.1.3.1', 'Identifica espacios de su vivienda y escuela'],
    ['CS.1.3.6', 'Habla de lugares y tradiciones de la comunidad'],
  ]),
  codificado('matematica', 'Relaciones lógico-matemáticas', [
    ['M.1.4.1', 'Distingue los colores primarios'],
    ['M.1.4.2', 'Identifica si los objetos están a la derecha o a la izquierda'],
    ['M.1.4.6', 'Forma grupos de objetos según características comunes'],
    ['M.1.4.8', 'Describe y continúa patrones con materiales del entorno'],
    ['M.1.4.13', 'Cuenta colecciones de objetos en situaciones familiares'],
    ['M.1.4.14', 'Une cantidades de objetos con el numeral que las representa'],
    ['M.1.4.21', 'Identifica figuras en objetos cercanos'],
    ['M.1.4.36', 'Resuelve situaciones simples de agregar y quitar'],
  ]),
  codificado('lenguaje', 'Comprensión y expresión oral y escrita', [
    ['LL.1.5.1', 'Anticipa de qué trata un texto observando sus pistas visuales'],
    ['LL.1.5.5', 'Estructura lo que dice para que otras personas lo comprendan'],
    ['LL.1.5.6', 'Ajusta voz, gestos y vocabulario a la situación en que habla'],
    ['LL.1.5.16', 'Experimenta con sonidos para formar palabras'],
    ['LL.1.5.17', 'Expresa sus ideas mediante sus propios recursos de escritura'],
    ['LL.1.5.20', 'Escucha y disfruta textos literarios'],
    ['LL.1.5.22', 'Representa escenas de historias escuchadas'],
  ]),
  codificado('arte', 'Comprensión y expresión artística', [
    ['ECA.1.6.2', 'Representa experiencias personales con materiales gráficos y plásticos'],
    ['ECA.1.6.3', 'Asume personajes en dramatizaciones con sus pares'],
    ['ECA.1.6.4', 'Expresa reacciones ante el arte y las tradiciones de su entorno'],
    ['ECA.1.6.5', 'Utiliza el canto y la expresión corporal para comunicar'],
  ]),
  codificado('motricidad', 'Expresión corporal', [
    ['EF.1.7.1', 'Comunica sensaciones y emociones por medio de movimientos'],
    ['EF.1.7.2', 'Combina ritmos, posturas y gestos al expresar una idea'],
    ['EF.1.7.5', 'Improvisa mensajes con su cuerpo de forma individual o en grupo'],
    ['EF.1.7.6', 'Llega a acuerdos para participar en juegos de expresión corporal'],
  ]),
]

export function bandasDeDesarrollo(curso: string, asignatura: string): BandaDesarrollo[] {
  if (curso === 'CUR-INI1') return primeraInfancia
  if (curso === 'CUR-INI2') return educacionInicial
  const ambitos = asignatura === 'ASIG-006' ? [artePreparatoria]
    : asignatura === 'ASIG-007' ? [fisicaPreparatoria] : integradaPreparatoria
  return [{ id: 'prep', nombre: '5 a 6 años', ambitos }]
}
