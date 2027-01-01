-- Fixtures sintéticos. Ejecutar solo en el Supabase desechable de CI.
begin;
insert into private.android_oauth_client(client_id) values (:'client_id');
insert into auth.sessions(id,user_id,oauth_client_id)
select id,id,:'client_id'::uuid from auth.users
where id in ('00000000-0000-4000-8000-000000002701','00000000-0000-4000-8000-000000002702');
insert into auth.sessions(id,user_id) values
  ('00000000-0000-4000-8000-000000002711','00000000-0000-4000-8000-000000002701'),
  ('00000000-0000-4000-8000-000000002712','00000000-0000-4000-8000-000000002702');
insert into public.tutores_curso(periodo_id,curso_id,paralelo_id,docente_id)
values ('costa-qa','CUR-007','costa-qa-a','costa-qa-doc');
insert into public.trimestres(id_trimestre,periodo_id,numero,nombre,fecha_inicio,fecha_fin)
values ('costa-qa-t3','costa-qa',3,'Trimestre 3','2028-01-01','2028-02-29');
insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
values ('costa-qa-inicial','costa-qa-doc','ASIG-CIA','CUR-INI1','costa-qa-a','costa-qa'),
       ('costa-qa-prep','costa-qa-doc','ASIG-CIA','CUR-PREP','costa-qa-a','costa-qa');
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres) values
       ('costa-qa-e6','COSTA-QA-06','Demo','Inicial'),('costa-qa-e7','COSTA-QA-07','Demo','Preparatoria');
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
values ('costa-qa-m6','costa-qa-e6','CUR-INI1','costa-qa-a','costa-qa','activa'),
       ('costa-qa-m7','costa-qa-e7','CUR-PREP','costa-qa-a','costa-qa','activa');

create function pg_temp.actividades() returns jsonb language sql as $$
select '[{"id":"a1","titulo":"Tarea web","tipo":"aporte","parcial":1},
         {"id":"a2","titulo":"Taller Android","tipo":"aporte","parcial":2},
         {"id":"pro","titulo":"Proyecto","tipo":"proyecto"},
         {"id":"eva","titulo":"Evaluación","tipo":"evaluacion"}]'::jsonb
$$;
create function pg_temp.habilidades() returns jsonb language sql as $$
select jsonb_agg(jsonb_build_object('id',id,'titulo',id,'tipo','aporte') order by n)
from unnest(array['autoconocimiento','pensamiento_critico','toma_decisiones','manejo_problemas',
 'manejo_conflictos','trabajo_equipo','empatia','relaciones_interpersonales','manejo_estres_tension']) with ordinality a(id,n)
$$;
create function pg_temp.exige(condicion boolean, mensaje text) returns void language plpgsql as $$
begin
  if condicion is distinct from true then raise exception '%', mensaje; end if;
end
$$;
create function pg_temp.error_esperado(codigo text, sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Se esperaba SQLSTATE %',codigo;
exception when others then
  if sqlstate <> codigo then raise; end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-000000002711","role":"authenticated"}',true);
select pg_temp.exige(public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-007','costa-qa-a','ASIG-CYT',
  0,pg_temp.actividades(),'{"costa-qa-m5":{"a1":600}}','{}','{}')=1,'La web inicia el cuaderno');

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige((select count(*) from public.tutores_curso where periodo_id='costa-qa')=1,'Consulta propia de tutoría');
select pg_temp.exige((select count(*) from public.nomina_civica_costa('costa-qa','CUR-007','costa-qa-a'))=1,
  'Nómina de Cívica autorizada por tutoría sin asignación');
