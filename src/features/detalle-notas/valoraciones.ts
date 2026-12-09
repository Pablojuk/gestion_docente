import { bandasDeDesarrollo, escalaDesarrollo, perfilDeDesarrollo, type DestrezaAgregada } from '../../lib/cuaderno-desarrollo'
import { gruposHabilidades, lecturaDelCurso, nombreFrecuencia } from '../../lib/cuaderno-elemental'
import { orientacionDelCurso } from '../../lib/cuaderno-ovp'
import { aLetra, aplicarProyectoConsolidado, esSocioemocional, notaVisible, notasAplicadas, perfilDelCuaderno, resultadoDeFila, reglaDeMejora, tipos,
  type Insumo } from '../../lib/cuaderno-insumos'
import { valoracionEspecial } from '../boletines/calculo'
import type { InformeNotas } from './datos'

type Fila = { id: string; titulo: string; nota?: string; mejora?: string; aplicada?: string }
type Grupo = { id: string; titulo: string; filas: Fila[] }
const numero = (v?: number) => v === undefined ? undefined : notaVisible(v) + ' / 10'

export function valoracionesDelInforme(informe: InformeNotas): { grupos: Grupo[]; resultado: string | null; desarrollo: boolean } {
  const { curso_id, asignatura_id, notas, insumos } = informe
  if (perfilDeDesarrollo(curso_id, asignatura_id)) {
    const grupos = bandasDeDesarrollo(curso_id, asignatura_id).flatMap(banda => banda.ambitos.flatMap(ambito => {
      const id = banda.id + '-' + ambito.id
      const locales = (insumos as DestrezaAgregada[]).filter(d => d.grupo === id)
      const destrezas = [...ambito.destrezas, ...locales]
      if (!locales.length && !destrezas.some(d => notas[id + ':' + d.id] !== undefined)) return []
      const filas = destrezas.map(d => {
        const valor = notas[id + ':' + d.id]
        const escala = escalaDesarrollo.find(e => e.valores.some(v => v === valor))
        return { id: d.id, titulo: d.titulo, nota: escala ? valor + ' · ' + escala.nombre : undefined }
      })
      return [{ id, titulo: ambito.nombre + ' · ' + banda.nombre, filas }]
    }))
    return { grupos, resultado: null, desarrollo: true }
  }

  const perfil = perfilDelCuaderno(curso_id, asignatura_id)
  if (!perfil) return { grupos: [], resultado: null, desarrollo: false }
  const originales = Object.fromEntries(Object.entries(notas).filter((par): par is [string, number] => typeof par[1] === 'number'))
  const { insumos: columnas, notas: almacenadas, peso } = aplicarProyectoConsolidado(insumos as Insumo[], originales, informe.peso,
    perfil === 'numerico' ? informe.proyecto_consolidado : undefined)
  const aplicadas = perfil === 'numerico' ? notasAplicadas(columnas, almacenadas, informe.mejoras) : almacenadas
  const calculo = resultadoDeFila(perfil, columnas, aplicadas, peso)
  const nota = calculo.completo ? calculo.resultado : null
  const resultado = (nota === null ? null
    : perfil === 'numerico' ? numero(nota) ?? null
      : perfil === 'elemental' ? aLetra(nota) : valoracionEspecial(perfil, nota))
    ?? (perfil === 'elemental' ? informe.valoracion : null)
  const socioemocional = esSocioemocional(perfil)
  const porFrecuencia = socioemocional || perfil === 'ovp'
  const rubrica = perfil === 'lectura' ? lecturaDelCurso(curso_id) : perfil === 'ovp' ? orientacionDelCurso(curso_id) : null
  const ids = new Set(columnas.map(i => i.id))
  const visibles = socioemocional
    ? gruposHabilidades.map(g => ({ id: g.id, nombre: g.nombre, items: g.habilidades.filter(h => ids.has(h.id)) }))
    : rubrica ? rubrica.map(g => ({ id: g.id, nombre: g.nombre, items: g.indicadores }))
      : tipos.map(g => ({ id: g.id, nombre: g.nombre, items: columnas.filter(i => i.tipo === g.id) }))

  const grupos = visibles.filter(g => g.items.length > 0).map(grupo => ({
    id: grupo.id, titulo: grupo.nombre, filas: grupo.items.map(insumo => {
      const base = almacenadas[insumo.id]
      const mejora = informe.mejoras[insumo.id]
      const tipo = columnas.find(i => i.id === insumo.id)?.tipo
      const efectiva = perfil === 'numerico' && tipo && mejora !== undefined && reglaDeMejora(tipo, base)
      return {
        id: insumo.id, titulo: insumo.titulo,
        nota: base === undefined ? undefined : porFrecuencia ? nombreFrecuencia(base) : perfil === 'elemental' ? aLetra(base) : numero(base),
        mejora: efectiva ? numero(mejora) : undefined,
        aplicada: efectiva ? numero(aplicadas[insumo.id]) : undefined,
      }
    }),
  }))
  if (perfil === 'elemental' && informe.valoracion && !calculo.completo) {
    grupos.push({ id: 'directa', titulo: 'Registro cualitativo', filas: [{
      id: 'valoracion-directa', titulo: 'Valoración directa', nota: informe.valoracion, mejora: undefined, aplicada: undefined,
    }] })
  }
  return { grupos, resultado, desarrollo: false }
}
