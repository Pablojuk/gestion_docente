import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { regular } from './grade-cases.mjs'
import { sql, sqlAsync } from './postgres.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const fixture = read('./academic-fixture.sql')
const session = read('../../scripts/auth-fixture.sql')
const actors = ['71', '72', '73'].map(id => '00000000-0000-4000-8000-0000000000' + id)
const claim = (actor = 0) => `set local role authenticated; select pg_temp.asumir_sesion('${actors[actor]}');`
const qq = value => "$fixture$" + JSON.stringify(value) + "$fixture$::jsonb"
const context = "'qa-period','qa-t1','CUR-001','qa-a','ASIG-001'"
const closure = "'qa-period','CUR-001','qa-a','ASIG-001'"
const saving = (revision, a, subject = 'ASIG-001', project = {}, improvements = {}, enrollment = 'qa-m1') =>
  `public.guardar_cuaderno_con_proyecto('qa-period','qa-t1','CUR-001','qa-a','${subject}',${revision},
    ${qq(regular)},${qq({ [enrollment]: { a, p: 800, e: 900 } })},${qq(improvements)},${qq(project)})`
const helpers = `
create function pg_temp.check_case(result boolean, label text) returns void language plpgsql as $$
begin
  if result is distinct from true then raise exception 'Aserción QA: %', label; end if;
end;
$$;
create function pg_temp.expect_failure(statement text, state text, description text) returns void language plpgsql as $$
declare actual text; message text;
begin
  begin
    execute statement;
  exception when others then
    get stacked diagnostics actual=returned_sqlstate, message=message_text;
  end;
  if actual is distinct from state or strpos(lower(coalesce(message,'')),lower(description))=0 then
    raise exception 'Respuesta QA inesperada, esperaba %/% y recibió %/%',state,description,actual,message;
  end if;
end;
$$;`
const check = (value, label) => `select pg_temp.check_case(${value},'${label}');`
const rejects = (expression, code, description) =>
  `select pg_temp.expect_failure($query$select ${expression}$query$,'${code}','${description}');`
const verify = body => sql(`begin; ${session} ${helpers} ${fixture} ${body} rollback;`)

test('MAT-02 alta individual, matrícula grupal, reintento, duplicado e importación atómica', () => {
  const excel = [
    { fila: 2, identificacion: '0000000821', nombres: 'Nombre QA', apellidos: 'Ejemplo', curso_id: 'CUR-001', paralelo_id: 'qa-b' },
    { fila: 3, identificacion: '0000000822', nombres: 'Nombre QA Dos', apellidos: 'Ejemplo', curso_id: 'CUR-001', paralelo_id: 'qa-b' },
  ]
  const rpc = (rows, apply) => `public.importar_estudiantes_por_periodo('qa-period',${qq(rows)},${apply},'2024-01-03')`
  verify(`
    ${claim()}
    select public.registrar_matricula_individual(null,'qa-period','CUR-001','qa-b',null,'Nombre QA','Ejemplo','0000000821','2024-01-03');
    ${check("(select count(*) from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id where e.identificacion='0000000821' and m.paralelo_id='qa-b')=1", 'alta y grupo')}
    ${rejects("public.registrar_matricula_individual(null,'qa-period','CUR-001','qa-a',null,'Otro QA','Ejemplo','0000-000821','2024-01-03')", 'P0001', 'identificación')}
    ${check("public.matricular_estudiantes_en_grupo('qa-period','CUR-001','qa-b',array['qa-e3','qa-e4','qa-e4'],'2024-01-03')=2", 'matrícula grupal')}
    ${check("public.matricular_estudiantes_en_grupo('qa-period','CUR-001','qa-b',array['qa-e3','qa-e4'],'2024-01-03')=0", 'reintento grupal')}
    ${check(`jsonb_array_length(${rpc([excel[0], { ...excel[0], fila: 3 }], true)}->'errores')=2`, 'duplicado de Excel')}
    select ${rpc(excel, false)};
    ${check("not exists(select 1 from public.estudiantes where identificacion='0000000822')", 'previsualización no escribe')}
    select ${rpc(excel, true)};
    select ${rpc(excel, true)};
    ${check("(select count(*) from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id where e.identificacion in ('0000000821','0000000822') and m.periodo_id='qa-period')=2", 'importación idempotente')}
  `)
})

