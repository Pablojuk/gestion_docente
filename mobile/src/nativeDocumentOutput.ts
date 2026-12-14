export type NativeDocumentAction = 'preview' | 'print' | 'savePdf' | 'sharePdf' | 'saveExcel' | 'shareExcel'
type HtmlDocument = { action: 'preview' | 'print' | 'savePdf' | 'sharePdf'; title: string; html: string }
type ExcelDocument = { action: 'saveExcel' | 'shareExcel'; title: string; base64: string }
export type NativeDocument = HtmlDocument | ExcelDocument
export type NativeDocumentResult = { status: 'opened' | 'saved' | 'chooser' | 'cancelled' }
type Cell = { start: number; span: number; text: string }
type Row = { header: boolean; cells: Cell[] }
type Block = { kind: 'text'; text: string; heading: boolean }
  | { kind: 'image'; image: string }
  | { kind: 'table'; columns: number; rows: Row[] }
type NativePrint = HtmlDocument & { landscape: boolean }
export type NativeDocumentPayload = ExcelDocument | NativePrint
  | { action: 'savePdf' | 'sharePdf'; title: string; pdf: { landscape: boolean; blocks: Block[] } }

const imageData = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/i
const policy = "default-src 'none'; img-src data:; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'"
const removed = [
  'script', 'iframe', 'frame', 'object', 'embed', 'link', 'base', 'meta', 'noscript',
  'template', 'audio', 'video', 'svg foreignObject', 'input', 'button', 'select', 'textarea',
  '.toolbar-preview', '.toast-pdf', '.boletin-toolbar', '.no-print', '.print-hidden', '[hidden]',
].join(',')
const attributes = new Set(['src', 'href', 'xlink:href', 'srcset', 'poster', 'action', 'formaction',
  'background', 'ping', 'srcdoc', 'autofocus', 'download', 'target'])

function localCss(css: string) {
  return css.replace(/@import[^;]+;/gi, '').replace(/url\s*\([^)]*\)/gi, 'none')
}

function clean(html: string) {
  const template = document.createElement('template')
  template.innerHTML = html
  template.content.querySelectorAll(removed).forEach(node => node.remove())
  for (const node of template.content.querySelectorAll('*')) {
    for (const attribute of [...node.attributes]) {
      const name = attribute.name.toLowerCase()
      const image = node.localName === 'img' && name === 'src' && imageData.test(attribute.value)
      if (!image && (name.startsWith('on') || attributes.has(name))) node.removeAttributeNode(attribute)
    }
    if (node.localName === 'img' && !node.hasAttribute('src')) node.remove()
    if (node.localName === 'style') node.textContent = localCss(node.textContent ?? '')
    const style = node.getAttribute('style')
    if (style) node.setAttribute('style', localCss(style))
  }
  return template
}

function textOf(node: Element) {
  const copy = node.cloneNode(true) as Element
  copy.querySelectorAll('br').forEach(br => br.replaceWith('\n'))
  return (copy.textContent ?? '').replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').trim()
}

function tableBlock(table: HTMLTableElement): Block {
  const occupied: number[] = []
  let columns = 0
  const rows = [...table.rows].map((row, index) => {
    let column = 0
    const cells = [...row.cells].map(cell => {
      while ((occupied[column] ?? 0) > index) column += 1
      const start = column
      column += cell.colSpan
      for (let c = start; c < column; c += 1) occupied[c] = index + Math.max(cell.rowSpan, 1)
      return { text: textOf(cell), start, span: cell.colSpan }
    })
    columns = Math.max(columns, column)
    return { header: row.parentElement?.localName === 'thead', cells }
  })
  return { kind: 'table', rows, columns }
}

const paragraphs = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'p', 'caption', 'li', 'dt', 'dd'])
const containers = new Set(['section', 'div', 'main', 'header', 'footer', 'article', 'body', 'html', 'svg', 'ul', 'ol'])

function blocksOf(content: DocumentFragment) {
  const blocks: Block[] = []
  function visit(parent: ParentNode) {
    let buffer = ''
    function flush(heading = false) {
      const text = buffer.replace(/[^\S\n]+/g, ' ').trim()
      if (text) blocks.push({ kind: 'text', text, heading })
      buffer = ''
    }
    for (const item of parent.childNodes) {
      if (item.nodeType === Node.TEXT_NODE) buffer += item.textContent ?? ''
      else if (item instanceof HTMLTableElement) {
        flush()
        if (item.caption) blocks.push({ kind: 'text', text: textOf(item.caption), heading: true })
        blocks.push(tableBlock(item))
      } else if (item instanceof HTMLImageElement && item.hasAttribute('src')) {
        flush()
        blocks.push({ kind: 'image', image: item.getAttribute('src')! })
      } else if (item instanceof Element && !['title', 'style', 'head'].includes(item.localName)) {
        if (/display\s*:\s*none/i.test(item.getAttribute('style') ?? '') || item.classList.contains('hidden')) continue
        if (item.localName === 'br') buffer += '\n'
        else if (paragraphs.has(item.localName)) {
          flush()
          buffer = textOf(item)
          flush(/^h[1-6]$/.test(item.localName))
        } else if (item.childElementCount > 0 && containers.has(item.localName)) {
          flush()
          visit(item)
        } else buffer += (buffer ? ' ' : '') + textOf(item)
      }
    }
    flush()
  }
  visit(content)
  return blocks
}

export function nativeDocumentPayload(input: NativeDocument): NativeDocumentPayload {
  if (!('html' in input)) return input
  const template = clean(input.html)
  const landscape = [...template.content.querySelectorAll('style')].some(
    (node) => /@page\s*\{[^}]*\bsize\s*:[^;}]*\blandscape\b/i.test(node.textContent ?? ''),
  )
  if (input.action === 'savePdf' || input.action === 'sharePdf') {
    return { action: input.action, title: input.title, pdf: { landscape, blocks: blocksOf(template.content) } }
  }
  return {
    ...input, landscape,
    html: `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="${policy}"></head><body>${template.innerHTML}</body></html>`,
  }
}
