const a=`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light; color: #20324d; font: 10pt/1.35 Inter, "Segoe UI", Arial, sans-serif }
  * { box-sizing: border-box }
  body { margin: 0; padding: 16px; background: #f0f4fa }
  .hoja { max-width: 297mm; margin: 0 auto; border: 1px solid #d8e3f1; border-radius: 12px; background: #fff }
  .encabezado { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; align-items: center; gap: 12px;
    padding: 12px 16px; text-align: center; background: linear-gradient(110deg, #dceafb, #efecff);
    border-bottom: 3px solid #e2b261; border-radius: 11px 11px 0 0 }
  .encabezado img { width: min(12vw, 50px); height: min(12vw, 50px); object-fit: contain; padding: 3px; background: white; border-radius: 7px }
  .encabezado strong { display: block; font-size: 11pt; text-transform: uppercase }
  .encabezado p { margin: 0; font-size: 7.5pt }
  h1 { margin: 4px 0 0; font-size: 13pt; color: #183760 }
  .cuerpo { padding: 12px 16px 16px }
  .ficha { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 7px 12px;
    margin: 0 0 9px; padding: 8px 10px; border: 1px solid #d7e4f4; border-radius: 7px; background: #f1f6fd }
  dt { color: #3b5375; font-size: 7pt; font-weight: 700; text-transform: uppercase }
  dd { margin: 0; font-weight: 600 }
  .escala { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0 0 8px; font-size: 8pt }
  .valor { display: inline-block; min-width: 1.9em; padding: 1px 3px; border-radius: 4px; font-weight: 700; text-align: center }
  .valor-A { background: #e2f5ec; color: #195b42 }
  .valor-EP { background: #fff0d6; color: #764717 }
  .valor-I { background: #e7efff; color: #29497e }
  .valor-NE { background: #eeeef3; color: #48516a }
  .sin-valor { color: #4c5e77 }
  .tabla-wrap { overflow-x: auto }
  table { width: 100%; min-width: 960px; border-collapse: collapse; table-layout: fixed; text-align: center; font-size: 8.5pt }
  th, td { padding: 4px 3px; border: 1px solid #d5e1ee; overflow-wrap: anywhere }
  thead th { background: #e7effa; font-size: 8pt; line-height: 1.2; hyphens: auto }
  .numero { width: 3.5% }
  .nomina { width: 19% }
  thead .resumen { width: 5.6%; background: #e6f1ed }
  tbody th { padding-inline: 5px; text-align: left; font-weight: 600 }
  tbody tr:nth-child(even) { background: #f6f9fd }
  td.resumen { background: #eef5f2 }
  .marca { font-weight: 700 }
  .marca:empty { background: transparent }
  .criterio { margin: 7px 0 0; font-size: 7.5pt; color: #425974 }
  .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 35px; margin: 10px 16px 0; padding-top: 22mm; text-align: center; font-size: 8pt }
  .firmas div { padding-top: 4px; border-top: 1px solid #91a3bd }
  .firmas strong { display: block }
  @page { size: A4 landscape; margin: 9mm }
  @media print {
    body { padding: 0; background: white }
    .hoja, .encabezado { border-radius: 0 }
    .hoja { border: 0 }
    .cuerpo { padding: 8px 0 0 }
    .encabezado img { width: 44px; height: 44px }
    table { min-width: 0; font-size: 7.5pt }
    thead th { font-size: 7.4pt }
    th, td { padding-block: 2px }
    .encabezado, .ficha, .escala, .criterio { break-inside: avoid }
  }
</style>
</head>
<body>
<article class="hoja">
  <header class="encabezado">
    <img src="[[logo_inst]]" alt="Escudo institucional">
    <div><strong>[[institucion]]</strong><p>AMIE [[amie]]</p><h1>[[titulo]]</h1></div>
    <img src="[[logo_min]]" alt="Ministerio de Educación">
  </header>
  <div class="cuerpo">
    <dl class="ficha">
      <div><dt>Año lectivo</dt><dd>[[anio]]</dd></div>
      <div><dt>Nivel</dt><dd>[[nivel]]</dd></div>
      <div><dt>Curso</dt><dd>[[curso]]</dd></div>
      <div><dt>Paralelo</dt><dd>[[paralelo]]</dd></div>
      <div><dt>Período</dt><dd>[[lapso]]</dd></div>
      <div><dt>Estudiantes</dt><dd>[[grupo_total]]</dd></div>
    </dl>
    <div class="escala" aria-label="Escala de valoración">
      <span><b class="valor valor-A">A</b> Alcanzado</span>
      <span><b class="valor valor-EP">EP</b> En proceso</span>
      <span><b class="valor valor-I">I</b> Iniciado</span>
      <span><b class="valor valor-NE">NE</b> No evaluado</span>
      <span><b class="valor sin-valor">—</b> Sin registro</span>
    </div>
    <div class="tabla-wrap" tabindex="0" aria-label="Tabla de valoraciones">[[ambitos_html]]</div>
    <p class="criterio">Síntesis para la junta de curso. Cada destreza evaluada pesa igual dentro de su ámbito y cada ámbito evaluado pesa igual en la valoración general. Los registros pendientes y NE se excluyen del cálculo.</p>
    <footer class="firmas">
      <div><strong>[[rector]]</strong>Rectorado</div>
      <div><strong>[[tutor]]</strong>Tutoría del curso</div>
    </footer>
  </div>
</article>
</body>
</html>
`;export{a as default};