test('MAT-03 retiro y reactivación, rechazo de eliminación con notas e historial preservado', () => {
  verify(`
    ${claim()}
    ${check(saving(0, 800) + '=1', 'cuaderno guardado')}
    ${check("(public.eliminar_lista_estudiantes('qa-period',null,null)->>'protegidas')::int=1", 'protección detecta calificaciones')}
    ${rejects("public.eliminar_lista_estudiantes('qa-period',public.eliminar_lista_estudiantes('qa-period',null,null)->>'version','ELIMINAR')", 'P0001', 'lista tiene calificaciones')}
    ${check("public.gestionar_vigencia_matricula('qa-m1','qa-period','CUR-001','qa-a','retirar','2024-01-03')", 'retiro')}
    ${check("not public.gestionar_vigencia_matricula('qa-m1','qa-period','CUR-001','qa-a','retirar','2024-01-03')", 'retiro repetido')}
    ${check("public.gestionar_vigencia_matricula('qa-m1','qa-period','CUR-001','qa-a','reactivar','2024-01-04')", 'reactivación')}
    ${check("(select estado from public.matriculas where id_matricula='qa-old')='finalizada'", 'matrícula histórica')}
    ${check("(select notas#>>'{qa-m1,a}' from public.cuadernos_por_insumos where periodo_id='qa-period')='800'", 'nota preservada')}
  `)
})

