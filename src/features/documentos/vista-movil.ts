// Las regiones desplazables conservan las tablas originales para impresión y Excel.
export function prepararTablasDocumento(doc: Document) {
  for (const tabla of doc.querySelectorAll<HTMLTableElement>('table')) {
    if (tabla.parentElement?.closest('table')) continue
    const columnas = Math.max(0, ...Array.from(tabla.rows, fila =>
      Array.from(fila.cells).reduce((total, celda) => total + celda.colSpan, 0)))
    if (columnas < 4) continue

    let region = tabla.parentElement
    if (!region?.classList.contains('tabla-wrap') || region.querySelectorAll('table').length !== 1) {
      region = doc.createElement('div')
      region.className = 'documento-tabla-nueva'
      tabla.before(region)
      region.append(tabla)
    }
    region.classList.add('documento-tabla')
    const nombre = tabla.caption?.textContent?.trim()
      || tabla.closest('section')?.querySelector('h2, h3, h4')?.textContent?.trim()
      || tabla.getAttribute('aria-label')?.trim()
      || 'Tabla del documento'
    region.setAttribute('role', 'region')
    region.setAttribute('aria-label', `${nombre} (desplazable)`)
    region.tabIndex = 0
    tabla.style.setProperty('--ancho-tabla-movil', `${Math.max(440, 150 + (columnas - 1) * 75)}px`)
  }
}

export const estilosTablasDocumentoMovil = `
  .documento-tabla-nueva { display: contents; }
  @media screen and (max-width: 720px) {
    .documento-tabla { display: block; max-width: 100%; overflow-x: auto; }
    .documento-tabla:focus-visible { outline: 2px solid #19549d; outline-offset: -2px; }
    .documento-tabla > table { min-width: var(--ancho-tabla-movil); }
    table :is(th, td) { font-size: 12px !important; }
    .documento-tabla > table :is(th, td) { overflow-wrap: normal; word-break: normal; }
  }
  @media print { .documento-tabla-nueva { display: contents; } }
`
