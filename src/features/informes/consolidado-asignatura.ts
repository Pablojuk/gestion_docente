import { aLetra, aplicarProyectoConsolidado, notaVisible, notasAplicadas, promedio, resultadoDeFila, type Perfil } from '../../lib/cuaderno-insumos'
import type { Logos } from '../../lib/logos'
import { escapar } from '../boletines/plantilla'
import type { InformeNotas } from '../detalle-notas/datos'
import estilos from './reporte-asignatura.css?inline'

const tipoInsumo = { aporte: 'Formativo', proyecto: 'Proyecto', evaluacion: 'Evaluación' }

function obtenerCorte(informe: InformeNotas, perfil: Perfil) {
  const insumos = informe.insumos.filter(i => 'tipo' in i)
  const notas = Object.fromEntries(Object.entries(informe.notas)
    .filter((entrada): entrada is [string, number] => typeof entrada[1] === 'number'))
  const aplicadas = perfil === 'numerico' ? notasAplicadas(insumos, notas, informe.mejoras) : notas
  const hoja = aplicarProyectoConsolidado(insumos, aplicadas, informe.peso, informe.proyecto_consolidado)
  const calculo = resultadoDeFila(perfil, hoja.insumos, hoja.notas, hoja.peso)
  const nota = calculo.completo ? calculo.resultado : null
  const valoracion = perfil === 'elemental'
    ? (nota === null ? informe.valoracion : aLetra(nota)) : null
  return { informe, insumos, notas: aplicadas, nota, valoracion, completo: nota !== null || Boolean(valoracion) }
}

export function resumirConsolidadoAsignatura(informes: InformeNotas[], perfil: Perfil, anual: boolean) {
  const cortes = informes.map(informe => obtenerCorte(informe, perfil))
  const completo = cortes.length === (anual ? 3 : 1) && cortes.every(corte => corte.completo)
  const promedioAnual = anual && completo && perfil === 'numerico'
    ? promedio(cortes.flatMap(corte => corte.nota === null ? [] : [corte.nota])) : null
  return { cortes, completo, promedioAnual }
}

export function renderizarConsolidadoAsignatura(
  informes: InformeNotas[], perfil: Perfil, anual: boolean, logos: Logos,
) {
  const base = informes[0]
  const { cortes, completo, promedioAnual } = resumirConsolidadoAsignatura(informes, perfil, anual)
  const alcance = anual ? 'Consolidado anual' : base.trimestre
  const titulo = 'Reporte de notas · ' + base.materia
  const elemental = perfil === 'elemental'
  const mostrar = (nota: number | undefined | null) =>
    nota == null ? 'Pendiente' : elemental ? aLetra(nota) : notaVisible(nota)
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow,noarchive">
<title>${escapar(titulo)}</title><style>${estilos}</style></head><body><main class="hoja">
<header class="membrete">
  <img src="${escapar(logos.institucional)}" alt="Escudo institucional">
  <div><h1>Reporte individual de notas por asignatura</h1><p>Período lectivo ${escapar(base.periodo)} · ${escapar(alcance)}</p></div>
  <img src="${escapar(logos.mineduc)}" alt="Ministerio de Educación">
</header>
<div class="franja"><strong>${elemental ? 'Básica Elemental' : 'Calificaciones por asignatura'}</strong><span>Documento individual confidencial</span></div>
<div class="contenido">
<section><h2>1. Datos informativos</h2><dl class="ficha">
<div><dt>Estudiante</dt><dd>${escapar(base.estudiante)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${escapar(base.curso)} · ${escapar(base.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${escapar(base.materia)}</dd></div>
</dl></section>
<section><h2>2. Resultados</h2><dl class="indicadores">
${cortes.map(c => `<div><dt>${escapar(c.informe.trimestre)}</dt><dd>${escapar(c.valoracion ?? mostrar(c.nota))}</dd></div>`).join('')}
${anual && !elemental ? `<div><dt>Promedio anual</dt><dd>${mostrar(promedioAnual)}</dd></div>` : ''}
</dl></section>
${cortes.map(c => `<section><h2>${escapar(c.informe.trimestre)} · Actividades</h2>
${c.insumos.length ? `<div class="tabla-scroll" tabindex="0" role="region" aria-label="Actividades de ${escapar(c.informe.trimestre)}"><table>
<thead><tr><th scope="col">Actividad o tema evaluado</th><th scope="col">Tipo</th><th scope="col">Calificación</th></tr></thead><tbody>
${c.insumos.map(i => `<tr><th scope="row">${escapar(i.titulo)}</th><td>${tipoInsumo[i.tipo]}</td><td>${mostrar(c.notas[i.id])}</td></tr>`).join('')}
</tbody></table></div>` : '<p class="sin-datos">Aún no hay actividades registradas.</p>'}
</section>`).join('')}
<footer><div class="firmas"><div>Docente de la asignatura</div><div>Rectorado</div><div>Representante legal · Recibí conforme</div></div>
<div class="pie"><span>Documento individual confidencial</span><span>${escapar(base.periodo)} · ${escapar(alcance)}</span></div></footer>
</div></main></body></html>`
  return { html, titulo, nombrePdf: anual ? 'reporte-de-notas-anual' : 'reporte-de-notas-trimestral', completo }
}
