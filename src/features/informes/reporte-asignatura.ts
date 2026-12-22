import { aLetra, equivalenciaAcademica, notasAplicadas, promedioDelParcial, type Insumo, type Parcial } from '../../lib/cuaderno-insumos'
import type { Logos } from '../../lib/logos'
import { escapar, grupoElemental } from '../boletines/plantilla'
import { sugerirTextos } from './sugerencias'

export type ReporteAsignatura = {
  clase: 'asignatura'
  alumno: string
  curso: string
  paralelo: string
  asignatura: string
  docentes: string | null
  institucion: string | null
  anio_inicio: number
  anio_fin: number
  trimestre: string
  parcial: Parcial
  elemental: boolean
  cualitativa: boolean
  editable: boolean
  insumos: Insumo[]
  notas: Record<string, number>
  mejoras: Record<string, number>
  textos: { observacion: string; recomendacion: string; revision: number } | null
}

export function resumirReporte(reporte: ReporteAsignatura) {
  const notas = reporte.elemental ? reporte.notas : notasAplicadas(reporte.insumos, reporte.notas, reporte.mejoras)
  const promedio = promedioDelParcial(reporte.insumos, notas, reporte.parcial)
  const evaluados = reporte.insumos.filter(insumo => notas[insumo.id] !== undefined).length
  const completo = evaluados > 0 && evaluados === reporte.insumos.length
  return { notas, promedio, evaluados, completo, sugerencia: sugerirTextos(promedio, completo, reporte.cualitativa) }
}

const mostrarNota = (nota: number | null | undefined, elemental: boolean) => nota == null ? 'Pendiente'
  : elemental ? aLetra(nota) ?? 'Pendiente' : (nota / 100).toFixed(2).replace('.', ',')

export function renderizarReporteAsignatura(reporte: ReporteAsignatura, logos: Logos) {
  const { notas, promedio, evaluados, completo, sugerencia } = resumirReporte(reporte)
  const textos = reporte.textos ?? sugerencia
  const titulo = 'Reporte de notas · ' + reporte.asignatura
  const rendimiento = promedio === null ? '' : reporte.cualitativa
    ? grupoElemental(aLetra(promedio))?.titulo : equivalenciaAcademica(promedio)?.descripcion
  const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${escapar(titulo)}</title><style>
  @page{size:A4;margin:15mm}*{box-sizing:border-box}
  body{font:14px/1.5 system-ui,sans-serif;color:#172744;background:white;margin:0}
  main{max-width:210mm;margin:auto;padding:24px}
  header{display:flex;gap:20px;align-items:center;border-bottom:3px solid #102d63;padding:0 0 16px}
  header img{height:68px;width:68px;object-fit:contain} header p,header h1{margin:0}
  h1{font-size:24px} h2{font-size:16px;margin:20px 0 8px;color:#102d63}
  dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;padding:10px 14px;background:#f1f5fb}
  dt{font-weight:700} dd{margin:0;overflow-wrap:anywhere}
  table{width:100%;border-collapse:collapse} th,td{border:1px solid #dbe4f2;text-align:left;padding:7px}
  th{background:#edf2fa} td:last-child{width:8em}
  .texto{white-space:pre-wrap;overflow-wrap:anywhere}
  @media print{main{padding:0}thead{display:table-header-group}tr{break-inside:avoid}h2{break-after:avoid}}
</style><main>
<header><img src="${escapar(logos.institucional)}" alt="Escudo institucional"><div>
<p>${escapar(reporte.institucion ?? 'Unidad Educativa Emiliano Hinostroza')}</p>
<h1>Reporte de notas por asignatura</h1></div></header>
<dl>
<div><dt>Estudiante</dt><dd>${escapar(reporte.alumno)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${escapar(reporte.curso)} · ${escapar(reporte.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${escapar(reporte.asignatura)}</dd></div>
<div><dt>Docente</dt><dd>${escapar(reporte.docentes ?? 'Pendiente')}</dd></div>
<div><dt>Período lectivo</dt><dd>${reporte.anio_inicio}–${reporte.anio_fin}</dd></div>
<div><dt>Corte</dt><dd>${escapar(reporte.trimestre)} · Parcial ${reporte.parcial}</dd></div>
</dl>
<h2>Actividades formativas</h2>
${reporte.insumos.length ? `<table><thead><tr><th>Actividad</th><th>Resultado</th></tr></thead><tbody>
${reporte.insumos.map(insumo => `<tr><td>${escapar(insumo.titulo)}</td><td>${mostrarNota(notas[insumo.id], reporte.cualitativa)}</td></tr>`).join('')}
</tbody></table>` : '<p>Las actividades del parcial están pendientes de registro.</p>'}
<p><strong>${reporte.cualitativa ? 'Valoración formativa' : 'Promedio formativo'}:</strong> ${mostrarNota(promedio, reporte.cualitativa)}
${rendimiento ? ' · ' + escapar(rendimiento) : ''}</p>
<p>Actividades valoradas: ${evaluados} de ${reporte.insumos.length}.${completo ? '' : ' Registro pendiente de completar.'}</p>
<h2>Observaciones pedagógicas</h2><p class="texto">${escapar(textos.observacion || 'Sin observación registrada.')}</p>
<h2>Recomendaciones para el acompañamiento</h2><p class="texto">${escapar(textos.recomendacion || 'Sin recomendación registrada.')}</p>
<p><strong>Responsable académico:</strong> ${escapar(reporte.docentes ?? 'Pendiente')}</p>
</main></html>`
  return { html, titulo, archivo: 'reporte-de-notas' }
}
