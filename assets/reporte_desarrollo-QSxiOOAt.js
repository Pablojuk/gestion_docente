const n=`<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  :root { color-scheme: light; color: #20324d; font: 10.5pt/1.38 Inter, "Segoe UI", Arial, sans-serif }
  * { box-sizing: border-box }
  body { margin: 0; padding: 24px 14px; background: #f0f4fa }
  .hoja { width: min(100%, 210mm); margin: 0 auto 24px; border: 1px solid #d8e3f1; border-radius: 12px; background: #fff; overflow: hidden }
  .encabezado { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 12px; align-items: center;
    padding: 14px 18px; text-align: center; background: linear-gradient(110deg, #dceafb, #efecff); border-bottom: 3px solid #e2b261 }
  .encabezado img { width: min(12vw, 54px); height: min(12vw, 54px); object-fit: contain; padding: 4px; background: #fff; border-radius: 8px }
  .encabezado strong { display: block; text-transform: uppercase; font-size: 12pt; color: #193861 }
  .encabezado p { margin: 2px 0 0; font-size: 8pt }
  h1 { margin: 5px 0 0; color: #183760; font-size: 13pt }
  .cuerpo { padding: 12px 18px 18px }
  .ficha { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; margin: 0 0 10px; padding: 9px 11px;
    background: #f1f6fd; border: 1px solid #d7e4f4; border-radius: 8px; overflow-wrap: anywhere }
  .ficha div:first-child { grid-column: 1/-1; border-bottom: 1px solid #d7e4f4; padding-bottom: 6px }
  dt { font-size: 7.5pt; text-transform: uppercase; font-weight: 700; color: #3b5375 }
  dd { margin: 0; font-weight: 600 }
  .escala { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 0 0 12px; font-size: 8pt }
  .valor { display: inline-block; min-width: 2.4em; text-align: center; font-weight: 700; background: #edf1f8; border-radius: 4px; padding: 1px 3px }
  .valor-A { background: #e2f5ec; color: #195b42 }
  .valor-EP { background: #fff0d6; color: #764717 }
  .valor-I { background: #e7efff; color: #29497e }
  .valor-NE { background: #eeeef3; color: #48516a }
  .asignatura { margin-top: 11px }
  .materia { background: #dce8f8; padding: 5px 9px; border-radius: 6px; break-after: avoid }
  h2, h3, h4, .materia p { margin: 0 }
  h2 { font-size: 10.5pt; color: #183760 }
  .materia p { font-size: 8pt; margin-top: 1px; overflow-wrap: anywhere }
  .edad { margin: 6px 0 2px; font-size: 8pt; color: #425974; break-after: avoid }
  .ambito { margin-bottom: 8px }
  h3 { margin: 3px 0; font-size: 9.5pt; break-after: avoid }
  table { width: 100%; border-collapse: collapse; table-layout: fixed; font-size: 9pt }
  th, td { padding: 4px 7px; border: 1px solid #d8e3ef; overflow-wrap: anywhere }
  thead th { background: #eef4fb; text-align: left }
  .trimestre { width: 10%; text-align: center }
  abbr { text-decoration: none }
  tbody th { text-align: left; font-weight: 400 }
  tbody tr:nth-child(even) { background: #f7f9fc }
  tbody td { text-align: center }
  th small { font-weight: 700; color: #36577d }
  .sin-valor { color: #71849e }
  .observaciones { margin: 5px 0 8px; padding: 5px 8px; border-left: 2px solid #abc3df; background: #f3f7fc; font-size: 8.5pt }
  .observaciones h4 { font-size: 8.5pt; break-after: avoid }
  .observaciones ul { margin: 0; padding: 0; list-style: none }
  .observaciones li { break-inside: avoid; margin-top: 3px }
  .observaciones div { white-space: pre-wrap; overflow-wrap: anywhere }
  .sin-registros { border: 1px dashed #b9cbe0; padding: 10px; border-radius: 6px }
  .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; padding-top: 26px; margin: 10px 4px 0;
    text-align: center; font-size: 8pt }
  .firmas-ocultas { display: none }
  .firmas-de-certificado { padding-top: 16mm }
  .firmas div { border-top: 1px solid #91a3bd; padding: 4px; overflow-wrap: anywhere }
  .firmas strong { display: block }
  @page { size: A4 portrait; margin: 11mm 9mm }
  @media print {
    body { margin: 0; padding: 0; background: #fff }
    .hoja { width: 100%; border: 0; border-radius: 0; margin: 0 }
    .encabezado img { width: 48px; height: 48px }
    .cuerpo { padding: 11px 0 0 }
    thead { display: table-header-group }
    tr, .encabezado, .ficha, .escala { break-inside: avoid }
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
      <div><dt>Estudiante</dt><dd>[[estudiante]]</dd></div>
      <div><dt>Curso y paralelo</dt><dd>[[curso]]</dd></div>
      <div><dt>Período lectivo</dt><dd>[[anio]]</dd></div>
      <div><dt>Período del informe</dt><dd>[[lapso]]</dd></div>
      <div><dt>Fecha de emisión</dt><dd>[[fecha]]</dd></div>
    </dl>
    <div class="escala" aria-label="Escala de valoración">
      <span><b class="valor valor-A">A</b> Alcanzado</span>
      <span><b class="valor valor-EP">EP</b> En proceso</span>
      <span><b class="valor valor-I">I</b> Iniciado</span>
      <span><b class="valor valor-NE">NE</b> No evaluado</span>
      <span><b class="valor">—</b> Sin registro</span>
    </div>
    [[ambitos_html]]
    <footer class="firmas [[clase_firmas]]">
      <div><strong>[[docente]]</strong>[[cargo_docente]]</div>
      <div><strong>[[rector]]</strong>Rectorado</div>
    </footer>
  </div>
</article>
</body>
</html>
`;export{n as default};
