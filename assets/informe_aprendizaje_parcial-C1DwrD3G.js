const n=`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Informe de aprendizaje por parcial</title>
  <style>
    /* =====================================================================
       TOKENS INSTITUCIONALES — Gestión Docente (UEEH)
       Referencia read-only: src/web-theme.css y plantillas de boletines
       Sin dependencias externas (100 % funcional offline en Google Chrome)
       ===================================================================== */
    :root {
      --gd-institucional: #1f4078;
      --gd-institucional-oscuro: #16345e;
      --gd-primario: #19549d;
      --gd-primario-hover: #16345e;
      --gd-azul-pastel: #dce8f8;
      --gd-azul-suave: #e5eef9;
      --gd-superficie-suave: #edf3fb;
      --gd-fondo: #f3f7fc;
      --gd-superficie: #ffffff;
      --gd-zebra: #f5f9ff;
      --gd-texto: #172b45;
      --gd-secundario: #52647b;
      --gd-atenuado: #5a6c84;
      --gd-borde: #dde6f1;
      --gd-borde-tabla: #b8c7dc;
      --gd-borde-campo: #7588a1;
      --gd-dorado: #f6c87a;
      --gd-dorado-claro: #fef6e4;
      --gd-dorado-tinta: #7c5318;

      /* Tonos semánticos pastel (alto contraste también en escala de grises) */
      --gd-menta: #dcf3e7;
      --gd-menta-borde: #8cccae;
      --gd-menta-tinta: #1c4c37;

      --gd-celeste-badge: #dce8f8;
      --gd-celeste-borde: #93b3e0;
      --gd-celeste-tinta: #1f4078;

      --gd-crema: #fff0cd;
      --gd-crema-borde: #e0b96b;
      --gd-crema-tinta: #6e4e11;

      --gd-error: #fce2e2;
      --gd-error-borde: #d99191;
      --gd-error-tinta: #882323;

      --gd-radio: 14px;
      --gd-radio-campo: 8px;
      --gd-sombra: 0 2px 6px rgba(23, 43, 69, 0.05), 0 12px 32px rgba(23, 43, 69, 0.08);
      --fuente: 'Manrope', 'Inter', 'Segoe UI', Calibri, system-ui, -apple-system, Arial, sans-serif;
    }

    *, *::before, *::after {
      box-sizing: border-box;
    }

    html {
      color-scheme: light;
    }

    body {
      margin: 0;
      font-family: var(--fuente);
      background: linear-gradient(180deg, var(--gd-azul-suave) 0%, var(--gd-fondo) 26%, #e7eef6 100%);
      color: var(--gd-texto);
      min-height: 100vh;
      padding: 18px 14px 44px;
      -webkit-font-smoothing: antialiased;
    }

    /* =====================================================================
       CONTENEDOR DEL DOCUMENTO IMPRIMIBLE — FORMATO A4 VERTICAL (210 × 297 mm)
       ===================================================================== */
    .marco-vista {
      width: 100%;
      display: flex;
      justify-content: center;
      overflow-x: auto;
      padding: 4px 0 8px;
    }

    .hoja-a4 {
      width: 210mm;
      min-height: 297mm;
      padding: 10mm 11mm 9mm;
      background: #ffffff;
      border: 1px solid #cbd7e6;
      border-radius: 8px;
      box-shadow: 0 18px 40px -16px rgba(23, 43, 69, 0.25);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      color: var(--gd-texto);
      flex-shrink: 0;
    }

    .documento-cuerpo {
      display: flex;
      flex-direction: column;
      gap: 9px;
    }

    /* ---------- 1. Encabezado institucional ---------- */
    .encabezado {
      display: grid;
      grid-template-columns: 20mm minmax(0, 1fr) 20mm;
      align-items: center;
      gap: 10px;
      padding: 8px 11px;
      background: linear-gradient(135deg, var(--gd-azul-pastel) 0%, var(--gd-azul-suave) 55%, var(--gd-superficie-suave) 100%);
      border: 1px solid #c3d5ec;
      border-bottom: 3px solid var(--gd-dorado);
      border-radius: 8px 8px 2px 2px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .logo-box {
      width: 20mm;
      height: 19mm;
      background: rgba(255, 255, 255, 0.96);
      border: 1px solid #bdd0e9;
      border-radius: 6px;
      padding: 2px;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
    }

    .logo-box img,
    .logo-box svg {
      max-width: 100%;
      max-height: 100%;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }

    .encabezado-centro {
      text-align: center;
      min-width: 0;
    }

    .encabezado-ministerio {
      font-size: 7pt;
      font-weight: 700;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--gd-secundario);
      margin-bottom: 2px;
    }

    .encabezado-institucion {
      margin: 0;
      font-size: 13pt;
      font-weight: 800;
      letter-spacing: 0.02em;
      text-transform: uppercase;
      color: var(--gd-institucional);
      line-height: 1.15;
    }

    .encabezado-ubicacion {
      font-size: 6.9pt;
      color: var(--gd-secundario);
      margin-top: 2px;
      line-height: 1.25;
    }

    .encabezado-badges {
      margin-top: 5px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 5px;
    }

    .badge-informe {
      display: inline-block;
      padding: 2.5px 11px;
      border-radius: 999px;
      background: var(--gd-institucional);
      color: #ffffff;
      font-size: 7.4pt;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
    }

    .badge-periodo {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      background: var(--gd-dorado-claro);
      border: 1px solid #d9b162;
      color: var(--gd-dorado-tinta);
      font-size: 7.2pt;
      font-weight: 700;
      letter-spacing: 0.03em;
      text-transform: uppercase;
    }

    /* ---------- 2. Información del estudiante ---------- */
    .bloque-titulo {
      margin: 0;
      padding: 4px 8px;
      background: var(--gd-azul-pastel);
      border: 1px solid var(--gd-borde-tabla);
      border-bottom: none;
      border-radius: 5px 5px 0 0;
      color: var(--gd-institucional);
      font-size: 7.3pt;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }

    .bloque-titulo small {
      font-size: 6.4pt;
      font-weight: 600;
      letter-spacing: 0.02em;
      color: var(--gd-secundario);
      text-transform: none;
    }

    .ficha-estudiante {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .ficha-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      border: 1px solid var(--gd-borde-tabla);
      border-radius: 0 0 5px 5px;
      background: var(--gd-zebra);
      overflow: hidden;
    }

    .ficha-celda {
      padding: 5px 8px;
      border-right: 1px solid var(--gd-borde);
      border-bottom: 1px solid var(--gd-borde);
      min-width: 0;
    }

    .ficha-celda.span-2 {
      grid-column: span 2;
    }

    .ficha-celda:nth-child(2),
    .ficha-celda:nth-child(5),
    .ficha-celda:nth-child(8) {
      border-right: none;
    }

    .ficha-celda:nth-child(n+6) {
      border-bottom: none;
    }

    .ficha-etiqueta {
      display: block;
      font-size: 6.2pt;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: var(--gd-secundario);
      margin-bottom: 1.5px;
    }

    .ficha-valor {
      display: block;
      font-size: 8.1pt;
      font-weight: 700;
      color: var(--gd-texto);
      overflow-wrap: anywhere;
    }

    .ficha-valor.monoespacio {
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.02em;
    }

    .ficha-valor.destacado {
      color: var(--gd-institucional);
    }

    /* ---------- 3. Tabla de calificaciones ---------- */
    .bloque-tabla {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .aviso-alcance {
      margin: 0;
      padding: 4px 8px;
      font-size: 6.8pt;
      color: var(--gd-secundario);
      background: #f8fbff;
      border-left: 1px solid var(--gd-borde-tabla);
      border-right: 1px solid var(--gd-borde-tabla);
      border-bottom: 1px solid var(--gd-borde);
    }

    table.tabla-calificaciones {
      width: 100%;
      border-collapse: collapse;
      table-layout: fixed;
      border: 1px solid var(--gd-borde-tabla);
      font-size: 8pt;
    }

    table.tabla-calificaciones col.col-num { width: 7%; }
    table.tabla-calificaciones col.col-asig { width: 41%; }
    table.tabla-calificaciones col.col-nota { width: 17%; }
    table.tabla-calificaciones col.col-equiv { width: 35%; }

    table.tabla-calificaciones thead th {
      background: var(--gd-azul-suave);
      color: var(--gd-institucional);
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 6px 6px;
      border-right: 1px solid var(--gd-borde-tabla);
      border-bottom: 1.5px solid var(--gd-institucional);
      text-align: center;
      line-height: 1.2;
    }

    table.tabla-calificaciones thead th.izq {
      text-align: left;
      padding-left: 8px;
    }

    table.tabla-calificaciones thead th:last-child {
      border-right: none;
    }

    table.tabla-calificaciones tbody td {
      padding: 5px 6px;
      border-right: 1px solid var(--gd-borde);
      border-bottom: 1px solid var(--gd-borde);
      vertical-align: middle;
      text-align: center;
      color: var(--gd-texto);
    }

    table.tabla-calificaciones tbody td:last-child {
      border-right: none;
    }

    table.tabla-calificaciones tbody tr:nth-child(even) td {
      background: var(--gd-zebra);
    }

    table.tabla-calificaciones tbody tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    table.tabla-calificaciones td.celda-num {
      font-size: 7.4pt;
      font-weight: 600;
      color: var(--gd-secundario);
      font-variant-numeric: tabular-nums;
    }

    table.tabla-calificaciones td.celda-asig {
      text-align: left;
      padding-left: 8px;
      font-weight: 600;
      font-size: 7.9pt;
    }

    table.tabla-calificaciones td.celda-nota {
      font-variant-numeric: tabular-nums;
      font-weight: 800;
      font-size: 8.3pt;
      color: var(--gd-institucional);
    }

    table.tabla-calificaciones td.celda-equiv {
      text-align: left;
      padding-left: 8px;
      font-size: 7.4pt;
      line-height: 1.25;
    }

    table.tabla-calificaciones tfoot td {
      background: var(--gd-azul-pastel);
      color: var(--gd-institucional);
      border-top: 1.5px solid var(--gd-institucional);
      border-right: 1px solid var(--gd-borde-tabla);
      padding: 5.5px 8px;
      font-size: 7.9pt;
      font-weight: 800;
    }

    table.tabla-calificaciones tfoot td:last-child {
      border-right: none;
    }

    .badge-escala {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 34px;
      padding: 2px 7px;
      border-radius: 5px;
      font-size: 7.5pt;
      font-weight: 800;
      line-height: 1.2;
      border: 1px solid transparent;
      font-variant-numeric: tabular-nums;
    }

    .badge-escala.nivel-alto {
      background: var(--gd-menta);
      color: var(--gd-menta-tinta);
      border-color: var(--gd-menta-borde);
    }

    .badge-escala.nivel-medio {
      background: var(--gd-celeste-badge);
      color: var(--gd-celeste-tinta);
      border-color: var(--gd-celeste-borde);
    }

    .badge-escala.nivel-proximo {
      background: var(--gd-crema);
      color: var(--gd-crema-tinta);
      border-color: var(--gd-crema-borde);
    }

    .badge-escala.nivel-bajo {
      background: var(--gd-error);
      color: var(--gd-error-tinta);
      border-color: var(--gd-error-borde);
    }

    .codigo-eq {
      display: inline-block;
      font-weight: 800;
      margin-right: 4px;
      color: var(--gd-institucional);
    }

    /* ---------- 4. Comportamiento cualitativo (Art. 39 MINEDEC-2026-00082-A) ---------- */
    .bloque-comportamiento {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .caja-comportamiento {
      border: 1px solid var(--gd-borde-tabla);
      border-radius: 0 0 5px 5px;
      padding: 6px 9px;
      min-height: 12mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 4px;
      background: #ffffff;
    }

    .linea-registro {
      border-bottom: 1px dotted #94a6be;
      height: 5.5mm;
      width: 100%;
    }

    .ayuda-campo {
      font-size: 6.3pt;
      color: var(--gd-atenuado);
      font-style: italic;
    }

    /* ---------- 5. Referencia de escala normativa ---------- */
    .bloque-escala {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .escala-grid {
      display: grid;
      border: 1px solid var(--gd-borde-tabla);
      border-radius: 0 0 5px 5px;
      overflow: hidden;
      background: #ffffff;
    }

    .escala-grid.cols-3 {
      grid-template-columns: repeat(3, minmax(0, 1fr));
    }

    .escala-grid.cols-4 {
      grid-template-columns: repeat(4, minmax(0, 1fr));
    }

    .escala-item {
      padding: 5px 7px;
      border-right: 1px solid var(--gd-borde);
      font-size: 6.6pt;
      line-height: 1.28;
    }

    .escala-item:last-child {
      border-right: none;
    }

    .escala-item strong {
      display: block;
      font-size: 6.8pt;
      color: var(--gd-institucional);
      margin-bottom: 1.5px;
    }

    .escala-nota {
      padding: 3.5px 8px;
      background: #f8fbff;
      border: 1px solid var(--gd-borde-tabla);
      border-top: none;
      border-radius: 0 0 5px 5px;
      font-size: 6.2pt;
      color: var(--gd-secundario);
      line-height: 1.3;
    }

    .bloque-escala .escala-grid.con-nota {
      border-radius: 0;
    }

    /* ---------- 6. Observaciones y recomendaciones ---------- */
    .bloque-observaciones {
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .observaciones-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      border: 1px solid var(--gd-borde-tabla);
      border-radius: 0 0 5px 5px;
      background: #ffffff;
    }

    .obs-columna {
      padding: 6px 9px 7px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .obs-columna:first-child {
      border-right: 1px solid var(--gd-borde-tabla);
    }

    .obs-subtitulo {
      font-size: 6.7pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      color: var(--gd-institucional);
      margin-bottom: 1px;
    }

    /* ---------- 7. Firmas y pie institucional ---------- */
    .documento-pie {
      margin-top: 8px;
      break-inside: avoid;
      page-break-inside: avoid;
    }

    .firmas {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 10mm;
      padding: 15mm 4mm 4mm;
    }

    .firma-bloque {
      text-align: center;
      min-width: 0;
    }

    .firma-linea {
      border-top: 1px solid var(--gd-texto);
      margin-bottom: 4px;
      width: 100%;
    }

    .firma-nombre {
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      color: var(--gd-institucional);
      line-height: 1.2;
      overflow-wrap: anywhere;
    }

    .firma-cargo {
      display: inline-block;
      margin-top: 2px;
      padding: 1.5px 8px;
      border-radius: 999px;
      background: var(--gd-superficie-suave);
      border: 1px solid var(--gd-borde);
      color: var(--gd-secundario);
      font-size: 6.4pt;
      font-weight: 600;
    }

    .firma-ci {
      font-size: 6.1pt;
      color: var(--gd-atenuado);
      margin-top: 2px;
    }

    .footer-institucional {
      margin-top: 4px;
      padding-top: 4px;
      border-top: 1px solid var(--gd-borde-tabla);
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 6.2pt;
      color: var(--gd-atenuado);
    }

    /* =====================================================================
       RESPONSIVIDAD EN PANTALLA (NO AFECTA @media print)
       ===================================================================== */
    @media (max-width: 860px) {
      .panel-grid {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }

      .marco-vista {
        justify-content: flex-start;
      }
    }

    @media (max-width: 560px) {
      body {
        padding: 10px 8px 30px;
      }

      .panel-grid {
        grid-template-columns: 1fr;
      }

      .acciones {
        width: 100%;
      }

      .acciones .btn {
        flex: 1 1 auto;
      }
    }

    /* =====================================================================
       ESTILOS DE IMPRESIÓN — A4 VERTICAL (COLOR Y ESCALA DE GRISES)
       ===================================================================== */
    @page {
      size: A4 portrait;
      margin: 9mm 10mm;
    }

    @media print {
      *, *::before, *::after {
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }

      html, body {
        margin: 0 !important;
        padding: 0 !important;
        background: #ffffff !important;
        min-height: 0 !important;
      }

      .panel-controles,
      .nota-prototipo,
      .toast-aviso {
        display: none !important;
      }

      .app-wrap,
      .marco-vista {
        display: block !important;
        width: 100% !important;
        max-width: none !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: visible !important;
      }

      .hoja-a4 {
        width: 100% !important;
        min-height: calc(297mm - 18mm) !important;
        margin: 0 !important;
        padding: 0 !important;
        border: none !important;
        border-radius: 0 !important;
        box-shadow: none !important;
      }

      table.tabla-calificaciones thead {
        display: table-header-group;
      }

      /* Refuerzo de legibilidad para impresión monocromática / escala de grises */
      .encabezado {
        border-color: #6b7d94 !important;
        border-bottom-color: #334864 !important;
      }

      .badge-escala {
        border-width: 1px !important;
        border-style: solid !important;
        color: #111827 !important;
      }

      .badge-informe {
        border: 1px solid #1f4078 !important;
      }

      .footer-institucional {
        border-top-color: #6b7d94 !important;
        color: #334155 !important;
      }
    }

    .texto-registro {
      margin: 3px 0 0;
      font-size: 8.7pt;
      line-height: 1.35;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    .firmas, .documento-pie { break-inside: avoid; }
    .ficha-valor, .firma-nombre, .tabla-calificaciones td { overflow-wrap: anywhere; }
    @media print {
      .hoja-a4 { display: block; min-height: 0 !important; }
      .tabla-calificaciones tbody td { padding-block: 3px; }
      .firmas { padding-top: 9mm; }
    }
  </style>
</head>
<body>
  <main class="app-wrap">
    <div class="marco-vista">
      <article class="hoja-a4" id="documento-informe" aria-label="Informe individual de aprendizaje por parcial">
        <div class="documento-cuerpo">
          <header class="encabezado">
            <div class="logo-box"><img src="[[logo_inst_src]]" alt="Escudo institucional"></div>

            <div class="encabezado-centro">
              <div class="encabezado-ministerio">Ministerio de Educación, Deporte y Cultura</div>
              <h2 class="encabezado-institucion">[[institucion_nombre]]</h2>
              <div class="encabezado-ubicacion">[[institucion_subtitulo]]</div>
              <div class="encabezado-badges">
                <span class="badge-informe">Informe de aprendizaje</span>
                <span class="badge-periodo" id="doc-badge-periodo">[[doc_badge_periodo]]</span>
              </div>
            </div>

            <div class="logo-box"><img src="[[logo_mineduc_src]]" alt="Ministerio de Educación"></div>
          </header>
          <section class="ficha-estudiante" aria-label="Información del estudiante">
            <h3 class="bloque-titulo">
              <span>1. Datos informativos del estudiante</span>
              <small>Régimen Costa–Galápagos</small>
            </h3>
            <div class="ficha-grid">
              <div class="ficha-celda span-2">
                <span class="ficha-etiqueta">Nombres y apellidos</span>
                <span class="ficha-valor" id="doc-estudiante">[[doc_estudiante]]</span>
              </div>
              <div class="ficha-celda">
                <span class="ficha-etiqueta">Código del estudiante</span>
                <span class="ficha-valor monoespacio" id="doc-codigo">[[doc_codigo]]</span>
              </div>

              <div class="ficha-celda">
                <span class="ficha-etiqueta">Curso</span>
                <span class="ficha-valor" id="doc-curso">[[doc_curso]]</span>
              </div>
              <div class="ficha-celda">
                <span class="ficha-etiqueta">Paralelo / Jornada</span>
                <span class="ficha-valor" id="doc-paralelo-jornada">[[doc_paralelo_jornada]]</span>
              </div>
              <div class="ficha-celda">
                <span class="ficha-etiqueta">Año lectivo</span>
                <span class="ficha-valor monoespacio" id="doc-anio">[[doc_anio]]</span>
              </div>

              <div class="ficha-celda">
                <span class="ficha-etiqueta">Trimestre</span>
                <span class="ficha-valor" id="doc-trimestre">[[doc_trimestre]]</span>
              </div>
              <div class="ficha-celda">
                <span class="ficha-etiqueta">Parcial</span>
                <span class="ficha-valor destacado" id="doc-parcial">[[doc_parcial]]</span>
              </div>
              <div class="ficha-celda">
                <span class="ficha-etiqueta">Fecha de emisión</span>
                <span class="ficha-valor monoespacio" id="doc-fecha">[[doc_fecha]]</span>
              </div>
            </div>
          </section>
          <section class="bloque-tabla" aria-label="Calificaciones del parcial">
            <h3 class="bloque-titulo">
              <span id="doc-titulo-tabla">[[doc_titulo_tabla]]</span>
              <small id="doc-subtitulo-tabla">[[doc_subtitulo_tabla]]</small>
            </h3>
            <p class="aviso-alcance" id="doc-aviso-alcance">[[doc_aviso_alcance]]</p>
            <table class="tabla-calificaciones" id="tabla-calificaciones">
              <colgroup>
                <col class="col-num">
                <col class="col-asig">
                <col class="col-nota">
                <col class="col-equiv">
              </colgroup>
              <thead id="thead-notas"><tr><th scope="col">N.º</th><th scope="col">Asignatura</th><th scope="col">[[valoracion]]</th><th scope="col">Equivalencia</th></tr></thead>
              <tbody id="tbody-notas">[[rows_html]]</tbody>
            </table>
          </section>
          <section class="bloque-comportamiento" aria-label="Descripción cualitativa del comportamiento">
            <h3 class="bloque-titulo">
              <span>3. Descripción cualitativa del comportamiento del parcial</span>
              <small>[[doc_parcial]]</small>
            </h3>
            <div class="caja-comportamiento">
              <p class="texto-registro">[[comportamiento]]</p>
            </div>
          </section>
          <section class="bloque-escala" aria-label="Escala de valoración">
            <h3 class="bloque-titulo">
              <span id="doc-titulo-escala">[[doc_titulo_escala]]</span>
              <small id="doc-fuente-escala">[[doc_fuente_escala]]</small>
            </h3>
            <div id="contenedor-escala">[[escala_html]]</div>
          </section>
          <section class="bloque-observaciones" aria-label="Observaciones y recomendaciones de aprendizaje">
            <h3 class="bloque-titulo">
              <span>5. Observaciones académicas y recomendaciones de aprendizaje</span>
              <small>Para completar por el/la docente tutor/a</small>
            </h3>
            <div class="observaciones-grid">
              <div class="obs-columna">
                <span class="obs-subtitulo">Observaciones sobre el progreso del parcial</span>
                <p class="texto-registro">[[observaciones]]</p>
              </div>
              <div class="obs-columna">
                <span class="obs-subtitulo">Recomendaciones y acompañamiento en casa</span>
                <p class="texto-registro">[[recomendaciones]]</p>
              </div>
            </div>
          </section>

        </div>
        <footer class="documento-pie">
          <div class="firmas">
            <div class="firma-bloque">
              <div class="firma-linea"></div>
              <div class="firma-nombre" id="doc-firma-tutor">[[doc_firma_tutor]]</div>
              <div class="firma-cargo">Tutor/a de Curso</div>
              <div class="firma-ci">Firma y sello</div>
            </div>
            <div class="firma-bloque">
              <div class="firma-linea"></div>
              <div class="firma-nombre">[[firma_rector]]</div>
              <div class="firma-cargo">Rectorado</div>
              <div class="firma-ci">Firma y sello institucional</div>
            </div>
            <div class="firma-bloque">
              <div class="firma-linea"></div>
              <div class="firma-nombre">REPRESENTANTE LEGAL</div>
              <div class="firma-cargo">Recibí conforme</div>
              <div class="firma-ci">C.I.: ______________________</div>
            </div>
          </div>

          <div class="footer-institucional">
            <span>[[institucion_nombre]] · [[institucion_subtitulo]] · Gestión Docente</span>
            <span id="doc-footer-derecho">[[doc_footer_derecho]]</span>
          </div>
        </footer>
      </article>
    </div>
  </main>
</body>
</html>
`;export{n as default};