test('PRO-02 ACA-02: sin entregas, parcial, completo, modificación y revisión obsoleta', () => {
  const project = `public.consultar_proyecto_interdisciplinar(${context})`
  const first = saving(0, 800, 'ASIG-001', { 'qa-m1': 701 })
  const second = saving(0, 900, 'ASIG-002', { 'qa-m1': 900 })
  verify(`
    ${claim(1)}
    ${check(`${project}->'estudiantes'='{}'::jsonb`, 'sin entregas')}
    ${check(`jsonb_array_length(${project}->'asignaturas')=2`, 'dos materias')}
    ${check(first + '=1', 'primera entrega')}
    ${check(`${project}#>'{estudiantes,qa-m1}'='{"nota":701,"entregadas":1}'::jsonb`, 'promedio parcial')}
    ${check(`(select (m->>'pendientes')::int from jsonb_array_elements(${project}->'asignaturas') m where m->>'id'='ASIG-002')=2`, 'faltan dos entregas')}
    ${claim(2)}
    ${check(second + '=1', 'otra materia')}
    ${check(`${project}#>'{estudiantes,qa-m1}'='{"nota":800,"entregadas":2}'::jsonb`, 'promedio truncado completo')}
    ${check(saving(1, 800, 'ASIG-001', { 'qa-m1': 900 }) + '=2', 'co-docente y revisión nueva')}
    ${rejects(first, '40001', 'otra versión')}
    ${check(`${project}#>>'{estudiantes,qa-m1,nota}'='900'`, 'actualización del consolidado')}
  `)
})

test('CAL-23 recuperación y refuerzo: sustituir, retirar y rechazar una revisión parcial inválida', () => {
  const improvements = score => ({ 'qa-m1': { a: score } })
  const invalid = saving(2, 600, 'ASIG-001', { 'qa-retirada': 850 }, improvements(950))
  verify(`
    ${claim(1)}
    ${check(saving(0, 600, 'ASIG-001', {}, improvements(800)) + '=1', 'refuerzo inicial')}
    ${check(saving(1, 600, 'ASIG-001', {}, improvements(900)) + '=2', 'reemplazo')}
    ${rejects(invalid, 'P0001', 'matrícula cambió')}
    ${check("(select revision=2 and mejoras#>>'{qa-m1,a}'='900' and proyecto_individual='{}'::jsonb from public.cuadernos_por_insumos where periodo_id='qa-period')", 'rollback de notas, mejora, proyecto y revisión')}
    ${check(saving(2, 600) + '=3', 'retiro')}
    ${check("(select mejoras='{}'::jsonb from public.cuadernos_por_insumos where periodo_id='qa-period')", 'refuerzo retirado')}
    ${rejects(saving(3, 0), '22023', '1,00')}
    ${rejects(saving(3, 1001), '22023', '1,00')}
  `)
})

test('ASI-03 mensual, fechas futuras, matrícula retirada y persistencia de marcas y observaciones', () => {
  const attendance = (id, action, revision, date, hour, marks) => `public.cambiar_asistencia(${context},
    '00000000-0000-4000-8000-0000000000${id}','${action}',${revision},'${date}',${hour},'Tema QA',${qq(marks)})`
  const bulk = (action, month, dates) => `public.gestionar_mes_asistencia(${context},'${action}','${month}',${dates},3)`
  verify(`
    ${claim()}
    ${check("public.gestionar_vigencia_matricula('qa-m1','qa-period','CUR-001','qa-a','confirmar','2024-01-01')", 'vigencia confirmada')}
    ${check("public.gestionar_vigencia_matricula('qa-m2','qa-period','CUR-001','qa-a','retirar','2024-01-03')", 'retiro previo')}
    ${claim(1)}
    ${check(attendance('81','crear',0,'2024-01-04',1,{'qa-m1':{estado:'FJ',observacion:'Observación QA'}}) + '=1', 'falta justificada')}
    ${check(attendance('82','crear',0,'2024-01-04',2,{'qa-m1':{estado:'FI',observacion:''}}) + '=1', 'falta injustificada en otra sesión')}
    ${check(attendance('82','marcar',1,'2024-01-04',2,{'qa-m1':{estado:'AT',observacion:''}}) + '=2', 'atraso')}
    ${rejects(attendance('82','marcar',1,'2024-01-04',2,{'qa-m1':{estado:'P',observacion:''}}), '40001', 'sesión cambió')}
    ${rejects(attendance('82','marcar',2,'2024-01-04',2,{'qa-m1':{estado:'P',observacion:''},'qa-m2':{estado:'P',observacion:''}}), 'P0001', 'matrícula cambió')}
    ${check("(select estado from public.marcas_asistencia where sesion_id='00000000-0000-4000-8000-000000000082')='AT'", 'reversión atómica de marcas')}
    ${check(bulk('generar','2024-01-01',"array['2024-01-04','2024-01-05','2024-01-05']::date[]") + '=2', 'preparación mensual sin duplicados')}
    ${check(bulk('generar','2024-01-01',"array['2024-01-04','2024-01-05']::date[]") + '=0', 'reintento mensual')}
    ${check(bulk('completar','2024-01-01','null') + '=2', 'completa presentes solo donde faltan')}
    ${check(bulk('completar','2024-01-01','null') + '=0', 'completado idempotente')}
    ${check(attendance('83','crear',0,'2039-12-15',4,{}) + '=1', 'sesión futura dentro del corte')}
    ${check(bulk('completar','2039-12-01','null') + '=0', 'sesión futura sin presente automático')}
    ${check("(select count(*) from public.marcas_asistencia where matricula_id='qa-m2')=0", 'retirada ausente en las marcas')}
    ${check("(select observacion from public.marcas_asistencia where sesion_id='00000000-0000-4000-8000-000000000081')='Observación QA'", 'observación preservada')}
  `)
})

test('PON-01 ponderación válida, valores inválidos y actualización con revisión desfasada', () => {
  verify(`
    ${claim()}
    ${check("public.guardar_ponderacion_sumativa('qa-period',20,15)=20", 'cambio a 20/10')}
    ${rejects("public.guardar_ponderacion_sumativa('qa-period',0,20)", '22023', '30 puntos')}
    ${rejects("public.guardar_ponderacion_sumativa('qa-period',30,20)", '22023', '30 puntos')}
    ${rejects("public.guardar_ponderacion_sumativa('qa-period',14,15)", '40001', 'configuración cambió')}
    ${check("(select porcentaje_proyecto from public.periodos_lectivos where id_periodo='qa-period')=20", 'conserva la ponderación guardada')}
  `)
})

const action = (operation, rev = 0, grades = {}, reason = 'null') =>
  `public.gestionar_cierre_anual(${closure},'${operation}',${rev},${qq(grades)},${reason})`

const annualFixture = `
insert into public.estudiantes(id_estudiante,codigo,nombres,apellidos)
select 'qa-annual-'||n,'QA-ANNUAL-'||n,'Nombre QA','Apellido QA'
from unnest(array[400,401,699,700,701,899,900,1000]) n;
insert into public.matriculas(id_matricula,estudiante_id,periodo_id,curso_id,paralelo_id)
select id_estudiante,id_estudiante,'qa-period','CUR-001','qa-a' from public.estudiantes where id_estudiante like 'qa-annual-%';
update public.matriculas set estado='retirada' where id_matricula in ('qa-m1','qa-m2');
insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,actualizado_por)
select 'qa-period',t,'CUR-001','qa-a','ASIG-001',${qq(regular)},
  jsonb_object_agg('qa-annual-'||n,jsonb_build_object('a',n+offset_t,'p',n+offset_t,'e',n+offset_t)),
  '${actors[0]}'
from (values ('qa-t1',0),('qa-t2',1),('qa-t3',0)) as cortes(t,delta)
cross join unnest(array[400,401,699,700,701,899,900,1000]) n
cross join lateral (select case when n=1000 then 0 else delta end offset_t) x
group by t;
`
const annualRow = (result, enrollment, field) =>
  `(select f->>'${field}' from jsonb_array_elements(${result}->'filas') f where f->>'id'='qa-annual-${enrollment}')`

test('CIE-01 promedio truncado, pendientes, estados NR y numérico, cierre y reapertura con auditoría', () => {
  const readClosure = action('consultar')
  const results = { 'qa-annual-401': 'NR', 'qa-annual-699': 701 }
  verify(`
    ${claim()}
    ${rejects(action('abrir'), 'P0001', 'tres notas trimestrales')}
    reset role;
    ${annualFixture}
    ${claim(1)}
    ${rejects(action('abrir'), '42501', 'solo Rectorado')}
    ${claim()}
    ${check(`(${action('abrir')}->>'revision')::int=1`, 'apertura')}
    ${[400,401,699,700,701,899,900,1000].map(n =>
      check(annualRow(readClosure,n,'promedio') + `='${n}'`, 'promedio y frontera ' + n)).join('\n')}
    ${check(annualRow(readClosure, 401, 'definitiva') + ' is null', 'pendiente de suplir')}
    ${check(annualRow(readClosure, 700, 'definitiva') + "='700'", 'aprobación directa')}
    ${rejects(action('guardar', 1, { 'qa-annual-400': 800 }), 'P0001', 'habilitados')}
    ${rejects(action('guardar', 1, { 'qa-annual-700': 800 }), 'P0001', 'habilitados')}
    ${rejects(action('guardar', 1, { 'qa-annual-699': 1001 }), 'P0001', 'habilitados')}
    ${rejects(action('cerrar', 1), 'P0001', 'pendiente')}
    ${check(`(${action('guardar', 1, results)}->>'revision')::int=2`, 'registro de supletorios')}
    ${check(annualRow(readClosure,401,'supletorio') + "='NR'", 'NR guardado')}
    ${check(annualRow(readClosure,401,'definitiva') + "='401'", 'NR conserva el promedio')}
    ${check(annualRow(readClosure,699,'definitiva') + "='700'", 'supletorio aprobado topa en siete')}
    ${rejects(action('cerrar', 1), '40001', 'cierre cambió')}
    ${check(`(${action('cerrar', 2)}->>'estado')='cerrado'`, 'cierre definitivo')}
    ${rejects(action('reabrir', 3, {}, "'No'"), 'P0001', 'motivo')}
    ${check(`(${action('reabrir', 3, {}, "'Corrección sintética documentada'")}->>'revision')::int=4`, 'reapertura autorizada')}
    reset role;
    ${check("(select motivo from private.historial_cierres_anuales where periodo_id='qa-period' and revision=4)='Corrección sintética documentada'", 'motivo y revisión conservados')}
  `)
})

test('CIE-02 ACA-01: cambios en cuaderno y proyecto preservan la instantánea hasta el recálculo explícito', () => {
  const readClosure = action('consultar')
  verify(`
    ${annualFixture}
    ${claim()}
    ${check(`(${action('abrir')}->>'revision')::int=1`, 'instantánea inicial')}
    reset role;
    update public.cuadernos_por_insumos
    set notas=jsonb_set(notas,'{qa-annual-700,a}','800'), proyecto_individual='{"qa-annual-700":900}'
    where periodo_id='qa-period' and trimestre_id='qa-t1';
    ${claim()}
    ${check(annualRow(readClosure,700,'t1') + "='700'", 'cierre conserva trimestre anterior')}
    ${check("(select notas#>>'{qa-annual-700,a}' from public.cuadernos_por_insumos where periodo_id='qa-period' and trimestre_id='qa-t1')='800'", 'cuaderno ya cambió')}
    ${check(`(public.consultar_proyecto_interdisciplinar(${context})#>>'{estudiantes,qa-annual-700,nota}')='900'`, 'proyecto ya cambió')}
    ${check(`(${action('recalcular',1)}->>'revision')::int=2`, 'recalcular explícitamente')}
    ${check(annualRow(readClosure,700,'t1') + "='800'", 'trimestre recalculado')}
    ${check(annualRow(readClosure,700,'promedio') + "='733'", 'anual recalculado')}
  `)
})

test('CUAL-10 persistencia de destrezas, escalas y observaciones en Inicial y Preparatoria', () => {
  const cases = [['CUR-INI1','23-vinculo'], ['CUR-INI2','34-identidad'], ['CUR-PREP','prep-identidad']]
  for (const [course, area] of cases) {
    const save = (revision, ratings) => `public.guardar_cuaderno_desarrollo('qa-period','qa-t1','${course}','qa-b','ASIG-CIA',${revision},'[]',${qq({'qa-dev': ratings})})`
    verify(`
      insert into public.cursos(id_curso,nombre,nivel) values ('${course}','Desarrollo QA ${course}','Inicial') on conflict do nothing;
      insert into public.matriculas(id_matricula,estudiante_id,periodo_id,curso_id,paralelo_id)
      values ('qa-dev','qa-e3','qa-period','${course}','qa-b');
      insert into public.asignaciones_docente(docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
      values ('qa-doc1','ASIG-CIA','${course}','qa-b','qa-period');
      ${claim(1)}
      ${check(save(0, { [area+':d1']: 'EP', [area+':d2']: 'NE', [area+':observacion']: 'Observación QA' }) + '=1', 'destreza guardada ' + course)}
      ${rejects(save(1, { [area+':d1']: 'X' }), 'P0001', 'valoración válida')}
      ${rejects(save(1, { [area+':observacion']: 'Q'.repeat(801) }), 'P0001', '800 caracteres')}
      ${check(`(select revision=1 and notas->'qa-dev'->>'${area}:d1'='EP'
        and notas->'qa-dev'->>'${area}:d2'='NE' and notas->'qa-dev'->>'${area}:observacion'='Observación QA'
        from public.cuadernos_por_insumos where periodo_id='qa-period')`, 'observación y datos parciales conservados')}
    `)
  }
})

test('MAT-04 ACA-03 fechas efectivas, retiro, reincorporación y traslado conservan origen', () => {
  const enrollment = "(select id_matricula from public.matriculas where estudiante_id='qa-e3' and periodo_id='qa-period')"
  const change = (id, action, date, dest = '') =>
    `public.gestionar_vigencia_matricula(${id},'qa-period','CUR-001','qa-a','${action}','${date}'${dest})`
  const dest = ",'CUR-004','qa-b'"
  const dateA = '00000000-0000-4000-8000-000000000084'
  const dateB = '00000000-0000-4000-8000-000000000085'
  const dateC = '00000000-0000-4000-8000-000000000086'
  const dateD = '00000000-0000-4000-8000-000000000087'
  const mk = (id, date, marks = "'{}'::jsonb", group = context, hour = 1) =>
    `public.cambiar_asistencia(${group},'${id}','crear',0,'${date}',${hour},'',${marks})`
  const state = (id, session) => `(select estado from public.marcas_asistencia where matricula_id=${id} and sesion_id='${session}')`
  const otherGroup = "'qa-period','qa-t1','CUR-004','qa-b','ASIG-001'"
  verify(`
    insert into public.asignaciones_docente(docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
    values ('qa-doc2','ASIG-001','CUR-004','qa-b','qa-period');
    ${claim()}
    ${check(change("'qa-m1'",'confirmar','2024-01-01'), 'inicio confirmado')}
    ${rejects(change("'qa-m1'",'confirmar','2024-01-02'), '22023', 'vigencia registrada')}
    ${check(saving(0, 815) + '=1', 'nota registrada en origen')}
    ${check(mk(dateA,'2024-01-05',qq({'qa-m1':{estado:'FI',observacion:''}})) + '=1', 'marca de origen')}
    ${check("public.matricular_estudiantes_en_grupo('qa-period','CUR-001','qa-a',array['qa-e3'],'2024-01-08')=1", 'incorporación fechada')}
    ${check(mk(dateB,'2024-01-08') + '=1', 'sesión de incorporación')}
    ${check("public.gestionar_mes_asistencia('qa-period','qa-t1','CUR-001','qa-a','ASIG-001','completar','2024-01-01',null,null)=1", 'completado solo en fechas elegibles')}
    ${check(state(enrollment,dateA) + ' is null', 'alta posterior no cuenta en sesión anterior')}
    ${check(state(enrollment,dateB) + "='P'", 'alta inclusiva')}
    ${check(state("'qa-m2'",dateA) + ' is null', 'legado sin fecha no genera marcas')}
    ${check(state("'qa-m1'",dateA) + "='FI'", 'marca explícita preservada')}

    ${check(change(enrollment,'retirar','2024-01-09'), 'retiro exclusivo')}
    ${check(change(enrollment,'reactivar','2024-01-11'), 'reincorporación inclusiva')}
    ${rejects(mk(dateC,'2024-01-09',`jsonb_build_object(${enrollment},'{"estado":"FI","observacion":""}'::jsonb)`),
      '22023', 'fuera de la vigencia')}
    ${check(mk(dateC,'2024-01-09') + '=1', 'sesión conservada sin marca de retirada')}
    ${check(change("'qa-m1'",'trasladar','2024-01-09',dest), 'traslado fechado')}
    ${check(mk(dateD,'2024-01-09',qq({'qa-m1':{estado:'P',observacion:''}}),otherGroup) + '=1', 'destino inclusivo')}
    ${check(state("'qa-m1'",dateC) + ' is null', 'fecha de traslado excluida del origen')}
    ${check("(select notas#>>'{qa-m1,a}' from public.cuadernos_por_insumos where periodo_id='qa-period' and curso_id='CUR-001' and paralelo_id='qa-a')='815'", 'nota de origen sin cambios')}
    ${check("(select curso_id='CUR-007' and estado='finalizada' from public.matriculas where id_matricula='qa-old')", 'otro período preservado')}
    ${claim(1)}
    ${check("exists(select 1 from public.listar_nomina_asistencia('qa-period','CUR-001','qa-a','ASIG-001') r where r.id='qa-m1' and not r.editable and r.vigencias->0->>'hasta'='2024-01-09')", 'docente de origen conserva lectura histórica')}
    ${rejects("public.listar_nomina_asistencia('qa-period','CUR-004','qa-b','ASIG-001')", '42501', 'No tienes acceso')}
  `)
})

test('NIV-02 el cierre admite materias regulares de Media, Superior y BGU', () => {
  const closureAt = (course, subject) => `public.gestionar_cierre_anual('qa-period','${course}','qa-a','${subject}','consultar',0,'{}',null)`
  verify(`
    ${claim()}
    ${['CUR-001','CUR-004','CUR-007'].map(course =>
      check(`(${closureAt(course,'ASIG-001')}->>'estado')='borrador'`, 'cierre regular ' + course)).join(' ')}
    ${['ASIG-00A','ASIG-00B','ASIG-00C','ASIG-000','ASIG-CYT'].map(subject =>
      rejects(closureAt('CUR-004',subject),'P0001','no tiene registro de supletorio')).join(' ')}
  `)
})

test('CON-01 cambios simultáneos: se rechaza la segunda revisión del mismo cuaderno y avanzan cuadernos distintos', async () => {
  // Esta prueba confirma datos sintéticos en el runner. El stack desechable se elimina al terminar.
  sql(`begin; ${fixture} commit;`)
  const request = (actor, command) => sqlAsync(`\\set VERBOSITY verbose
    begin; set local lock_timeout='15s'; ${session} ${claim(actor)} select ${command}; commit;`)
  const same = await Promise.all([request(1, saving(0, 800)), request(2, saving(0, 900))])
  assert.equal(same.filter(s => s.code === 0 && s.stdout === '1').length, 1, JSON.stringify(same))
  assert.match(same.find(s => s.code !== 0)?.stderr ?? '', /40001.*otra versión/)
  const stored = sql("select revision||':'||(notas#>>'{qa-m1,a}') from public.cuadernos_por_insumos where periodo_id='qa-period'")
  assert.equal(stored, same[0].code === 0 ? '1:800' : '1:900')
  const distinct = await Promise.all([request(1, saving(1, 740)), request(2, saving(0, 875, 'ASIG-002', {}, {}, 'qa-m2'))])
  assert.deepEqual(distinct.map(s => [s.code, s.stdout]), [[0, '2'], [0, '1']], JSON.stringify(distinct))
  assert.equal(sql("select string_agg(revision||':'||coalesce(notas#>>'{qa-m1,a}',notas#>>'{qa-m2,a}'),',' order by asignatura_id) from public.cuadernos_por_insumos where periodo_id='qa-period'"), '2:740,1:875')
})

test('CON-02 dos aperturas simultáneas conservan una sola revisión y un asiento de historial', async () => {
  // Continúa con las matrículas y el primer cuaderno confirmados por CON-01.
  sql(`
    update public.cuadernos_por_insumos
    set notas=notas || '{"qa-m2":{"a":800,"p":800,"e":800}}'::jsonb
    where periodo_id='qa-period' and trimestre_id='qa-t1' and asignatura_id='ASIG-001';
    insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,actualizado_por)
    select 'qa-period',t,'CUR-001','qa-a','ASIG-001',${qq(regular)},
      '{"qa-m1":{"a":800,"p":800,"e":800},"qa-m2":{"a":800,"p":800,"e":800}}','${actors[0]}'
    from unnest(array['qa-t2','qa-t3']) t;
  `)
  const open = `\\set VERBOSITY verbose
    begin; set local lock_timeout='15s'; ${session} ${claim()} select ${action('abrir')}->>'revision'; commit;`
  const outcomes = await Promise.all([sqlAsync(open), sqlAsync(open)])
  assert.equal(outcomes.filter(o => o.code === 0 && o.stdout === '1').length, 1, JSON.stringify(outcomes))
  assert.match(outcomes.find(o => o.code !== 0)?.stderr ?? '', /40001.*cierre cambió/)
  assert.equal(sql("select count(*) from private.historial_cierres_anuales where periodo_id='qa-period' and accion='abrir'"), '1')
})
