import{b as r,n as h,i as f,e as b}from"./cuaderno-insumos-BLJU-pL-.js";import{g as v,e}from"./plantilla-B0E1RUmQ.js";const s={destacado:{observacion:"El estudiante demuestra un dominio sólido de los aprendizajes evaluados.",recomendacion:"Proponer ejercicios de profundización y aplicar los aprendizajes a situaciones cotidianas."},satisfactorio:{observacion:"El estudiante alcanza los aprendizajes evaluados y puede seguir consolidándolos.",recomendacion:"Mantener una rutina de estudio y practicar con los ejemplos señalados por el docente."},proceso:{observacion:"El estudiante muestra avances en los aprendizajes evaluados y requiere fortalecer algunos de ellos.",recomendacion:"Revisar las actividades del período y acordar con el docente una práctica breve y frecuente."},refuerzo:{observacion:"Los resultados del período muestran aprendizajes que requieren refuerzo.",recomendacion:"Acordar actividades guiadas de refuerzo con el docente y revisar los avances en casa."},incompleto:{observacion:"El registro académico del período aún está incompleto.",recomendacion:"Consultar con el docente las actividades o valoraciones pendientes antes de establecer un resultado definitivo."}};function x(a,o,t){if(a===null||!o)return s.incompleto;if(t){const i=r(a),d=v(i)?.clave;return s[i==="A+"||i==="A-"?"destacado":d==="alcanzado"?"satisfactorio":d==="proceso"?"proceso":"refuerzo"]}return s[a>=900?"destacado":a>=700?"satisfactorio":a>=401?"proceso":"refuerzo"]}function $(a){const o=a.elemental?a.notas:h(a.insumos,a.notas,a.mejoras),t=f(a.insumos,o,a.parcial),i=a.insumos.filter(n=>o[n.id]!==void 0).length,d=i>0&&i===a.insumos.length;return{notas:o,promedio:t,evaluados:i,completo:d,sugerencia:x(t,d,a.cualitativa)}}const p=(a,o)=>a==null?"Pendiente":o?r(a)??"Pendiente":(a/100).toFixed(2).replace(".",",");function A(a,o){const{notas:t,promedio:i,evaluados:d,completo:n,sugerencia:g}=$(a),c=a.textos??g,l="Reporte de notas · "+a.asignatura,u=i===null?"":a.cualitativa?v(r(i))?.titulo:b(i)?.descripcion;return{html:`<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<title>${e(l)}</title><style>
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
<header><img src="${e(o.institucional)}" alt="Escudo institucional"><div>
<p>${e(a.institucion??"Unidad Educativa Emiliano Hinostroza")}</p>
<h1>Reporte de notas por asignatura</h1></div></header>
<dl>
<div><dt>Estudiante</dt><dd>${e(a.alumno)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${e(a.curso)} · ${e(a.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${e(a.asignatura)}</dd></div>
<div><dt>Docente</dt><dd>${e(a.docentes??"Pendiente")}</dd></div>
<div><dt>Período lectivo</dt><dd>${a.anio_inicio}–${a.anio_fin}</dd></div>
<div><dt>Corte</dt><dd>${e(a.trimestre)} · Parcial ${a.parcial}</dd></div>
</dl>
<h2>Actividades formativas</h2>
${a.insumos.length?`<table><thead><tr><th>Actividad</th><th>Resultado</th></tr></thead><tbody>
${a.insumos.map(m=>`<tr><td>${e(m.titulo)}</td><td>${p(t[m.id],a.cualitativa)}</td></tr>`).join("")}
</tbody></table>`:"<p>Las actividades del parcial están pendientes de registro.</p>"}
<p><strong>${a.cualitativa?"Valoración formativa":"Promedio formativo"}:</strong> ${p(i,a.cualitativa)}
${u?" · "+e(u):""}</p>
<p>Actividades valoradas: ${d} de ${a.insumos.length}.${n?"":" Registro pendiente de completar."}</p>
<h2>Observaciones pedagógicas</h2><p class="texto">${e(c.observacion||"Sin observación registrada.")}</p>
<h2>Recomendaciones para el acompañamiento</h2><p class="texto">${e(c.recomendacion||"Sin recomendación registrada.")}</p>
<p><strong>Responsable académico:</strong> ${e(a.docentes??"Pendiente")}</p>
</main></html>`,titulo:l,archivo:"reporte-de-notas"}}export{A as a,$ as r,x as s};