select pg_temp.exige(exists(select 1 from public.cuadernos_por_insumos where periodo_id='costa-qa'
  and trimestre_id='costa-qa-t1' and asignatura_id='ASIG-CYT' and revision=1 and notas #>> '{costa-qa-m5,a1}'='600'),
  'Android lee la revisión de la web');

do $$
declare
  t text;
  v_revision integer := 1;
begin
  foreach t in array array['costa-qa-t1','costa-qa-t2','costa-qa-t3'] loop
    perform pg_temp.exige(public.guardar_cuaderno_costa_2027('costa-qa',t,'CUR-007','costa-qa-a','ASIG-CYT',
      v_revision,jsonb_set(pg_temp.actividades(),'{1,titulo}','"Taller Android editado"'),
      '{"costa-qa-m5":{"a1":600,"a2":925,"pro":800,"eva":840}}',
      case when t='costa-qa-t1' then '{"costa-qa-m5":{"a1":925,"eva":1000}}'::jsonb
        else '{"costa-qa-m5":{"a1":925}}'::jsonb end,'{}')
      = v_revision + 1,'Calificaciones Android de dos parciales, proyectos, evaluación y mejoras en '||t);
    perform pg_temp.exige(public.guardar_cuaderno_socioemocional_costa('costa-qa',t,'CUR-007','costa-qa-a',
      0,pg_temp.habilidades(),'{"1":{"costa-qa-m5":{"trabajo_equipo":400,"empatia":400,"relaciones_interpersonales":400,
        "manejo_estres_tension":400}},"2":{"costa-qa-m5":{"trabajo_equipo":400,"empatia":300,"relaciones_interpersonales":300,
        "manejo_estres_tension":200}}}')=1,'Registro socioemocional Android en ambos parciales de '||t);
    v_revision := 0;
  end loop;
  perform pg_temp.error_esperado('P0001', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t2','CUR-007','costa-qa-a','ASIG-CYT',
    1,pg_temp.actividades(),'{"costa-qa-m5":{"a1":600,"a2":925,"pro":800,"eva":840}}',
    '{"costa-qa-m5":{"a1":925,"eva":1000}}','{}') $q$);
end
$$;

select pg_temp.error_esperado('PT409', $q$
select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-007','costa-qa-a','ASIG-CYT',
  1,pg_temp.actividades(),'{"costa-qa-m5":{"a1":700}}','{}','{}') $q$);
select pg_temp.error_esperado('22023', $q$
select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-007','costa-qa-a','ASIG-CYT',
  2,pg_temp.actividades()-1,'{"costa-qa-m5":{"a1":600,"pro":800,"eva":840}}','{"costa-qa-m5":{"a1":925,"eva":1000}}','{}') $q$);

-- Aporte sin notas: crear y quitar en dos revisiones; escala de Elemental en centésimas.
select pg_temp.exige(public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-000','costa-qa-a','ASIG-001',
  0,pg_temp.actividades()-3-2,'{"costa-qa-m4":{"a1":850}}','{}','{}')=1,'Cuaderno Elemental');
select pg_temp.exige(public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-000','costa-qa-a','ASIG-001',
  1,pg_temp.actividades()-3-2-1,'{"costa-qa-m4":{"a1":850}}','{}','{}')=2,'Eliminar actividad sin nota');

-- Las destrezas de Inicial y Preparatoria tienen contrato trimestral propio.
select pg_temp.exige(public.guardar_cuaderno_desarrollo('costa-qa','costa-qa-t2','CUR-INI1','costa-qa-a','ASIG-CIA',
  0,'[]','{"costa-qa-m6":{"23-vinculo:d1":"EP","23-vinculo:observacion":"Prueba Inicial"}}')=1,
  'Contrato Android de Inicial');
select pg_temp.exige(public.guardar_cuaderno_desarrollo('costa-qa','costa-qa-t3','CUR-PREP','costa-qa-a','ASIG-CIA',
  0,'[{"id":"local-00000000-0000-4000-8000-000000000003","titulo":"Destreza QA","grupo":"prep-identidad"}]',
  '{"costa-qa-m7":{"prep-identidad:d1":"A","prep-identidad:local-00000000-0000-4000-8000-000000000003":"NE"}}')=1,
  'Contrato Android de Preparatoria con destreza personalizada');

