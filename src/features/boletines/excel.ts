import writeExcelFile, { type CellObject, type Row } from 'write-excel-file/browser'

const texto = (nodo: Element) => (nodo.textContent ?? '').replace(/\s+/g, ' ').trim()
const encabezado = { fontWeight: 'bold', backgroundColor: '#E0EFFD', wrap: true } as const

function valorDeCelda(celda: HTMLTableCellElement): CellObject {
  const valor = texto(celda)
  if (celda.tagName === 'TD' && /^-?(0|[1-9]\d*)(,\d+)?\s*%$/.test(valor)) {
    return { value: Number(valor.replace('%', '').replace(',', '.')) / 100, type: Number, format: '0.00%' }
  }
  if (celda.tagName === 'TD' && /^-?(0|[1-9]\d{0,3})(,\d+)?$/.test(valor)) {
    return { value: Number(valor.replace(',', '.')), type: Number, ...(valor.includes(',') ? { format: '0.00' } : {}) }
  }
  return { value: valor, type: String, wrap: true }
}

function filasDeTabla(tabla: HTMLTableElement): Row[] {
  const filas: Row[] = Array.from(tabla.rows, () => [])
  const ocupadas = filas.map(() => new Set<number>())
  for (const [i, fila] of [...tabla.rows].entries()) {
    let columna = 0
    for (const celda of fila.cells) {
      while (ocupadas[i].has(columna)) columna++
      const columnSpan = celda.colSpan
      const rowSpan = Math.min(Math.max(1, celda.rowSpan), filas.length - i)
      const estilo = fila.parentElement?.tagName === 'THEAD' || celda.tagName === 'TH' ? encabezado : {}
      filas[i][columna] = { ...valorDeCelda(celda), ...estilo, columnSpan, rowSpan }
      for (let y = i; y < i + rowSpan; y++) {
        for (let x = columna; x < columna + columnSpan; x++) {
          ocupadas[y].add(x)
          // Las celdas cubiertas por una combinación conservan su posición en la hoja.
          if (y !== i || x !== columna) filas[y][x] = null
        }
      }
      columna += columnSpan
    }
  }
  return filas
}

function filasDeBoletin(raiz: Element): Row[] {
  const filas: Row[] = [[], []]
  for (const nodo of raiz.querySelectorAll<HTMLElement>(
    '.inst-nombre, .encabezado strong, .meta-row, .ficha > div, h2, h3, h4, table, .observaciones li, .criterio, .sin-registros',
  )) {
    if (nodo instanceof HTMLTableElement) filas.push(...filasDeTabla(nodo), [])
    else if (nodo.closest('table')) continue
    else if (nodo.matches('.meta-row, .ficha > div')) {
      const etiqueta = nodo.querySelector('.meta-label, dt')
      const dato = nodo.querySelector('.meta-valor, dd')
      if (etiqueta && dato) filas.push([{ value: texto(etiqueta), type: String, fontWeight: 'bold' }, { value: texto(dato), type: String }])
    } else if (texto(nodo)) {
      const estilo = nodo.matches('h2, h3, h4') ? encabezado : {}
      filas.push([{ value: texto(nodo), type: String, wrap: true, ...estilo }])
    }
  }
  return filas
}

function libroExcelBoletin(html: string, nombre: string) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const partes = [...doc.body.querySelectorAll(':scope > .hoja, :scope > .report')]
  const hojas = (partes.length ? partes : [doc.body]).map((raiz, i) => {
    const data = filasDeBoletin(raiz)
    const ancho = Math.max(2, ...data.map(fila => fila.length))
    data[0][0] = { value: nombre, type: String, ...encabezado, height: 30, columnSpan: ancho }
    return { sheet: partes.length > 1 ? 'Boletín ' + (i + 1) : 'Boletín', data,
      columns: Array.from({ length: ancho }, (_, j) => ({ width: j === 0 ? 28 : j === 1 ? 42 : 17 })) }
  })
  return writeExcelFile(hojas)
}

export async function descargarExcelBoletin(html: string, nombre: string) {
  await libroExcelBoletin(html, nombre).toFile(nombre + '.xlsx')
}

export function generarExcelBoletin(html: string, nombre: string) {
  return libroExcelBoletin(html, nombre).toBlob()
}
