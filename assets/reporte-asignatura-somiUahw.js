import{n as g,a as u,e as v,b as p}from"./cuaderno-insumos-DT1vQ8mv.js";import{g as x,e as i}from"./plantilla-BlH-xkkD.js";import{s as f}from"./sugerencias-Nz0MGrJI.js";function b(a){const d=a.elemental?a.notas:g(a.insumos,a.notas,a.mejoras),e=u(a.insumos,d,a.parcial),t=a.insumos.filter(o=>d[o.id]!==void 0).length,n=t>0&&t===a.insumos.length;return{notas:d,promedio:e,evaluados:t,completo:n,sugerencia:f(e,n,a.cualitativa)}}const m=(a,d)=>a==null?"Pendiente":d?p(a)??"Pendiente":(a/100).toFixed(2).replace(".",",");function P(a,d){const{notas:e,promedio:t,evaluados:n,completo:o,sugerencia:h}=b(a),s=a.textos??h,l="Reporte de notas · "+a.asignatura,c=t===null?"":a.cualitativa?x(p(t))?.titulo:v(t)?.descripcion;return{html:`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${i(l)}</title><style>
  @page{size:A4;margin:15mm}*{box-sizing:border-box}
  body{font:14px/1.5 system-ui,sans-serif;color:#172744;background:white;margin:0}
  main{max-width:210mm;margin:auto;padding:24px}
  header{display:flex;gap:20px;align-items:center;border-bottom:3px solid #102d63;padding:0 0 16px}
  header img{height:68px;width:68px;object-fit:contain} header p,header h1{margin:0}
  h1{font-size:24px} h2{font-size:16px;margin:20px 0 8px;color:#102d63}
  dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:10px;padding:10px 14px;background:#f1f5fb}
  dt{font-weight:700} dd{margin:0;overflow-wrap:anywhere}
  table{width:100%;border-collapse:collapse} th,td{border:1px solid #dbe4f2;text-align:left;padding:7px}
  th{background:#edf2fa} td:last-child{width:8em}
  .texto{white-space:pre-wrap;overflow-wrap:anywhere}
  @media print{main{padding:0}thead{display:table-header-group}tr{break-inside:avoid}h2{break-after:avoid}}
</style><main>
<header><img src="${i(d.institucional)}" alt="Escudo institucional"><div>
<p>${i(a.institucion??"Unidad Educativa Emiliano Hinostroza")}</p>
<h1>Reporte de notas por asignatura</h1></div></header>
<dl>
<div><dt>Estudiante</dt><dd>${i(a.alumno)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${i(a.curso)} · ${i(a.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${i(a.asignatura)}</dd></div>
<div><dt>Docente</dt><dd>${i(a.docentes??"Pendiente")}</dd></div>
<div><dt>Período lectivo</dt><dd>${a.anio_inicio}–${a.anio_fin}</dd></div>
<div><dt>Corte</dt><dd>${i(a.trimestre)} · Parcial ${a.parcial}</dd></div>
</dl>
<h2>Actividades formativas</h2>
${a.insumos.length?`<table><thead><tr><th>Actividad</th><th>Resultado</th></tr></thead><tbody>
${a.insumos.map(r=>`<tr><td>${i(r.titulo)}</td><td>${m(e[r.id],a.cualitativa)}</td></tr>`).join("")}
</tbody></table>`:"<p>Las actividades del parcial están pendientes de registro.</p>"}
<p><strong>${a.cualitativa?"Valoración formativa":"Promedio formativo"}:</strong> ${m(t,a.cualitativa)}
${c?" · "+i(c):""}</p>
<p>Actividades valoradas: ${n} de ${a.insumos.length}.${o?"":" Registro pendiente de completar."}</p>
<h2>Observaciones pedagógicas</h2><p class="texto">${i(s.observacion||"Sin observación registrada.")}</p>
<h2>Recomendaciones para el acompañamiento</h2><p class="texto">${i(s.recomendacion||"Sin recomendación registrada.")}</p>
<p><strong>Responsable académico:</strong> ${i(a.docentes??"Pendiente")}</p>
</main></html>`,titulo:l,archivo:"reporte-de-notas"}}export{P as a,b as r};
