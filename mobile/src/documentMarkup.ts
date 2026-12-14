import { nativeDocumentPayload } from './nativeDocumentOutput'

export function preparePilotDocument(html: string) {
  const preview = nativeDocumentPayload({action: 'preview', title: 'Documentos', html})
  if (!('html' in preview)) return ''
  const doc = new DOMParser().parseFromString(preview.html, 'text/html')
  const style = doc.createElement('style')
  style.textContent = 'body { font-family: system-ui, sans-serif; } .m7-laboratorio { font: 11pt system-ui; padding: 8px; text-align: center; color: #493c67; }'
  doc.head.append(style)
  const mark = doc.createElement('p')
  mark.className = 'm7-laboratorio criterio'
  mark.textContent = 'Gestión Docente · Datos sintéticos'
  const sheets = [...doc.body.querySelectorAll(':scope > .hoja, :scope > .report')]
  if (sheets.length) for (const sheet of sheets) sheet.prepend(mark.cloneNode(true))
  else doc.body.prepend(mark)
  return '<!doctype html>' + doc.documentElement.outerHTML
}
