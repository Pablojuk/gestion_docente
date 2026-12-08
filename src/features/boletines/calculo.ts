import { aLetra, notasAplicadas, resultadoDeFila, type Perfil } from '../../lib/cuaderno-insumos'
import { resultadoSocioemocional } from '../../lib/cuaderno-elemental'
import { valoracionOvp } from '../../lib/cuaderno-ovp'
import type { Alumno, DatosReporte, Trimestre } from './datos'

export function datosTrimestrales(datos: Pick<DatosReporte, 'cuadernos' | 'valoraciones'>, perfil: Perfil, alumno: Alumno, t: Trimestre | undefined, peso: number | null) {
  const hoja = datos.cuadernos.find(h => h.trimestre_id === t?.id_trimestre)
  const insumos = hoja?.insumos ?? []
  const originales = hoja?.notas[alumno.id] ?? {}
  const aplicadas = perfil === 'numerico' ? notasAplicadas(insumos, originales, hoja?.mejoras?.[alumno.id] ?? {}) : originales
  const calculo = resultadoDeFila(perfil, insumos, aplicadas, peso)
  const n = calculo.completo ? calculo.resultado : null
  const directa = perfil === 'elemental' ? datos.valoraciones.find(v => v.trimestre_id === t?.id_trimestre
    && v.matricula_id === alumno.id)?.valoracion : null
  return { n, oficial: (n === null ? null : aLetra(n)) ?? directa ?? null, calculo }
}

export function valoracionEspecial(perfil: Perfil, resultado: number | null) {
  if (resultado === null) return null
  if (perfil === 'ovp') return valoracionOvp(resultado)
  if (perfil === 'civica' || perfil === 'comportamiento') return resultadoSocioemocional(resultado, perfil === 'comportamiento')
  return aLetra(resultado)
}
