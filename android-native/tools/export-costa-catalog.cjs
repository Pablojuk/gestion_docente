// Receives the compiled src/lib modules from the approved web revision.
const { resolve } = require('node:path')
const { gruposHabilidades, lecturaDelCurso, cursosElementales, cursosMedia, cursosSuperior, frecuencias } =
  require(resolve(process.argv[2], 'cuaderno-elemental.js'))
const { bandasDeDesarrollo, escalaDesarrollo } = require(resolve(process.argv[2], 'cuaderno-desarrollo.js'))
const { orientacionDelCurso } = require(resolve(process.argv[2], 'cuaderno-ovp.js'))
const { resultadoSocioemocional } = require(resolve(process.argv[2], 'cuaderno-elemental.js'))

const lectura = Object.fromEntries([...cursosElementales, ...cursosMedia, ...cursosSuperior]
  .map(curso => [curso, lecturaDelCurso(curso).flatMap(g => g.indicadores)]))
const ovp = Object.fromEntries([...cursosSuperior].map(curso => [curso, orientacionDelCurso(curso).flatMap(g => g.indicadores)]))
const desarrollo = Object.fromEntries(['CUR-INI1/CIA', 'CUR-INI2/CIA', 'CUR-PREP/CIA', 'CUR-PREP/006', 'CUR-PREP/007']
  .map(key => { const [curso, materia] = key.split('/'); return [key, bandasDeDesarrollo(curso, 'ASIG-' + materia)] }))
const escalas = (min, max, paso, calcular) => {
  const niveles = []
  for (let x = min; x <= max; x += paso) {
    const descripcion = calcular(x)
    if (niveles.at(-1)?.descripcion !== descripcion) niveles.push({ minimo: x, descripcion })
  }
  return niveles
}

process.stdout.write(JSON.stringify({
  gruposHabilidades, lectura, ovp, desarrollo, escalaDesarrollo, frecuencias,
  civica: escalas(9, 36, 1, p => resultadoSocioemocional(p, false)),
  comportamiento: escalas(4, 16, 0.5, p => resultadoSocioemocional(p, true)),
}, null, 2) + '\n')
