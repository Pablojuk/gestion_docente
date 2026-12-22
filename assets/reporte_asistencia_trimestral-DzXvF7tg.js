const n=`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Informe trimestral de asistencia</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<style>
  @page {
    size: A4 portrait;
    margin: 8mm;
  }

  :root {
    --primario-oscuro: #1E3A5F;
    --primario-medio: #4B7BEC;
    --dorado-institucional: #F6C87A;
    --fila-zebra: #F5F9FF;
    --texto-principal: #1E293B;
    --texto-secundario: #64748B;
    --verde-pastel: #E8F8EF;
    --verde-texto: #276749;
    --ambar-pastel: #FEF7E7;
    --ambar-texto: #8A5A19;
    --rosa-pastel: #FDEEF1;
    --rosa-texto: #963B4E;
    --celeste-pastel: #E9F2FE;
    --celeste-texto: #2B4C7E;
  }

  * {
    box-sizing: border-box;
    margin: 0;
    padding: 0;
    -webkit-print-color-adjust: exact !important;
    print-color-adjust: exact !important;
  }

  body {
    width: 100%;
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

  /* Barra flotante de acciones (oculta al imprimir y al exportar PDF) */
  .toolbar-preview {
    width: 794px;
    max-width: 100%;
    background: rgba(15, 41, 74, 0.92);
    backdrop-filter: blur(8px);
    color: #FFFFFF;
    padding: 10px 18px;
    border-radius: 12px;
    margin-bottom: 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    flex-wrap: wrap;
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
    flex-shrink: 0;
  }
  .toolbar-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .btn-pdf,
  .btn-print {
    color: #FFFFFF;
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
  .btn-pdf {
    background: linear-gradient(135deg, #059669 0%, #047857 100%);
  }
  .btn-pdf:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(5, 150, 105, 0.4);
  }
  .btn-print {
    background: linear-gradient(135deg, #2563EB 0%, #1D4ED8 100%);
  }
  .btn-print:hover {
    transform: translateY(-1px);
    box-shadow: 0 4px 12px rgba(37, 99, 235, 0.4);
  }
  .btn-pdf:disabled,
  .btn-print:disabled {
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

  /* Contenedor principal A4 Vertical sin borde exterior */
  .report {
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

  /* Encabezado Institucional Pastel */
  .header-top {
    background: linear-gradient(135deg, #DCEBFE 0%, #E6F0FD 55%, #EDE9FE 100%);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 8px 14px;
    min-height: 68px;
    border-bottom: 3px solid var(--dorado-institucional);
    flex-shrink: 0;
  }
  .logo-box {
    width: 62px;
    height: 52px;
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
  .logo-box img,
  .logo-img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
    display: block;
  }
  .header-center {
    flex: 1;
    min-width: 0;
    text-align: center;
    padding: 0 10px;
  }
  .inst-nombre {
    font-size: 14pt;
    font-weight: 800;
    color: var(--primario-oscuro);
    line-height: 1.12;
    letter-spacing: 0.25px;
    text-transform: uppercase;
  }
  .inst-subtitulo {
    font-size: 7.6pt;
    color: #475569;
    margin-top: 2px;
    letter-spacing: 0.15px;
  }
  .report-title {
    display: inline-block;
    margin-top: 4px;
    padding: 2px 12px;
    background: #FEF6E4;
    border: 1px solid #F6D28B;
    color: #7C5318;
    border-radius: 999px;
    font-size: 7.4pt;
    font-weight: 700;
    letter-spacing: 0.3px;
    text-transform: uppercase;
  }

  /* Ficha de Metadatos en Tarjeta Pastel Limpia */
  .meta-contenedor {
    padding: 7px 12px 5px;
    background: #FFFFFF;
    flex-shrink: 0;
  }
  .meta-bloque {
    background: linear-gradient(180deg, #FAFBFD 0%, #F2F7FF 100%);
    border: 1px solid #D5E4FA;
    border-radius: 8px;
    padding: 6px 12px;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 3px 12px;
  }
  .meta-row {
    display: flex;
    min-width: 0;
    align-items: baseline;
    font-size: 7.4pt;
    line-height: 1.4;
    color: var(--texto-principal);
    overflow-wrap: anywhere;
  }
  .meta-label {
    font-weight: 700;
    color: var(--primario-oscuro);
    margin-right: 4px;
    white-space: nowrap;
    font-size: 6.9pt;
    text-transform: uppercase;
    letter-spacing: 0.15px;
  }
  .meta-valor {
    font-weight: 500;
    color: #1E293B;
  }

  /* Tabla Principal de Asistencia Trimestral (9 columnas en A4 Vertical) */
  .tabla-wrap {
    flex-shrink: 0;
    width: 100%;
    max-width: 100%;
    padding: 3px 12px 6px;
    overflow-x: auto;
  }

  table.principal {
    width: 100% !important;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
    font-size: 6.8pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num   { width: 3.8%; }
  table.principal col.c-nom   { width: 28.2%; }
  table.principal col.c-dias  { width: 7.5%; }
  table.principal col.c-pres  { width: 7.5%; }
  table.principal col.c-atr   { width: 6.8%; }
  table.principal col.c-finj  { width: 8.5%; }
  table.principal col.c-fjus  { width: 8.5%; }
  table.principal col.c-pct   { width: 8.7%; }
  table.principal col.c-obs   { width: 20.5%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.8px 2px;
    overflow: hidden;
    white-space: nowrap;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.4pt;
    text-transform: uppercase;
    letter-spacing: 0.12px;
    height: 28px;
    white-space: normal;
    line-height: 1.15;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 2px 2px;
  }
  table.principal thead th:last-child {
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
  table.principal tbody tr:nth-child(odd) td {
    background-color: #FFFFFF;
  }
  table.principal tbody tr:hover td {
    background-color: #EBF4FF;
  }

  table.principal td:first-child {
    font-weight: 600;
    color: #64748B;
    font-size: 6.5pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 5px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.6pt;
    line-height: 1.15;
  }
  table.principal td.obs-cell {
    text-align: left;
    padding-left: 5px;
    padding-right: 4px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6.3pt;
    line-height: 1.15;
    color: #334155;
  }
  .bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }

  /* Estados de asistencia en tonos pastel suaves (compatibles con .ok, .warn, .bad) */
  table.principal td.ok {
    background-color: var(--verde-pastel) !important;
    color: var(--verde-texto);
    font-weight: 700;
  }
  table.principal td.warn {
    background-color: var(--ambar-pastel) !important;
    color: var(--ambar-texto);
    font-weight: 700;
  }
  table.principal td.bad {
    background-color: var(--rosa-pastel) !important;
    color: var(--rosa-texto);
    font-weight: 700;
  }

  /* Bloque Inferior: Estadística de Estados, Gráfico Pastel y Porcentaje General */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .fila-estadistica {
    display: grid;
    grid-template-columns: 330px minmax(0, 1fr);
    align-items: stretch;
    gap: 12px;
    margin-bottom: 8px;
  }

  table.estadistica {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.2pt;
    width: 100%;
    height: 100%;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  table.estadistica th,
  table.estadistica td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 4px 7px;
    text-align: center;
  }
  table.estadistica th:last-child,
  table.estadistica td:last-child {
    border-right: none;
  }
  table.estadistica tbody tr:last-child td {
    border-bottom: none;
  }
  table.estadistica thead th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 7pt;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.estadistica tbody tr:nth-child(even) td {
    background-color: #FAFBFD;
  }
  table.estadistica td.s-desc {
    text-align: left;
    font-weight: 600;
    color: #1E293B;
    width: 62%;
  }
  table.estadistica td.s-cnt {
    width: 18%;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.estadistica td.s-pct {
    width: 20%;
    font-weight: 700;
    color: var(--primario-medio);
  }
  table.estadistica tr.total td {
    background-color: #F2F7FF;
    color: var(--primario-oscuro);
    font-weight: 800;
    border-top: 1.5px solid #B6CEF4;
  }

  .dot {
    width: 8px;
    height: 8px;
    border-radius: 3px;
    display: inline-block;
    margin-right: 6px;
    vertical-align: middle;
  }

  .grafico-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 6px 8px 4px;
    background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%);
    min-width: 0;
    min-height: 124px;
  }
  .grafico-titulo {
    font-size: 7pt;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    letter-spacing: 0.2px;
    width: 100%;
    text-align: center;
    padding-bottom: 3px;
    margin-bottom: 3px;
    border-bottom: 1px dashed #CBD5E1;
  }
  .grafico-wrap svg {
    display: block;
    width: 100%;
    max-width: 100%;
    height: 122px;
  }

  /* Tarjeta de Porcentaje General de Asistencia */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.6pt;
    width: 360px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4.5px 10px;
    text-align: center;
  }
  table.promedio td.p-label {
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7.1pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.valor {
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.6pt;
    width: 82px;
  }

  .nota {
    font-size: 6.9pt;
    color: #475569;
    margin-top: 6px;
    text-align: center;
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 6px;
    padding: 3.5px 8px;
  }

  /* Bloque de 3 Firmas Institucionales con amplio espacio superior */
  .firmas {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 28px;
    margin-top: 84px;
    padding: 0 34px 12px;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .firma-bloque {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    width: 100%;
    text-align: center;
  }
  .firma-linea {
    width: 100%;
    border-top: 1.5px solid #1E293B;
    margin-bottom: 4px;
  }
  .firma-nombre {
    font-size: 7.2pt;
    text-align: center;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1.5px 10px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 6.6pt;
    font-weight: 600;
    text-align: center;
  }

  /* Pie de página institucional */
  .footer-institucional {
    background: #F8FAFC;
    border-top: 1px solid #E2E8F0;
    padding: 4.5px 12px;
    display: flex;
    justify-content: space-between;
    font-size: 6.5pt;
    color: #64748B;
  }

  /* Escenario oculto de ancho fijo A4 Vertical (794px) para PDF sin recortes */
  .pdf-stage {
    position: fixed;
    left: -10000px;
    top: 0;
    width: 794px;
    background: #FFFFFF;
    z-index: -1;
  }
  .pdf-stage .report {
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
  .pdf-stage .tabla-wrap {
    overflow: visible !important;
  }

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-estadistica {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: 1fr;
      gap: 28px;
      padding: 0 24px 12px;
    }
  }

  @media print {
    body {
      background: #FFFFFF;
      padding: 0;
      margin: 0;
    }
    .toolbar-preview,
    .toast-pdf {
      display: none !important;
    }
    .report {
      width: 100%;
      max-width: none;
      border: none;
      border-radius: 0;
      box-shadow: none;
      margin: 0;
    }
    table.principal thead {
      display: table-header-group;
    }
  }
</style>
</head>
<body>

<!-- Barra flotante de acciones (oculta al imprimir o exportar) -->
<div class="toolbar-preview">
  <div class="toolbar-info">
    <span class="toolbar-dot"></span>
    <span>Informe Trimestral de Asistencia • Formato A4 Vertical (Vista previa)</span>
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

<section class="report" id="hoja-reporte">

  <!-- Encabezado Institucional -->
  <div class="header-top">
    <div class="logo-box">[[logo_inst_html]]</div>

    <div class="header-center">
      <div class="inst-nombre">[[institucion_nombre]]</div>
      <div class="inst-subtitulo">[[institucion_subtitulo]]</div>
      <div class="report-title">INFORME TRIMESTRAL DE ASISTENCIA</div>
    </div>

    <div class="logo-box">[[logo_mineduc_html]]</div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row"><span class="meta-label">Docente:</span> <span class="meta-valor">[[docente]]</span></div>
      <div class="meta-row"><span class="meta-label">Asignatura:</span> <span class="meta-valor">[[asignatura]]</span></div>
      <div class="meta-row"><span class="meta-label">Año lectivo:</span> <span class="meta-valor">[[anio_lectivo]]</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">[[curso]]</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">[[paralelo]]</span></div>
      <div class="meta-row"><span class="meta-label">Nivel:</span> <span class="meta-valor">[[nivel]]</span></div>
      <div class="meta-row"><span class="meta-label">Trimestre:</span> <span class="meta-valor">[[trimestre]]</span></div>
      <div class="meta-row"><span class="meta-label">Período:</span> <span class="meta-valor">[[periodo]]</span></div>
      <div class="meta-row"><span class="meta-label">Fecha de emisión:</span> <span class="meta-valor">[[fecha_emision]]</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">[[tutor]]</span></div>
    </div>
  </div>

  <!-- Tabla Principal de Asistencia Trimestral -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-asistencia">
      <colgroup>
        <col class="c-num">
        <col class="c-nom">
        <col class="c-dias">
        <col class="c-pres">
        <col class="c-atr">
        <col class="c-finj">
        <col class="c-fjus">
        <col class="c-pct">
        <col class="c-obs">
      </colgroup>

      <thead>
        <tr>
          <th>N°</th>
          <th>Nómina</th>
          <th>Sesiones</th>
          <th>Presentes</th>
          <th>Atrasos</th>
          <th>Faltas<br>injustificadas</th>
          <th>Faltas<br>justificadas</th>
          <th>%<br>Asistencia</th>
          <th>Observación</th>
        </tr>
      </thead>

      <tbody id="tbody-asistencia">
        [[rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico, Gráfico Pastel y Porcentaje General -->
  <div class="bloque-inferior">
    <div class="fila-estadistica">
      <table class="estadistica" id="tabla-estadistica">
        <thead>
          <tr>
            <th>ESTADO</th>
            <th>N°</th>
            <th>%</th>
          </tr>
        </thead>
        <tbody id="tbody-estadistica">
          [[stats_rows_html]]
        </tbody>
      </table>

      <div class="grafico-wrap" id="grafico-contenedor">
        <div class="grafico-titulo">Distribución Trimestral de Asistencia</div>
        [[chart_svg]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Porcentaje General de Asistencia</td>
          <td class="valor">[[porcentaje_general_asistencia]]</td>
        </tr>
      </table>
    </div>

    <div class="nota">
      <strong>Nota:</strong> P = presente, A = atraso, F = falta injustificada, J = falta justificada.
    </div>
  </div>

  <!-- Firmas de Responsabilidad (3 autoridades/docentes con amplio espacio superior) -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_tutor]]</div>
      <div class="firma-cargo">Tutor</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_rector]]</div>
      <div class="firma-cargo">Rector</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</section>

</body>
</html>`;export{n as default};
