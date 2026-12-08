import type { DocumentoImprimible } from '../../components/PanelDocumento'

export function unirCertificados(documentos: DocumentoImprimible[], nombrePdf: string): DocumentoImprimible {
  const parser = new DOMParser()
  const paginas = documentos.map(d => parser.parseFromString(d.html, 'text/html'))
  const doc = paginas[0]
  const contenido = paginas.map(pagina => pagina.body.innerHTML)
  doc.title = nombrePdf
  const estilos = doc.createElement('style')
  estilos.textContent = `
    .certificado-lote + .certificado-lote { margin-top: 24px; border-top: 2px solid #c0cee1; padding-top: 18px }
    @media print {
      .certificado-lote + .certificado-lote { break-before: page; margin: 0; border: 0; padding: 0 }
    }
  `
  doc.head.append(estilos)
  doc.body.replaceChildren(...contenido.map(html => {
    const pagina = doc.createElement('article')
    pagina.className = 'certificado-lote'
    pagina.innerHTML = html
    return pagina
  }))
  return { titulo: 'Certificados del curso', nombrePdf, html: '<!doctype html>' + doc.documentElement.outerHTML }
}
