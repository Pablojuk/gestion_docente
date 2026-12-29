var GestionDocumentos=(function(Cn){"use strict";const Ln=[{id:"A",nombre:"Alcanzado",valores:["A","A+","A-","B+","B-"]},{id:"EP",nombre:"En proceso",valores:["EP","C+","C-"]},{id:"I",nombre:"Iniciado",valores:["I","D+","D-","E+","E-"]},{id:"NE",nombre:"No evaluado",valores:["NE"]}];function _a(n){return["CUR-INI1","CUR-INI2","CUR-PREP"].includes(n)}function Un(n,a){return(n==="CUR-INI1"||n==="CUR-INI2")&&a==="ASIG-CIA"||n==="CUR-PREP"&&["ASIG-CIA","ASIG-006","ASIG-007"].includes(a)}const fn=[["vinculo","Vinculación emocional y social"],["civica","Cívica y Acompañamiento Integral"],["entorno","Descubrimiento del medio natural y cultural"],["lenguaje","Manifestación del lenguaje verbal y no verbal"],["motricidad","Exploración del cuerpo y motricidad"]],qn=[["identidad","Identidad y Autonomía"],["convivencia","Convivencia"],["civica","Cívica y Acompañamiento Integral"],["entorno","Relaciones con el medio natural y cultural"],["matematica","Relaciones lógico-matemáticas"],["lenguaje","Comprensión y expresión del lenguaje"],["arte","Expresión artística"],["motricidad","Expresión corporal y motricidad"]];function X(n,a,t,e){return{id:n,nombre:a,ambitos:t.map(([i,o],s)=>({id:i,nombre:o,destrezas:e[s].map((d,r)=>({id:"d"+(r+1),titulo:d}))}))}}const Da=[X("23","2 a 3 años",fn,[["Dice cómo se llama cuando le preguntan","Nombra a las personas de su familia","Participa en su aseo con supervisión","Comunica sus gustos y busca consuelo cuando lo necesita"],["Cuenta lo ocurrido con sus propios gestos o palabras","Practica hábitos sencillos de convivencia y cortesía","Cuida materiales y espacios durante el juego grupal"],["Investiga las cualidades de objetos cercanos","Agrupa materiales de uso familiar","Reconoce animales y plantas de su entorno","Cuenta en orden hasta cinco durante el juego"],["Se comunica con frases sencillas","Sigue indicaciones breves en una rutina","Nombra personajes u objetos de un cuento ilustrado","Disfruta y acompaña canciones o rimas sencillas"],["Corre y cambia de dirección con mayor control","Salta con los dos pies","Ensarta piezas grandes y manipula objetos pequeños","Traza marcas con distintos materiales"]]),X("12","1 a 2 años",fn,[["Repite su nombre al oírlo","Identifica a personas cercanas","Intenta asearse con ayuda"],["Imita saludos y otras rutinas compartidas","Muestra afecto en juegos con otras personas","Señala o expresa cómo se siente"],["Busca un objeto en su lugar habitual","Experimenta con sonidos y texturas de objetos","Explora elementos de su entorno con acompañamiento"],["Combina gestos con palabras para pedir ayuda","Imita vocalizaciones y palabras familiares","Responde a indicaciones de una acción"],["Da pasos con creciente independencia","Traslada y apila objetos","Toma objetos pequeños usando los dedos"]]),X("612","6 meses a 1 año",fn,[["Reacciona cuando oye su nombre","Distingue a quienes lo cuidan","Busca ayuda o contacto ante una incomodidad"],["Comunica necesidades mediante el llanto y otras señales"],["Intenta recuperar un objeto que vio esconder","Agita o golpea un objeto para explorar su sonido"],["Balbucea en interacción con otras personas","Responde con gestos al lenguaje familiar"],["Se sienta con mayor estabilidad","Se desplaza hacia objetos de interés","Pasa juguetes de una mano a otra"]]),X("06","Hasta 6 meses",fn,[["Mira o mueve el cuerpo al escuchar su nombre","Responde a voces y rostros habituales","Expresa comodidad o malestar mediante su cuerpo"],["Usa el llanto para comunicar necesidades"],["Sigue con la mirada objetos que se mueven","Explora objetos cercanos con sus sentidos"],["Emite sonidos durante el intercambio con una persona adulta","Reacciona a sonidos del entorno cercano"],["Sostiene la cabeza progresivamente","Intenta alcanzar objetos al mover sus brazos"]])],za=[X("34","3 a 4 años",qn,[["Dice su nombre, edad y datos de su familia","Se reconoce por sus rasgos físicos","Manifiesta gustos y emociones con gestos o palabras","Realiza rutinas de aseo con ayuda cuando la necesita"],["Se integra a juegos con otras niñas y niños","Practica turnos y reglas de convivencia sencillas","Reconoce diferencias y brinda ayuda a otras personas"],["Saluda y da las gracias en su vida cotidiana","Nombra emociones y pide apoyo","Cuida los materiales que comparte"],["Distingue plantas y animales cercanos","Reconoce alimentos habituales y participa en su cuidado","Colabora en acciones sencillas para cuidar el entorno"],["Agrupa objetos por una característica","Identifica colores y algunas figuras","Cuenta objetos en situaciones de juego","Imita secuencias sencillas"],["Se expresa con frases comprensibles","Sigue instrucciones de dos acciones","Describe imágenes y relata partes de un cuento","Disfruta rimas, canciones y juegos de palabras"],["Representa situaciones en el juego simbólico","Prueba materiales para crear dibujos o figuras","Se mueve o canta siguiendo ritmos sencillos"],["Salta, corre y se desplaza con coordinación","Mantiene el equilibrio en recorridos sencillos","Usa manos y dedos para manipular y ensartar materiales"]]),X("45","4 a 5 años",qn,[["Comunica sus datos personales y de su familia","Explica lo que siente y por qué","Elige actividades y explica sus preferencias","Se ocupa de su higiene y sus pertenencias con autonomía creciente"],["Sigue acuerdos y asume roles en juegos grupales","Propone reglas para jugar con otras personas","Reconoce necesidades ajenas y ofrece apoyo"],["Propone acuerdos para resolver desacuerdos","Identifica formas respetuosas de expresar emociones","Colabora en el cuidado de recursos compartidos"],["Compara características y necesidades de seres vivos","Reconoce manifestaciones culturales locales","Participa en acciones de protección del ambiente"],["Continúa patrones de objetos o figuras","Relaciona cantidades y numerales en el juego","Agrupa y compara objetos por varias propiedades","Usa nociones de tiempo y espacio en sus rutinas"],["Relata de manera ordenada experiencias y cuentos","Sigue indicaciones de varias acciones","Juega con rimas, sílabas y sonidos iniciales","Comunica ideas mediante dibujos y marcas propias"],["Dramatiza historias con otras personas","Experimenta con técnicas gráficas y plásticas","Acompaña canciones con movimiento, percusión o ritmo"],["Coordina su movimiento en circuitos y juegos","Lanza y recibe objetos con mayor control","Usa su mano con precisión en recortes y trazos","Distingue posiciones y lados durante el movimiento"]])];function q(n,a,t){return{id:n,nombre:a,destrezas:t.map(([e,i],o)=>({id:"d"+(o+1),codigo:e,titulo:i}))}}const ja=q("arte","Educación Cultural y Artística",[["ECA.1.1.1","Juega con movimientos y expresa cómo se siente"],["ECA.1.1.5","Explora sabores, texturas, imágenes y sonidos en su entorno"],["ECA.1.3.2","Comparte ideas y sentimientos sobre expresiones culturales de su comunidad"],["ECA.1.3.4","Habla del significado de imágenes de su cultura visual"],["ECA.1.1.2","Representa emociones e identidad al elegir personajes para jugar"],["ECA.1.1.4","Crea imágenes para expresar experiencias personales"],["ECA.1.6.7","Crea relatos sobre transporte que ayuda a cuidar el ambiente"],["ECA.1.2.1","Dramatiza historias e imagina cómo se siente otro personaje"],["ECA.1.2.5","Participa en construcciones para un espacio compartido"],["ECA.1.2.7","Reconoce la imagen del grupo mediante juegos de observación"]]),Ia=q("fisica","Educación Física",[["EF.1.1.2","Reconoce reglas y roles y acuerda cómo jugar en grupo"],["EF.1.1.4","Ajusta sus movimientos a los desafíos de los juegos"],["EF.1.7.8","Participa en actividades corporales de expresión respetando acuerdos"],["EF.1.2.1","Nombra las posiciones y posibilidades de movimiento de su cuerpo"],["EF.1.2.3","Prueba varias maneras de desplazarse y coordinar sus movimientos"],["EF.1.2.5","Acuerda medidas de cuidado durante las actividades motrices"],["EF.1.3.1","Expresa sensaciones y emociones usando el cuerpo"],["EF.1.3.2","Comunica con gestos, posturas y ritmos"],["EF.1.3.5","Crea e interpreta mensajes corporales propios y de sus pares"],["EF.1.3.6","Establece acuerdos para participar con bienestar en la expresión corporal"],["EF.1.5.2","Explica cómo cambia lo que siente al moverse y al descansar"],["EF.1.5.1","Descubre cómo puede mover distintas partes de su cuerpo"],["EF.1.6.1","Reconoce cómo cuidar su cuerpo antes, durante y después del ejercicio"]]),Ta=[q("identidad","Identidad y Autonomía",[["CS.1.1.7","Adopta hábitos de alimentación e higiene que le ayudan a cuidarse"],["CS.1.1.8","Participa con iniciativa en actividades cotidianas"],["CS.1.1.9","Asume responsabilidades en actividades individuales y compartidas"],["CS.1.1.10","Reconoce situaciones de riesgo en espacios cotidianos"],["CS.1.1.11","Aplica reglas de seguridad del centro educativo"],["EFL.1.1.1","Responde en inglés preguntas sencillas sobre sí mismo"]]),q("convivencia","Convivencia",[["CS.1.2.4","Distingue conductas que favorecen o perjudican la convivencia"],["CS.1.2.5","Practica acuerdos de respeto en distintos espacios"],["CS.1.2.6","Reconoce y respeta diferencias entre personas"],["CS.1.2.7","Reconoce responsabilidades y derechos propios y ajenos"],["CS.1.2.10","Dialoga para resolver desacuerdos con ayuda cuando la necesita"]]),q("civica","Cívica y Acompañamiento Integral",[["CAI.1.2.1","Habla de los valores y creencias que conoce en su familia"],["CAI.1.2.2","Reconoce qué hace bien y lo usa para adaptarse a nuevos retos"],["CAI.1.2.3","Expresa sus emociones y practica maneras de regularlas durante el día"]]),q("entorno","Descubrimiento y comprensión del medio natural y cultural",[["CN.1.3.1","Diferencia seres vivos de objetos sin vida"],["CN.1.3.3","Distingue animales domésticos y silvestres del entorno"],["CN.1.3.4","Reconoce plantas de su entorno mediante la observación"],["CN.1.3.5","Propone cuidados para los espacios donde viven plantas y animales"],["CS.1.3.1","Identifica espacios de su vivienda y escuela"],["CS.1.3.6","Habla de lugares y tradiciones de la comunidad"]]),q("matematica","Relaciones lógico-matemáticas",[["M.1.4.1","Distingue los colores primarios"],["M.1.4.2","Identifica si los objetos están a la derecha o a la izquierda"],["M.1.4.6","Forma grupos de objetos según características comunes"],["M.1.4.8","Describe y continúa patrones con materiales del entorno"],["M.1.4.13","Cuenta colecciones de objetos en situaciones familiares"],["M.1.4.14","Une cantidades de objetos con el numeral que las representa"],["M.1.4.21","Identifica figuras en objetos cercanos"],["M.1.4.36","Resuelve situaciones simples de agregar y quitar"]]),q("lenguaje","Comprensión y expresión oral y escrita",[["LL.1.5.1","Anticipa de qué trata un texto observando sus pistas visuales"],["LL.1.5.5","Estructura lo que dice para que otras personas lo comprendan"],["LL.1.5.6","Ajusta voz, gestos y vocabulario a la situación en que habla"],["LL.1.5.16","Experimenta con sonidos para formar palabras"],["LL.1.5.17","Expresa sus ideas mediante sus propios recursos de escritura"],["LL.1.5.20","Escucha y disfruta textos literarios"],["LL.1.5.22","Representa escenas de historias escuchadas"]]),q("arte","Comprensión y expresión artística",[["ECA.1.6.2","Representa experiencias personales con materiales gráficos y plásticos"],["ECA.1.6.3","Asume personajes en dramatizaciones con sus pares"],["ECA.1.6.4","Expresa reacciones ante el arte y las tradiciones de su entorno"],["ECA.1.6.5","Utiliza el canto y la expresión corporal para comunicar"]]),q("motricidad","Expresión corporal",[["EF.1.7.1","Comunica sensaciones y emociones por medio de movimientos"],["EF.1.7.2","Combina ritmos, posturas y gestos al expresar una idea"],["EF.1.7.5","Improvisa mensajes con su cuerpo de forma individual o en grupo"],["EF.1.7.6","Llega a acuerdos para participar en juegos de expresión corporal"]])];function Ba(n,a){return n==="CUR-INI1"?Da:n==="CUR-INI2"?za:[{id:"prep",nombre:"5 a 6 años",ambitos:a==="ASIG-006"?[ja]:a==="ASIG-007"?[Ia]:Ta}]}const Sa="ASIG-000",dn="ASIG-00A",Pa="ASIG-00B",nn="ASIG-00C",kn="Cívica y Acompañamiento Integral en el Aula",an=new Set(["CUR-000","CUR-00A","CUR-00B"]),_n=new Set(["CUR-001","CUR-002","CUR-003"]),hn=new Set(["CUR-004","CUR-005","CUR-006"]),$n=new Set(["CUR-007","CUR-008","CUR-009"]),Ra=new Set([..._n,...hn,...$n]),Na=new Set([...an,...Ra]),Oa=[{id:"cognitivas",nombre:"Cognitivas",cupo:4,habilidades:[{id:"autoconocimiento",titulo:"Autoconocimiento",obligatoria:!0},{id:"pensamiento_critico",titulo:"Pensamiento crítico",obligatoria:!0},{id:"toma_decisiones",titulo:"Toma de decisiones",obligatoria:!0},{id:"manejo_problemas",titulo:"Manejo de problemas"},{id:"pensamiento_creativo",titulo:"Pensamiento creativo"}]},{id:"sociales",nombre:"Sociales",cupo:4,habilidades:[{id:"manejo_conflictos",titulo:"Manejo de conflictos",obligatoria:!0},{id:"trabajo_equipo",titulo:"Trabajo en equipo"},{id:"conciencia_social",titulo:"Conciencia social"},{id:"pensamiento_etico",titulo:"Pensamiento ético"},{id:"empatia",titulo:"Empatía"},{id:"relaciones_interpersonales",titulo:"Relaciones interpersonales"},{id:"comunicacion_efectiva_asertiva",titulo:"Comunicación efectiva y asertiva"},{id:"conciencia_global",titulo:"Ciudadanía global"}]},{id:"emocionales",nombre:"Emocionales",cupo:1,habilidades:[{id:"manejo_emociones_sentimientos",titulo:"Manejo de emociones y sentimientos"},{id:"manejo_estres_tension",titulo:"Manejo del estrés y las tensiones"}]}],Ma=n=>Oa.filter(a=>a.id!=="cognitivas").some(a=>a.habilidades.some(t=>t.id===n&&!t.obligatoria)),La=[{id:"N",nombre:"Nunca",valor:100},{id:"O",nombre:"Ocasionalmente",valor:200},{id:"F",nombre:"Frecuentemente",valor:300},{id:"S",nombre:"Siempre",valor:400}],Ua=[[35,"A+"],[33,"A-"],[30,"B+"],[27,"B-"],[20,"C+"],[18,"C-"],[15,"D+"],[13,"D-"],[11,"E+"],[9,"E-"]],qa=[[16,"Transforma los desacuerdos en oportunidades de crecimiento y cooperación."],[14,"Se involucra y participa en iniciativas que favorecen la convivencia pacífica."],[13,"Demuestra habilidades para llegar a acuerdos y asumir compromisos."],[6,"Muestra limitaciones para llegar a acuerdos y asumir compromisos."],[4,"Requiere acompañamiento comportamental."]];function xn(n,a){return(a?qa:Ua).find(([t])=>n>=t)?.[1]??""}const $a=La.filter(n=>n.id!=="N");function Ga(n){return n.length!==5||!n.every(a=>$a.some(t=>t.valor===a))?null:n.reduce((a,t)=>a+(t/100-1),0)}function Va(n){return n>=14?"A+":n>=10?"A-":"B+"}function Ha(n,a){if(a!==void 0){if(n==="aporte")return a<700?{nombre:"Refuerzo formativo",tope:1e3}:void 0;if(a<700)return{nombre:"Mejora con refuerzo pedagógico",tope:700};if(a>700&&a<900)return{nombre:"Mejora directa",tope:900}}}const Ya=(n,a,t)=>Math.min(t,Math.floor((n+a)/2));function vn(n,a,t){const e={...a};for(const{id:i,tipo:o}of n){const s=Ha(o,a[i]);s&&t[i]!==void 0&&(e[i]=Ya(a[i],t[i],s.tope))}return e}const Gn=new Set(["ASIG-EPC",...Array.from({length:13},(n,a)=>"ASIG-"+String(a+1).padStart(3,"0"))]),Ja=new Set(["ASIG-CYT","ASIG-MATS","ASIG-PSI","ASIG-QUIS","ASIG-RC"]);function sn(n,a){if(!Na.has(n))return;const t=$n.has(n);if(a===dn)return"civica";if(a===nn)return"comportamiento";if(a===Pa&&!t)return"lectura";if(a===Sa&&hn.has(n))return"ovp";if(Gn.has(a)||t&&Ja.has(a))return an.has(n)?"elemental":"numerico"}const Qa=(n,a)=>Gn.has(a)&&sn(n,a)==="numerico",Za=n=>n==="civica"||n==="comportamiento",Dn=["E-","E+","D-","D+","C-","C+","B-","B+","A-","A+"],O=n=>Dn[Math.floor((n+50)/100)-1],zn=[{minimo:900,codigo:"DA",descripcion:"Domina los aprendizajes requeridos",rango:"9,00–10,00"},{minimo:700,codigo:"AA",descripcion:"Alcanza los aprendizajes requeridos",rango:"7,00–8,99"},{minimo:401,codigo:"PA",descripcion:"Está próximo a alcanzar los aprendizajes requeridos",rango:"4,01–6,99"},{minimo:100,codigo:"NA",descripcion:"No alcanza los aprendizajes requeridos",rango:"Hasta 4,00"}],wn=n=>zn.find(a=>n>=a.minimo);function Z(n){return n.length?Math.floor(n.reduce((a,t)=>a+t,0)/n.length):null}function Vn(n,a,t){return Z(n.flatMap(e=>e.tipo==="aporte"&&e.parcial===t&&a[e.id]!==void 0?[a[e.id]]:[]))}const Wa=70,jn=30,Ka=15,Hn={id:"@proyecto-consolidado",titulo:"Promedio del curso",tipo:"proyecto"};function Yn(n,a,t,e){return e===void 0?{insumos:n,notas:a,peso:t}:{insumos:[...n.filter(i=>i.tipo!=="proyecto"),Hn],notas:{...a,[Hn.id]:e},peso:t??Ka}}function tn(n,a,t,e=null){if(n==="ovp"){const u=Ga(a.map(_=>t[_.id]));return{promAportes:null,completo:u!==null,resultado:u}}if(Za(n)){const _=(n==="comportamiento"?a.filter(D=>Ma(D.id)):a).map(D=>t[D.id]),y=_.length===(n==="comportamiento"?4:9)&&_.every(D=>[100,200,300,400].includes(D));return{promAportes:null,completo:y,resultado:y?_.reduce((D,S)=>D+S/100,0):null}}const i=a.filter(u=>t[u.id]!==void 0),o=i.filter(u=>u.tipo==="aporte").map(u=>t[u.id]),s=Z(o);if(n==="elemental"||n==="lectura")return{promAportes:s,resultado:s,completo:i.length===a.length&&a.length>0};const d=i.filter(u=>u.tipo==="proyecto"),r=i.filter(u=>u.tipo==="evaluacion"),p=o.reduce((u,_)=>u+_,0),E=d.reduce((u,_)=>u+t[_.id],0),f=r.reduce((u,_)=>u+t[_.id],0),m=a.filter(u=>u.tipo==="aporte").length,c=d.length+r.length,b=o.length>0&&o.length===m,l=c===a.length-m&&d.length>0&&r.length>0,w=e===null?c:d.length*r.length,g=e===null?jn*(E+f):e*E*r.length+(jn-e)*f*d.length,F=Wa*p,x={formativa:b?Math.floor(F/(100*o.length)):null,sumativa:l?Math.floor(g/(100*w)):null},v=l?Math.floor(g/(jn*w)):null;if(!b||!l)return{promAportes:s,promSumativas:v,ponderacion:x,resultado:null,completo:!1};const k=Math.floor((F*w+g*o.length)/(100*o.length*w));return{promAportes:s,promSumativas:v,ponderacion:x,resultado:k,completo:!0}}const Xa=new Intl.NumberFormat("es-EC",{minimumFractionDigits:2,maximumFractionDigits:2}),en=n=>Xa.format(n/100),nt=null,at={LICENCIADO:"LCDO.",LCDO:"LCDO.",LICENCIADA:"LCDA.",LCDA:"LCDA.",LIC:"LIC.",PROFESOR:"PROF.",PROFESORA:"PROF.",PROF:"PROF.",PROFA:"PROF.",INGENIERO:"ING.",INGENIERA:"ING.",ING:"ING.",ECONOMISTA:"ECON.",ECON:"ECON.",ECO:"ECON.",MAGISTER:"MGS.",MGS:"MGS.",MG:"MGS.",MSC:"MSC.",DOCTOR:"DR.",DR:"DR.",DOCTORA:"DRA.",DRA:"DRA.",ABOGADO:"ABG.",ABOGADA:"ABG.",ABG:"ABG.",ARQUITECTO:"ARQ.",ARQUITECTA:"ARQ.",ARQ:"ARQ.",PSICOLOGO:"PSIC.",PSICOLOGA:"PSIC.",PSIC:"PSIC.",TECNICO:"TÉC.",TECNICA:"TÉC.",TEC:"TÉC.",TECNOLOGO:"TECNOL.",TECNOLOGA:"TECNOL.",TECNOL:"TECNOL."};function Jn(n){const t=n?.trim().split(/[\s,;:/()–—-]+/,1)[0]?.replaceAll(".","").normalize("NFD").replace(/\p{M}/gu,"").toLocaleUpperCase("es")??"";return at[t]}const $=n=>n?[Jn(n.titulo),n.nombres.trim(),n.apellidos.trim()].filter(Boolean).join(" ").toLocaleUpperCase("es"):"",W=n=>(n??"").replace(/\s*[-–—,]\s*(?:(?:rector|director)(?:a|\/a|ado)?)(?:\s*\([^)]*\))?\s*$/i,"").trim().replace(/^\S+(?=\s)/,a=>Jn(a)??a).toLocaleUpperCase("es"),tt=new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Guayaquil",dateStyle:"short"}),Qn=()=>tt.format(new Date),Zn=(n,a)=>n<=a;function et(n,a){if(!a.fecha_inicio||!a.fecha_fin)return null;const t=[a.fecha_inicio,n.fecha_inicio??""].sort()[1],e=[a.fecha_fin,n.fecha_fin??a.fecha_fin].sort()[0];return t<=e?{inicio:t,fin:e}:null}function Wn(n,a){return n.some(t=>t.desde!==null&&t.desde<=a&&(t.hasta===null||a<t.hasta))?"vigente":n.length===0||n.some(t=>t.desde===null&&t.hasta!==null&&a<t.hasta)?"sin_verificar":"fuera"}function it(n,a,t){const e=new Map(t.map(i=>[i.id_trimestre,et(a,i)]));return n.filter(i=>{if(!e.has(i.trimestre_id))return!1;const o=e.get(i.trimestre_id);return!o||i.fecha>=o.inicio&&i.fecha<=o.fin})}const Kn=()=>({registro:0,justificacion:0,injustificado:0,total:0});function ot(n,a,t,e,i=Qn()){const o={},s=Kn();for(const d of a){const r=Kn();for(const[p,E]of n.get(d.id_trimestre)??[]){const f=Wn(e,p);if(f==="fuera")continue;const m=E.get(t)??(f==="vigente"&&Zn(p,i)?"P":null);m&&(r.registro++,m==="FJ"?r.justificacion++:m==="FI"?r.injustificado++:r.total++)}if(r.registro){o["T"+d.numero]=r;for(const p of["registro","justificacion","injustificado","total"])s[p]+=r[p]}}return s.registro&&(o.ANUAL=s),o}const ln="sin-docente",rt=n=>[n.docente.apellidos,n.docente.nombres].filter(Boolean).join(", "),In=n=>[n.docente.nombres,n.docente.apellidos].filter(Boolean).join(" "),Xn=n=>n.curso_id==="CUR-PREP"?"Preparatoria (1.º de EGB)":n.curso.nombre,Fn=n=>n.asignatura_id===dn?kn:n.asignatura.nombre,on=n=>`${n.anio_inicio}–${n.anio_fin}`,na=n=>an.has(n)?"EGB Elemental":_n.has(n)?"EGB Media":hn.has(n)?"EGB Superior":"Bachillerato";function aa(n){for(const a of n.querySelectorAll("table")){if(a.parentElement?.closest("table"))continue;const t=Math.max(0,...Array.from(a.rows,o=>Array.from(o.cells).reduce((s,d)=>s+d.colSpan,0)));if(t<4)continue;let e=a.parentElement;(!e?.classList.contains("tabla-wrap")||e.querySelectorAll("table").length!==1)&&(e=n.createElement("div"),e.className="documento-tabla-nueva",a.before(e),e.append(a)),e.classList.add("documento-tabla");const i=a.caption?.textContent?.trim()||a.closest("section")?.querySelector("h2, h3, h4")?.textContent?.trim()||a.getAttribute("aria-label")?.trim()||"Tabla del documento";e.setAttribute("role","region"),e.setAttribute("aria-label",`${i} (desplazable)`),e.tabIndex=0,a.style.setProperty("--ancho-tabla-movil",`${Math.max(440,150+(t-1)*75)}px`)}}const ta=`
  .documento-tabla-nueva { display: contents; }
  @media screen and (max-width: 720px) {
    .documento-tabla { display: block; max-width: 100%; overflow-x: auto; }
    .documento-tabla:focus-visible { outline: 2px solid #19549d; outline-offset: -2px; }
    .documento-tabla > table { min-width: var(--ancho-tabla-movil); }
    table :is(th, td) { font-size: 12px !important; }
    .documento-tabla > table :is(th, td) { overflow-wrap: normal; word-break: normal; }
  }
  @media print { .documento-tabla-nueva { display: contents; } }
`,dt=Object.assign({"./plantillas/informe_aprendizaje_parcial.html":()=>Promise.resolve().then(()=>Qt).then(n=>n.default),"./plantillas/reporte_animacion_lectura.html":()=>Promise.resolve().then(()=>Zt).then(n=>n.default),"./plantillas/reporte_anual.html":()=>Promise.resolve().then(()=>Wt).then(n=>n.default),"./plantillas/reporte_anual_simplificado.html":()=>Promise.resolve().then(()=>Kt).then(n=>n.default),"./plantillas/reporte_anual_simplificado_egb.html":()=>Promise.resolve().then(()=>Xt).then(n=>n.default),"./plantillas/reporte_asistencia_anual.html":()=>Promise.resolve().then(()=>ne).then(n=>n.default),"./plantillas/reporte_asistencia_trimestral.html":()=>Promise.resolve().then(()=>ae).then(n=>n.default),"./plantillas/reporte_cualitativo_anual.html":()=>Promise.resolve().then(()=>te).then(n=>n.default),"./plantillas/reporte_desarrollo.html":()=>Promise.resolve().then(()=>ee).then(n=>n.default),"./plantillas/reporte_desarrollo_consolidado.html":()=>Promise.resolve().then(()=>ie).then(n=>n.default),"./plantillas/reporte_orientacion_vocacional.html":()=>Promise.resolve().then(()=>oe).then(n=>n.default),"./plantillas/reporte_trimestral.html":()=>Promise.resolve().then(()=>re).then(n=>n.default),"./plantillas/reporte_trimestral_simplificado.html":()=>Promise.resolve().then(()=>de).then(n=>n.default)}),Tn=new Map;function En(...n){return n.map(a=>a.replace(/[<>:"/\\|?*]/g," ").replace(/\s+/g," ").trim().replace(/\.+$/,"")).filter(Boolean).join(" - ")}function h(n){return String(n??"").replace(/[&<>"']/g,a=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[a])}const C=(n,a="")=>`<td${a?` class="${a}"`:""}>${h(n??"—")}</td>`,G=(n,a="")=>C(n===null?null:en(n),[a,n===null?"sin-datos":""].filter(Boolean).join(" ")),Bn=n=>n===null?null:O(n),ea=n=>n===null?null:wn(n)?.codigo,K=(n,a)=>a===0?"—":en(Math.round(1e4*n/a))+" %",rn=(n,a="")=>`<tr${a?` class="${a}"`:""}>${n.join("")}</tr>`,cn=(n,a,t)=>rn([C(n+1),C(a,"nomina"),...t]),Sn=n=>`<tr><td class="sin-datos" colspan="${n}">Sin estudiantes matriculados</td></tr>`,ia=[{clave:"alcanzado",corto:"Alcanzado",titulo:"Destreza o aprendizaje alcanzado",letras:["A+","A-","B+"]},{clave:"proceso",corto:"En proceso",titulo:"Destreza o aprendizaje en proceso de desarrollo",letras:["B-","C+","C-"]},{clave:"inicio",corto:"Iniciado",titulo:"Destreza o aprendizaje iniciado",letras:["D+","D-","E+","E-"]}],H=n=>ia.find(a=>n&&a.letras.includes(n)),J=["#10b981","#3b82f6","#f59e0b","#ef4444","#a78bfa","#0891b2","#f97316","#e879a4","#be6a88","#936b92"],st=[...Dn].reverse().map(n=>({clave:n,titulo:n})),pn=ia,oa=zn.map(n=>({clave:n.codigo,titulo:n.descripcion,corto:n.codigo,rango:n.rango})),lt=[{clave:"aprobado",titulo:"Total aprobados",corto:"Aprobados",color:J[0]},{clave:"reprobado",titulo:"Total reprobados",corto:"Reprobados",color:J[3]}];function mn(n,a,t="normal"){const e=new Map;for(const r of a)r&&e.set(r,(e.get(r)??0)+1);const i=n.reduce((r,p)=>r+(e.get(p.clave)??0),0),o=t==="anual"||t==="asistencia"?i:a.length,s=n.map((r,p)=>({...r,color:r.color??J[p%J.length],cantidad:e.get(r.clave)??0})),d=s.map(r=>{const p=C(K(r.cantidad,o),"c-pct");if(t==="academico")return rn([C(r.titulo,"l-desc"),C(r.rango),C(`${r.clave} (${r.cantidad})`),p]);if(t==="anual")return rn([C(r.titulo,"l-desc"),C(null),C(r.cantidad),p]);const E=t==="asistencia"?`<td class="s-desc"><span class="dot" style="background:${r.color}"></span>${h(r.titulo)}</td>`:`<td class="c-escala"><span class="dot-escala" style="background:${r.color}"></span>${h(r.titulo)}</td>`;return rn([E,C(r.cantidad,"c-cantidad"),p])});return(t==="normal"||t==="asistencia")&&d.push(rn([C(t==="asistencia"?"TOTAL REGISTROS":"TOTAL ESTUDIANTES"),C(o),C(K(i,o))],"total")),{filas:d.join(""),total:o,porcentaje:K(i,o),grafico:ct(s,o,t==="academico"||t==="anual")}}function ct(n,a,t){return`<svg id="bar-chart" class="boletin-grafico" xmlns="http://www.w3.org/2000/svg"
    role="img" aria-label="Distribución de resultados" width="100%" height="138" viewBox="0 0 380 140">${a===0||!n.some(i=>i.cantidad)?'<text x="190" y="72" text-anchor="middle" font-size="12">Sin registros</text>':t?pt(n):mt(n,a)}</svg>`}function pt(n){const a=n.reduce((e,i)=>e+i.cantidad,0);let t=0;return n.map((e,i)=>{const o=100*e.cantidad/a,s=o>0?`<circle cx="104" cy="70" r="50" fill="none" stroke="${e.color}" stroke-width="32"
      pathLength="100" stroke-dasharray="${o} ${100-o}" stroke-dashoffset="${-t}"
      transform="rotate(-90 104 70)"/>`:"";t+=o;const d=34+i*23;return s+`<rect x="195" y="${d-9}" width="10" height="10" rx="2" fill="${e.color}"/>
      <text x="212" y="${d}" font-size="12">${h(e.corto??e.titulo)} · ${e.cantidad}</text>`}).join("")}function mt(n,a){const t=350/n.length,e=Math.min(t*.65,54);return'<path d="M15 106H365" stroke="#b7c8dd"/>'+n.map((i,o)=>{const s=15+t*(o+.5),d=77*i.cantidad/a;return`<rect x="${s-e/2}" y="${106-d}" width="${e}" height="${d}" rx="3" fill="${i.color}">
      <title>${h(i.titulo)} · ${i.cantidad}</title></rect>
      <text x="${s}" y="${100-d}" text-anchor="middle" font-size="9">${h(K(i.cantidad,a))}</text>
      <text x="${s}" y="122" text-anchor="middle" font-size="9">${h(i.corto??i.clave)}</text>`}).join("")}const bt={reporte_trimestral:[7],reporte_trimestral_simplificado:[3],reporte_anual:[3,5,7,9,12],reporte_anual_simplificado:[3,5,7,9],reporte_anual_simplificado_egb:[3,5,7,9],reporte_animacion_lectura:[3,4],reporte_orientacion_vocacional:[2],reporte_cualitativo_anual:[2]};function ut(n,a,t){const e=t?[]:bt[a]??[],o=["reporte_animacion_lectura","reporte_orientacion_vocacional","reporte_cualitativo_anual"].includes(a)?{A:"a",B:"b",C:"c",D:"d",E:"e"}:{A:"dar",B:"aar",C:"paar",D:"naar",E:"naar",DA:"dar",AA:"aar",PA:"paar",NA:"naar"};n.querySelectorAll("table.principal tbody tr").forEach(s=>{for(const d of e){const r=s.cells[d],p=r?.textContent.trim(),E=p?o[p.replace(/[+-]$/,"")]:void 0;if(!E)continue;const f=n.createElement("span");f.className="badge-nota nivel-"+E,f.textContent=p,r.replaceChildren(f)}})}const gt=new Set(["rows_html","logros_rows_html","estadistica_rows_html","stats_rows_html","estudiantes_rows_html","ambitos_html","chart_svg","logo_inst_html","logo_mineduc_html","escala_html"]);async function Pn(n,a,t,e){const i=`./plantillas/${n}.html`;let o=Tn.get(i);o||(o=dt[i]().then(m=>m.replace(/<script\b[^>]*>[\s\S]*?(?:<\/script>|$)/gi,"").replace(/\s(?:onerror|onclick)="[^"]*"/gi,"").replace(/(<tbody id="tbody-cualitativa">)[\s\S]*?(<\/tbody>)/,"$1[[estudiantes_rows_html]]$2").replace(/(<tbody id="tbody-stats">)[\s\S]*?(<\/tbody>)/,"$1[[stats_rows_html]]$2").replace(/{{ rector if rector else '____________________' }}/g,"[[rector]]").replace(/{{ stats\.total_n \| default\('0'\) }}/g,"[[stats_total_n]]").replace(/{{ stats\.total_p \| default\('0,00%'\) }}/g,"[[stats_total_p]]").replace(/<svg id="bar-chart"[^>]*><\/svg>/g,"[[chart_svg]]")).catch(m=>{throw Tn.delete(i),m}),Tn.set(i,o));const s=(await o).replace(/{% if show_cual_column %}([\s\S]*?){% endif %}/g,(m,c)=>e?.comportamiento?"":c),d=new DOMParser,r=a.map(m=>{const c=s.replace(/\[\[\s*(\w+)\s*\]\]|{{\s*(\w+)\s*}}/g,(l,w,g)=>{const F=w??g,x=m[F];return gt.has(F)?String(x??""):h(x)}),b=d.parseFromString(c,"text/html");if(b.querySelectorAll(".toolbar-preview, .toast-pdf").forEach(l=>l.remove()),ut(b,n,e?.comportamiento),e?.provisional){const l=b.querySelector(".footer-institucional span:last-child");l&&(l.textContent="Reporte provisional · Registros guardados")}return aa(b),b}),E=`<style>
    ${n==="reporte_trimestral"?`
    table.principal col.c-cal-a, table.principal col.c-cal-s, table.principal col.c-cual { width: 8.5%; }
    table.principal col.c-nomina { width: 26%; }
    table.principal col.c-equiv { width: 12.6%; }
    table.principal thead tr.head2 th { font-size: 5.6pt; letter-spacing: 0; }
  `:""}
    table.principal thead th { white-space: normal; overflow-wrap: anywhere; }
    :root { color-scheme: light; }
    .boletin-grafico text { fill: #334155; }
    ${ta}
    @media screen and (max-width: 720px) {
      .hoja-a4 { box-sizing: border-box; width: 100%; min-height: 0; padding: 16px 12px; }
      .hoja-a4 .documento-cuerpo { min-width: 0; }
      .hoja-a4 .ficha-grid { grid-template-columns: minmax(0, 1fr); }
      .hoja-a4 .ficha-celda.span-2 { grid-column: auto; }
      .header-top, .encabezado { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      .header-top > :nth-child(2), .encabezado > :nth-child(2) {
        grid-column: 1 / -1; grid-row: 2; width: 100%; min-width: 0; padding-inline: 0;
      }
      .header-top > :first-child, .header-top > :last-child,
      .encabezado > :first-child, .encabezado > :last-child { justify-self: center; }
      .header-center .inst-nombre, .encabezado-institucion { font-size: 17px; line-height: 1.3; overflow-wrap: break-word; }
    }
    @media print {
      html, body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
      .hoja, .report, .tabla-wrap { overflow: visible !important; }
      .hoja + .hoja { break-before: page; }
      table.principal tr, .firmas { break-inside: avoid; }
      table.principal thead { display: table-header-group; }
    }
  </style>`;return`<!doctype html><html lang="es"><head>${r[0].head.innerHTML.replace(/<title>[\s\S]*?<\/title>/i,"")}${E}<title>${h(t)}</title></head>
    <body>${r.map(m=>m.body.innerHTML).join("")}</body></html>`}const ft=new Set(Ln.flatMap(n=>[...n.valores])),ht=new Set(Ln.map(n=>n.id)),ra=n=>n.trim().replace(/\s+/g," ").toLocaleLowerCase("es");function xt(n,a,t,e,i,o,s,d){const r=new Map,p=[];for(const[m,c]of a.entries()){const b=c?.notas[n.id];if(!b)continue;const l=d&&b[e+":observacion"]?.trim();l&&p.push(`<li><strong>Trimestre ${t[m]}</strong><div>${h(l)}</div></li>`);const w=c.insumos.filter(g=>g.grupo===e);for(const g of[...o,...w]){const F=b[e+":"+g.id];if(!ft.has(F))continue;const x=g.id.startsWith("local-")?JSON.stringify([ra(g.codigo??""),ra(g.titulo)]):g.id,v=r.get(x)??[],k=v.find(u=>u.id===g.id&&!u.valores[m])??v.find(u=>!u.valores[m]);if(k)k.valores[m]=F;else{const u=Array(t.length).fill(void 0);u[m]=F,v.push({...g,valores:u}),r.set(x,v)}}}const E=[...r.values()].flat().map(({codigo:m,titulo:c,valores:b})=>`<tr><th scope="row">${m?`<small>${h(m)}</small> `:""}${h(c)}</th>
      ${b.map(l=>l?`<td><span class="valor ${ht.has(l)?"valor-"+l:""}">${h(l)}</span></td>`:'<td class="sin-valor">—</td>').join("")}</tr>`).join(""),f=E?`<table aria-label="${h(i)}">
    <thead><tr><th scope="col">Destreza</th>${t.map(m=>`<th class="trimestre" scope="col"><abbr title="Trimestre ${m}">T${m}</abbr></th>`).join("")}</tr></thead>
    <tbody>${E}</tbody></table>`:"";return f||p.length?`<section class="ambito">
    ${s?`<h3>${h(i)}</h3>`:""}
    ${f}${p.length?`<aside class="observaciones"><h4>Observaciones del ámbito</h4><ul>${p.join("")}</ul></aside>`:""}
    </section>`:""}async function da(n,a,t,e,i,o,s,d,r,p="boletin",E=new Date,f=!1){const m=n[0],c=p==="certificado",b=i?[1,2,3]:e.map(T=>T.numero),l=b.map(T=>e.find(P=>P.numero===T)),w=new Map;for(const T of n){const P=w.get(T.asignatura_id)??[];P.push(T),w.set(T.asignatura_id,P)}const g=`${Xn(m)} · ${m.paralelo.nombre}`,F=[...new Set(n.filter(T=>T.docente_id!==ln).map(In))],x=F.length===0?"Sin docente asignado":F.length===1&&n.every(T=>T.docente_id!==ln)?F[0]:"Equipo docente",v=(f?"Provisional · ":"")+(i?"Informe anual de desarrollo y aprendizaje":"Informe de progreso de desarrollo y aprendizaje"),k=i?"Anual":e[0]?.nombre,u=w.size===1?Fn(m):"Todos los ámbitos",_=En(u,g.replace(" · "," "),x,k??"",s.nombre),D=[...w.values()].sort(([T],[P])=>+(P.asignatura_id==="ASIG-CIA")-+(T.asignatura_id==="ASIG-CIA")).map(T=>{const P=T[0],j=l.map(N=>o.cuadernos.find(A=>A.asignatura_id===P.asignatura_id&&A.trimestre_id===N?.id_trimestre)),U=Ba(P.curso_id,P.asignatura_id),I=Fn(P),R=U.map(N=>{const A=N.ambitos.map(B=>xt(s,j,b,N.id+"-"+B.id,B.nombre,B.destrezas,B.nombre!==I,!c)).join(""),z=U.length>1?`<p class="edad">${h(N.nombre)}</p>`:"";return A&&`<div class="banda">${z}${A}</div>`}).join(""),M=[...new Set(T.filter(N=>N.docente_id!==ln).map(In))];return R&&`<section class="asignatura"><div class="materia">
      <h2>${h(I)}</h2>${M.length?`<p>${h(M.join(" · "))}</p>`:""}
      </div>${R}</section>`}).join(""),S={institucion:a.nombre,amie:a.codigo_amie,logo_inst:r.institucional,logo_min:r.mineduc,titulo:v,estudiante:s.nombre,curso:g,lapso:k,anio:on(t),rector:d.rector??W(a.rector),docente:c?d.tutor:d.docente??[...new Set(n.filter(T=>T.docente_id!==ln).map(T=>$(T.docente)))].join(" · "),cargo_docente:c?"Tutoría del curso":"Docente",clase_firmas:c?"firmas-de-certificado":p==="consulta"?"firmas-ocultas":"",fecha:new Intl.DateTimeFormat("es-EC",{dateStyle:"short",timeZone:"America/Guayaquil"}).format(E),ambitos_html:D||(c?'<p class="sin-registros">Sin valoraciones guardadas para este período.</p>':'<p class="sin-registros">Sin valoraciones ni observaciones guardadas para este período.</p>')};return{html:await Pn("reporte_desarrollo",[S],_),titulo:`${v} · ${g}`,nombrePdf:_}}function yn(n,a,t,e,i){const o=n.cuadernos.find(b=>b.trimestre_id===e?.id_trimestre),s=o?.insumos??[],d=o?.notas[t.id]??{},r=a==="numerico"?vn(s,d,o?.mejoras?.[t.id]??{}):d,p=a==="numerico"&&e?n.proyectos?.[e.id_trimestre]?.estudiantes[t.id]?.nota:void 0,E=Yn(s,r,i,p),f=tn(a,E.insumos,E.notas,E.peso),m=f.completo?f.resultado:null,c=a==="elemental"?n.valoraciones.find(b=>b.trimestre_id===e?.id_trimestre&&b.matricula_id===t.id)?.valoracion:null;return{n:m,oficial:(m===null?null:O(m))??c??null,calculo:f}}function sa(n,a){return a===null?null:n==="ovp"?Va(a):n==="civica"||n==="comportamiento"?xn(a,n==="comportamiento"):O(a)}const vt=["ASIG-CYT","ASIG-RC","ASIG-PSI","ASIG-QUIS","ASIG-MATS"],bn=n=>n===null?null:en(n);function wt(n,a,t,e,i,o,s,d){const{librosPorMateria:r,cierrePorMateria:p,materiasGrupo:E}=n,f=o?.numero??3,m=[];let c=0;const b=[];for(const[w,g]of E){const F=sn(t.curso_id,w),x=r.get(w===nn?dn:w)??[],v=vt.includes(w),k=d?d.puntajes.some(j=>j.id===w&&j.registrada):x.some(j=>Object.keys(j.notas[e.id]??{}).length);if(v&&!s.has(w)&&!k)continue;const u=p.get(w)?.get(e.id),_=F==="elemental",y=[1,2,3].map(j=>{if(j>f)return null;const U=i.find(I=>I.numero===j);if(d){const I=d.puntajes.find(M=>M.id===w&&M.id_trimestre===U?.id_trimestre),R=I?.n??null;return{n:R,oficial:_?(R===null?null:O(R))??I?.oficial_directa??null:null}}return yn({cuadernos:x,valoraciones:n.valoracionesPorMateria.get(w)??[],proyectos:Qa(t.curso_id,w)?n.proyectos:void 0},F,e,U,a.porcentaje_proyecto)}),D=u?[u.t1,u.t2,u.t3]:y.map(j=>j?.n??null),S=F==="numerico"&&!v,V=D.filter(j=>j!==null),T=S&&f===3?u?.promedio??(V.length===3?Z(V):null):null,P=u?u.definitiva:T;S?(c+=D.slice(0,f).filter(j=>j===null).length,m.push(T)):_&&(c+=y.slice(0,f).filter(j=>!j?.oficial).length),b.push({id:w,nombre:w===dn?kn:g,tipo:v?"optativa":S?"numerica":_?"elemental":"cualitativa",notas:_?y.map(j=>j?.oficial??null):D.map(j=>S?bn(j):j===null?null:v?O(j):sa(F,j)),promedioAnual:bn(T),supletorio:u?.supletorio==="NR"?"NR":bn(u?.supletorio??null),final:bn(P)})}const l=m.every(w=>w!==null)?Z(m.filter(w=>w!==null)):null;return{identificacion:e.identificacion??null,materias:b,promedio:bn(l),pendientes:c,asistencia:d?.asistencia??ot(n.dias,n.incluidos,e.id,n.vigenciasAsistencia)}}const Rn={destacado:{observacion:"El estudiante demuestra un dominio sólido de los aprendizajes evaluados.",recomendacion:"Proponer ejercicios de profundización y aplicar los aprendizajes a situaciones cotidianas."},satisfactorio:{observacion:"El estudiante alcanza los aprendizajes evaluados y puede seguir consolidándolos.",recomendacion:"Mantener una rutina de estudio y practicar con los ejemplos señalados por el docente."},proceso:{observacion:"El estudiante muestra avances en los aprendizajes evaluados y requiere fortalecer algunos de ellos.",recomendacion:"Revisar las actividades del período y acordar con el docente una práctica breve y frecuente."},refuerzo:{observacion:"Los resultados del período muestran aprendizajes que requieren refuerzo.",recomendacion:"Acordar actividades guiadas de refuerzo con el docente y revisar los avances en casa."},incompleto:{observacion:"El registro académico del período aún está incompleto.",recomendacion:"Consultar con el docente las actividades o valoraciones pendientes antes de establecer un resultado definitivo."}};function Nn(n,a,t){if(n===null||!a)return Rn.incompleto;if(t){const e=O(n),i=H(e)?.clave;return Rn[e==="A+"||e==="A-"?"destacado":i==="alcanzado"?"satisfactorio":i==="proceso"?"proceso":"refuerzo"]}return Rn[n>=900?"destacado":n>=700?"satisfactorio":n>=401?"proceso":"refuerzo"]}const la={observaciones:"El documento reúne las valoraciones de las destrezas que constan en el registro.",recomendaciones:"Consulta el informe con el docente y acuerda actividades de acompañamiento adecuadas para el nivel."};function Ft(n,a){const t=n.filter(o=>o.tipo==="elemental"||o.tipo==="numerica"),e=t.flatMap(o=>{const s=o.notas[a-1];if(s==null)return[];if(o.tipo==="elemental"){const r=Dn.findIndex(p=>p===s);return r<0?[]:[(r+1)*100]}const d=Number(s.replace(",","."));return Number.isFinite(d)?[Math.round(d*100)]:[]}),i=Nn(e.length?Math.min(...e):null,e.length>0&&e.length===t.length,t.some(o=>o.tipo==="elemental"));return{observaciones:i.observacion,recomendaciones:i.recomendacion}}function ca(n,a){if(!a.observaciones&&!a.recomendaciones)return n;const t=new DOMParser().parseFromString(n.html,"text/html"),e=t.createElement("section");e.style.breakInside="avoid";const i=t.createElement("h2");i.textContent="Observaciones y recomendaciones de aprendizaje",e.append(i);for(const[s,d]of[["Observaciones",a.observaciones],["Recomendaciones",a.recomendaciones]]){if(!d)continue;const r=t.createElement("p");r.style.whiteSpace="pre-wrap",r.textContent=s+". "+d,e.append(r)}const o=t.querySelector("footer");return o?o.before(e):(t.querySelector("main")??t.body).append(e),{...n,html:"<!doctype html>"+t.documentElement.outerHTML}}const Et="identidad-grafica",pa={institucional:"ueeh-logo.webp",mineduc:"ministerio-logo.png"},On=new URL("/assets/",window.location.origin),yt=nt?.storage.from(Et).getPublicUrl("").data.publicUrl;new URL(pa.institucional,On).href,new URL(pa.mineduc,On).href;const At=[On.href,yt].filter(Boolean).join(" "),Ct=":root{color-scheme:light;font:9pt/1.25 Inter,Segoe UI,Arial,sans-serif;color:#172b48;background:#f0f4fa}*{box-sizing:border-box}body{margin:12px auto;padding:11mm 10mm;max-width:210mm;background:#fff}h1,h2,h3,p{margin:0;overflow-wrap:anywhere}header{border-bottom:2px solid #1d395d;padding-bottom:5px}header>div{display:grid;grid-template-columns:54px minmax(0,1fr) 54px;gap:8px;align-items:center;text-align:center}header h1,header h2{text-transform:uppercase}header h1{font-size:13pt}header h2{font-size:9pt;margin-bottom:2px}header .gap-6{display:flex;flex-wrap:wrap;justify-content:center;gap:4px 14px;font-weight:600;margin-top:3px}.logo-certificado{width:54px;height:44px;object-fit:contain}.corte-certificado{text-align:center;font-weight:700;font-size:10.5pt;margin:5px 0;color:#153759}.estado-certificado{color:#425c7b;margin:2px 0;font-size:8pt}.ficha-certificado{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:5px 7px;gap:3px 8px;border:1px solid #a7b8ce;background:#f4f7fc}.ficha-certificado>div{overflow-wrap:anywhere}.ficha-certificado .font-bold{font-weight:700}section{margin-top:6px}section h3{padding:3px 5px;margin:5px 0 2px;background:#dfebf8;border:1px solid #a7b8ce;text-transform:uppercase;font-size:8pt;break-after:avoid}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{text-align:center;padding:2px 4px;border:1px solid #a3b5cb;overflow-wrap:anywhere;font-size:8pt}th{background:#f2f6fc;font-weight:700}tr{break-inside:avoid}.text-left-cell{text-align:left}.text-right{text-align:right}.font-semibold,.font-bold{font-weight:700}.bg-slate-50,.bg-slate-100{background:#f2f6fc}.w-1\\/3{width:40%}.w-1\\/4{width:25%}tr[data-subject] td:first-child,tr[data-academic-row] td:first-child{width:40%}.firmas-certificado{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18mm;text-align:center;break-inside:avoid;padding:14mm 12mm 0}.firmas-certificado>div{border-top:1px solid #526988;padding-top:3px}@media screen and (max-width:720px){body{margin:8px auto;padding:16px 12px}header>div{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}header>div>:nth-child(2){grid-column:1 / -1;grid-row:2}header>div>.logo-certificado{justify-self:center}header h1{font-size:17px;line-height:1.3;overflow-wrap:break-word}header h2{font-size:12px}.ficha-certificado{grid-template-columns:minmax(0,1fr);gap:5px}th,td{font-size:12px}.firmas-certificado{gap:12px;padding-inline:4px}}@page{size:A4 portrait;margin:9mm 10mm}@media print{:root,body{background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}body{margin:0;padding:0;max-width:none}thead{display:table-header-group}}",kt=Object.assign({"./plantillas/bgu.html":()=>Promise.resolve().then(()=>se).then(n=>n.default),"./plantillas/media.html":()=>Promise.resolve().then(()=>le).then(n=>n.default),"./plantillas/superior.html":()=>Promise.resolve().then(()=>ce).then(n=>n.default),"./plantillas/tercero-bgu.html":()=>Promise.resolve().then(()=>pe).then(n=>n.default)}),ma=n=>n.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleUpperCase("es").trim();function Mn(n,a){const t={t1:a.notas[0],t2:a.notas[1],t3:a.notas[2],supletorio:a.supletorio,promedio:a.promedioAnual,final:a.final};for(const e of n.querySelectorAll("[data-academic-field]")){const i=e.dataset.academicField;e.textContent=t[i]??""}}function _t(n,a,t,e){const i=n.createElement("tr");i.dataset.subject=t.nombre;const o=i.insertCell();o.className="text-left-cell",o.textContent=t.nombre;for(const s of e)i.insertCell().dataset.academicField=s;return Mn(i,t),a.append(i),i}function ba(n,a){if(!n||n.tHead)return;const t=n.createTHead().insertRow();for(const e of[a,"T1","T2","T3"]){const i=n.ownerDocument.createElement("th");i.scope="col",i.textContent=e,t.append(i)}t.cells[0].className="text-left-cell w-1/3"}async function Dt(n,a,t,e,i,o,s,d,r=!1,p,E=!0,f=[]){const m=an.has(n.curso_id),c=m||_n.has(n.curso_id)?"media":hn.has(n.curso_id)?"superior":n.curso_id==="CUR-009"?"tercero-bgu":"bgu",b=await kt[`./plantillas/${c}.html`](),l=new DOMParser().parseFromString(b,"text/html");l.querySelectorAll('script, .no-print, meta[http-equiv="Content-Security-Policy"], style, input').forEach(A=>A.remove());const w=`${n.curso_nombre} · ${n.paralelo_nombre}`,g=p?"Informe individual de aprendizaje":r?"Consulta de calificaciones de tus asignaturas":"Certificado de calificaciones",F=p==="anual"?"Anual":i.nombre,x=`${g} · ${w} · ${F}`,v=En(p?"Informe de aprendizaje":"Certificado",a.nombre,w.replace(" · "," "),F,on(e));l.title=v;const k=l.createElement("meta");k.httpEquiv="Content-Security-Policy",k.content=`default-src 'none'; style-src 'unsafe-inline'; img-src ${At}; base-uri 'none'; form-action 'none'`,l.head.prepend(k);const u=l.createElement("style");u.textContent=Ct+ta,l.head.append(u);const _={"institution-name":t.nombre,amie:t.codigo_amie,"school-year":on(e),"student-name":a.nombre,"student-id":o.identificacion,grade:w,schedule:t.jornada,"tutor-name":s.tutor,"rector-name":s.rector};for(const A of l.querySelectorAll("[data-cert-field]"))A.textContent=_[A.dataset.certField??""]??"";for(const[A,z]of[["img-logo-1",d.institucional],["img-logo-2",d.mineduc]]){const B=l.getElementById(A);B.src=z,B.className="logo-certificado",B.parentElement?.replaceWith(B)}const y=[...l.body.querySelectorAll(":scope > section")];y[0].className="ficha-certificado",r?(y.at(-1)?.remove(),l.querySelector('[data-cert-field="student-id"]')?.parentElement?.remove()):y[y.length-1].className="firmas-certificado";const D=l.createElement("p");D.className="corte-certificado",D.textContent=`${g} · ${F}`,y[0].before(D);const S=l.createElement("p");S.className="estado-certificado",S.textContent=E?!p&&o.pendientes>0?"Hay calificaciones pendientes de registro.":"":"Informe provisional · Registros o cierre pendientes.",S.textContent&&D.after(S),l.querySelectorAll("[data-academic-value]").forEach(A=>{A.textContent=""});const V=new Map(o.materias.map(A=>[ma(A.nombre),A])),T=new Set;for(const A of l.querySelectorAll("[data-subject]")){const z=V.get(ma(A.dataset.subject??""));if(!z||z.id===nn){A.remove();continue}Mn(A,z),T.add(z.id)}const P=y[1].querySelector("tbody"),j=P.querySelector('[data-academic-field="promedio-general"]');j.textContent=o.promedio??"";const U=l.getElementById("optativas-bgu3")??y[2].querySelector("tbody");for(const A of o.materias){if(T.has(A.id)||A.id===nn)continue;const z=["t1","t2","t3"],B=A.tipo==="numerica"||A.tipo==="elemental",Y=_t(l,B?P:U,A,B?[...z,"promedio","supletorio","final"]:z);B&&j.parentElement?.before(Y)}if((r||m)&&j.parentElement?.remove(),m){const A=P.closest("table"),z=A.tHead?.rows[0];z&&[...z.cells].slice(2).forEach(B=>B.remove()),A.querySelectorAll('[data-academic-field="promedio"],[data-academic-field="supletorio"],[data-academic-field="final"]').forEach(B=>B.remove())}r&&!U.children.length?y[2].remove():ba(U.closest("table"),"Asignatura"),r&&!P.children.length&&y[1].remove();const I=o.materias.find(A=>A.id===nn),R=l.querySelector('[data-academic-row="comportamiento"]');I&&R?(Mn(R,I),ba(R.closest("table"),"Valoración")):r&&R?.closest("table")?.parentElement?.remove();const M=l.querySelectorAll("[data-asistencia-periodo][data-asistencia-campo]");for(const A of M){const z=o.asistencia[A.dataset.asistenciaPeriodo??""],B=A.dataset.asistenciaCampo;A.textContent=z?String(z[B]):"—"}const N=M[0]?.closest("table");if(N&&r&&N.parentElement?.remove(),N&&!r){const A=l.createElement("p");A.className="estado-certificado",A.textContent=Object.keys(o.asistencia).length?"Días con registro de sesiones del curso. Los atrasos cuentan como asistencia y las faltas se desglosan por justificación.":"Sin días de asistencia registrados en este corte.",N.after(A)}if(p==="trimestral"){const A="t"+i.numero;for(const z of l.querySelectorAll("table")){const B=z.querySelectorAll("[data-academic-field]");if(!Array.from(B).some(L=>L.dataset.academicField===A))continue;for(const L of B)L.dataset.academicField==="promedio-general"?L.closest("tr")?.remove():L.dataset.academicField!==A&&L.remove();z.tHead?.remove();const Y=z.createTHead().insertRow();for(const L of[z.contains(R)?"Comportamiento":"Asignatura",i.nombre]){const Q=l.createElement("th");Q.scope="col",Q.textContent=L,Y.append(Q)}}for(const z of M)z.dataset.asistenciaPeriodo!=="T"+i.numero&&z.closest("tr")?.remove();if(f.length){const z=l.createElement("section"),B=l.createElement("h2");B.textContent="Observaciones y recomendaciones de aprendizaje",z.append(B);for(const Y of f)for(const[L,Q]of[["Observaciones",Y.observaciones],["Recomendaciones",Y.recomendaciones]]){if(!Q)continue;const ka=l.createElement("p");ka.textContent=`Parcial ${Y.parcial} · ${L}. ${Q}`,z.append(ka)}y.at(-1)?.before(z)}}return aa(l),{titulo:x,nombrePdf:v,html:"<!doctype html>"+l.documentElement.outerHTML}}async function ua(n,a,t,e=!0){const{alumno:i,grupo:o,periodo:s,institucion:d,trimestres:r}=n,p=r.find(g=>g.id_trimestre===n.corte),E={tutor:$(n.tutor),rector:n.rector?$(n.rector):W(d.rector)};if(_a(o.curso_id)){const g=n.asignaciones.filter(v=>Un(o.curso_id,v.asignatura_id)).map(v=>({...o,asignatura_id:v.asignatura_id,asignatura:{nombre:v.nombre},curso:{nombre:o.curso_nombre},paralelo:{nombre:o.paralelo_nombre},docente_id:"asignado",docente:v.docente}));for(const[v,k]of Object.entries(n.materias))!Un(o.curso_id,v)||g.some(u=>u.asignatura_id===v)||g.push({...o,asignatura_id:v,asignatura:{nombre:k},curso:{nombre:o.curso_nombre},paralelo:{nombre:o.paralelo_nombre},docente_id:ln,docente:{nombres:"",apellidos:""}});if(!g.length)throw new Error("El certificado no tiene asignaturas disponibles.");const F=await da(g,d,s,p?[p]:r,!p,{cuadernos:n.insumosDesarrollo},i,E,a,t?"boletin":"certificado",new Date(n.fecha+"T12:00:00-05:00"),!e),x=n.texto_general;return t!=="trimestral"?F:{...ca(F,x&&!x.automatico?x:la),sugerencia:la}}if(!p)throw new Error("El certificado no tiene corte configurado.");const f=new Map(Object.entries(n.materias).filter(([g])=>sn(o.curso_id,g)));f.has(dn)&&f.set(nn,"Evaluación comportamental");const m=new Map(Object.entries(n.cierres).map(([g,F])=>[g,new Map([[i.id,{...F,id:i.id,nombre:i.nombre}]])])),c=wt({materiasGrupo:f,cierrePorMateria:m,librosPorMateria:new Map,valoracionesPorMateria:new Map,proyectos:void 0,vigenciasAsistencia:[],dias:new Map,incluidos:r},s,o,i,r,p,new Set(n.asignaciones.map(g=>g.asignatura_id)),n),b=await Dt(o,i,d,s,p,c,E,a,!1,t,e,n.textos);if(t!=="trimestral")return b;const l=Ft(c.materias,p.numero),w=n.texto_general;return{...ca(b,w&&!w.automatico?w:l),sugerencia:l}}function ga(n){n.querySelectorAll(".bloque-observaciones, aside.observaciones").forEach(a=>a.remove());for(const a of n.querySelectorAll("section > h2"))a.textContent?.trim()==="Observaciones y recomendaciones de aprendizaje"&&a.parentElement?.remove()}const fa=':root{color-scheme:light;font:14px/1.4 system-ui,sans-serif;color:#17253e;background:#edf2f8}*{box-sizing:border-box}body{margin:0}.hoja{max-width:210mm;margin:18px auto;background:#fff;border:1px solid #d5dfeb;box-shadow:0 8px 22px #0d285b19}.membrete{display:grid;grid-template-columns:60px minmax(0,1fr) 76px;gap:14px;align-items:center;padding:20px 24px;border-top:7px solid #102d63}.membrete img{width:100%;height:64px;object-fit:contain}.membrete h1{font-size:clamp(17px,3vw,26px);line-height:1.15;margin:5px 0}.membrete p{margin:0}.institucion{font-weight:750;color:#12366a}.franja,.pie{display:flex;justify-content:space-between;gap:6px 16px;flex-wrap:wrap;font-size:.86rem}.franja{padding:8px 24px;background:#102d63;color:#fff;border-bottom:3px solid #45a1c2}.contenido{padding:0 22px 18px}section{margin:15px 0}h2{font-size:1.05rem;margin:0 0 7px;padding:5px 9px;border-left:4px solid #1b5278;background:#eaf1fa;color:#102d63}h3{font-size:.91rem;color:#102d63;margin:0 0 5px}dl{margin:0}dt{font-weight:750;color:#365071;font-size:.84rem}dd{margin:0}.ficha,.escala,.indicadores,.pedagogia{display:grid;gap:7px}.ficha{grid-template-columns:repeat(3,minmax(0,1fr))}.escala,.indicadores{grid-template-columns:repeat(auto-fit,minmax(105px,1fr))}.pedagogia{grid-template-columns:repeat(2,minmax(0,1fr))}.ficha>div,.escala>div,.indicadores>div,.pedagogia>div,.grafico{border:1px solid #cbd8e7;border-radius:6px;padding:7px 9px;background:#f8fafd;overflow-wrap:anywhere}.indicadores>div{border-top:3px solid #25638a}.indicadores dd{font-size:1rem;font-weight:750;color:#102d63}.indicadores small{display:block}.pedagogia p,.texto{white-space:pre-wrap;overflow-wrap:anywhere;margin:0}.pie{border-top:1px solid #96a8c1;padding-top:6px;color:#384d6b}.firmas{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;text-align:center;margin:25px 0 10px}.firmas{padding-top:3lh}.firmas>div{border-top:1px solid #667891;padding-top:4px;font-size:.78rem;overflow-wrap:anywhere}.firmas strong{display:block}.acotacion,.sin-datos{font-size:.87rem;margin:5px 0 7px;color:#405674}.tabla-scroll{overflow-x:auto}table{border-collapse:collapse;table-layout:fixed;width:100%;min-width:595px;font-size:.82rem}th,td{border:1px solid #bdcddd;text-align:left;padding:5px;vertical-align:top;overflow-wrap:anywhere}thead th{background:#143664;color:#fff;vertical-align:middle}tbody tr:nth-child(2n){background:#f3f7fb}.nota{display:inline-block;border:1px solid currentColor;border-radius:4px;padding:0 3px;color:#295074}.nota.alcanzado,.nota.DA,.nota.AA{color:#176045}.nota.inicio,.nota.NA{color:#8b3034}.nota.proceso,.nota.PA{color:#804700}.barra-fila{display:grid;grid-template-columns:minmax(80px,34%) 1fr minmax(48px,auto);gap:7px;align-items:center;margin:4px 0;overflow-wrap:anywhere}.barra-fila strong{text-align:right;font-size:.84rem}.pista{position:relative;height:12px;background:#e7edf4;border:1px solid #bbc9da;border-radius:3px}.pista.numerica:after{content:"";position:absolute;top:-2px;bottom:-2px;left:70%;border-left:2px dashed #17253e}.barra{display:block;height:100%;background:#2e698a}.barra.alcanzado{background:#2a755b}.barra.inicio{background:repeating-linear-gradient(135deg,#91424a 0 3px,#c07880 3px 6px)}.marca{font-weight:900}@media screen and (max-width:550px){.hoja{margin:0;border:0}.membrete{grid-template-columns:42px minmax(0,1fr) 49px;padding:12px 10px;gap:7px}.membrete img{height:45px}.franja{padding:7px 10px}.contenido{padding:0 10px 12px}.ficha,.indicadores{grid-template-columns:repeat(2,minmax(0,1fr))}.pedagogia{grid-template-columns:1fr}}@page{size:A4;margin:8mm 12mm}@media print{:root{background:#fff;font-size:9.5pt;line-height:1.3}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}.hoja{margin:0;border:0;box-shadow:none}.contenido{padding:0}.membrete{padding:6px 0;gap:10px}.membrete img{height:48px}.membrete h1{font-size:17pt}.franja{padding:6px 9px}section{margin:7px 0}h2{padding:4px 8px}.ficha{grid-template-columns:repeat(4,minmax(0,1fr))}.ficha,.escala,.indicadores,.pedagogia{gap:5px}.ficha>div,.escala>div,.indicadores>div,.pedagogia>div,.grafico{padding:5px 7px}th,td{padding:4px}h2,h3{break-after:avoid}.tabla-scroll{overflow:visible}table{min-width:0}thead{display:table-header-group}tr,.ficha>div,.indicadores,.escala,.barra-fila,.firmas,.pie{break-inside:avoid}.pedagogia{break-inside:avoid}.pedagogia-extensa{display:block;break-inside:auto}.pedagogia-extensa>div+div{margin-top:6px}.firmas{margin:0 0 4px;padding-top:3lh}footer{break-inside:avoid}.pedagogia p{orphans:2;widows:2}}';function zt(n){const a=n.elemental?n.notas:vn(n.insumos,n.notas,n.mejoras),t=Vn(n.insumos,a,n.parcial),e=n.insumos.filter(o=>a[o.id]!==void 0).length,i=e>0&&e===n.insumos.length;return{notas:a,promedio:t,evaluados:e,completo:i,sugerencia:Nn(t,i,n.cualitativa)}}const un=(n,a)=>n==null?"Pendiente":a?O(n)??"Pendiente":(n/100).toFixed(2).replace(".",",");function ha(n,a){return n==null?null:a?H(O(n))?.titulo:wn(n)?.descripcion}function jt(n,a,t){return t?n.cualitativa?pn.map(e=>{const i=n.insumos.filter(o=>H(O(a[o.id]))?.clave===e.clave).length;return`<div class="barra-fila"><span>${e.corto}</span><div class="pista" aria-hidden="true">
        <span class="barra ${e.clave}" style="width:${100*i/t}%"></span></div>
        <strong>${i} de ${t}</strong></div>`}).join(""):'<p class="acotacion"><span class="marca">┊</span> Referencia de desempeño: 7,00 sobre 10</p>'+n.insumos.map((e,i)=>{const o=a[e.id];return`<div class="barra-fila"><span>${i+1}. ${h(e.titulo)}</span><div class="pista numerica" aria-hidden="true">
        <span class="barra ${o<700?"inicio":"alcanzado"}" style="width:${o==null?0:Math.max(0,Math.min(100,o/10))}%"></span></div>
        <strong>${un(o,!1)}</strong></div>`}).join(""):'<p class="sin-datos">Aún no hay insumos evaluados para este parcial.</p>'}function It(n,a){const{notas:t,promedio:e,evaluados:i,completo:o,sugerencia:s}=zt(n),d=n.textos??s,r=d.observacion.length+d.recomendacion.length>500||(d.observacion+d.recomendacion).split(`
`).length>6,p="Reporte de notas · "+n.asignatura,E=n.elemental?"Modelo A · Básica Elemental":"Modelo B · Básica Media, Superior y Bachillerato",f=`${h(n.trimestre)} · Parcial ${n.parcial}`,m=`${n.anio_inicio}–${n.anio_fin}`,c=n.emitido_en?new Intl.DateTimeFormat("es-EC",{dateStyle:"long",timeZone:"America/Guayaquil"}).format(new Date(n.emitido_en)):null,b=ha(e??void 0,n.cualitativa),l=n.insumos.map(x=>t[x.id]).filter(x=>x!=null),w=n.cualitativa?pn.map(x=>`${x.corto}: ${l.filter(v=>H(O(v))?.clave===x.clave).length}`).join(" · "):l.length?`${un(Math.max(...l),!1)} / ${un(Math.min(...l),!1)}`:"Pendiente",g=n.cualitativa?pn.map(x=>[x.letras.join(", "),x.titulo]):zn.map(x=>[x.codigo+" · "+x.rango,x.descripcion]);return{html:`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow,noarchive">
<title>${h(p)}</title><style>${fa}</style></head><body><main class="hoja">
<header class="membrete">
  <img src="${h(a.institucional)}" alt="Escudo institucional">
  <div><p class="institucion">${h(n.institucion??"Unidad Educativa Emiliano Hinostroza")}</p>
  <h1>Reporte individual de notas por asignatura</h1><p>Período lectivo ${m} · ${f}</p></div>
  <img src="${h(a.mineduc)}" alt="Ministerio de Educación">
</header>
<div class="franja"><strong>${E}</strong><span>Documento individual confidencial</span></div>
<div class="contenido">
<section><h2>1. Datos informativos</h2><dl class="ficha">
<div><dt>Estudiante</dt><dd>${h(n.alumno)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${h(n.curso)} · ${h(n.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${h(n.asignatura)}</dd></div>
<div><dt>Docente de la asignatura</dt><dd>${h(n.docentes??"No registrado")}</dd></div>
<div><dt>Período lectivo</dt><dd>${m}</dd></div><div><dt>Corte</dt><dd>${f}</dd></div>
${c?`<div><dt>Emisión</dt><dd>${h(c)}</dd></div>`:""}
</dl></section>
<dl class="indicadores">
<div><dt>${n.cualitativa?"Valoración formativa":"Promedio formativo"}</dt><dd>${un(e,n.cualitativa)}</dd>${b?`<small>${h(b)}</small>`:""}</div>
<div><dt>Insumos evaluados</dt><dd>${i} de ${n.insumos.length}</dd></div>
<div><dt>${n.cualitativa?"Distribución por nivel":"Mayor / menor calificación"}</dt><dd>${w}</dd></div>
<div><dt>Estado del parcial</dt><dd>${o?"Completo":"Pendiente"}</dd></div>
</dl>
<section><h2>2. Desglose de insumos formativos</h2>
<p class="acotacion">Aportes formativos de ${h(n.asignatura)} · ${f}</p>
${n.insumos.length?`<div class="tabla-scroll" tabindex="0" role="region" aria-label="Desglose de insumos formativos"><table>
<colgroup><col style="width:5%"><col style="width:10%"><col style="width:23%"><col style="width:12%"><col style="width:11%"><col style="width:17%"><col style="width:22%"></colgroup>
<thead><tr><th scope="col">N.º</th><th scope="col">Tipo</th><th scope="col">Actividad o tema evaluado</th><th scope="col">Modalidad</th><th scope="col">Calificación</th><th scope="col">Equivalencia</th><th scope="col">Observación del docente</th></tr></thead><tbody>
${n.insumos.map((x,v)=>{const k=t[x.id],u=k==null?"pendiente":n.cualitativa?H(O(k))?.clave:wn(k)?.codigo;return`<tr><td>${v+1}</td><td>Formativo</td><th scope="row">${h(x.titulo)}</th><td>No registrada</td>
    <td><strong class="nota ${u??""}">${un(k,n.cualitativa)}</strong></td>
    <td>${h(ha(k,n.cualitativa)??"Pendiente")}</td><td>No registrada</td></tr>`}).join("")}
</tbody></table></div>`:'<p class="sin-datos">Las actividades del parcial están pendientes de registro.</p>'}
${n.cualitativa?'<p class="acotacion">La valoración se expresa en escala cualitativa.</p>':'<p class="acotacion">El promedio usa los insumos evaluados y se expresa con dos decimales truncados.</p>'}
</section>
<section><h2>3. Desempeño individual por insumo</h2><div class="grafico">${jt(n,t,i)}</div></section>
<section><h2>4. Escala ${n.cualitativa?"cualitativa":"cuantitativa"} de referencia</h2><dl class="escala">
${g.map(([x,v])=>`<div><dt>${h(x)}</dt><dd>${h(v)}</dd></div>`).join("")}
</dl></section>
<section><h2>5. Observaciones pedagógicas y acompañamiento en casa</h2>
<div class="pedagogia${r?" pedagogia-extensa":""}"><div><h3>Observaciones pedagógicas de la asignatura</h3><p>${h(d.observacion||"Sin observación registrada.")}</p></div>
<div><h3>Recomendaciones para el acompañamiento en casa</h3><p>${h(d.recomendacion||"Sin recomendación registrada.")}</p></div></div></section>
${n.comportamiento?`<section><h2>6. Comportamiento cualitativo observado en clase</h2><p class="texto">${h(n.comportamiento)}</p></section>`:""}
<footer><div class="firmas"><div><strong>${h(n.docentes??"")}</strong>Docente de la asignatura</div>
<div>Rectorado</div><div>Representante legal · Recibí conforme</div></div>
<div class="pie"><span>UEEH · Documento individual confidencial</span><span>${m} · ${f}</span></div></footer>
</div></main></body></html>`,titulo:p,archivo:"reporte-de-notas"}}const Tt=new Set(["ASIG-CYT","ASIG-RC","ASIG-PSI","ASIG-QUIS","ASIG-MATS"]);function xa(n,a,t){return n.materias.map(e=>{const i=a?e.notas:vn(e.insumos,e.notas,e.mejoras),o=Vn(e.insumos,i,t),s=a||Tt.has(e.id),d=o===null?null:O(o),r=o!==null&&(a?o<650:!s&&o<700),p=s?H(d)?.titulo:o===null?void 0:wn(o)?.descripcion;return{nombre:e.nombre,nota:o,valoracion:o===null?"Pendiente":s?d:en(o),alcance:p,pendientes:e.insumos.length-Object.keys(i).length,requiereRefuerzo:r}})}function Bt(n,a,t){const e=an.has(a),i=xa(n,e,t),o=i.flatMap(r=>r.nota===null?[]:[r.nota]),s=Nn(o.length?Math.min(...o):null,i.length>0&&i.every(r=>r.nota!==null&&r.pendientes===0),e),d=i.filter(r=>r.requiereRefuerzo&&r.pendientes===0).map(r=>r.nombre);return{observaciones:s.observacion,recomendaciones:d.length?s.recomendacion+" Priorizar: "+d.join(", ")+".":s.recomendacion}}async function St(n,a,t,e,i,o=!1,s=new Date){const{alumno:d,grupo:r,periodo:p,trimestre:E,parcial:f}=n,m=an.has(r.curso_id),c=xa(t,m,f),b=t.civica,l=b?tn("civica",b.insumos,b.notas).resultado:null;b&&c.push({nombre:kn,nota:l,valoracion:l===null?"Pendiente":xn(l,!1),alcance:void 0,pendientes:0,requiereRefuerzo:!1});const w=b?tn("comportamiento",b.insumos,b.notas).resultado:null,g=`Parcial ${f}`,F=on(p),x=`Informe de aprendizaje · ${d.nombre} · ${E.nombre} · ${g}`,v=En("Informe de aprendizaje",d.nombre,E.nombre,g,F),k=m?pn.map(y=>({clave:y.letras.join(", "),titulo:y.titulo,rango:""})):oa,u=Bt(t,r.curso_id,f);return{html:await Pn("informe_aprendizaje_parcial",[{institucion_nombre:a.nombre,institucion_subtitulo:a.codigo_amie?`AMIE ${a.codigo_amie}`:"",logo_inst_src:i.institucional,logo_mineduc_src:i.mineduc,doc_badge_periodo:`${o?"Provisional · ":""}${g} · ${E.nombre} · Año lectivo ${F}`,doc_estudiante:d.nombre,doc_codigo:d.codigo,doc_curso:Xn(r),doc_paralelo_jornada:[r.paralelo.nombre,a.jornada].filter(Boolean).join(" · "),doc_anio:F,doc_trimestre:E.nombre,doc_parcial:g,doc_fecha:new Intl.DateTimeFormat("es-EC",{dateStyle:"short",timeZone:"America/Guayaquil"}).format(s),doc_titulo_tabla:"2. Resultados de aprendizaje del parcial",doc_subtitulo_tabla:na(r.curso_id),doc_aviso_alcance:"Resultados de las actividades formativas registradas para el parcial. Las valoraciones pueden estar pendientes o incompletas.",valoracion:m?"Valoración cualitativa":"Valoración del parcial",rows_html:c.length?c.map((y,D)=>rn([C(D+1),C(y.nombre),C(y.valoracion,"celda-nota"),C(y.alcance?y.alcance+(y.pendientes?" · Incompleta":""):void 0)])).join(""):'<tr><td colspan="4">No hay asignaturas formativas disponibles para el grupo.</td></tr>',comportamiento:w===null?"Pendiente de observaciones consensuadas.":xn(w,!0),doc_titulo_escala:"4. Escala de valoración de referencia",doc_fuente_escala:m?"Art. 7 · Acuerdo 2026-00082-A":"Escala institucional · Art. 8 · Acuerdo 2026-00082-A",escala_html:`<div class="escala-grid cols-${k.length}">${k.map(y=>`<div class="escala-item">
      <strong>${h(y.clave)}${y.rango?" · "+h(y.rango):""}</strong>${h(y.titulo)}</div>`).join("")}</div>`,observaciones:t.texto.revision&&!t.texto.automatico?t.texto.observaciones:u.observaciones,recomendaciones:t.texto.revision&&!t.texto.automatico?t.texto.recomendaciones:u.recomendaciones,doc_firma_tutor:e.tutor||"DOCENTE TUTOR/A",firma_rector:e.rector||W(a.rector)||"RECTORADO",doc_footer_derecho:`Año lectivo ${F} · Informe individual del parcial`}],v),titulo:x,nombrePdf:v}}async function Pt(n,a){const{titulo:t,nombrePdf:e,html:i}=await va(n,a),o=new DOMParser().parseFromString(i,"text/html");return ga(o),{titulo:t,nombrePdf:e,html:"<!doctype html>"+o.documentElement.outerHTML}}async function va(n,a){if(n.clase!=="parcial")return ua(n,a,n.clase,n.definitivo);const{alumno:t,periodo:e,trimestre:i,parcial:o,institucion:s,grupo:d,datos:r}=n;return St({alumno:t,periodo:e,trimestre:i,parcial:o,grupo:{curso_id:d.curso_id,paralelo_id:d.paralelo_id,curso:{nombre:d.curso_nombre},paralelo:{nombre:d.paralelo_nombre}}},s,r,{tutor:$(n.tutor),rector:n.rector?$(n.rector):W(s.rector)},a,!n.definitivo,new Date(n.fecha+"T12:00:00-05:00"))}const Rt={aporte:"Formativo",proyecto:"Proyecto",evaluacion:"Evaluación"};function Nt(n,a){const t=n.insumos.filter(p=>"tipo"in p),e=Object.fromEntries(Object.entries(n.notas).filter(p=>typeof p[1]=="number")),i=a==="numerico"?vn(t,e,n.mejoras):e,o=Yn(t,i,n.peso,n.proyecto_consolidado),s=tn(a,o.insumos,o.notas,o.peso),d=s.completo?s.resultado:null,r=a==="elemental"?d===null?n.valoracion:O(d):null;return{informe:n,insumos:t,notas:i,nota:d,valoracion:r,completo:d!==null||!!r}}function Ot(n,a,t){const e=n.map(s=>Nt(s,a)),i=e.length===(t?3:1)&&e.every(s=>s.completo),o=t&&i&&a==="numerico"?Z(e.flatMap(s=>s.nota===null?[]:[s.nota])):null;return{cortes:e,completo:i,promedioAnual:o}}function Mt(n,a,t,e){const i=n[0],{cortes:o,completo:s,promedioAnual:d}=Ot(n,a,t),r=t?"Consolidado anual":i.trimestre,p="Reporte de notas · "+i.materia,E=a==="elemental",f=c=>c==null?"Pendiente":E?O(c):en(c);return{html:`<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="referrer" content="no-referrer"><meta name="robots" content="noindex,nofollow,noarchive">
<title>${h(p)}</title><style>${fa}</style></head><body><main class="hoja">
<header class="membrete">
  <img src="${h(e.institucional)}" alt="Escudo institucional">
  <div><h1>Reporte individual de notas por asignatura</h1><p>Período lectivo ${h(i.periodo)} · ${h(r)}</p></div>
  <img src="${h(e.mineduc)}" alt="Ministerio de Educación">
</header>
<div class="franja"><strong>${E?"Básica Elemental":"Calificaciones por asignatura"}</strong><span>Documento individual confidencial</span></div>
<div class="contenido">
<section><h2>1. Datos informativos</h2><dl class="ficha">
<div><dt>Estudiante</dt><dd>${h(i.estudiante)}</dd></div>
<div><dt>Curso y paralelo</dt><dd>${h(i.curso)} · ${h(i.paralelo)}</dd></div>
<div><dt>Asignatura</dt><dd>${h(i.materia)}</dd></div>
</dl></section>
<section><h2>2. Resultados</h2><dl class="indicadores">
${o.map(c=>`<div><dt>${h(c.informe.trimestre)}</dt><dd>${h(c.valoracion??f(c.nota))}</dd></div>`).join("")}
${t&&!E?`<div><dt>Promedio anual</dt><dd>${f(d)}</dd></div>`:""}
</dl></section>
${o.map(c=>`<section><h2>${h(c.informe.trimestre)} · Actividades</h2>
${c.insumos.length?`<div class="tabla-scroll" tabindex="0" role="region" aria-label="Actividades de ${h(c.informe.trimestre)}"><table>
<thead><tr><th scope="col">Actividad o tema evaluado</th><th scope="col">Tipo</th><th scope="col">Calificación</th></tr></thead><tbody>
${c.insumos.map(b=>`<tr><th scope="row">${h(b.titulo)}</th><td>${Rt[b.tipo]}</td><td>${f(c.notas[b.id])}</td></tr>`).join("")}
</tbody></table></div>`:'<p class="sin-datos">Aún no hay actividades registradas.</p>'}
</section>`).join("")}
<footer><div class="firmas"><div>Docente de la asignatura</div><div>Rectorado</div><div>Representante legal · Recibí conforme</div></div>
<div class="pie"><span>Documento individual confidencial</span><span>${h(i.periodo)} · ${h(r)}</span></div></footer>
</div></main></body></html>`,titulo:p,nombrePdf:t?"reporte-de-notas-anual":"reporte-de-notas-trimestral",completo:s}}function Lt(n,a,t){const e=tn("comportamiento",n,a?.[1]?.[t]??{}).resultado,i=tn("comportamiento",n,a?.[2]?.[t]??{}).resultado,o=e===null||i===null?null:(e+i)/2;return{promAportes:null,resultado:o,completo:o!==null}}const wa={A:"Gusto por la lectura avanzado",B:"Gusto por la lectura en desarrollo intermedio",C:"Gusto lector progresivo",D:"Gusto lector exploratorio",E:"Gusto por la lectura obstaculizado"},Fa={"A+":"Siempre","A-":"Frecuentemente","B+":"Ocasionalmente"},Ut={"A+":"Supera con excelencia las metas propuestas para las habilidades socioemocionales","A-":"Es excelente el alcance de las metas propuestas para las habilidades socioemocionales","B+":"Es destacado el alcance de las metas propuestas para las habilidades socioemocionales","B-":"Alcanza las metas propuestas para las habilidades socioemocionales","C+":"En algunas de las habilidades socioemocionales el alcance de las metas propuestas está en progreso","C-":"En la mayoría de las habilidades socioemocionales el alcance de las metas propuestas está en progreso","D+":"En algunas de las habilidades socioemocionales el alcance de las metas propuestas está en inicio","D-":"En la mayoría de las habilidades socioemocionales el alcance de las metas propuestas está en inicio","E+":"Solo en una de las habilidades socioemocionales se alcanzan las metas propuestas","E-":"Requiere acompañamiento individualizado para el desarrollo y fortalecimiento de habilidades socioemocionales."},qt=[1,2,3].map(n=>`Trimestre ${n}`),Ea=n=>n.split("-").reverse().join("/"),ya=(n,a)=>n&&a?`${Ea(n)} – ${Ea(a)}`:"",Aa=[{clave:"P",titulo:"Presentes",corto:"P",color:J[0]},{clave:"AT",titulo:"Atrasos",corto:"AT",color:J[2]},{clave:"FI",titulo:"Faltas injustificadas",corto:"FI",color:J[3]},{clave:"FJ",titulo:"Faltas justificadas",corto:"FJ",color:J[4]}];function $t(n,a){const{datos:t,anual:e,compacto:i,periodo:o,trimestres:s}=n,d=a==="elemental",r=[],p=[],E=[1,2,3].map(F=>s.find(x=>x.numero===F)),f=new Map(t.cierre?.filas.map(F=>[F.id,F])),c=(e&&t.cierre&&t.cierre.estado!=="borrador"?t.cierre.filas.map(({id:F,nombre:x})=>({id:F,nombre:x})):t.alumnos).map((F,x)=>{if(!e){const{n:I,oficial:R,calculo:M}=yn(t,a,F,s[0],o.porcentaje_proyecto);I!==null&&r.push(I);const N=d?H(R)?.clave:ea(I);p.push(N);const A="ponderacion"in M?M.ponderacion:void 0,z=A?.formativa??null,B=A?.sumativa??null,Y=d?[]:[G(z===null?null:M.promAportes),G(z),G(M.promSumativas??null),G(B)],L=I===null?null:I>=700?"Alcanza":"Requiere refuerzo",Q=I===null?"":I>=700?"aprobado":"reprobado";return cn(x,F.nombre,[...Y,G(I,"prom-bold"),C(R),C(d?H(R)?.titulo:N,"celda-equivalencia"),...d?[]:[C(L,Q)]])}const v=f.get(F.id),k=v?[v.t1,v.t2,v.t3].map(I=>({n:I,oficial:Bn(I)})):E.map(I=>yn(t,a,F,I,o.porcentaje_proyecto)),u=k.flatMap(I=>I.n===null?[]:[I.n]),_=v?v.promedio:u.length===3?Z(u):null,y=v?v.definitiva:_,D=Bn(_),S=H(D),V=d?_:y;V!==null&&r.push(V),p.push(d?S?.clave:y===null?null:y>=700?"aprobado":"reprobado");const T=k.flatMap(I=>[G(I.n),C(I.oficial)]),P=_===null?"Trimestres pendientes":y===null?"Supletorio pendiente":y>=700?"Aprobado":"Reprobado",j=v?.supletorio,U=d?[C(S?.titulo,"celda-equivalencia"),...i?[C(_===null?"Trimestres pendientes":null)]:[]]:[j==="NR"?C("NR"):G(j??null),G(y,"prom-bold"),C(ea(y)),C(P,y===null?"":y>=700?"aprobado":"reprobado")];return cn(x,F.nombre,[...T,G(_,"prom-bold"),C(D),...U])}),b=d?mn(pn,p):e?mn(lt,p,"anual"):mn(oa,p,"academico"),l=e?d?i?12:11:14:d?5:10,w=e?d?i?"reporte_anual_simplificado":"reporte_anual_simplificado_egb":"reporte_anual":d?"reporte_trimestral_simplificado":"reporte_trimestral",g=Z(r);return{archivo:w,hojas:[{rows_html:c.join("")||Sn(l),logros_rows_html:b.filas,estadistica_rows_html:b.filas,chart_svg:b.grafico,promedio_general:g===null?"—":en(g),...!e&&{trimestre:`${s[0].nombre} · ${on(o)}`}}]}}function Gt(n,a){const{datos:t,anual:e,trimestres:i,periodo:o}=n,s=a==="lectura",d=a==="ovp",r=a==="comportamiento",p=s?"reporte_animacion_lectura":d?"reporte_orientacion_vocacional":"reporte_cualitativo_anual",E=e?[1,2,3].map(m=>i.find(c=>c.numero===m)):i,f=s?Object.keys(wa).map(m=>({clave:m,titulo:m})):d?Object.keys(Fa).map(m=>({clave:m,titulo:m})):r?[16,14,13,6,4].map((m,c)=>{const b=xn(m,!0);return{clave:b,titulo:b,corto:`Nivel ${c+1}`}}):st;return{archivo:p,hojas:E.map((m,c)=>{const b=[],l=r&&o.modelo_evaluacion==="costa_2027"?t.cuadernos.find(x=>x.trimestre_id===m?.id_trimestre):void 0,w=t.alumnos.map((x,v)=>{const k=r&&o.modelo_evaluacion==="costa_2027"?l?Lt(l.insumos,l.observaciones_parciales,x.id).resultado:null:yn(t,a,x,m,o.porcentaje_proyecto).n;if(s){const y=Bn(k),D=y?.slice(0,1);return b.push(D),cn(v,x.nombre,[G(k),C(y),C(D),C(D?wa[D]:null,"text-desc")])}const u=sa(a,k),_=u?r?u:(d?Fa:Ut)[u]:null;return b.push(u),cn(v,x.nombre,[...r?[]:[C(u)],C(_,"text-desc")])}),g=mn(f,b,"especial"),F=m?.nombre||qt[c];return{trimestre:F,reporte_titulo:`${Fn(n.asignacion)} · ${F}`,estudiantes_rows_html:w.join("")||Sn(s?6:r?3:4),stats_rows_html:g.filas,stats_total_n:g.total,stats_total_p:g.porcentaje,chart_svg:g.grafico}})}}const An=n=>ya(n?.fecha_inicio,n?.fecha_fin);function Vt(n){const{datos:a,anual:t,trimestres:e,periodo:i}=n,o=Qn(),s=it(a.sesiones,i,e).map(c=>({trimestre:c.trimestre_id,fecha:c.fecha,presentePorDefecto:Zn(c.fecha,o),marcas:new Map(c.marcas_asistencia.map(b=>[b.matricula_id,b.estado]))})),d=[],r=(t?[1,2,3]:e.map(c=>c.numero)).map(c=>{const b=e.find(l=>l.numero===c)?.id_trimestre;return s.filter(l=>l.trimestre===b)});let p=0;const E=a.alumnos.map((c,b)=>{const l={P:0,AT:0,FI:0,FJ:0},w=r.map(v=>{let k=0,u=0;for(const _ of v){const y=Wn(c.vigencias??[],_.fecha);if(y==="fuera")continue;const D=_.marcas.get(c.id)??(y==="vigente"&&_.presentePorDefecto?"P":void 0);D&&(u++,l[D]++,d.push(D),(D==="FI"||D==="FJ")&&k++)}return u?[C(u),C(k),C(K(u-k,u))]:[C(null),C(null),C(null)]}),g=l.P+l.AT+l.FI+l.FJ,F=l.P+l.AT;p+=F;const x=g>0&&l.FI/g>.1;return cn(b,c.nombre,[...t?w.flat():[],C(g||null),...Aa.map(v=>C(g?l[v.clave]:null)),C(K(F,g),"bold"),C(g?x?"Seguimiento":"Normal":null,x?"obs-seguimiento":"obs-normal")])}),f=mn(Aa,d,"asistencia"),m=K(p,d.length);return{archivo:t?"reporte_asistencia_anual":"reporte_asistencia_trimestral",hojas:[{rows_html:E.join("")||Sn(t?18:9),stats_rows_html:f.filas,chart_svg:f.grafico,porcentaje_general_asistencia:m,porcentaje_general_anual_asistencia:m,periodo:An(e[0]),periodo_anual:ya(i.fecha_inicio,i.fecha_fin),periodo_t1:An(e.find(c=>c.numero===1)),periodo_t2:An(e.find(c=>c.numero===2)),periodo_t3:An(e.find(c=>c.numero===3))}]}}async function Ht(n){const{asignacion:a,periodo:t,institucion:e,trimestres:i,anual:o,tipo:s,datos:d}=n,r=sn(a.curso_id,a.asignatura_id),p=s==="asistencia"?Vt(n):r==="elemental"||r==="numerico"?$t(n,r):Gt(n,r),E=rt(a),f=n.firmas??{},m=f.rector??W(e.rector),c=Fn(a),b=a.curso.nombre,l=a.paralelo.nombre,w=on(t),g=new Intl.DateTimeFormat("es-EC",{dateStyle:"short",timeZone:"America/Guayaquil"}).format(new Date),F=o?"Anual":i[0]?.nombre,x=`${s==="asistencia"?"Asistencia":c} · ${b} ${l} · ${F} · ${w}`,v=En(c,`${b} ${l}`,In(a)),{institucional:k,mineduc:u}=n.logos,_=(S,V)=>`<img src="${h(S)}" class="logo-img" alt="${V}">`,y={institucion_nombre:e.nombre,institucion_subtitulo:e.codigo_amie?`AMIE ${e.codigo_amie}`:"",docente:E,docente_nombre:E,asignatura:c,asignatura_nombre:c,curso:b,curso_nombre:b,paralelo:l,paralelo_nombre:l,nivel:na(a.curso_id),fecha:g,fecha_emision:g,trimestre:F,anio_lectivo:w,periodo_lectivo:w,rector:m,firma_rector:m,firma_docente:f.docente??$(a.docente),firma_coordinador:f.coordinador,tutor:f.tutor,firma_tutor:f.tutor,reporte_titulo:x,logo_inst_src:k,logo_institucion:k,logo_mineduc_src:u,logo_ministerio:u,logo_inst_html:_(k,"Escudo institucional"),logo_mineduc_html:_(u,"Ministerio de Educación")};return{html:await Pn(p.archivo,p.hojas.map(S=>({...y,...S})),v,{comportamiento:r==="comportamiento",provisional:s==="notas"&&(!o||d.cierre?.estado!=="cerrado")}),titulo:x,nombrePdf:v,cerrado:d.cierre?.estado==="cerrado"}}const gn="https://appassets.androidplatform.net/a6/",Ca={institucional:gn+"ueeh-logo.webp",mineduc:gn+"ministerio-logo.png"},Yt=n=>({institucional:n[0]?gn+"logo-institucional":Ca.institucional,mineduc:n[1]?gn+"logo-mineduc":Ca.mineduc});async function Jt(n,a,t=[]){const e=Yt(t);let i;switch(n){case"certificado":i=await ua(a,e);break;case"aprendizaje-certificados":i=await Pt(a,e);break;case"aprendizaje":i=await va(a,e);break;case"asignatura-parcial":i=It(a,e);break;case"asignatura":{const d=a.informes[0],r=d&&sn(d.curso_id,d.asignatura_id);if(r!=="elemental"&&r!=="numerico")throw new Error("Este corte no tiene un reporte individual de notas.");i=Mt(a.informes,r,a.anual,e);break}case"boletin":{const{tutor:d,asignacion:r,institucion:p,...E}=a,f={tutor:$(d),rector:W(p.rector),docente:$(r.docente)};i=await Ht({...E,asignacion:r,institucion:p,firmas:f,logos:e});break}case"desarrollo":{const{tutor:d,asignaciones:r,institucion:p,periodo:E,trimestres:f,anual:m,datos:c,alumno:b}=a,l=[...new Set(r.map(w=>$(w.docente)).filter(Boolean))].join(" · ");i=await da(r,p,E,f,m,c,b,{tutor:$(d),rector:W(p.rector),docente:l},e);break}default:throw new Error("Tipo de documento no disponible.")}const o=new DOMParser().parseFromString(i.html,"text/html");(n==="certificado"||n==="aprendizaje-certificados")&&ga(o),o.querySelectorAll("script,iframe,object,embed,form,base,meta[http-equiv]").forEach(d=>d.remove());const s=o.createElement("meta");return s.httpEquiv="Content-Security-Policy",s.content="default-src 'none'; style-src 'unsafe-inline'; img-src "+gn+" data:; base-uri 'none'; form-action 'none'",o.head.prepend(s),{html:"<!doctype html>"+o.documentElement.outerHTML,titulo:i.titulo,nombrePdf:i.nombrePdf,horizontal:Array.from(o.querySelectorAll("style")).some(d=>/@page\s*\{[^}]*size\s*:\s*A4\s+landscape/i.test(d.textContent||""))}}const Qt=Object.freeze(Object.defineProperty({__proto__:null,default:`<!doctype html>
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
      .firmas { padding-top: max(9mm, 3lh); }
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
`},Symbol.toStringTag,{value:"Module"})),Zt=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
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
    margin-top: max(20px, 3lh);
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
</html>
`},Symbol.toStringTag,{value:"Module"})),Wt=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cuadro de Calificación Anual — UEEH</title>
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
    --verde-aprobado: #E8F8EF;
    --verde-texto: #276749;
    --rojo-reporte: #FDEEF1;
    --rojo-texto: #963B4E;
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

  /* Contenedor principal A4 Vertical sin línea de borde exterior */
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
  .logo-box img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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

  /* Bloque de Metadatos en Tarjeta Pastel Limpia */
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

  /* Tabla Principal de Calificaciones Anuales optimizada para A4 Vertical */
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
    font-size: 6.3pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num     { width: 3.2%; }
  table.principal col.c-nomina  { width: 25.8%; }
  table.principal col.c-t1-cal  { width: 5.0%; }
  table.principal col.c-t1-cual { width: 5.2%; }
  table.principal col.c-t2-cal  { width: 5.0%; }
  table.principal col.c-t2-cual { width: 5.2%; }
  table.principal col.c-t3-cal  { width: 5.0%; }
  table.principal col.c-t3-cual { width: 5.2%; }
  table.principal col.c-prom    { width: 5.6%; }
  table.principal col.c-cual    { width: 5.4%; }
  table.principal col.c-sup     { width: 5.0%; }
  table.principal col.c-pfinal  { width: 5.8%; }
  table.principal col.c-cfinal  { width: 5.6%; }
  table.principal col.c-obs     { width: 13.0%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.4px 1.5px;
    overflow: hidden;
    white-space: nowrap;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.1pt;
    text-transform: uppercase;
    letter-spacing: 0.1px;
    height: 22px;
    white-space: normal;
    line-height: 1.12;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1px solid #C5D8F6;
    padding: 2px 1px;
  }
  table.principal thead tr.head1 th:last-child {
    border-right: none;
  }

  table.principal thead tr.head2 th {
    background: #F1F6FE;
    color: #334155;
    font-weight: 600;
    font-size: 5.8pt;
    text-transform: uppercase;
    letter-spacing: 0.08px;
    height: 19px;
    white-space: normal;
    line-height: 1.1;
    border-right: 1px solid #D5E4FA;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 1.5px 1px;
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
    font-size: 6.2pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 4px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.2pt;
    line-height: 1.15;
  }
  table.principal td:last-child {
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6pt;
    line-height: 1.12;
    color: #334155;
  }

  /* Clases semánticas adaptadas a tonos pastel */
  table.principal td.aprobado {
    background-color: var(--verde-aprobado) !important;
    color: var(--verde-texto);
    font-weight: 700;
  }
  table.principal td.reprobado {
    background-color: var(--rojo-reporte) !important;
    color: var(--rojo-texto);
    font-weight: 700;
  }
  table.principal td.sin-datos {
    background-color: #F8FAFC !important;
    color: #94A3B8;
  }
  table.principal td.prom-bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }

  /* Insignias en tonos pastel suaves para escalas cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 0.8px 3px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 5.8pt;
    letter-spacing: 0.05px;
    line-height: 1.2;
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

  /* Bloque Inferior: Cuadro Estadístico Anual, Gráfico y Promedio General */
  .bloque-inferior {
    padding: 3px 12px 5px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .fila-logros {
    display: grid;
    grid-template-columns: 330px minmax(0, 1fr);
    align-items: stretch;
    gap: 12px;
    margin-bottom: 7px;
  }

  table.logros {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7pt;
    width: 100%;
    height: 100%;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  table.logros th,
  table.logros td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 3.5px 6px;
  }
  table.logros th:last-child,
  table.logros td:last-child {
    border-right: none;
  }
  table.logros tbody tr:last-child td {
    border-bottom: none;
  }
  table.logros thead th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.9pt;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    text-align: center;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.logros tbody tr:nth-child(even) td {
    background-color: #FAFBFD;
  }
  table.logros tbody tr.fila-total td {
    background-color: #F2F7FF;
    color: var(--primario-oscuro);
    font-weight: 800;
    border-top: 1.5px solid #B6CEF4;
  }
  table.logros td.l-desc {
    text-align: left;
    font-weight: 600;
    color: #1E293B;
  }
  table.logros td.l-cnt {
    text-align: center;
    width: 44px;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.logros td.l-pct {
    text-align: center;
    width: 46px;
    font-weight: 700;
    color: var(--primario-medio);
  }
  table.logros td.l-num {
    text-align: center;
    width: 26px;
    font-weight: 600;
    color: #64748B;
  }

  .dot-escala {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 3px;
    margin-right: 5px;
    vertical-align: middle;
  }

  .grafico-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 6px 8px 3px;
    background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%);
    min-width: 0;
    min-height: 118px;
  }
  .grafico-titulo {
    font-size: 6.9pt;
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
    height: 118px;
  }

  /* Tarjeta de Promedio General Anual */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.6pt;
    width: 340px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4px 10px;
  }
  table.promedio td.p-label {
    text-align: center;
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7.2pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.p-valor {
    text-align: center;
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.6pt;
    width: 76px;
  }

  /* Bloque de 4 Firmas Institucionales adaptado a A4 Vertical */
  .firmas {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-top: 84px;
    padding: 0 14px 12px;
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
    font-size: 6.9pt;
    text-align: center;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 6.4pt;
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
  .pdf-stage .tabla-wrap {
    overflow: visible !important;
  }

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-logros {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 20px 14px;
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
    .hoja {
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

<!-- Barra flotante de acciones (se oculta automáticamente al imprimir o exportar) -->
<div class="toolbar-preview">
  <div class="toolbar-info">
    <span class="toolbar-dot"></span>
    <span>Cuadro de Calificación Anual • Formato A4 Vertical</span>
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
      <img src="[[logo_inst_src]]" alt="Logo institución" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">[[institucion_nombre]]</div>
      <div class="inst-subtitulo">[[institucion_subtitulo]]</div>
      <div class="reporte-badge" id="titulo-reporte">CUADRO DE CALIFICACIÓN ANUAL</div>
    </div>

    <div class="logo-box">
      <img src="[[logo_mineduc_src]]" alt="Logo ministerio" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row"><span class="meta-label">Docente:</span> <span class="meta-valor">[[docente_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Asignatura:</span> <span class="meta-valor">[[asignatura_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Año lectivo:</span> <span class="meta-valor">[[periodo_lectivo]]</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">[[curso_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">[[paralelo_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Nivel:</span> <span class="meta-valor">[[nivel]]</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">[[tutor]]</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">[[fecha]]</span></div>
    </div>
  </div>

  <!-- Tabla Principal de Calificaciones Anuales -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-anual">
      <colgroup>
        <col class="c-num">
        <col class="c-nomina">
        <col class="c-t1-cal"><col class="c-t1-cual">
        <col class="c-t2-cal"><col class="c-t2-cual">
        <col class="c-t3-cal"><col class="c-t3-cual">
        <col class="c-prom">
        <col class="c-cual">
        <col class="c-sup">
        <col class="c-pfinal">
        <col class="c-cfinal">
        <col class="c-obs">
      </colgroup>

      <thead>
        <tr class="head1">
          <th rowspan="2">N°</th>
          <th rowspan="2">Nómina de Estudiantes</th>
          <th colspan="2">1.er Trim.</th>
          <th colspan="2">2.do Trim.</th>
          <th colspan="2">3.er Trim.</th>
          <th rowspan="2">Prom.<br>Anual</th>
          <th rowspan="2">Cual.</th>
          <th rowspan="2">Supl.</th>
          <th rowspan="2">Prom.<br>Final</th>
          <th rowspan="2">Cual.<br>Final</th>
          <th rowspan="2">Observación</th>
        </tr>
        <tr class="head2">
          <th>Cal.</th><th>Cual.</th>
          <th>Cal.</th><th>Cual.</th>
          <th>Cal.</th><th>Cual.</th>
        </tr>
      </thead>

      <tbody id="tbody-anual">
        [[rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico Anual, Gráfico y Promedio General -->
  <div class="bloque-inferior">
    <div class="fila-logros">
      <div>
        <table class="logros" id="tabla-logros">
          <thead>
            <tr><th colspan="4">Cuadro estadístico anual</th></tr>
          </thead>
          <tbody id="tbody-logros">
            [[estadistica_rows_html]]
          </tbody>
        </table>
      </div>

      <div class="grafico-wrap" id="grafico-contenedor">
        <div class="grafico-titulo">Distribución de Rendimiento Anual</div>
        [[chart_svg]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Promedio General Anual</td>
          <td class="p-valor">[[promedio_general]]</td>
        </tr>
      </table>
    </div>
  </div>

  <!-- Firmas de Responsabilidad (4 autoridades/docentes) -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_coordinador]]</div>
      <div class="firma-cargo">Coordinador de Área</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_rector]]</div>
      <div class="firma-cargo">Rector</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_tutor]]</div>
      <div class="firma-cargo">Tutor de Curso</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>

</body>
</html>`},Symbol.toStringTag,{value:"Module"})),Kt=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Reporte Anual Simplificado — UEEH</title>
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
    --verde-aprobado: #E8F8EF;
    --verde-texto: #276749;
    --rojo-reporte: #FDEEF1;
    --rojo-texto: #963B4E;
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
  .logo-box svg {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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

  /* Tabla Principal Simplificada Anual (12 columnas calibradas a A4 Vertical) */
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
    font-size: 6.3pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num    { width: 3.3%; }
  table.principal col.c-nomina { width: 25.5%; }
  table.principal col.c-tcal   { width: 5.2%; }
  table.principal col.c-tcual  { width: 5.3%; }
  table.principal col.c-prom   { width: 6.0%; }
  table.principal col.c-cual   { width: 5.8%; }
  table.principal col.c-equiv  { width: 17.5%; }
  table.principal col.c-obs    { width: 10.4%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.3px 1.5px;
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
    font-size: 6pt;
    text-transform: uppercase;
    letter-spacing: 0.08px;
    height: 26px;
    white-space: normal;
    line-height: 1.12;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 2px 1.5px;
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
    font-size: 6.1pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 4px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.2pt;
    line-height: 1.14;
  }
  table.principal td.celda-texto {
    text-align: left;
    padding-left: 4px;
    padding-right: 3px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6pt;
    line-height: 1.12;
    color: #334155;
  }
  table.principal td:last-child {
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6pt;
    line-height: 1.12;
    color: #334155;
  }

  /* Clases semánticas adaptadas a tonos pastel */
  table.principal td.aprobado {
    background-color: var(--verde-aprobado) !important;
    color: var(--verde-texto);
    font-weight: 700;
  }
  table.principal td.reprobado {
    background-color: var(--rojo-reporte) !important;
    color: var(--rojo-texto);
    font-weight: 700;
  }
  table.principal td.prom-bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }

  /* Insignias en tonos pastel suaves para escalas cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 0.8px 3.5px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 5.8pt;
    letter-spacing: 0.05px;
    line-height: 1.2;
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

  /* Bloque Inferior: Estadística, Gráfico Pastel y Promedio General */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .fila-logros {
    display: grid;
    grid-template-columns: 330px minmax(0, 1fr);
    align-items: stretch;
    gap: 12px;
    margin-bottom: 8px;
  }

  table.stats {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.2pt;
    width: 100%;
    height: 100%;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  table.stats th,
  table.stats td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 4px 7px;
  }
  table.stats th:last-child,
  table.stats td:last-child {
    border-right: none;
  }
  table.stats tbody tr:last-child td {
    border-bottom: none;
  }
  table.stats thead th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 7pt;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    text-align: center;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.stats tbody tr:nth-child(even) td {
    background-color: #FAFBFD;
  }
  table.stats td.c-escala {
    text-align: left;
    font-weight: 600;
    color: #1E293B;
    width: 64%;
  }
  table.stats td.c-cantidad {
    text-align: center;
    width: 16%;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.stats td.c-pct {
    text-align: center;
    width: 20%;
    font-weight: 700;
    color: var(--primario-medio);
  }
  table.stats tr.total td {
    background-color: #F2F7FF;
    color: var(--primario-oscuro);
    font-weight: 800;
    border-top: 1.5px solid #B6CEF4;
  }

  .dot-escala {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 3px;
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
    min-height: 122px;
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

  /* Tarjeta de Promedio General Anual */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.6pt;
    width: 340px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4.5px 10px;
  }
  table.promedio td.p-label {
    text-align: center;
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7.2pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.p-valor {
    text-align: center;
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.6pt;
    width: 76px;
  }

  /* Bloque de 4 Firmas Institucionales con amplio espacio superior */
  .firmas {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-top: 84px;
    padding: 0 14px 12px;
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
    font-size: 6.9pt;
    text-align: center;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 6.4pt;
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
  .pdf-stage .tabla-wrap {
    overflow: visible !important;
  }

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-logros {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px 14px;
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
    .hoja {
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
    <span>Reporte Anual Simplificado • Formato A4 Vertical</span>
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
      <img src="{{ logo_institucion }}" alt="Logo institución" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">{{ institucion_nombre }}</div>
      <div class="inst-subtitulo">{{ institucion_subtitulo }}</div>
      <div class="reporte-badge" id="titulo-reporte">REPORTE ANUAL SIMPLIFICADO</div>
    </div>

    <div class="logo-box">
      <img src="{{ logo_ministerio }}" alt="Logo ministerio" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row"><span class="meta-label">Docente:</span> <span class="meta-valor">{{ docente_nombre }}</span></div>
      <div class="meta-row"><span class="meta-label">Asignatura:</span> <span class="meta-valor">{{ asignatura_nombre }}</span></div>
      <div class="meta-row"><span class="meta-label">Año lectivo:</span> <span class="meta-valor">{{ periodo_lectivo }}</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">{{ curso_nombre }}</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">{{ paralelo_nombre }}</span></div>
      <div class="meta-row"><span class="meta-label">Nivel:</span> <span class="meta-valor">{{ nivel }}</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">{{ tutor }}</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">{{ fecha }}</span></div>
    </div>
  </div>

  <!-- Tabla Principal Simplificada Anual (12 columnas) -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-anual-simp">
      <colgroup>
        <col class="c-num">
        <col class="c-nomina">
        <col class="c-tcal"><col class="c-tcual">
        <col class="c-tcal"><col class="c-tcual">
        <col class="c-tcal"><col class="c-tcual">
        <col class="c-prom">
        <col class="c-cual">
        <col class="c-equiv">
        <col class="c-obs">
      </colgroup>

      <thead>
        <tr>
          <th>N°</th>
          <th>Nómina</th>
          <th>T1 Calificación</th>
          <th>T1 Cualitativa</th>
          <th>T2 Calificación</th>
          <th>T2 Cualitativa</th>
          <th>T3 Calificación</th>
          <th>T3 Cualitativa</th>
          <th>Promedio</th>
          <th>Cualitativa</th>
          <th>Equivalencia</th>
          <th>Observación</th>
        </tr>
      </thead>

      <tbody id="tbody-anual-simp">
        [[ rows_html ]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico, Gráfico Pastel y Promedio General -->
  <div class="bloque-inferior">
    <div class="fila-logros">
      <div>
        <table class="stats" id="tabla-estadistica">
          <thead>
            <tr>
              <th class="c-escala">ESCALA CUALITATIVA</th>
              <th class="c-cantidad">N°</th>
              <th class="c-pct">%</th>
            </tr>
          </thead>
          <tbody id="tbody-estadistica">
            [[ logros_rows_html ]]
          </tbody>
        </table>
      </div>

      <div class="grafico-wrap" id="grafico-contenedor">
        <div class="grafico-titulo">Distribución de Rendimiento Anual</div>
        [[ chart_svg ]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Promedio General Anual</td>
          <td class="p-valor">{{ promedio_general }}</td>
        </tr>
      </table>
    </div>
  </div>

  <!-- Firmas de Responsabilidad (4 autoridades/docentes con amplio espacio superior) -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">{{ firma_docente }}</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">{{ firma_coordinador }}</div>
      <div class="firma-cargo">Coordinador de Área</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">{{ firma_rector }}</div>
      <div class="firma-cargo">Rector</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">{{ firma_tutor }}</div>
      <div class="firma-cargo">Tutor de Curso</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>
`},Symbol.toStringTag,{value:"Module"})),Xt=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cuadro de Calificación — Anual EGB Simplificado (UEEH)</title>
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

  /* Contenedor principal A4 Vertical sin línea de borde exterior */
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
  .logo-box img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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

  /* Tabla Principal Simplificada EGB (11 columnas en A4 Vertical) */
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

  table.principal col.c-num    { width: 3.8%; }
  table.principal col.c-nomina { width: 27.2%; }
  table.principal col.c-tcal   { width: 5.6%; }
  table.principal col.c-tcual  { width: 5.6%; }
  table.principal col.c-prom   { width: 6.4%; }
  table.principal col.c-cual   { width: 6.5%; }
  table.principal col.c-equiv  { width: 22.5%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.5px 2px;
    overflow: hidden;
    white-space: nowrap;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.5pt;
    text-transform: uppercase;
    letter-spacing: 0.12px;
    height: 23px;
    white-space: normal;
    line-height: 1.12;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1px solid #C5D8F6;
    padding: 2px 1.5px;
  }
  table.principal thead tr.head1 th:last-child {
    border-right: none;
  }

  table.principal thead tr.head2 th {
    background: #F1F6FE;
    color: #334155;
    font-weight: 600;
    font-size: 6.1pt;
    text-transform: uppercase;
    letter-spacing: 0.08px;
    height: 19px;
    white-space: normal;
    line-height: 1.1;
    border-right: 1px solid #D5E4FA;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 1.5px 1px;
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
  table.principal td.prom-bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.principal td.celda-equivalencia {
    text-align: left;
    padding-left: 5px;
    padding-right: 4px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6.3pt;
    line-height: 1.15;
    color: #334155;
  }

  /* Insignias en tonos pastel suaves para escalas cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 1px 4px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 6.2pt;
    letter-spacing: 0.08px;
    line-height: 1.2;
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

  /* Bloque Inferior: Estadística, Gráfico Pastel y Promedio General */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .fila-logros {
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
    text-align: center;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.estadistica tbody tr:nth-child(even) td {
    background-color: #FAFBFD;
  }
  table.estadistica td.c-escala {
    text-align: left;
    font-weight: 600;
    color: #1E293B;
    width: 64%;
  }
  table.estadistica td.c-cantidad {
    text-align: center;
    width: 16%;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.estadistica td.c-pct {
    text-align: center;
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

  .dot-escala {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 3px;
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
    min-height: 122px;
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

  /* Tarjeta de Promedio General Anual */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.6pt;
    width: 340px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4.5px 10px;
  }
  table.promedio td.p-label {
    text-align: center;
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7.2pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.p-valor {
    text-align: center;
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.6pt;
    width: 76px;
  }

  /* Bloque de 4 Firmas Institucionales con espacio cómodo para firmar */
  .firmas {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-top: 84px;
    padding: 0 14px 12px;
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
    font-size: 6.9pt;
    text-align: center;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 6.4pt;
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
  .pdf-stage .tabla-wrap {
    overflow: visible !important;
  }

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-logros {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px 14px;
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
    .hoja {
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
    <span>Cuadro de Calificación Anual EGB Simplificado • Formato A4 Vertical</span>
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
      <img src="[[logo_inst_src]]" alt="Logo institución" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">[[institucion_nombre]]</div>
      <div class="inst-subtitulo">[[institucion_subtitulo]]</div>
      <div class="reporte-badge" id="titulo-reporte">CUADRO DE CALIFICACIÓN ANUAL</div>
    </div>

    <div class="logo-box">
      <img src="[[logo_mineduc_src]]" alt="Logo ministerio" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row"><span class="meta-label">Docente:</span> <span class="meta-valor">[[docente_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Asignatura:</span> <span class="meta-valor">[[asignatura_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Año lectivo:</span> <span class="meta-valor">[[periodo_lectivo]]</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">[[curso_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">[[paralelo_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Nivel:</span> <span class="meta-valor">[[nivel]]</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">[[tutor]]</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">[[fecha]]</span></div>
    </div>
  </div>

  <!-- Tabla Principal Simplificada EGB -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-egb">
      <colgroup>
        <col class="c-num">
        <col class="c-nomina">
        <col class="c-tcal"><col class="c-tcual">
        <col class="c-tcal"><col class="c-tcual">
        <col class="c-tcal"><col class="c-tcual">
        <col class="c-prom">
        <col class="c-cual">
        <col class="c-equiv">
      </colgroup>

      <thead>
        <tr class="head1">
          <th rowspan="2">N°</th>
          <th rowspan="2">Nómina</th>
          <th colspan="2">Primer<br>Trimestre</th>
          <th colspan="2">Segundo<br>Trimestre</th>
          <th colspan="2">Tercer<br>Trimestre</th>
          <th rowspan="2">Promedio</th>
          <th rowspan="2">Cualitativo</th>
          <th rowspan="2">Equivalencia</th>
        </tr>
        <tr class="head2">
          <th>Calificación</th><th>Cualitativo</th>
          <th>Calificación</th><th>Cualitativo</th>
          <th>Calificación</th><th>Cualitativo</th>
        </tr>
      </thead>

      <tbody id="tbody-egb">
        [[rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico, Gráfico Pastel y Promedio General -->
  <div class="bloque-inferior">
    <div class="fila-logros">
      <div>
        <table class="estadistica" id="tabla-estadistica">
          <thead>
            <tr>
              <th class="c-escala">ESCALA CUALITATIVA</th>
              <th class="c-cantidad">N°</th>
              <th class="c-pct">%</th>
            </tr>
          </thead>
          <tbody id="tbody-estadistica">
            [[logros_rows_html]]
          </tbody>
        </table>
      </div>

      <div class="grafico-wrap" id="grafico-contenedor">
        <div class="grafico-titulo">Distribución de Rendimiento Anual</div>
        [[chart_svg]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Promedio General Anual</td>
          <td class="p-valor">[[promedio_general]]</td>
        </tr>
      </table>
    </div>
  </div>

  <!-- Firmas de Responsabilidad (4 autoridades/docentes con amplio espacio superior) -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_coordinador]]</div>
      <div class="firma-cargo">Coordinador de Área</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_rector]]</div>
      <div class="firma-cargo">Rector</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_tutor]]</div>
      <div class="firma-cargo">Tutor de Curso</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>

</body>
</html>`},Symbol.toStringTag,{value:"Module"})),ne=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Informe Anual de Asistencia — UEEH</title>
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
  .logo-box svg,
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
    gap: 2.5px 12px;
  }
  .meta-row {
    display: flex;
    min-width: 0;
    align-items: baseline;
    font-size: 7.1pt;
    line-height: 1.38;
    color: var(--texto-principal);
    overflow-wrap: anywhere;
  }
  .meta-label {
    font-weight: 700;
    color: var(--primario-oscuro);
    margin-right: 4px;
    white-space: nowrap;
    font-size: 6.7pt;
    text-transform: uppercase;
    letter-spacing: 0.12px;
  }
  .meta-valor {
    font-weight: 500;
    color: #1E293B;
  }

  /* Tabla Principal de Asistencia Anual (18 columnas calibradas a A4 Vertical) */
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
    font-size: 6pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num   { width: 3.0%; }
  table.principal col.c-nom   { width: 24.5%; }
  table.principal col.c-td    { width: 3.6%; }
  table.principal col.c-tf    { width: 3.4%; }
  table.principal col.c-tp    { width: 4.8%; }
  table.principal col.c-dias  { width: 4.2%; }
  table.principal col.c-p     { width: 4.0%; }
  table.principal col.c-a     { width: 3.4%; }
  table.principal col.c-f     { width: 3.4%; }
  table.principal col.c-j     { width: 3.4%; }
  table.principal col.c-pct   { width: 5.7%; }
  table.principal col.c-obs   { width: 13.0%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.3px 1px;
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
    font-size: 5.7pt;
    text-transform: uppercase;
    letter-spacing: 0.05px;
    height: 24px;
    white-space: normal;
    line-height: 1.1;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 2px 1px;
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
    font-size: 5.9pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 4px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
    color: #0F172A;
    font-size: 6pt;
    line-height: 1.12;
  }
  table.principal td:last-child {
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 5.8pt;
    line-height: 1.12;
  }
  .bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }

  /* Estados de observación anual en tonos pastel suaves */
  table.principal td.obs-normal {
    background-color: #E8F8EF !important;
    color: #276749 !important;
    font-weight: 700;
  }
  table.principal td.obs-seguimiento {
    background-color: #FEF7E7 !important;
    color: #8A5A19 !important;
    font-weight: 700;
  }
  table.principal td.obs-alerta {
    background-color: #FFF1E6 !important;
    color: #9C4221 !important;
    font-weight: 700;
  }
  table.principal td.obs-riesgo {
    background-color: #FDEEF1 !important;
    color: #963B4E !important;
    font-weight: 700;
  }

  /* Bloque Inferior: Estadística Anual, Gráfico Pastel y Porcentaje General */
  .bloque-inferior {
    padding: 3px 12px 5px;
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
    margin-bottom: 7px;
  }

  table.estadistica {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7pt;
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
    padding: 3.5px 7px;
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
    font-size: 6.9pt;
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
  .dot-p { background: #8CE0B3; }
  .dot-a { background: #F9D68D; }
  .dot-f { background: #F8A9B8; }
  .dot-j { background: #93C5FD; }

  .grafico-wrap {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    padding: 6px 8px 3px;
    background: linear-gradient(180deg, #FFFFFF 0%, #F8FAFC 100%);
    min-width: 0;
    min-height: 118px;
  }
  .grafico-titulo {
    font-size: 6.9pt;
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
    height: 116px;
  }

  /* Tarjeta de Porcentaje General Anual de Asistencia */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.5pt;
    width: 390px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4px 10px;
    text-align: center;
  }
  table.promedio td.p-label {
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.valor {
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.5pt;
    width: 82px;
  }

  .nota {
    font-size: 6.7pt;
    color: #475569;
    margin-top: 5px;
    text-align: center;
    background: #F8FAFC;
    border: 1px solid #E2E8F0;
    border-radius: 6px;
    padding: 3px 8px;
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
    <span>Informe Anual de Asistencia • Formato A4 Vertical (Vista previa)</span>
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
      <div class="report-title">INFORME ANUAL DE ASISTENCIA</div>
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
      <div class="meta-row"><span class="meta-label">Fecha de emisión:</span> <span class="meta-valor">[[fecha_emision]]</span></div>
      <div class="meta-row"><span class="meta-label">Período anual:</span> <span class="meta-valor">[[periodo_anual]]</span></div>
      <div class="meta-row"><span class="meta-label">Primer trimestre:</span> <span class="meta-valor">[[periodo_t1]]</span></div>
      <div class="meta-row"><span class="meta-label">Segundo trimestre:</span> <span class="meta-valor">[[periodo_t2]]</span></div>
      <div class="meta-row"><span class="meta-label">Tercer trimestre:</span> <span class="meta-valor">[[periodo_t3]]</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">[[tutor]]</span></div>
    </div>
  </div>

  <!-- Tabla Principal de Asistencia Anual (18 columnas) -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-asistencia-anual">
      <colgroup>
        <col class="c-num"><col class="c-nom">
        <col class="c-td"><col class="c-tf"><col class="c-tp">
        <col class="c-td"><col class="c-tf"><col class="c-tp">
        <col class="c-td"><col class="c-tf"><col class="c-tp">
        <col class="c-dias"><col class="c-p"><col class="c-a"><col class="c-f"><col class="c-j">
        <col class="c-pct"><col class="c-obs">
      </colgroup>

      <thead>
        <tr>
          <th>N°</th>
          <th>Nómina</th>
          <th>T1 S</th><th>T1 F</th><th>T1 %</th>
          <th>T2 S</th><th>T2 F</th><th>T2 %</th>
          <th>T3 S</th><th>T3 F</th><th>T3 %</th>
          <th>Sesiones</th>
          <th>P</th>
          <th>A</th>
          <th>F</th>
          <th>J</th>
          <th>% Asist.</th>
          <th>Observación</th>
        </tr>
      </thead>

      <tbody id="tbody-asistencia-anual">
        [[rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico, Gráfico Pastel y Porcentaje General Anual -->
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
        <div class="grafico-titulo">Distribución Anual de Asistencia</div>
        [[chart_svg]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Porcentaje General Anual de Asistencia</td>
          <td class="valor">[[porcentaje_general_anual_asistencia]]</td>
        </tr>
      </table>
    </div>

    <div class="nota">
      <strong>Nota:</strong> T1/T2/T3 = Trimestres (S = Sesiones, F = Faltas justificadas e injustificadas, % = Asistencia) • P = Presentes, A = Atrasos, F = Faltas injustificadas, J = Faltas justificadas.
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
</html>`},Symbol.toStringTag,{value:"Module"})),ae=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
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
</html>`},Symbol.toStringTag,{value:"Module"})),te=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Reporte de Cualificaciones y Descripciones - UEEH</title>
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
  .logo-box img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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
  .meta-row.span-2 {
    grid-column: span 2;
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

  /* Tabla Principal de Cualificaciones y Descripciones */
  .tabla-wrap {
    flex: 1;
    width: 100%;
    max-width: 100%;
    padding: 3px 12px 6px;
  }

  table.principal {
    width: 100% !important;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
    font-size: 7pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num    { width: 4.5%; }
  table.principal col.c-nomina { width: 30.5%; }
  table.principal col.c-cual   { width: 12.0%; }
  table.principal col.c-desc   { width: 53.0%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.8px 4px;
    word-wrap: break-word;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    height: 25px;
    font-size: 6.9pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 3px 4px;
  }
  table.principal thead tr.head1 th:last-child {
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
    font-size: 6.7pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 6px;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.8pt;
    line-height: 1.15;
  }
  table.principal td.text-desc {
    text-align: left;
    padding-left: 6px;
    padding-right: 5px;
    font-size: 6.6pt;
    color: #334155;
    line-height: 1.18;
    white-space: normal;
  }

  /* Insignias en Tonos Pastel Suaves para Escalas Cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 1.5px 6px;
    border-radius: 5px;
    font-weight: 700;
    font-size: 6.7pt;
    letter-spacing: 0.15px;
  }
  .nivel-a {
    background-color: #E8F8EF;
    color: #276749;
    border: 1px solid #BCE8CE;
  }
  .nivel-b {
    background-color: #E9F2FE;
    color: #2B4C7E;
    border: 1px solid #C2D9FA;
  }
  .nivel-c {
    background-color: #FEF7E7;
    color: #8A5A19;
    border: 1px solid #F9E0B2;
  }
  .nivel-d {
    background-color: #FFF1E6;
    color: #9C4221;
    border: 1px solid #FBD3B8;
  }
  .nivel-e {
    background-color: #FDEEF1;
    color: #963B4E;
    border: 1px solid #F7C9D2;
  }

  /* Bloque Inferior: Cuadro Estadístico y Gráfico de Barras Pastel */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fila-stats {
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    align-items: stretch;
    gap: 12px;
  }

  table.resumen-cualitativo {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
    height: 100%;
    font-size: 7pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  table.resumen-cualitativo th,
  table.resumen-cualitativo td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 3px 6px;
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
    font-size: 6.9pt;
    text-transform: uppercase;
    letter-spacing: 0.2px;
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
    width: 60%;
    font-weight: 700;
    padding-left: 8px !important;
    color: #1E293B;
  }
  .c-cantidad {
    text-align: center;
    width: 18%;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  .c-pct {
    text-align: center;
    width: 22%;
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
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border-radius: 8px;
  }
  .grafico-titulo {
    font-size: 7.2pt;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    letter-spacing: 0.2px;
    margin-bottom: 3px;
    text-align: center;
    width: 100%;
    padding-bottom: 4px;
    border-bottom: 1px dashed #CBD5E1;
  }
  .grafico-box svg {
    display: block;
    width: 100%;
    max-width: 100%;
    height: 150px;
  }

  /* Bloque de Firmas Institucionales con espacio amplio para firmar */
  .firmas {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 65px;
    margin-top: 84px;
    padding: 0 75px 12px;
    flex-shrink: 0;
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
    font-size: 7.6pt;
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
    font-size: 6.8pt;
    font-weight: 600;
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

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-stats {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: 1fr;
      gap: 28px;
      padding: 0 32px 12px;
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
    .hoja {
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
    <span>Plantilla Oficial • Reporte de Cualificaciones y Descripciones (A4 Vertical)</span>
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
      <img src="{{ logo_institucion }}" alt="Logo" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">Unidad Educativa Emiliano Hinostroza</div>
      <div class="inst-subtitulo">San Salvador de Cañaribamba - Santa Isabel</div>
      <div class="reporte-badge" id="titulo-reporte">{{ reporte_titulo }}</div>
    </div>

    <div class="logo-box">
      <img src="{{ logo_ministerio }}" alt="MinEdu" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row span-2"><span class="meta-label">Docente:</span> <span class="meta-valor">{{ docente }}</span></div>
      <div class="meta-row"><span class="meta-label">Periodo:</span> <span class="meta-valor">{{ anio_lectivo }}</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">{{ curso }}</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">{{ paralelo }}</span></div>
      <div class="meta-row"><span class="meta-label">Trimestre:</span> <span class="meta-valor">{{ trimestre }}</span></div>
      <div class="meta-row span-2"><span class="meta-label">Nivel:</span> <span class="meta-valor">{{ nivel }}</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">{{ fecha }}</span></div>
    </div>
  </div>

  <!-- Tabla Principal de Cualificaciones y Descripciones -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-cualitativa">
      <colgroup>
        <col class="c-num">
        <col class="c-nomina">
        {% if show_cual_column %}<col class="c-cual">{% endif %}
        <col class="c-desc">
      </colgroup>

      <thead>
        <tr class="head1">
          <th class="c-num">N°</th>
          <th class="c-nomina">Nómina de Estudiantes</th>
          {% if show_cual_column %}<th class="c-cual">{{ trimestre }} - Cual</th>{% endif %}
          <th class="c-desc">{{ trimestre }} - Descripción</th>
        </tr>
      </thead>

      <tbody id="tbody-cualitativa">
        {% for est in estudiantes %}
        <tr>
          <td>{{ loop.index }}</td>
          <td class="nomina">{{ est.nombre }}</td>
          {% if show_cual_column %}<td>{{ est.cual }}</td>{% endif %}
          <td class="text-desc">{{ est.desc }}</td>
        </tr>
        {% endfor %}
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico y Gráfico de Barras Pastel -->
  <div class="bloque-inferior">
    <div class="fila-stats">
      <table class="resumen-cualitativo" id="tabla-estadistica">
        <thead>
          <tr>
            <th class="c-escala">ESCALA CUALITATIVA</th>
            <th class="c-cantidad">N°</th>
            <th class="c-pct">%</th>
          </tr>
        </thead>
        <tbody id="tbody-stats">
          {% if stats.rows is defined %}
          {% for row in stats.rows %}
          <tr><td class="c-escala">{{ row.escala }}</td><td class="c-cantidad">{{ row.numero }}</td><td class="c-pct">{{ row.porcentaje }}</td></tr>
          {% endfor %}
          {% else %}
          <tr><td class="c-escala">A+</td><td class="c-cantidad">{{ stats.a_plus_n | default('0') }}</td><td class="c-pct">{{ stats.a_plus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">A-</td><td class="c-cantidad">{{ stats.a_minus_n | default('0') }}</td><td class="c-pct">{{ stats.a_minus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">B+</td><td class="c-cantidad">{{ stats.b_plus_n | default('0') }}</td><td class="c-pct">{{ stats.b_plus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">B-</td><td class="c-cantidad">{{ stats.b_minus_n | default('0') }}</td><td class="c-pct">{{ stats.b_minus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">C+</td><td class="c-cantidad">{{ stats.c_plus_n | default('0') }}</td><td class="c-pct">{{ stats.c_plus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">C-</td><td class="c-cantidad">{{ stats.c_minus_n | default('0') }}</td><td class="c-pct">{{ stats.c_minus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">D+</td><td class="c-cantidad">{{ stats.d_plus_n | default('0') }}</td><td class="c-pct">{{ stats.d_plus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">D-</td><td class="c-cantidad">{{ stats.d_minus_n | default('0') }}</td><td class="c-pct">{{ stats.d_minus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">E+</td><td class="c-cantidad">{{ stats.e_plus_n | default('0') }}</td><td class="c-pct">{{ stats.e_plus_p | default('0,00%') }}</td></tr>
          <tr><td class="c-escala">E-</td><td class="c-cantidad">{{ stats.e_minus_n | default('0') }}</td><td class="c-pct">{{ stats.e_minus_p | default('0,00%') }}</td></tr>
          {% endif %}
        </tbody>
        <tfoot>
          <tr>
            <td class="c-escala">TOTAL ESTUDIANTES</td>
            <td class="c-cantidad">{{ stats.total_n | default('0') }}</td>
            <td class="c-pct">{{ stats.total_p | default('0,00%') }}</td>
          </tr>
        </tfoot>
      </table>

      <div class="grafico-box">
        <div class="grafico-titulo">Frecuencia por Escala Cualitativa</div>
        <svg id="bar-chart" xmlns="http://www.w3.org/2000/svg" width="100%" height="150" viewBox="0 0 380 154"></svg>
      </div>
    </div>
  </div>

  <!-- Firmas de Responsabilidad con amplio espacio superior -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">{{ rector if rector else '____________________' }}</div>
      <div class="firma-cargo">Rector / Director</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>

</body>
</html>`},Symbol.toStringTag,{value:"Module"})),ee=Object.freeze(Object.defineProperty({__proto__:null,default:`<!doctype html>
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
  .firmas { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; padding-top: max(26px, calc(3lh - 10px)); margin: 10px 4px 0;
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
`},Symbol.toStringTag,{value:"Module"})),ie=Object.freeze(Object.defineProperty({__proto__:null,default:`<!doctype html>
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
`},Symbol.toStringTag,{value:"Module"})),oe=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Reporte de Orientación Vocacional y Profesional - UEEH</title>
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
  .logo-box img {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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
  .meta-row.span-2 {
    grid-column: span 2;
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

  /* Tabla Principal de Orientación Vocacional y Profesional (4 columnas) */
  .tabla-wrap {
    flex: 1;
    width: 100%;
    max-width: 100%;
    padding: 3px 12px 6px;
  }

  table.principal {
    width: 100% !important;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
    font-size: 7pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num    { width: 4.5%; }
  table.principal col.c-nomina { width: 30.5%; }
  table.principal col.c-cual   { width: 11.5%; }
  table.principal col.c-desc   { width: 53.5%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.8px 4px;
    word-wrap: break-word;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    height: 25px;
    font-size: 6.9pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 3px 4px;
  }
  table.principal thead tr.head1 th:last-child {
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
    font-size: 6.7pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 6px;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.8pt;
    line-height: 1.15;
  }
  table.principal td.text-desc {
    text-align: left;
    padding-left: 6px;
    padding-right: 5px;
    font-size: 6.6pt;
    color: #334155;
    line-height: 1.18;
    white-space: normal;
  }

  /* Insignias en Tonos Pastel Suaves para Escalas Cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 1.5px 6px;
    border-radius: 5px;
    font-weight: 700;
    font-size: 6.7pt;
    letter-spacing: 0.15px;
  }
  .nivel-a {
    background-color: #E8F8EF;
    color: #276749;
    border: 1px solid #BCE8CE;
  }
  .nivel-b {
    background-color: #E9F2FE;
    color: #2B4C7E;
    border: 1px solid #C2D9FA;
  }
  .nivel-c {
    background-color: #FEF7E7;
    color: #8A5A19;
    border: 1px solid #F9E0B2;
  }
  .nivel-d {
    background-color: #FFF1E6;
    color: #9C4221;
    border: 1px solid #FBD3B8;
  }
  .nivel-e {
    background-color: #FDEEF1;
    color: #963B4E;
    border: 1px solid #F7C9D2;
  }

  /* Bloque Inferior: Cuadro Estadístico y Gráfico de Barras Pastel */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .fila-stats {
    display: grid;
    grid-template-columns: 300px minmax(0, 1fr);
    align-items: stretch;
    gap: 12px;
  }

  table.resumen-cualitativo {
    border-collapse: separate;
    border-spacing: 0;
    width: 100%;
    height: 100%;
    font-size: 7pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  table.resumen-cualitativo th,
  table.resumen-cualitativo td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 3.5px 6px;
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
    font-size: 6.9pt;
    text-transform: uppercase;
    letter-spacing: 0.2px;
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
    width: 60%;
    font-weight: 700;
    padding-left: 8px !important;
    color: #1E293B;
  }
  .c-cantidad {
    text-align: center;
    width: 18%;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  .c-pct {
    text-align: center;
    width: 22%;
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
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    border-radius: 8px;
  }
  .grafico-titulo {
    font-size: 7.2pt;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    letter-spacing: 0.2px;
    margin-bottom: 3px;
    text-align: center;
    width: 100%;
    padding-bottom: 4px;
    border-bottom: 1px dashed #CBD5E1;
  }
  .grafico-box svg {
    display: block;
    width: 100%;
    max-width: 100%;
    height: 142px;
  }

  /* Bloque de Firmas Institucionales con amplio espacio superior */
  .firmas {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 65px;
    margin-top: 84px;
    padding: 0 75px 12px;
    flex-shrink: 0;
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
    font-size: 7.6pt;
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
    font-size: 6.8pt;
    font-weight: 600;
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

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-stats {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: 1fr;
      gap: 28px;
      padding: 0 32px 12px;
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
    .hoja {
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
    <span>Plantilla Oficial • Reporte de Orientación Vocacional y Profesional (A4 Vertical)</span>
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
      <img src="{{ logo_institucion }}" alt="Logo" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">Unidad Educativa Emiliano Hinostroza</div>
      <div class="inst-subtitulo">San Salvador de Cañaribamba - Santa Isabel</div>
      <div class="reporte-badge" id="titulo-reporte">{{ reporte_titulo }}</div>
    </div>

    <div class="logo-box">
      <img src="{{ logo_ministerio }}" alt="MinEdu" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row span-2"><span class="meta-label">Docente:</span> <span class="meta-valor">{{ docente }}</span></div>
      <div class="meta-row"><span class="meta-label">Periodo:</span> <span class="meta-valor">{{ anio_lectivo }}</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">{{ curso }}</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">{{ paralelo }}</span></div>
      <div class="meta-row"><span class="meta-label">Trimestre:</span> <span class="meta-valor">{{ trimestre }}</span></div>
      <div class="meta-row span-2"><span class="meta-label">Nivel:</span> <span class="meta-valor">{{ nivel }}</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">{{ fecha }}</span></div>
    </div>
  </div>

  <!-- Tabla Principal de Orientación Vocacional y Profesional (4 columnas) -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-ovp">
      <colgroup>
        <col class="c-num">
        <col class="c-nomina">
        <col class="c-cual">
        <col class="c-desc">
      </colgroup>

      <thead>
        <tr class="head1">
          <th>N°</th>
          <th>Nómina de Estudiantes</th>
          <th>Cualitativo</th>
          <th>Descripción</th>
        </tr>
      </thead>

      <tbody id="tbody-estudiantes">
        [[estudiantes_rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico y Gráfico de Barras Pastel -->
  <div class="bloque-inferior">
    <div class="fila-stats">
      <table class="resumen-cualitativo" id="tabla-estadistica">
        <thead>
          <tr>
            <th class="c-escala">ESCALA CUALITATIVA</th>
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
            <td class="c-cantidad">{{ stats_total_n }}</td>
            <td class="c-pct">{{ stats_total_p }}</td>
          </tr>
        </tfoot>
      </table>

      <div class="grafico-box">
        <div class="grafico-titulo">Frecuencia por Escala Cualitativa</div>
        <svg id="bar-chart" xmlns="http://www.w3.org/2000/svg" width="100%" height="142" viewBox="0 0 380 146"></svg>
      </div>
    </div>
  </div>

  <!-- Firmas de Responsabilidad con amplio espacio superior -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">{{ rector }}</div>
      <div class="firma-cargo">Rector / Director</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>

</body>
</html>`},Symbol.toStringTag,{value:"Module"})),re=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cuadro de Calificación — Trimestral</title>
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
    --verde-aprobado: #E8F8EF;
    --verde-texto: #276749;
    --rojo-reporte: #FDEEF1;
    --rojo-texto: #963B4E;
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
  .logo-box svg {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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

  /* Tabla Principal Trimestral (10 columnas calibradas a A4 Vertical) */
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
    font-size: 6.7pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num    { width: 3.5%; }
  table.principal col.c-nomina { width: 28.5%; }
  table.principal col.c-cal-a  { width: 7.2%; }
  table.principal col.c-pond-a { width: 6.2%; }
  table.principal col.c-cal-s  { width: 7.2%; }
  table.principal col.c-pond-s { width: 6.2%; }
  table.principal col.c-prom   { width: 7.5%; }
  table.principal col.c-cual   { width: 7.2%; }
  table.principal col.c-equiv  { width: 14.0%; }
  table.principal col.c-obs    { width: 12.5%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.5px 2px;
    overflow: hidden;
    white-space: nowrap;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.4pt;
    text-transform: uppercase;
    letter-spacing: 0.12px;
    height: 24px;
    white-space: normal;
    line-height: 1.12;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1px solid #C5D8F6;
    padding: 2px 1.5px;
  }
  table.principal thead tr.head1 th:last-child {
    border-right: none;
  }

  table.principal thead tr.head2 th {
    background: #F1F6FE;
    color: #334155;
    font-weight: 600;
    font-size: 6.1pt;
    text-transform: uppercase;
    letter-spacing: 0.08px;
    height: 19px;
    white-space: normal;
    line-height: 1.1;
    border-right: 1px solid #D5E4FA;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 1.5px 1px;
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
    font-size: 6.4pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 5px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.5pt;
    line-height: 1.15;
  }
  table.principal td.celda-texto {
    text-align: left;
    padding-left: 4px;
    padding-right: 3px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6.1pt;
    line-height: 1.12;
    color: #334155;
  }
  table.principal td:last-child {
    white-space: normal;
    overflow-wrap: anywhere;
    font-size: 6.1pt;
    line-height: 1.12;
    color: #334155;
  }

  /* Clases semánticas pastel */
  table.principal td.aprobado {
    background-color: var(--verde-aprobado) !important;
    color: var(--verde-texto);
    font-weight: 700;
  }
  table.principal td.reprobado {
    background-color: var(--rojo-reporte) !important;
    color: var(--rojo-texto);
    font-weight: 700;
  }
  table.principal td.sin-datos {
    background-color: #F8FAFC !important;
    color: #94A3B8;
  }
  table.principal td.prom-bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }

  /* Insignias en tonos pastel suaves para escalas cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 1px 4px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 6.1pt;
    letter-spacing: 0.08px;
    line-height: 1.2;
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

  /* Bloque Inferior: Cuadro de Logros, Gráfico Pastel y Promedio General */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .fila-logros {
    display: grid;
    grid-template-columns: 350px minmax(0, 1fr);
    align-items: stretch;
    gap: 12px;
    margin-bottom: 8px;
  }

  table.logros {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7pt;
    width: 100%;
    height: 100%;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }
  table.logros th,
  table.logros td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    padding: 3.5px 5px;
  }
  table.logros th:last-child,
  table.logros td:last-child {
    border-right: none;
  }
  table.logros tbody tr:last-child td {
    border-bottom: none;
  }
  table.logros thead th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.7pt;
    text-transform: uppercase;
    letter-spacing: 0.15px;
    text-align: center;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.logros tbody tr:nth-child(even) td {
    background-color: #FAFBFD;
  }
  table.logros tbody tr.fila-total td {
    background-color: #F2F7FF;
    color: var(--primario-oscuro);
    font-weight: 800;
    border-top: 1.5px solid #B6CEF4;
  }
  table.logros td.l-num {
    text-align: center;
    width: 24px;
    font-weight: 700;
    color: #64748B;
  }
  table.logros td.l-desc {
    text-align: left;
    font-weight: 600;
    color: #1E293B;
    font-size: 6.7pt;
    line-height: 1.18;
  }
  table.logros td.l-cnt {
    text-align: center;
    width: 40px;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.logros td.l-pct {
    text-align: center;
    width: 44px;
    font-weight: 700;
    color: var(--primario-medio);
  }

  .dot-escala {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 3px;
    margin-right: 5px;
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
    min-height: 122px;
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

  /* Tarjeta de Promedio General */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.6pt;
    width: 340px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4.5px 10px;
  }
  table.promedio td.p-label {
    text-align: center;
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7.2pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.p-valor {
    text-align: center;
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.6pt;
    width: 76px;
  }

  /* Bloque de 4 Firmas Institucionales con amplio espacio superior */
  .firmas {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-top: 84px;
    padding: 0 14px 12px;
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
    font-size: 6.9pt;
    text-align: center;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 6.4pt;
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
  .pdf-stage .tabla-wrap {
    overflow: visible !important;
  }

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-logros {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px 14px;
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
    .hoja {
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
    <span>Cuadro de Calificación Trimestral • Formato A4 Vertical</span>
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
      <img src="[[logo_inst_src]]" alt="Logo institución" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">[[institucion_nombre]]</div>
      <div class="inst-subtitulo">[[institucion_subtitulo]]</div>
      <div class="reporte-badge" id="titulo-reporte">CUADRO DE CALIFICACIÓN TRIMESTRAL</div>
    </div>

    <div class="logo-box">
      <img src="[[logo_mineduc_src]]" alt="Logo ministerio" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row"><span class="meta-label">Docente:</span> <span class="meta-valor">[[docente_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Asignatura:</span> <span class="meta-valor">[[asignatura_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Trimestre:</span> <span class="meta-valor">[[trimestre]]</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">[[curso_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">[[paralelo_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Nivel:</span> <span class="meta-valor">[[nivel]]</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">[[tutor]]</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">[[fecha]]</span></div>
    </div>
  </div>

  <!-- Tabla Principal de Calificaciones Trimestrales -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-trimestral">
      <colgroup>
        <col class="c-num"><col class="c-nomina">
        <col class="c-cal-a"><col class="c-pond-a">
        <col class="c-cal-s"><col class="c-pond-s">
        <col class="c-prom"><col class="c-cual">
        <col class="c-equiv"><col class="c-obs">
      </colgroup>

      <thead>
        <tr class="head1">
          <th rowspan="2">N°</th>
          <th rowspan="2">Nómina</th>
          <th colspan="2">Aportes/<br>Insumos</th>
          <th colspan="2">Evaluaciones<br>Sumativas</th>
          <th rowspan="2">Promedio<br>Final</th>
          <th rowspan="2">Cualitativa</th>
          <th rowspan="2">Equivalencia</th>
          <th rowspan="2">Observación</th>
        </tr>
        <tr class="head2">
          <th>Calificación</th>
          <th>70%</th>
          <th>Calificación</th>
          <th>30%</th>
        </tr>
      </thead>

      <tbody id="tbody-trimestral">
        [[rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro de Logros en los Aprendizajes, Gráfico Pastel y Promedio General -->
  <div class="bloque-inferior">
    <div class="fila-logros">
      <div>
        <table class="logros" id="tabla-logros">
          <thead>
            <tr><th colspan="4">Cuadro de logros en la evaluación de los aprendizajes</th></tr>
          </thead>
          <tbody id="tbody-logros">
            [[logros_rows_html]]
          </tbody>
        </table>
      </div>

      <div class="grafico-wrap" id="grafico-contenedor">
        <div class="grafico-titulo">Distribución de Rendimiento Trimestral</div>
        [[chart_svg]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Promedio General</td>
          <td class="p-valor">[[promedio_general]]</td>
        </tr>
      </table>
    </div>
  </div>

  <!-- Firmas de Responsabilidad (4 autoridades/docentes con amplio espacio superior) -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_coordinador]]</div>
      <div class="firma-cargo">Coordinador de Área</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_rector]]</div>
      <div class="firma-cargo">Rector</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_tutor]]</div>
      <div class="firma-cargo">Tutor de Curso</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>

</body>
</html>`},Symbol.toStringTag,{value:"Module"})),de=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Cuadro de Calificación — Trimestral</title>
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
    --verde-aprobado: #E8F8EF;
    --verde-texto: #276749;
    --rojo-reporte: #FDEEF1;
    --rojo-texto: #963B4E;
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

  /* Contenedor principal A4 Vertical sin línea de borde exterior */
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
  .logo-box svg {
    max-width: 100%;
    max-height: 100%;
    object-fit: contain;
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
  .reporte-badge {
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

  /* Tabla Principal Simplificada Trimestral (5 columnas en A4 Vertical) */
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
    font-size: 7.1pt;
    border: 1px solid #CBD5E1;
    border-radius: 8px;
    overflow: hidden;
  }

  table.principal col.c-num      { width: 5%; }
  table.principal col.c-nomina   { width: 34%; }
  table.principal col.c-prom-tri { width: 13%; }
  table.principal col.c-cual     { width: 13%; }
  table.principal col.c-equiv    { width: 35%; }

  table.principal th,
  table.principal td {
    border-bottom: 1px solid #E2E8F0;
    border-right: 1px solid #E2E8F0;
    text-align: center;
    vertical-align: middle;
    padding: 2.8px 4px;
    overflow: hidden;
    white-space: nowrap;
  }
  table.principal th:last-child,
  table.principal td:last-child {
    border-right: none;
  }

  table.principal thead tr.head1 th {
    background: linear-gradient(90deg, #DCEBFE 0%, #E7ECFD 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    font-size: 6.9pt;
    text-transform: uppercase;
    letter-spacing: 0.15px;
    height: 26px;
    white-space: normal;
    line-height: 1.15;
    border-right: 1px solid #C5D8F6;
    border-bottom: 1.5px solid #B6CEF4;
    padding: 3px 4px;
  }
  table.principal thead tr.head1 th:last-child {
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
    font-size: 6.7pt;
  }
  table.principal td.nomina {
    text-align: left;
    padding-left: 6px;
    white-space: normal;
    overflow-wrap: anywhere;
    font-weight: 600;
    color: #0F172A;
    font-size: 6.9pt;
    line-height: 1.15;
  }
  table.principal td.celda-equivalencia {
    white-space: normal;
    overflow-wrap: anywhere;
    line-height: 1.16;
    text-align: left;
    padding-left: 6px;
    padding-right: 5px;
    font-size: 6.7pt;
    color: #334155;
  }

  /* Clases semánticas adaptadas a tonos pastel */
  table.principal td.aprobado {
    background-color: var(--verde-aprobado) !important;
    color: var(--verde-texto);
    font-weight: 700;
  }
  table.principal td.reprobado {
    background-color: var(--rojo-reporte) !important;
    color: var(--rojo-texto);
    font-weight: 700;
  }
  table.principal td.sin-datos {
    background-color: #F8FAFC !important;
    color: #94A3B8;
  }
  table.principal td.prom-bold {
    font-weight: 700;
    color: var(--primario-oscuro);
  }

  /* Insignias en tonos pastel suaves para escalas cualitativas */
  .badge-nota {
    display: inline-block;
    padding: 1.5px 6px;
    border-radius: 5px;
    font-weight: 700;
    font-size: 6.6pt;
    letter-spacing: 0.12px;
    line-height: 1.2;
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

  /* Bloque Inferior: Estadística, Gráfico Pastel y Promedio General */
  .bloque-inferior {
    padding: 4px 12px 6px;
    background: #FFFFFF;
    flex-shrink: 0;
    break-inside: avoid;
    page-break-inside: avoid;
  }

  .fila-logros {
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
    text-align: center;
    border-bottom: 1.5px solid #B6CEF4;
  }
  table.estadistica tbody tr:nth-child(even) td {
    background-color: #FAFBFD;
  }
  table.estadistica td.c-escala {
    text-align: left;
    font-weight: 600;
    color: #1E293B;
    width: 64%;
  }
  table.estadistica td.c-cantidad {
    text-align: center;
    width: 16%;
    font-weight: 700;
    color: var(--primario-oscuro);
  }
  table.estadistica td.c-pct {
    text-align: center;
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

  .dot-escala {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 3px;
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
    min-height: 122px;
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

  /* Tarjeta de Promedio General */
  .fila-promedio {
    display: flex;
    justify-content: center;
    margin: 2px 0 0;
  }
  table.promedio {
    border-collapse: separate;
    border-spacing: 0;
    font-size: 7.6pt;
    width: 340px;
    max-width: 100%;
    border: 1px solid #B6CEF4;
    border-radius: 8px;
    overflow: hidden;
  }
  table.promedio td {
    padding: 4.5px 10px;
  }
  table.promedio td.p-label {
    text-align: center;
    background: linear-gradient(90deg, #E8F1FE 0%, #EEF2FF 100%);
    color: var(--primario-oscuro);
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.2px;
    font-size: 7.2pt;
    border-right: 1px solid #B6CEF4;
  }
  table.promedio td.p-valor {
    text-align: center;
    background: #FEF6E4;
    color: #7C5318;
    font-weight: 800;
    font-size: 8.6pt;
    width: 76px;
  }

  /* Bloque de 4 Firmas Institucionales con amplio espacio superior */
  .firmas {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 14px;
    margin-top: 84px;
    padding: 0 14px 12px;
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
    font-size: 6.9pt;
    text-align: center;
    font-weight: 700;
    color: var(--primario-oscuro);
    text-transform: uppercase;
    overflow-wrap: anywhere;
  }
  .firma-cargo {
    display: inline-block;
    margin-top: 2px;
    padding: 1px 8px;
    border-radius: 999px;
    background: #F1F5F9;
    color: #475569;
    font-size: 6.4pt;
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
  .pdf-stage .tabla-wrap {
    overflow: visible !important;
  }

  @media (max-width: 720px) {
    .meta-bloque {
      grid-template-columns: 1fr;
    }
    .fila-logros {
      grid-template-columns: 1fr;
    }
    .firmas {
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px 14px;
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
    .hoja {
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
    <span>Cuadro de Calificación Trimestral Simplificado • Formato A4 Vertical</span>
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
      <img src="[[logo_inst_src]]" alt="Logo institución" onerror="this.style.display='none';">
    </div>

    <div class="header-center">
      <div class="inst-nombre">[[institucion_nombre]]</div>
      <div class="inst-subtitulo">[[institucion_subtitulo]]</div>
      <div class="reporte-badge" id="titulo-reporte">CUADRO DE CALIFICACIÓN TRIMESTRAL</div>
    </div>

    <div class="logo-box">
      <img src="[[logo_mineduc_src]]" alt="Logo ministerio" onerror="this.style.display='none';">
    </div>
  </div>

  <!-- Ficha de Datos Informativos -->
  <div class="meta-contenedor">
    <div class="meta-bloque">
      <div class="meta-row"><span class="meta-label">Docente:</span> <span class="meta-valor">[[docente_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Asignatura:</span> <span class="meta-valor">[[asignatura_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Trimestre:</span> <span class="meta-valor">[[trimestre]]</span></div>
      <div class="meta-row"><span class="meta-label">Curso:</span> <span class="meta-valor">[[curso_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Paralelo:</span> <span class="meta-valor">[[paralelo_nombre]]</span></div>
      <div class="meta-row"><span class="meta-label">Nivel:</span> <span class="meta-valor">[[nivel]]</span></div>
      <div class="meta-row"><span class="meta-label">Tutor:</span> <span class="meta-valor">[[tutor]]</span></div>
      <div class="meta-row"><span class="meta-label">Fecha:</span> <span class="meta-valor">[[fecha]]</span></div>
    </div>
  </div>

  <!-- Tabla Principal Simplificada Trimestral -->
  <div class="tabla-wrap">
    <table class="principal" id="tabla-trimestral-simplificada">
      <colgroup>
        <col class="c-num">
        <col class="c-nomina">
        <col class="c-prom-tri">
        <col class="c-cual">
        <col class="c-equiv">
      </colgroup>

      <thead>
        <tr class="head1">
          <th>N°</th>
          <th>Nómina</th>
          <th>Promedio<br>Trimestral</th>
          <th>Cualitativo</th>
          <th>Equivalencia</th>
        </tr>
      </thead>

      <tbody id="tbody-trimestral-simplificada">
        [[rows_html]]
      </tbody>
    </table>
  </div>

  <!-- Cuadro Estadístico, Gráfico Pastel y Promedio General -->
  <div class="bloque-inferior">
    <div class="fila-logros">
      <div>
        <table class="estadistica" id="tabla-estadistica">
          <thead>
            <tr>
              <th class="c-escala">ESCALA CUALITATIVA</th>
              <th class="c-cantidad">N°</th>
              <th class="c-pct">%</th>
            </tr>
          </thead>
          <tbody id="tbody-estadistica">
            [[logros_rows_html]]
          </tbody>
        </table>
      </div>

      <div class="grafico-wrap" id="grafico-contenedor">
        <div class="grafico-titulo">Distribución de Rendimiento Trimestral</div>
        [[chart_svg]]
      </div>
    </div>

    <div class="fila-promedio">
      <table class="promedio">
        <tr>
          <td class="p-label">Promedio General</td>
          <td class="p-valor">[[promedio_general]]</td>
        </tr>
      </table>
    </div>
  </div>

  <!-- Firmas de Responsabilidad (4 autoridades/docentes con amplio espacio superior) -->
  <div class="firmas">
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_docente]]</div>
      <div class="firma-cargo">Docente</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_coordinador]]</div>
      <div class="firma-cargo">Coordinador de Área</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_rector]]</div>
      <div class="firma-cargo">Rector</div>
    </div>
    <div class="firma-bloque">
      <div class="firma-linea"></div>
      <div class="firma-nombre">[[firma_tutor]]</div>
      <div class="firma-cargo">Tutor de Curso</div>
    </div>
  </div>

  <!-- Pie de página institucional -->
  <div class="footer-institucional">
    <span>Sistema de Gestión Académica • UEEH</span>
    <span>Documento oficial generado conforme a normativa MINEDUC</span>
  </div>

</div>

</body>
</html>`},Symbol.toStringTag,{value:"Module"})),se=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reporte de Calificaciones - 2do BGU</title>
</head>
<body class="bg-white text-slate-900 font-sans p-8 max-w-5xl mx-auto">

    <!-- Encabezado Institucional -->
    <header class="mb-6 border-b-2 border-slate-800 pb-4">
        <div class="flex justify-between items-center mb-2">
            
            <!-- Botón de carga para el logo izquierdo (Institución) -->
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-1" class="group-hover:text-indigo-500 transition-colors">Logo<br>Institución</span>
                <img id="img-logo-1" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo Institución">
            </label>
            
            <div class="text-center flex-1 px-4">
                <h2 class="font-bold text-lg uppercase tracking-wide">Ministerio de Educación, Deporte y Cultura </h2>
                <h1 class="font-bold text-xl uppercase mt-1 text-slate-800" data-cert-field="institution-name"></h1>
                <div class="mt-2 text-sm font-semibold flex justify-center gap-6">
                    <span>AMIE: <span data-cert-field="amie"></span></span>
                    <span>AÑO LECTIVO: <span data-cert-field="school-year"></span></span>
                </div>
            </div>

            <!-- Botón de carga para el logo derecho (MinEduc) -->
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-2" class="group-hover:text-indigo-500 transition-colors">Logo<br>MinEduc</span>
                <img id="img-logo-2" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo MinEduc">
            </label>
            
        </div>
    </header>

    <!-- Datos del Estudiante -->
    <section class="mb-6 flex flex-wrap justify-between text-sm font-medium border border-slate-400 p-3 bg-slate-50">
        <div class="w-full md:w-1/2 mb-2">
            <span class="font-bold">NOMBRE DEL ESTUDIANTE:</span> <span data-cert-field="student-name"></span></div>
        <div class="w-full md:w-1/2 mb-2 flex items-center">
            <span class="font-bold mr-1">CÉDULA:</span> <div class="border-b border-slate-400 w-32 inline-block" data-cert-field="student-id"></div>
        </div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">GRADO:</span> <span data-cert-field="grade"></span></div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">JORNADA:</span> <span data-cert-field="schedule"></span></div>
    </section>

    <!-- Tabla 1: Calificaciones Cuantitativas -->
    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Rendimiento Académico</h3>
        <table>
            <thead>
                <tr>
                    <th rowspan="2" class="w-1/3">ASIGNATURA</th>
                    <th colspan="3">TRIMESTRES</th>
                    <th rowspan="2">PROMEDIO ANUAL</th>
                    <th rowspan="2">SUPLETORIO</th>
                    <th rowspan="2">NOTA DEFINITIVA</th>
                </tr>
                <tr>
                    <th>T1</th>
                    <th>T2</th>
                    <th>T3</th>
                </tr>
            </thead>
            <tbody>
                <tr data-subject="MATEMÁTICA">
                    <td class="text-left-cell font-semibold">MATEMÁTICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="FÍSICA">
                    <td class="text-left-cell font-semibold">FÍSICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="BIOLOGÍA">
                    <td class="text-left-cell font-semibold">BIOLOGÍA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="QUÍMICA">
                    <td class="text-left-cell font-semibold">QUÍMICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="FILOSOFÍA">
                    <td class="text-left-cell font-semibold">FILOSOFÍA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN PARA LA CIUDADANÍA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN PARA LA CIUDADANÍA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="HISTORIA">
                    <td class="text-left-cell font-semibold">HISTORIA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="LENGUA Y LITERATURA">
                    <td class="text-left-cell font-semibold">LENGUA Y LITERATURA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN CULTURAL Y ARTÍSTICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN CULTURAL Y ARTÍSTICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="INGLÉS">
                    <td class="text-left-cell font-semibold">INGLÉS </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN FÍSICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN FÍSICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EMPRENDIMIENTO Y GESTIÓN">
                    <td class="text-left-cell font-semibold">EMPRENDIMIENTO Y GESTIÓN </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <!-- Fila de Promedio General -->
                <tr class="bg-slate-100 border-t-2 border-slate-600">
                    <td colspan="6" class="text-right font-bold pr-4">PROMEDIO ANUAL GENERAL</td>
                    <td class="font-bold text-sm" data-academic-value="true" data-academic-field="promedio-general"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <!-- Tabla 2: Asignaturas Cualitativas / Optativas -->
    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asignaturas Optativas / Cualitativas</h3>
        <table>
            <tbody>
                <tr data-subject="CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA">
                    <td class="text-left-cell font-semibold w-1/3">CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <!-- Tabla 3: Comportamiento y Asistencia -->
    <section class="mb-12 grid grid-cols-1 gap-6">
        
        <!-- Evaluación Comportamental -->
        <div>
            <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Evaluación Comportamental</h3>
            <table>
                <tbody>
                    <tr data-academic-row="comportamiento">
                        <td class="text-left-cell font-semibold w-1/4">EVALUACIÓN COMPORTAMENTAL </td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <!-- Asistencia -->
        <div data-cert-section="asistencia-anual" class="w-full">
            <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asistencia Trimestral</h3>
            <table>
                <thead>
                    <tr>
                        <th>PERIODO</th>
                        <th>DÍAS REGISTRADOS</th>
                        <th>FALTAS JUSTIFICADAS</th>
                        <th>FALTAS INJUSTIFICADAS</th>
                        <th>DÍAS ASISTIDOS</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="font-semibold text-left-cell">PRIMER TRIMESTRE</td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                    <tr>
                        <td class="font-semibold text-left-cell">SEGUNDO TRIMESTRE</td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                    <tr>
                        <td class="font-semibold text-left-cell">TERCER TRIMESTRE</td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                    <tr class="bg-slate-50">
                        <td class="font-bold text-left-cell">TOTAL ANUAL</td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                </tbody>
            </table>
        </div>

    </section>

    <!-- Firmas de Responsabilidad -->
    <section class="mt-20 pt-8 pb-8 flex justify-around text-sm font-semibold">
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="tutor-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>TUTOR/A</p>
        </div>
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="rector-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>RECTOR/A</p>
        </div>
    </section>

    <!-- Botón de impresión (no visible en el PDF impreso) -->

    <!-- Script para vista previa de logos -->

</body>
</html>
`},Symbol.toStringTag,{value:"Module"})),le=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reporte de Calificaciones - 5to EGB</title>
</head>
<body class="bg-white text-slate-900 font-sans p-8 max-w-5xl mx-auto">

    <!-- Encabezado Institucional -->
    <header class="mb-6 border-b-2 border-slate-800 pb-4">
        <div class="flex justify-between items-center mb-2">
            
            <!-- Botón de carga para el logo izquierdo (Institución) -->
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-1" class="group-hover:text-indigo-500 transition-colors">Logo<br>Institución</span>
                <img id="img-logo-1" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo Institución">
            </label>
            
            <div class="text-center flex-1 px-4">
                <h2 class="font-bold text-lg uppercase tracking-wide">Ministerio de Educación, Deporte y Cultura </h2>
                <h1 class="font-bold text-xl uppercase mt-1 text-slate-800" data-cert-field="institution-name"></h1>
                <div class="mt-2 text-sm font-semibold flex justify-center gap-6">
                    <span>AMIE: <span data-cert-field="amie"></span></span>
                    <span>AÑO LECTIVO: <span data-cert-field="school-year"></span></span>
                </div>
            </div>

            <!-- Botón de carga para el logo derecho (MinEduc) -->
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-2" class="group-hover:text-indigo-500 transition-colors">Logo<br>MinEduc</span>
                <img id="img-logo-2" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo MinEduc">
            </label>
            
        </div>
    </header>

    <!-- Datos del Estudiante -->
    <section class="mb-6 flex flex-wrap justify-between text-sm font-medium border border-slate-400 p-3 bg-slate-50">
        <div class="w-full md:w-1/2 mb-2">
            <span class="font-bold">NOMBRE DEL ESTUDIANTE:</span> <span data-cert-field="student-name"></span></div>
        <div class="w-full md:w-1/2 mb-2 flex items-center">
            <span class="font-bold mr-1">CÉDULA:</span> <div class="border-b border-slate-400 w-32 inline-block" data-cert-field="student-id"></div>
        </div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">GRADO:</span> <span data-cert-field="grade"></span></div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">JORNADA:</span> <span data-cert-field="schedule"></span></div>
    </section>

    <!-- Tabla 1: Calificaciones Cuantitativas -->
    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Rendimiento Académico</h3>
        <table>
            <thead>
                <tr>
                    <th rowspan="2" class="w-1/3">ASIGNATURA</th>
                    <th colspan="3">TRIMESTRES</th>
                    <th rowspan="2">PROMEDIO ANUAL</th>
                    <th rowspan="2">SUPLETORIO</th>
                    <th rowspan="2">NOTA DEFINITIVA</th>
                </tr>
                <tr>
                    <th>T1</th>
                    <th>T2</th>
                    <th>T3</th>
                </tr>
            </thead>
            <tbody>
                <tr data-subject="MATEMÁTICA">
                    <td class="text-left-cell font-semibold">MATEMÁTICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="CIENCIAS NATURALES">
                    <td class="text-left-cell font-semibold">CIENCIAS NATURALES </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="ESTUDIOS SOCIALES">
                    <td class="text-left-cell font-semibold">ESTUDIOS SOCIALES </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="LENGUA Y LITERATURA">
                    <td class="text-left-cell font-semibold">LENGUA Y LITERATURA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN CULTURAL Y ARTÍSTICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN CULTURAL Y ARTÍSTICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="INGLÉS">
                    <td class="text-left-cell font-semibold">INGLÉS </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN FÍSICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN FÍSICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <!-- Fila de Promedio General -->
                <tr class="bg-slate-100 border-t-2 border-slate-600">
                    <td colspan="6" class="text-right font-bold pr-4">PROMEDIO ANUAL GENERAL</td>
                    <td class="font-bold text-sm" data-academic-value="true" data-academic-field="promedio-general"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <!-- Tabla 2: Asignaturas Cualitativas / Optativas -->
    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asignaturas Optativas / Cualitativas</h3>
        <table>
            <tbody>
                <tr data-subject="CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA">
                    <td class="text-left-cell font-semibold w-1/3">CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
                <tr data-subject="ANIMACIÓN A LA LECTURA">
                    <td class="text-left-cell font-semibold w-1/3">ANIMACIÓN A LA LECTURA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <!-- Tabla 3: Comportamiento y Asistencia -->
    <section class="mb-12 grid grid-cols-1 gap-6">
        
        <!-- Evaluación Comportamental -->
        <div>
            <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Evaluación Comportamental</h3>
            <table>
                <tbody>
                    <tr data-academic-row="comportamiento">
                        <td class="text-left-cell font-semibold w-1/4">EVALUACIÓN COMPORTAMENTAL </td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="grid grid-cols-2 gap-4">
            <!-- Asistencia -->
            <div class="col-span-2 md:col-span-1 md:col-start-1">
                <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asistencia Trimestral</h3>
                <table>
                    <thead>
                        <tr>
                            <th>PERIODO</th>
                            <th>DÍAS REGISTRADOS</th>
                            <th>FALTAS JUSTIFICADAS</th>
                            <th>FALTAS INJUSTIFICADAS</th>
                            <th>DÍAS ASISTIDOS</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td class="font-semibold text-left-cell">PRIMER TRIMESTRE</td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                        <tr>
                            <td class="font-semibold text-left-cell">SEGUNDO TRIMESTRE</td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                        <tr>
                            <td class="font-semibold text-left-cell">TERCER TRIMESTRE</td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                        <tr class="bg-slate-50">
                            <td class="font-bold text-left-cell">TOTAL ANUAL</td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

    </section>

    <!-- Firmas de Responsabilidad -->
    <section class="mt-20 pt-8 pb-8 flex justify-around text-sm font-semibold">
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="tutor-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>TUTOR/A</p>
        </div>
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="rector-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>RECTOR/A</p>
        </div>
    </section>

    <!-- Botón de impresión (no visible en el PDF impreso) -->

    <!-- Script para vista previa de logos -->

</body>
</html>
`},Symbol.toStringTag,{value:"Module"})),ce=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reporte de Calificaciones - 10mo EGB</title>
</head>
<body class="bg-white text-slate-900 font-sans p-8 max-w-5xl mx-auto">

    <!-- Encabezado Institucional -->
    <header class="mb-6 border-b-2 border-slate-800 pb-4">
        <div class="flex justify-between items-center mb-2">
            
            <!-- Botón de carga para el logo izquierdo (Institución) -->
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-1" class="group-hover:text-indigo-500 transition-colors">Logo<br>Institución</span>
                <img id="img-logo-1" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo Institución">
            </label>
            
            <div class="text-center flex-1 px-4">
                <h2 class="font-bold text-lg uppercase tracking-wide">Ministerio de Educación, Deporte y Cultura </h2>
                <h1 class="font-bold text-xl uppercase mt-1 text-slate-800" data-cert-field="institution-name"></h1>
                <div class="mt-2 text-sm font-semibold flex justify-center gap-6">
                    <span>AMIE: <span data-cert-field="amie"></span></span>
                    <span>AÑO LECTIVO: <span data-cert-field="school-year"></span></span>
                </div>
            </div>

            <!-- Botón de carga para el logo derecho (MinEduc) -->
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-2" class="group-hover:text-indigo-500 transition-colors">Logo<br>MinEduc</span>
                <img id="img-logo-2" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo MinEduc">
            </label>
            
        </div>
    </header>

    <!-- Datos del Estudiante -->
    <section class="mb-6 flex flex-wrap justify-between text-sm font-medium border border-slate-400 p-3 bg-slate-50">
        <div class="w-full md:w-1/2 mb-2">
            <span class="font-bold">NOMBRE DEL ESTUDIANTE:</span> <span data-cert-field="student-name"></span></div>
        <div class="w-full md:w-1/2 mb-2 flex items-center">
            <span class="font-bold mr-1">CÉDULA:</span> <div class="border-b border-slate-400 w-32 inline-block" data-cert-field="student-id"></div>
        </div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">GRADO:</span> <span data-cert-field="grade"></span></div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">JORNADA:</span> <span data-cert-field="schedule"></span></div>
    </section>

    <!-- Tabla 1: Calificaciones Cuantitativas -->
    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Rendimiento Académico</h3>
        <table>
            <thead>
                <tr>
                    <th rowspan="2" class="w-1/3">ASIGNATURA</th>
                    <th colspan="3">TRIMESTRES</th>
                    <th rowspan="2">PROMEDIO ANUAL</th>
                    <th rowspan="2">SUPLETORIO</th>
                    <th rowspan="2">NOTA DEFINITIVA</th>
                </tr>
                <tr>
                    <th>T1</th>
                    <th>T2</th>
                    <th>T3</th>
                </tr>
            </thead>
            <tbody>
                <tr data-subject="MATEMÁTICA">
                    <td class="text-left-cell font-semibold">MATEMÁTICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="CIENCIAS NATURALES">
                    <td class="text-left-cell font-semibold">CIENCIAS NATURALES </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="ESTUDIOS SOCIALES">
                    <td class="text-left-cell font-semibold">ESTUDIOS SOCIALES </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="LENGUA Y LITERATURA">
                    <td class="text-left-cell font-semibold">LENGUA Y LITERATURA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN CULTURAL Y ARTÍSTICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN CULTURAL Y ARTÍSTICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="INGLÉS">
                    <td class="text-left-cell font-semibold">INGLÉS </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN FÍSICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN FÍSICA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <!-- Fila de Promedio General -->
                <tr class="bg-slate-100 border-t-2 border-slate-600">
                    <td colspan="6" class="text-right font-bold pr-4">PROMEDIO ANUAL GENERAL</td>
                    <td class="font-bold text-sm" data-academic-value="true" data-academic-field="promedio-general"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <!-- Tabla 2: Asignaturas Cualitativas / Optativas -->
    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asignaturas Optativas / Cualitativas</h3>
        <table>
            <tbody>
                <tr data-subject="ANIMACIÓN A LA LECTURA">
                    <td class="text-left-cell font-semibold w-1/3">ANIMACIÓN A LA LECTURA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
                <tr data-subject="CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA">
                    <td class="text-left-cell font-semibold w-1/3">CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
                <tr data-subject="ORIENTACIÓN VOCACIONAL Y PROFESIONAL">
                    <td class="text-left-cell font-semibold w-1/3">ORIENTACIÓN VOCACIONAL Y PROFESIONAL </td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <!-- Tabla 3: Comportamiento y Asistencia -->
    <section class="mb-12 grid grid-cols-1 gap-6">
        
        <!-- Evaluación Comportamental -->
        <div>
            <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Evaluación Comportamental</h3>
            <table>
                <tbody>
                    <tr data-academic-row="comportamiento">
                        <td class="text-left-cell font-semibold w-1/4">EVALUACIÓN COMPORTAMENTAL </td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                        <td class="w-1/4 text-xs" data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div class="grid grid-cols-2 gap-4">
            <!-- Asistencia (Centrado ya que no hay tabla de Participación en 10mo) -->
            <div class="col-span-2 md:col-span-1 md:col-start-1">
                <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asistencia Trimestral</h3>
                <table>
                    <thead>
                        <tr>
                            <th>PERIODO</th>
                            <th>DÍAS REGISTRADOS</th>
                            <th>FALTAS JUSTIFICADAS</th>
                            <th>FALTAS INJUSTIFICADAS</th>
                            <th>DÍAS ASISTIDOS</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td class="font-semibold text-left-cell">PRIMER TRIMESTRE</td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="T1" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                        <tr>
                            <td class="font-semibold text-left-cell">SEGUNDO TRIMESTRE</td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="T2" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                        <tr>
                            <td class="font-semibold text-left-cell">TERCER TRIMESTRE</td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="T3" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                        <tr class="bg-slate-50">
                            <td class="font-bold text-left-cell">TOTAL ANUAL</td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="registro"></td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="justificacion"></td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="injustificado"></td>
                            <td data-asistencia-periodo="ANUAL" data-asistencia-campo="total" class="font-bold"></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>

    </section>

    <!-- Firmas de Responsabilidad -->
    <section class="mt-20 pt-8 pb-8 flex justify-around text-sm font-semibold">
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="tutor-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>TUTOR/A</p>
        </div>
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="rector-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>RECTOR/A</p>
        </div>
    </section>

    <!-- Botón de impresión (no visible en el PDF impreso) -->

    <!-- Script para vista previa de logos -->

</body>
</html>
`},Symbol.toStringTag,{value:"Module"})),pe=Object.freeze(Object.defineProperty({__proto__:null,default:`<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Reporte de Calificaciones - 3ro BGU</title>
</head>
<body class="bg-white text-slate-900 font-sans p-8 max-w-5xl mx-auto">

    <header class="mb-6 border-b-2 border-slate-800 pb-4">
        <div class="flex justify-between items-center mb-2">
            
            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-1" class="group-hover:text-indigo-500 transition-colors">Logo<br>Institución</span>
                <img id="img-logo-1" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo Institución">
            </label>
            
            <div class="text-center flex-1 px-4">
                <h2 class="font-bold text-lg uppercase tracking-wide">Ministerio de Educación, Deporte y Cultura</h2>
                <h1 class="font-bold text-xl uppercase mt-1 text-slate-800" data-cert-field="institution-name"></h1>
                <div class="mt-2 text-sm font-semibold flex justify-center gap-6">
                    <span>AMIE: <span data-cert-field="amie"></span></span>
                    <span>AÑO LECTIVO: <span data-cert-field="school-year"></span></span>
                </div>
            </div>

            <label class="w-24 h-24 border-2 border-dashed border-slate-300 print-border-none flex items-center justify-center text-slate-400 text-xs text-center rounded relative cursor-pointer hover:bg-slate-50 transition-colors overflow-hidden group">
                <span id="text-logo-2" class="group-hover:text-indigo-500 transition-colors">Logo<br>MinEduc</span>
                <img id="img-logo-2" class="hidden absolute inset-0 w-full h-full object-contain p-1" alt="Logo MinEduc">
            </label>
            
        </div>
    </header>

    <section class="mb-6 flex flex-wrap justify-between text-sm font-medium border border-slate-400 p-3 bg-slate-50">
        <div class="w-full md:w-1/2 mb-2">
            <span class="font-bold">NOMBRE DEL ESTUDIANTE:</span> <span data-cert-field="student-name"></span></div>
        <div class="w-full md:w-1/2 mb-2">
            <span class="font-bold">CÉDULA:</span> <span data-cert-field="student-id"></span>
        </div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">GRADO:</span> <span data-cert-field="grade"></span></div>
        <div class="w-full md:w-1/2">
            <span class="font-bold">JORNADA:</span> <span data-cert-field="schedule"></span></div>
    </section>

    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Rendimiento Académico</h3>
        <table>
            <thead>
                <tr>
                    <th rowspan="2" class="w-1/3">ASIGNATURA</th>
                    <th colspan="3">TRIMESTRES</th>
                    <th rowspan="2">PROMEDIO ANUAL</th>
                    <th rowspan="2">SUPLETORIO</th>
                    <th rowspan="2">NOTA DEFINITIVA</th>
                </tr>
                <tr>
                    <th>T1</th>
                    <th>T2</th>
                    <th>T3</th>
                </tr>
            </thead>
            <tbody>
                <tr data-subject="MATEMÁTICA">
                    <td class="text-left-cell font-semibold">MATEMÁTICA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="FÍSICA">
                    <td class="text-left-cell font-semibold">FÍSICA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="BIOLOGÍA">
                    <td class="text-left-cell font-semibold">BIOLOGÍA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="QUÍMICA">
                    <td class="text-left-cell font-semibold">QUÍMICA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="HISTORIA">
                    <td class="text-left-cell font-semibold">HISTORIA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="LENGUA Y LITERATURA">
                    <td class="text-left-cell font-semibold">LENGUA Y LITERATURA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="INGLÉS">
                    <td class="text-left-cell font-semibold">INGLÉS</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EDUCACIÓN FÍSICA">
                    <td class="text-left-cell font-semibold">EDUCACIÓN FÍSICA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr data-subject="EMPRENDIMIENTO Y GESTIÓN">
                    <td class="text-left-cell font-semibold">EMPRENDIMIENTO Y GESTIÓN</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    <td data-academic-value="true" data-academic-field="promedio"></td>
                    <td data-academic-value="true" data-academic-field="supletorio"></td>
                    <td class="font-bold bg-slate-50" data-academic-value="true" data-academic-field="final"></td>
                </tr>
                <tr class="bg-slate-100 border-t-2 border-slate-600">
                    <td colspan="6" class="text-right font-bold pr-4">PROMEDIO ANUAL GENERAL</td>
                    <td class="font-bold text-sm" data-academic-value="true" data-academic-field="promedio-general"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <section class="mb-6">
        <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asignaturas Optativas</h3>
        <table>
            <tbody id="optativas-bgu3">
                <!-- Filas generadas dinámicamente desde los metadatos del catálogo -->
            </tbody>
            <tbody>
                <tr data-subject="CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA">
                    <td class="text-left-cell font-semibold">CÍVICA Y ACOMPAÑAMIENTO INTEGRAL EN EL AULA</td>
                    <td data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                    <td data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                    <td data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                </tr>
            </tbody>
        </table>
    </section>

    <section class="mb-12 grid grid-cols-1 gap-6">
        
        <div>
            <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Evaluación Comportamental</h3>
            <table>
                <tbody>
                    <tr data-academic-row="comportamiento">
                        <td class="text-left-cell font-semibold w-1/4">EVALUACIÓN COMPORTAMENTAL</td>
                        <td class="w-1/4" data-academic-value="true" data-academic-field="t1" data-term="t1"></td>
                        <td class="w-1/4" data-academic-value="true" data-academic-field="t2" data-term="t2"></td>
                        <td class="w-1/4" data-academic-value="true" data-academic-field="t3" data-term="t3"></td>
                    </tr>
                </tbody>
            </table>
        </div>

        <div>
            <h3 class="font-bold text-sm mb-2 uppercase bg-slate-200 p-1 border border-slate-400">Asistencia Trimestral</h3>
            <table>
                <thead>
                    <tr>
                        <th>PERIODO</th>
                        <th>DÍAS REGISTRADOS</th>
                        <th>FALTAS JUSTIFICADAS</th>
                        <th>FALTAS INJUSTIFICADAS</th>
                        <th>DÍAS ASISTIDOS</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <td class="font-semibold text-left-cell">PRIMER TRIMESTRE</td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="T1" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                    <tr>
                        <td class="font-semibold text-left-cell">SEGUNDO TRIMESTRE</td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="T2" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                    <tr>
                        <td class="font-semibold text-left-cell">TERCER TRIMESTRE</td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="T3" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                    <tr class="bg-slate-50">
                        <td class="font-bold text-left-cell">TOTAL ANUAL</td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="registro"></td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="justificacion"></td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="injustificado"></td>
                        <td data-asistencia-periodo="ANUAL" data-asistencia-campo="total" class="font-bold"></td>
                    </tr>
                </tbody>
            </table>
        </div>

    </section>

    <section class="mt-20 pt-8 pb-8 flex justify-around text-sm font-semibold">
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="tutor-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>TUTOR/A</p>
        </div>
        <div class="text-center w-64">
            <div class="border-b border-slate-800 mb-2 h-8 w-full"></div>
            <p data-cert-field="rector-name" class="cert-nombre-firma font-bold text-slate-800 mt-1" style="font-size: 0.75rem;"></p>
            <p>RECTOR/A</p>
        </div>
    </section>

</body>
</html>
`},Symbol.toStringTag,{value:"Module"}));return Cn.render=Jt,Object.defineProperty(Cn,Symbol.toStringTag,{value:"Module"}),Cn})({});
