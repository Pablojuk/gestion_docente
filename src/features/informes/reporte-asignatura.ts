import { aLetra, equivalenciaAcademica, equivalenciasAcademicas, notasAplicadas, promedioDelParcial, type Insumo, type Parcial } from '../../lib/cuaderno-insumos'
import type { Logos } from '../../lib/logos'
import { categoriasElemental, escapar, grupoElemental } from '../boletines/plantilla'
import { sugerirTextos } from './sugerencias'
import estilos from './reporte-asignatura.css?inline'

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
  emitido_en?: string
  comportamiento?: string | null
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


function equivalencia(nota: number | undefined, cualitativa: boolean) {
  if (nota == null) return null
  return cualitativa ? grupoElemental(aLetra(nota))?.titulo : equivalenciaAcademica(nota)?.descripcion
}

function grafico(reporte: ReporteAsignatura, notas: Record<string, number>, evaluados: number) {
  if (!evaluados) return '<p class="sin-datos">Aún no hay insumos evaluados para este parcial.</p>'
  if (reporte.cualitativa) {
    return categoriasElemental.map(categoria => {
      const cantidad = reporte.insumos.filter(i => grupoElemental(aLetra(notas[i.id]))?.clave === categoria.clave).length
      return `<div class="barra-fila"><span>${categoria.corto}</span><div class="pista" aria-hidden="true">
        <span class="barra ${categoria.clave}" style="width:${100 * cantidad / evaluados}%"></span></div>
        <strong>${cantidad} de ${evaluados}</strong></div>`
    }).join('')
  }
  return `<p class="acotacion"><span class="marca">┊</span> Referencia de desempeño: 7,00 sobre 10</p>` +
    reporte.insumos.map((insumo, indice) => {
      const nota = notas[insumo.id]
      return `<div class="barra-fila"><span>${indice + 1}. ${escapar(insumo.titulo)}</span><div class="pista numerica" aria-hidden="true">
        <span class="barra ${nota < 700 ? 'inicio' : 'alcanzado'}" style="width:${nota == null ? 0 : Math.max(0, Math.min(100, nota / 10))}%"></span></div>
        <strong>${mostrarNota(nota, false)}</strong></div>`
    }).join('')
}

