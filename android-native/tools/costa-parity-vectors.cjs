const { resolve } = require('node:path')
const { resultadoDeFila, aplicarProyectoConsolidado, promedioDelParcial, notasAplicadas } =
  require(resolve(process.argv[2], 'cuaderno-insumos.js'))

const insumos = [
  { id: 'a', titulo: 'Aporte 1', tipo: 'aporte', parcial: 1 },
  { id: 'b', titulo: 'Aporte 2', tipo: 'aporte', parcial: 1 },
  { id: 'c', titulo: 'Aporte 3', tipo: 'aporte', parcial: 2 },
  { id: 'p', titulo: 'Proyecto', tipo: 'proyecto' },
  { id: 'e', titulo: 'Evaluación', tipo: 'evaluacion' },
  { id: 'f', titulo: 'Examen', tipo: 'evaluacion' },
]
const primerRegistro = { a: 600, b: 801, c: 900, p: 755, e: 849, f: 1000 }
const scenarios = [
  ['elemental', insumos.slice(0, 3), primerRegistro, {}, null],
  ['elemental', insumos.slice(0, 3), { a: 850, c: 1000 }, {}, null],
  ['numerico', insumos, primerRegistro, { a: 901, e: 1000 }, 15],
  ['numerico', insumos, primerRegistro, { a: 901, e: 1000 }, 20],
  ['numerico', insumos, primerRegistro, { a: 901, e: 1000 }, null, 802],
  ['numerico', insumos, primerRegistro, { a: 901, e: 1000 }, null],
  ['numerico', insumos, { a: 801, c: 1000, e: 700, f: 1000 }, { e: 950 }, 10, 801],
  ['numerico', insumos, { a: 699, b: 500, c: 901, p: 699, e: 700, f: 900 }, { a: 998, p: 900, e: 800, f: 950 }, 20],
  ['numerico', insumos, { a: 999, b: 1000, c: 1000, p: 1000, e: 1000, f: 1000 }, {}, 30],
]
const vectors = scenarios.map(([perfil, columnas, notas, mejoras, peso, proyecto]) => {
  const aplicadas = perfil === 'numerico' ? notasAplicadas(columnas, notas, mejoras) : notas
  const efectiva = aplicarProyectoConsolidado(columnas, aplicadas, peso, proyecto)
  const r = resultadoDeFila(perfil, efectiva.insumos, efectiva.notas, efectiva.peso)
  const result = [
    promedioDelParcial(columnas, aplicadas, 1),
    promedioDelParcial(columnas, aplicadas, 2),
    r.promAportes,
    r.ponderacion?.formativa ?? null,
    r.ponderacion?.sumativa ?? null,
    r.resultado,
  ]
  return { perfil, columnas, notas, mejoras, peso, proyecto, result }
})
process.stdout.write(JSON.stringify(vectors, null, 2) + '\n')
