import { aLetra, equivalenciaAcademica, equivalenciasAcademicas, escalaElemental, notaVisible } from '../../lib/cuaderno-insumos'
import { estilosTablasDocumentoMovil, prepararTablasDocumento } from '../documentos/vista-movil'

const plantillas = import.meta.glob<string>('./plantillas/*.html', { query: '?raw', import: 'default' })
const plantillasPreparadas = new Map<string, Promise<string>>()

export function nombreDePdf(...partes: string[]) {
  return partes.map(parte => parte.replace(/[<>:"/\\|?*]/g, ' ').replace(/\s+/g, ' ').trim().replace(/\.+$/, ''))
    .filter(Boolean).join(' - ')
}

type Celda = string | number | null | undefined
export function escapar(texto: Celda) {
  return String(texto ?? '').replace(/[&<>"']/g, letra => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[letra]!)
}
export const celda = (valor: Celda, clase = '') => `<td${clase ? ` class="${clase}"` : ''}>${escapar(valor ?? '—')}</td>`
export const nota = (valor: number | null, clase = '') =>
  celda(valor === null ? null : notaVisible(valor), [clase, valor === null ? 'sin-datos' : ''].filter(Boolean).join(' '))
export const letra = (n: number | null) => n === null ? null : aLetra(n)
export const equivalencia = (n: number | null) => n === null ? null : equivalenciaAcademica(n)?.codigo
export const pct = (valor: number, total: number) => total === 0 ? '—' : notaVisible(Math.round(10000 * valor / total)) + ' %'
export const fila = (celdas: string[], clase = '') => `<tr${clase ? ` class="${clase}"` : ''}>${celdas.join('')}</tr>`
export const filaAlumno = (n: number, nombre: string, valores: string[]) => fila([celda(n + 1), celda(nombre, 'nomina'), ...valores])
export const sinFilas = (columnas: number) => `<tr><td class="sin-datos" colspan="${columnas}">Sin estudiantes matriculados</td></tr>`

const gruposElemental = [
  { clave: 'alcanzado', corto: 'Alcanzado', titulo: 'Destreza o aprendizaje alcanzado', letras: ['A+', 'A-', 'B+'] },
  { clave: 'proceso', corto: 'En proceso', titulo: 'Destreza o aprendizaje en proceso de desarrollo', letras: ['B-', 'C+', 'C-'] },
  { clave: 'inicio', corto: 'Iniciado', titulo: 'Destreza o aprendizaje iniciado', letras: ['D+', 'D-', 'E+', 'E-'] },
]
export const grupoElemental = (valor: string | null | undefined) => gruposElemental.find(g => valor && g.letras.includes(valor))
export const colores = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444', '#a78bfa', '#0891b2', '#f97316', '#e879a4', '#be6a88', '#936b92']
type Categoria = { clave: string; titulo: string; corto?: string; color?: string; rango?: string }
export const escalaPorLetra = [...escalaElemental].reverse().map(clave => ({ clave, titulo: clave }))
export const categoriasElemental = gruposElemental
export const categoriasAcademicas = equivalenciasAcademicas.map(e => ({ clave: e.codigo, titulo: e.descripcion, corto: e.codigo, rango: e.rango }))
export const categoriasAnual = [
  { clave: 'aprobado', titulo: 'Total aprobados', corto: 'Aprobados', color: colores[0] },
  { clave: 'reprobado', titulo: 'Total reprobados', corto: 'Reprobados', color: colores[3] },
]

export function estadisticas(categorias: Categoria[], valores: (string | null | undefined)[], formato: 'normal' | 'especial' | 'asistencia' | 'academico' | 'anual' = 'normal') {
  const conteos = new Map<string, number>()
  for (const valor of valores) if (valor) conteos.set(valor, (conteos.get(valor) ?? 0) + 1)
  const registrados = categorias.reduce((suma, categoria) => suma + (conteos.get(categoria.clave) ?? 0), 0)
  const total = formato === 'anual' || formato === 'asistencia' ? registrados : valores.length
  const datos = categorias.map((c, i) => ({
    ...c, color: c.color ?? colores[i % colores.length], cantidad: conteos.get(c.clave) ?? 0,
  }))
  const filas = datos.map(c => {
    const p = celda(pct(c.cantidad, total), 'c-pct')
    if (formato === 'academico') return fila([celda(c.titulo, 'l-desc'), celda(c.rango), celda(`${c.clave} (${c.cantidad})`), p])
    if (formato === 'anual') return fila([celda(c.titulo, 'l-desc'), celda(null), celda(c.cantidad), p])
    const nombre = formato === 'asistencia'
      ? `<td class="s-desc"><span class="dot" style="background:${c.color}"></span>${escapar(c.titulo)}</td>`
      : `<td class="c-escala"><span class="dot-escala" style="background:${c.color}"></span>${escapar(c.titulo)}</td>`
    return fila([nombre, celda(c.cantidad, 'c-cantidad'), p])
  })
  if (formato === 'normal' || formato === 'asistencia') {
    filas.push(fila([celda(formato === 'asistencia' ? 'TOTAL REGISTROS' : 'TOTAL ESTUDIANTES'),
      celda(total), celda(pct(registrados, total))], 'total'))
  }
  return {
    filas: filas.join(''), total, porcentaje: pct(registrados, total),
    grafico: grafico(datos, total, formato === 'academico' || formato === 'anual'),
  }
}

function grafico(datos: (Categoria & { cantidad: number; color: string })[], total: number, pastel: boolean) {
  const contenido = total === 0 || !datos.some(d => d.cantidad)
    ? '<text x="190" y="72" text-anchor="middle" font-size="12">Sin registros</text>'
    : pastel ? graficoCircular(datos) : graficoBarras(datos, total)
  return `<svg id="bar-chart" class="boletin-grafico" xmlns="http://www.w3.org/2000/svg"
    role="img" aria-label="Distribución de resultados" width="100%" height="138" viewBox="0 0 380 140">${contenido}</svg>`
}

function graficoCircular(datos: (Categoria & { cantidad: number; color: string })[]) {
  const total = datos.reduce((suma, d) => suma + d.cantidad, 0)
  let desplazamiento = 0
  return datos.map((d, i) => {
    const porcion = 100 * d.cantidad / total
    const circulo = porcion > 0 ? `<circle cx="104" cy="70" r="50" fill="none" stroke="${d.color}" stroke-width="32"
      pathLength="100" stroke-dasharray="${porcion} ${100 - porcion}" stroke-dashoffset="${-desplazamiento}"
      transform="rotate(-90 104 70)"/>` : ''
    desplazamiento += porcion
    const y = 34 + i * 23
    return circulo + `<rect x="195" y="${y - 9}" width="10" height="10" rx="2" fill="${d.color}"/>
      <text x="212" y="${y}" font-size="12">${escapar(d.corto ?? d.titulo)} · ${d.cantidad}</text>`
  }).join('')
}

function graficoBarras(datos: (Categoria & { cantidad: number; color: string })[], total: number) {
  const espacio = 350 / datos.length
  const ancho = Math.min(espacio * 0.65, 54)
  return '<path d="M15 106H365" stroke="#b7c8dd"/>' + datos.map((d, i) => {
    const x = 15 + espacio * (i + 0.5)
    const alto = 77 * d.cantidad / total
    return `<rect x="${x - ancho / 2}" y="${106 - alto}" width="${ancho}" height="${alto}" rx="3" fill="${d.color}">
      <title>${escapar(d.titulo)} · ${d.cantidad}</title></rect>
      <text x="${x}" y="${100 - alto}" text-anchor="middle" font-size="9">${escapar(pct(d.cantidad, total))}</text>
      <text x="${x}" y="122" text-anchor="middle" font-size="9">${escapar(d.corto ?? d.clave)}</text>`
  }).join('')
}

const columnasCualitativas: Record<string, number[]> = {
  reporte_trimestral: [7], reporte_trimestral_simplificado: [3],
  reporte_anual: [3, 5, 7, 9, 12], reporte_anual_simplificado: [3, 5, 7, 9],
  reporte_anual_simplificado_egb: [3, 5, 7, 9],
  reporte_animacion_lectura: [3, 4], reporte_orientacion_vocacional: [2], reporte_cualitativo_anual: [2],
}

function aplicarInsignias(doc: Document, archivo: string, comportamiento?: boolean) {
  const columnas = comportamiento ? [] : columnasCualitativas[archivo] ?? []
  const especial = ['reporte_animacion_lectura', 'reporte_orientacion_vocacional', 'reporte_cualitativo_anual'].includes(archivo)
  const niveles: Record<string, string> = especial ? { A: 'a', B: 'b', C: 'c', D: 'd', E: 'e' }
    : { A: 'dar', B: 'aar', C: 'paar', D: 'naar', E: 'naar', DA: 'dar', AA: 'aar', PA: 'paar', NA: 'naar' }
  doc.querySelectorAll<HTMLTableRowElement>('table.principal tbody tr').forEach(row => {
    for (const columna of columnas) {
      const td = row.cells[columna]
      const texto = td?.textContent.trim()
      const nivel = texto ? niveles[texto.replace(/[+-]$/, '')] : undefined
      if (!nivel) continue
      const badge = doc.createElement('span')
      badge.className = 'badge-nota nivel-' + nivel
      badge.textContent = texto
      td.replaceChildren(badge)
    }
  })
}

const camposHtml = new Set(['rows_html', 'logros_rows_html', 'estadistica_rows_html', 'stats_rows_html',
  'estudiantes_rows_html', 'ambitos_html', 'chart_svg', 'logo_inst_html', 'logo_mineduc_html', 'escala_html'])

type Campos = Record<string, Celda>
export async function documento(archivo: string, hojas: Campos[], titulo: string, opcion?: { comportamiento?: boolean; provisional?: boolean }) {
  const ruta = `./plantillas/${archivo}.html`
  let carga = plantillasPreparadas.get(ruta)
  if (!carga) {
    carga = plantillas[ruta]().then(html => html
      .replace(/<script\b[^>]*>[\s\S]*?(?:<\/script>|$)/gi, '')
      .replace(/\s(?:onerror|onclick)="[^"]*"/gi, '')
      .replace(/(<tbody id="tbody-cualitativa">)[\s\S]*?(<\/tbody>)/, '$1[[estudiantes_rows_html]]$2')
      .replace(/(<tbody id="tbody-stats">)[\s\S]*?(<\/tbody>)/, '$1[[stats_rows_html]]$2')
      .replace(/{{ rector if rector else '____________________' }}/g, '[[rector]]')
      .replace(/{{ stats\.total_n \| default\('0'\) }}/g, '[[stats_total_n]]')
      .replace(/{{ stats\.total_p \| default\('0,00%'\) }}/g, '[[stats_total_p]]')
      .replace(/<svg id="bar-chart"[^>]*><\/svg>/g, '[[chart_svg]]'),
    ).catch(error => {
      plantillasPreparadas.delete(ruta)
      throw error
    })
    plantillasPreparadas.set(ruta, carga)
  }
  const plantilla = (await carga)
    .replace(/{% if show_cual_column %}([\s\S]*?){% endif %}/g, (_, contenido) => opcion?.comportamiento ? '' : contenido)
  const parser = new DOMParser()
  const partes = hojas.map(campos => {
    const html = plantilla
      .replace(/\[\[\s*(\w+)\s*\]\]|{{\s*(\w+)\s*}}/g, (_, a, b) => {
        const clave = a ?? b
        const valor = campos[clave]
        return camposHtml.has(clave) ? String(valor ?? '') : escapar(valor)
      })
    const doc = parser.parseFromString(html, 'text/html')
    doc.querySelectorAll('.toolbar-preview, .toast-pdf').forEach(nodo => nodo.remove())
    aplicarInsignias(doc, archivo, opcion?.comportamiento)
    if (opcion?.provisional) {
      const leyenda = doc.querySelector('.footer-institucional span:last-child')
      if (leyenda) leyenda.textContent = 'Reporte provisional · Registros guardados'
    }
    prepararTablasDocumento(doc)
    return doc
  })
  const ajusteTrimestral = archivo === 'reporte_trimestral' ? `
    table.principal col.c-cal-a, table.principal col.c-cal-s, table.principal col.c-cual { width: 8.5%; }
    table.principal col.c-nomina { width: 26%; }
    table.principal col.c-equiv { width: 12.6%; }
    table.principal thead tr.head2 th { font-size: 5.6pt; letter-spacing: 0; }
  ` : ''
  const estilos = `<style>
    ${ajusteTrimestral}
    table.principal thead th { white-space: normal; overflow-wrap: anywhere; }
    :root { color-scheme: light; }
    .boletin-grafico text { fill: #334155; }
    ${estilosTablasDocumentoMovil}
    @media screen and (max-width: 720px) {
      .hoja-a4 { box-sizing: border-box; width: 100%; min-height: 0; padding: 16px 12px; }
      .hoja-a4 .documento-cuerpo { min-width: 0; }
      .hoja-a4 .ficha-grid { grid-template-columns: minmax(0, 1fr); }
      .hoja-a4 .ficha-celda.span-2 { grid-column: auto; }
      .header-top, .encabezado { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .header-top > :nth-child(2), .encabezado > :nth-child(2) {
        grid-column: 1 / -1; grid-row: 2; width: 100%; min-width: 0; padding-inline: 0;
      }
      .header-top > :first-child, .header-top > :last-child,
      .encabezado > :first-child, .encabezado > :last-child { justify-self: center; }
      .header-center .inst-nombre, .encabezado-institucion { font-size: 17px; line-height: 1.3; overflow-wrap: break-word; }
    }
    @media print {
      html, body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .hoja, .report, .tabla-wrap { overflow: visible !important; }
      .hoja + .hoja { break-before: page; }
      table.principal tr, .firmas { break-inside: avoid; }
      table.principal thead { display: table-header-group; }
    }
  </style>`
  const encabezado = partes[0].head.innerHTML.replace(/<title>[\s\S]*?<\/title>/i, '')
  return `<!doctype html><html lang="es"><head>${encabezado}${estilos}<title>${escapar(titulo)}</title></head>
    <body>${partes.map(p => p.body.innerHTML).join('')}</body></html>`
}