export function renderizarReporteAsignatura(reporte: ReporteAsignatura, logos: Logos) {
  const { notas, promedio, evaluados, completo, sugerencia } = resumirReporte(reporte)
  const textos = reporte.textos ?? sugerencia
  const textoExtenso = textos.observacion.length + textos.recomendacion.length > 500
    || (textos.observacion + textos.recomendacion).split('\n').length > 6
  const titulo = 'Reporte de notas · ' + reporte.asignatura
  const modelo = reporte.elemental ? 'Modelo A · Básica Elemental' : 'Modelo B · Básica Media, Superior y Bachillerato'
  const corte = `${escapar(reporte.trimestre)} · Parcial ${reporte.parcial}`
  const anios = `${reporte.anio_inicio}–${reporte.anio_fin}`
  const fecha = reporte.emitido_en ? new Intl.DateTimeFormat('es-EC', { dateStyle: 'long', timeZone: 'America/Guayaquil' })
    .format(new Date(reporte.emitido_en)) : null
  const resultado = equivalencia(promedio ?? undefined, reporte.cualitativa)
  const valores = reporte.insumos.map(i => notas[i.id]).filter(n => n != null)
  const desglose = reporte.cualitativa ? categoriasElemental.map(c => `${c.corto}: ${valores.filter(n => grupoElemental(aLetra(n))?.clave === c.clave).length}`).join(' · ')
    : valores.length ? `${mostrarNota(Math.max(...valores), false)} / ${mostrarNota(Math.min(...valores), false)}` : 'Pendiente'
  const escala = reporte.cualitativa ? categoriasElemental.map(c => [c.letras.join(', '), c.titulo])
    : equivalenciasAcademicas.map(e => [e.codigo + ' · ' + e.rango, e.descripcion])
  const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow,noarchive">
<title>${escapar(titulo)}</title><style>${estilos}</style></head><body><main class="hoja">
<header class="membrete">
  <img src="${escapar(logos.institucional)}" alt="Escudo institucional">
  <div><p class="institucion">${escapar(reporte.institucion ?? 'Unidad Educativa Emiliano Hinostroza')}</p>
  <h1>Reporte individual de notas por asignatura</h1><p>Período lectivo ${anios} · ${corte}</p></div>
  <img src="${escapar(logos.mineduc)}" alt="Ministerio de Educación">
</header>
<div class="franja"><strong>${modelo}</strong><span>Documento individual confidencial</span></div>
<div class="contenido">
<section><h2>1. Datos informativos</h2><dl class="ficha">
<div><dt>Estudiante</dt><dd>${escapar(reporte.alumno)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${escapar(reporte.curso)} · ${escapar(reporte.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${escapar(reporte.asignatura)}</dd></div>
<div><dt>Docente de la asignatura</dt><dd>${escapar(reporte.docentes ?? 'No registrado')}</dd></div>
<div><dt>Período lectivo</dt><dd>${anios}</dd></div><div><dt>Corte</dt><dd>${corte}</dd></div>
${fecha ? `<div><dt>Emisión</dt><dd>${escapar(fecha)}</dd></div>` : ''}
</dl></section>
<dl class="indicadores">
<div><dt>${reporte.cualitativa ? 'Valoración formativa' : 'Promedio formativo'}</dt><dd>${mostrarNota(promedio, reporte.cualitativa)}</dd>${resultado ? `<small>${escapar(resultado)}</small>` : ''}</div>
<div><dt>Insumos evaluados</dt><dd>${evaluados} de ${reporte.insumos.length}</dd></div>
<div><dt>${reporte.cualitativa ? 'Distribución por nivel' : 'Mayor / menor calificación'}</dt><dd>${desglose}</dd></div>
<div><dt>Estado del parcial</dt><dd>${completo ? 'Completo' : 'Pendiente'}</dd></div>
</dl>
<section><h2>2. Desglose de insumos formativos</h2>
<p class="acotacion">Aportes formativos de ${escapar(reporte.asignatura)} · ${corte}</p>
${reporte.insumos.length ? `<div class="tabla-scroll" tabindex="0" role="region" aria-label="Desglose de insumos formativos"><table>
<colgroup><col style="width:5%"><col style="width:10%"><col style="width:23%"><col style="width:12%"><col style="width:11%"><col style="width:17%"><col style="width:22%"></colgroup>
<thead><tr><th scope="col">N.º</th><th scope="col">Tipo</th><th scope="col">Actividad o tema evaluado</th><th scope="col">Modalidad</th><th scope="col">Calificación</th><th scope="col">Equivalencia</th><th scope="col">Observación del docente</th></tr></thead><tbody>
${reporte.insumos.map((i, indice) => {
  const nota = notas[i.id]
  const nivel = nota == null ? 'pendiente' : reporte.cualitativa ? grupoElemental(aLetra(nota))?.clave : equivalenciaAcademica(nota)?.codigo
  return `<tr><td>${indice + 1}</td><td>Formativo</td><th scope="row">${escapar(i.titulo)}</th><td>No registrada</td>
    <td><strong class="nota ${nivel ?? ''}">${mostrarNota(nota, reporte.cualitativa)}</strong></td>
    <td>${escapar(equivalencia(nota, reporte.cualitativa) ?? 'Pendiente')}</td><td>No registrada</td></tr>`
}).join('')}
</tbody></table></div>` : '<p class="sin-datos">Las actividades del parcial están pendientes de registro.</p>'}
${reporte.cualitativa ? '<p class="acotacion">La valoración se expresa en escala cualitativa.</p>' : '<p class="acotacion">El promedio usa los insumos evaluados y se expresa con dos decimales truncados.</p>'}
</section>
<section><h2>3. Desempeño individual por insumo</h2><div class="grafico">${grafico(reporte, notas, evaluados)}</div></section>
<section><h2>4. Escala ${reporte.cualitativa ? 'cualitativa' : 'cuantitativa'} de referencia</h2><dl class="escala">
${escala.map(([clave, descripcion]) => `<div><dt>${escapar(clave)}</dt><dd>${escapar(descripcion)}</dd></div>`).join('')}
</dl></section>
<section><h2>5. Observaciones pedagógicas y acompañamiento en casa</h2>
<div class="pedagogia${textoExtenso ? ' pedagogia-extensa' : ''}"><div><h3>Observaciones pedagógicas de la asignatura</h3><p>${escapar(textos.observacion || 'Sin observación registrada.')}</p></div>
<div><h3>Recomendaciones para el acompañamiento en casa</h3><p>${escapar(textos.recomendacion || 'Sin recomendación registrada.')}</p></div></div></section>
${reporte.comportamiento ? `<section><h2>6. Comportamiento cualitativo observado en clase</h2><p class="texto">${escapar(reporte.comportamiento)}</p></section>` : ''}
<footer><div class="firmas"><div><strong>${escapar(reporte.docentes ?? '')}</strong>Docente de la asignatura</div>
<div>Rectorado</div><div>Representante legal · Recibí conforme</div></div>
<div class="pie"><span>UEEH · Documento individual confidencial</span><span>${anios} · ${corte}</span></div></footer>
</div></main></body></html>`
  return { html, titulo, archivo: 'reporte-de-notas' }
}
