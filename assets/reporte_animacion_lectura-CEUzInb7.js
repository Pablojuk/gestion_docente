const n=`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{{ reporte_titulo }} - UEEH</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  :root {
    --primario-oscuro: #1E3A5F;
    --primario-medio: #4B7BEC;
    --primario-acento: #7AA7F7;
    --dorado-institucional: #F6C87A;
    --dorado-claro: #FEF7E6;
    --superficie-suave: #FAFBFD;
    --fila-zebra: #F5F9FF;
    --borde-suave: #D8E2EE;
    --texto-principal: #1E293B;
    --texto-secundario: #64748B;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  body {
    background: linear-gradient(135deg, #CBD5E1 0%, #E2E8F0 50%, #CBD5E1 100%);
    font-family: 'Inter', 'Calibri', 'Segoe UI', sans-serif;
    font-size: 8.5pt;
    color: var(--texto-principal);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 20px 12px 48px;
    min-height: 100vh;
  }

  /* Barra flotante de acciones (solo visible en pantalla, oculta al imprimir) */
  .toolbar-preview {
    width: 794px;
    max-width: 100%;
    background: rgba(15, 41, 74, 0.92);
    backdrop-filter: blur(8px);
    color: #fff;
    padding: 10px 18px;
    border-radius: 12px;
    margin-bottom: 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 10px 25px -5px rgba(15, 23, 42, 0.25);
  }
  .toolbar-info {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 8.5pt;
    color: #E2E8F0;
  }
  .toolbar-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #10B981;
  }
  .btn-print {
    background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.2);
    padding: 7px 14px;
    border-radius: 8px;
    font-family: inherit;
    font-size: 8.5pt;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .btn-print:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.4);
  }
  .btn-print:disabled {
    opacity: 0.65;
    cursor: wait;
    transform: none;
  }
  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .btn-pdf {
    background: linear-gradient(135deg, #059669 0%, #047857 100%);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.22);
    padding: 7px 14px;
    border-radius: 8px;
    font-family: inherit;
    font-size: 8.5pt;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: transform 0.15s ease, box-shadow 0.15s ease;
  }
  .btn-pdf:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(5, 150, 105, 0.4);
  }
  .btn-pdf:disabled {
    opacity: 0.65;
    cursor: wait;
    transform: none;
  }
  .toast-pdf {
    position: fixed;
    bottom: 18px;
    right: 18px;
    background: #1E3A5F;
    color: #FFFFFF;
    padding: 9px 15px;
    border-radius: 10px;
    font-size: 8.5pt;
    font-weight: 600;
    box-shadow: 0 10px 25px rgba(15, 23, 42, 0.25);
    opacity: 0;
    transform: translateY(8px);
    transition: opacity 0.25s ease, transform 0.25s ease;
    pointer-events: none;
    z-index: 999;
  }
  .toast-pdf.visible {
    opacity: 1;
    transform: translateY(0);
  }

  /* Contenedor principal tamaño A4 (sin línea de borde exterior para aprovechar todo el ancho útil) */
  .hoja {
    width: 794px;
    max-width: 100%;
    background: #FFFFFF;
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 18px 36px -14px rgba(15, 23, 42, 0.22);
    border: none;
    display: flex;
    flex-direction: column;
  }

  /* Encabezado Institucional en Tonos Pastel Suaves */
  .header-top {
    background: linear-gradient(135deg, #DCEBFE 0%, #E6F0FD 55%, #EDE9FE 100%);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 9px 14px;
    min-height: 70px;
    border-bottom: 3px solid var(--dorado-institucional);
    position: relative;
  }
  .logo-box {
    width: 64px;
    height: 54px;
    background: rgba(255, 255, 255, 0.94);
    border: 1px solid #C7DBF7;
    border-radius: 9px;
    padding: 4px;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 2px 6px rgba(30, 58, 95, 0.07);
    flex-shrink: 0;
  }
  .logo-box img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
  }
  .header-center {
    flex: 1;
    text-align: center;
    padding: 0 12px;
  }
  .inst-nombre {
    font-size: 14.5pt;
    font-weight: 800;
    color: var(--primario-oscuro);
    line-height: 1.12;
    letter-spacing: 0.3px;
    text-transform: uppercase;
  }
  .inst-subtitulo {
    font-size: 7.8pt;
    color: #475569;
    margin-top: 2px;
    letter-spacing: 0.2px;
  }
  .reporte-badge {
    display: inline-block;
    margin-top: 5px;
    padding: 2.5px 12px;
    background: #FEF6E4;
    border: 1px solid #F6D28B;
    color: #7C5318;
    border-radius: 999px;
    font-size: 7.8pt;
    font-weight: 700;
    letter-spacing: 0.3px;
    text-transform: uppercase;
  }

  /* Bloque de Metadatos en Tarjeta Limpia */
  .meta-contenedor {
    padding: 8px 12px 5px;
    background: #FFFFFF;
  }
  .meta-bloque {
    background: linear-gradient(180deg, #FAFBFD 0%, #F2F7FF 100%);
    border: 1px solid #D5E4FA;
    border-radius: 8px;
    padding: 7px 12px;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px 14px;
  }
  .meta-row {
    display: flex;
    align-items: baseline;
    font-size: 7.8pt;
    color: var(--texto-principal);
  }
  .meta-row.span-2 {
    grid-column: span 2;
  }
  .meta-label {
    font-weight: 700;
    color: var(--primario-oscuro);
    margin-right: 5px;
    white-space: nowrap;
    font-size: 7.4pt;
    text-transform: uppercase;
    letter-spacing: 0.2px;
  }
  .meta-valor {
    font-weight: 500;
    color: #1E293B;
  }

  /* Tabla Principal de Calificaciones */
  .tabla-wrap {
    flex: 1;
    padding: 4px 12px 7px;
  }
  table.principal {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
    font-size: 7.4pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  .c-num { width: 5%; }
  .c-nomina { width: 33%; }
  .c-valor { width: 9%; }
  .c-cual { width: 11%; }
  .c-cual1 { width: 11%; }
  .c-desc { width: 31%; }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    height: 25px;
    font-size: 7.1pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.25px;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 3px 3px;
  }
  table.principal thead tr.head1 th:last-child {
    border-right: none;
  }

  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    padding: 2.8px 3px;
    word-wrap: break-word;
    vertical-align: middle;
  }
  table.principal td:last-child {
    border-right: none;
  }
  table.principal tbody tr {
    break-inside: avoid;
    page-break-inside: avoid;
  }
  table.principal tbody tr:last-child td {
    border-bottom: none;
  }
  table.principal tbody tr:nth-child(even) td {
    background-color: var(--fila-zebra);
  }
  table.principal tbody tr:hover td {
    background-color: #EBF4FF;
  }

  table.principal td:first-child {
    font-weight: 600;
    color: #64748B;
    font-size: 7.1pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 6px;
    font-weight: 600;
    color: #0F172A;
    font-size: 7.2pt;
  }
  table.principal td.text-desc {
    text-align: left;
    padding-left: 5px;
    font-size: 6.9pt;
    color: #334155;
    line-height: 1.18;
    white-space: normal;
  }

  /* Insignias en Tonos Pastel Suaves para Notas y Escalas */
  .badge-nota {
    display: inline-block;
    padding: 1.5px 6px;
    border-radius: 5px;
    font-weight: 700;
    font-size: 7.1pt;
    letter-spacing: 0.15px;
  }
  .nivel-dar {
    background-color: #E8F8EF;
    color: #276749;
    border: 1px solid #BCE8CE;
  }
  .nivel-aar {
    background-color: #E9F2FE;
    color: #2B4C7E;
    border: 1px solid #C2D9FA;
  }
  .nivel-paar {
    background-color: #FEF7E7;
    color: #8A5A19;
    border: 1px solid #F9E0B2;
  }
  .nivel-naar {
    background-color: #FDEEF1;
    color: #963B4E;
    border: 1px solid #F7C9D2;
  }

  /* Bloque Inferior: Estadísticas y Gráfico Multicolor */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fila-stats {
    display: flex;
    gap: 12px;
    align-items: stretch;
    justify-content: space-between;
  }

  table.resumen-cualitativo {
    border-collapse: separate;
    border-spacing: 0;
    width: 300px;
    font-size: 7.4pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
    flex-shrink: 0;
  }
  table.resumen-cualitativo th,
  table.resumen-cualitativo td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 4.5px 6px;
  }
  table.resumen-cualitativo th:last-child,
  table.resumen-cualitativo td:last-child {
    border-right: none;
  }
  table.resumen-cualitativo thead th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    text-align: center;
    font-weight: 700;
    font-size: 7.2pt;
    text-transform: uppercase;
    letter-spacing: 0.25px;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.resumen-cualitativo tbody tr:nth-child(even) td {
    background: #FAFBFD;
  }
  table.resumen-cualitativo tfoot td {
    background: #F2F7FF;
    color: var(--primario-oscuro);
    font-weight: 800;
    border-bottom: none;
    border-top: 1.5px solid #B6CEF4;
  }
  .c-escala {
    text-align: left;
    width: 62%;
    font-weight: 700;
    padding-left: 9px !important;
    color: #1E293B;
  }
  .c-cantidad {
    text-align: center;
    width: 18%;
    font-weight: 600;
  }
  .c-pct {
    text-align: center;
    width: 20%;
    font-weight: 700;
    color: var(--primario-medio);
  }
  .dot-escala {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 3px;
    margin-right: 6px;
    vertical-align: middle;
  }

  .grafico-box {
    border: 1px solid #CBD5E1;
    padding: 7px 10px 4px;
    background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%);
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border-radius: 8px;
  }
  .grafico-titulo {
    font-size: 7.6pt;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    letter-spacing: 0.25px;
    margin-bottom: 3px;
    text-align: center;
    width: 100%;
    padding-bottom: 4px;
    border-bottom: 1px dashed #CBD5E1;
  }

  /* Bloque de Firmas Institucionales */
  .firmas {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 55px;
    margin-top: 20px;
    padding: 0 70px 12px;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .firma-bloque {
    text-align: center;
  }
  .firma-linea {
    border-top: 1.5px solid #1E293B;
    margin-bottom: 4px;
    width: 100%;
  }
  .firma-nombre {
    font-weight: 700;
    font-size: 8pt;
    color: var(--primario-oscuro);
    text-transform: uppercase;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1.5px 10px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 7.2pt;
    font-weight: 600;
  }

  /* Pie de página institucional */
  .footer-institucional {
    background: #F8FAFC;
    border-top: 1px solid #E2E8F0;
    padding: 5px 12px;
    display: flex;
    justify-content: space-between;
    font-size: 6.8pt;
    color: #64748B;
  }

  /* Contenedor oculto de ancho fijo A4 para generar PDF sin recortes aunque la ventana sea estrecha */
  .pdf-stage {
    position: fixed;
    left: -10000px;
    top: 0;
    width: 794px;
    background: #FFFFFF;
    z-index: -1;
  }
  .pdf-stage .hoja {
    width: 794px !important;
    max-width: 794px !important;
    margin: 0 !important;
    box-shadow: none !important;
    border: none !important;
    border-radius: 0 !important;
  }
  .pdf-stage .header-top {
    border-radius: 8px 8px 0 0;
  }

  @media print {
    body {
      background: #FFFFFF;
      padding: 0;
    }
    .toolbar-preview,
    .toast-pdf {
      display: none !important;
    }
    .hoja {
      border: none;
      border-radius: 0;
      box-shadow: none;
      width: 100%;
    }
    @page {
      size: A4 portrait;
      margin: 8mm;
    }
  }
</style>
</head>
<body>

<!-- Barra de acciones (se oculta automáticamente al imprimir) -->
<div class="toolbar-preview">
  <div class="toolbar-info">
    <span class="toolbar-dot"></span>
    <span>Reporte Oficial • Unidad Educativa Emiliano Hinostroza</span>
  </div>
  <div class="toolbar-actions">
    <button type="button" id="btn-descargar-pdf" class="btn-pdf" onclick="descargarPDF()">
      <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
      </svg>
      <span id="btn-pdf-texto">Convertir a PDF</span>
    </button>
    <button type="button" class="btn-print" onclick="window.print()">
      <svg width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
      </svg>
      <span>Imprimir</span>
    </button>
  </div>
</div>

<div id="toast-pdf" class="toast-pdf"></div>

<div class="hoja" id="hoja-reporte">
  <!-- Encabezado Institucional -->
  <div class="header-top">
    <div class="logo-box">
      <img src="{{ logo_institucion }}" alt="Logo UEEH" onerror="this.style.display='none';">
    </div>
    <div class="header-center">
      <div class="inst-nombre">Unidad Educativa Emiliano Hinostroza</div>
      <div class="inst-subtitulo">San Salvador de Cañaribamba • Santa Isabel • Azuay</div>
      <div class="reporte-badge" id="titulo-reporte">{{ reporte_titulo }}</div>
    </div>
    <div class="logo-box">
      <img src="{{ logo_ministerio }}" alt="MinEdu" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque" id="meta-grid">
      <div class="meta-row span-2"><span class="meta-label">Docente:</span> <span class="meta-valor">{{ docente }}</span></div>
      <div class="meta-row"><span class="meta-label">Periodo:</span> <span class="meta-valor">{{ anio_lectivo }}</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">{{ curso }}</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">{{ paralelo }}</span></div>
      <div class="meta-row"><span class="meta-label">Trimestre:</span> <span class="meta-valor">{{ trimestre }}</span></div>
      <div class="meta-row span-2"><span class="meta-label">Nivel:</span> <span class="meta-valor">{{ nivel }}</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">{{ fecha }}</span></div>
    </div>
  </div>

  <!-- Tabla de Calificaciones -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-notas">
      <thead>
        <tr class="head1">
          <th class="c-num">N°</th>
          <th class="c-nomina">Nómina de Estudiantes</th>
          <th class="c-valor">Valor</th>
          <th class="c-cual">Cualitativo</th>
          <th class="c-cual1">Cualitativo 1</th>
          <th class="c-desc">Descripción</th>
        </tr>
      </thead>
      <tbody id="tbody-estudiantes">
        [[estudiantes_rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico y Gráfico de Barras Multicolor -->
  <div class="bloque-inferior">
    <div class="fila-stats">
      <table class="resumen-cualitativo" id="tabla-estadistica">
        <thead>
          <tr>
            <th class="c-escala">Escala Cualitativa</th>
            <th class="c-cantidad">N°</th>
            <th class="c-pct">%</th>
          </tr>
        </thead>
        <tbody id="tbody-stats">
          [[stats_rows_html]]
        </tbody>
        <tfoot>
          <tr>
            <td class="c-escala">TOTAL ESTUDIANTES</td>
            <td class="c-cantidad" id="total-n">{{ stats_total_n }}</td>
            <td class="c-pct" id="total-p">{{ stats_total_p }}</td>
          </tr>
        </tfoot>
      </table>

      <div class="grafico-box">
        <div class="grafico-titulo">Distribución de Rendimiento por Escala</div>
        <svg id="bar-chart" xmlns="http://www.w3.org/2000/svg" width="100%" height="132" viewBox="0 0 340 136"></svg>
      </div>
    </div>
  </div>

  <!-- Firmas de Responsabilidad -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre" id="firma-docente">[[firma_docente]]</div>
      <div class="firma-cargo">Docente Responsable</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre" id="firma-rector">{{ rector }}</div>
      <div class="firma-cargo">Rectorado / Dirección</div>
    </div>
  </div>

  <!-- Pie de página -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>
</div>

</body>
</html>`;export{n as default};