-- Proyecto individual y contrato de curso oficial.
select pg_temp.exige(public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
  0,pg_temp.actividades()-2,'{"costa-qa-m1":{"a1":725,"a2":865,"eva":920}}','{}','{"costa-qa-m1":730}')=1,
  'Registro del proyecto individual');
select pg_temp.exige(public.consultar_proyecto_interdisciplinar('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001')
  #>>'{estudiantes,costa-qa-m1,nota}'='730','Android lee la nota consolidada oficial de proyecto');

do $$
declare h public.cuadernos_por_insumos;
begin
  select * into strict h from public.cuadernos_por_insumos where periodo_id='costa-qa-anterior' and asignatura_id='ASIG-001';
  perform pg_temp.exige(public.guardar_cuaderno_con_proyecto(h.periodo_id,h.trimestre_id,h.curso_id,h.paralelo_id,h.asignatura_id,
    h.revision,h.insumos,h.notas,h.mejoras,h.proyecto_individual)=h.revision+1,'Guardado histórico con el contrato anterior');
end $$;
select pg_temp.error_esperado('55000', $q$
select public.guardar_cuaderno_por_insumos('costa-qa','costa-qa-t1','CUR-007','costa-qa-a','ASIG-CYT',2,'[]','{}') $q$);

select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002702','session_id','00000000-0000-4000-8000-000000002702',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige((select count(*) from public.tutores_curso where periodo_id='costa-qa')=0,'Docente sin tutoría');
select pg_temp.error_esperado('42501', $q$
select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-007','costa-qa-a',1,pg_temp.habilidades(),'{}') $q$);
select pg_temp.error_esperado('42501', $q$
select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-007','costa-qa-a','ASIG-CYT',2,pg_temp.actividades(),'{}','{}','{}') $q$);
select pg_temp.exige(public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',
  0,pg_temp.actividades()-2,'{"costa-qa-m2":{"a1":750,"a2":805,"eva":870}}','{}','{}')=1,'Docente de asignatura escribe su cuaderno');

reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-000000002711","role":"authenticated"}',true);
select pg_temp.exige((select count(*) from public.cuadernos_por_insumos where periodo_id='costa-qa'
  and curso_id='CUR-007' and asignatura_id='ASIG-CYT' and revision in (1,2)
  and notas #>> '{costa-qa-m5,a2}'='925' and mejoras #>> '{costa-qa-m5,a1}'='925'
  and (trimestre_id<>'costa-qa-t1' or mejoras #>> '{costa-qa-m5,eva}'='1000')
  and insumos->1->>'titulo'='Taller Android editado' and parciales_formativos='{"a1":1,"a2":2}')=3,
  'La web lee las tres revisiones Android sin duplicados');
select pg_temp.exige((select count(*) from public.cuadernos_por_insumos where periodo_id='costa-qa'
  and curso_id='CUR-007' and asignatura_id='ASIG-00A' and observaciones_parciales #>>'{2,costa-qa-m5,empatia}'='300')=3,
  'Cívica y Comportamiento de la web leen los registros por parcial de Android');
select pg_temp.exige(exists(select 1 from public.cuadernos_por_insumos where periodo_id='costa-qa'
  and curso_id='CUR-PREP' and asignatura_id='ASIG-CIA' and notas #>>'{costa-qa-m7,prep-identidad:d1}'='A'),
  'La web lee la valoración de desarrollo creada desde Android');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-000000002712","role":"authenticated"}',true);
select pg_temp.exige(exists(select 1 from public.cuadernos_por_insumos where periodo_id='costa-qa'
  and asignatura_id='ASIG-002' and notas #>>'{costa-qa-m2,a2}'='805'),
  'La web de docente sin tutoría lee su cuaderno creado desde Android');
rollback;
