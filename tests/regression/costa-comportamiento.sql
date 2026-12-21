-- Ejecutar después de costa-fixture.sql en una base de pruebas aislada.
begin;

insert into auth.sessions (id, user_id)
select id, id from auth.users where id::text like '00000000-0000-4000-8000-00000000270%'
on conflict do nothing;

insert into public.asignaciones_docente
  (id_asignacion, docente_id, asignatura_id, curso_id, paralelo_id, periodo_id)
select 'qa-civica-' || c.id_curso, 'costa-qa-doc', 'ASIG-00A', c.id_curso, 'costa-qa-a', 'costa-qa'
from public.cursos c where c.id_curso in ('CUR-000','CUR-00A','CUR-00B','CUR-002','CUR-003','CUR-004',
  'CUR-005','CUR-006','CUR-007','CUR-008','CUR-009')
on conflict do nothing;
insert into public.asignaciones_docente
  (id_asignacion, docente_id, asignatura_id, curso_id, paralelo_id, periodo_id)
values ('qa-civica-anterior','costa-qa-doc','ASIG-00A','CUR-001','costa-qa-a','costa-qa-anterior')
on conflict do nothing;

insert into public.tutores_curso (periodo_id,curso_id,paralelo_id,docente_id)
values ('costa-qa','CUR-007','costa-qa-a','costa-qa-otro')
on conflict do nothing;

create function pg_temp.habilidades() returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('id', id, 'titulo', id, 'tipo', 'aporte') order by orden)
  from unnest(array['autoconocimiento','pensamiento_critico','toma_decisiones','manejo_problemas','manejo_conflictos',
    'trabajo_equipo','empatia','relaciones_interpersonales','manejo_estres_tension']) with ordinality h(id, orden)
$$;

create function pg_temp.exige_error(codigo text, sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Se esperaba SQLSTATE %', codigo;
exception when others then
  if sqlstate <> codigo then raise; end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-000000002701"}',true);

do $$
declare
  v_curso text;
  v_observaciones jsonb := '{"1":{"costa-qa-m1":{"autoconocimiento":300,"trabajo_equipo":100}},
    "2":{"costa-qa-m1":{"trabajo_equipo":400,"manejo_estres_tension":200}}}';
  v_revision integer;
  v_actual public.cuadernos_por_insumos%rowtype;
begin
  foreach v_curso in array array['CUR-000','CUR-00A','CUR-00B','CUR-001','CUR-002','CUR-003',
    'CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009'] loop
    v_revision := public.guardar_cuaderno_socioemocional_costa(
      'costa-qa','costa-qa-t1',v_curso,'costa-qa-a',0,pg_temp.habilidades(),'{}');
    if v_revision <> 1 then raise exception 'No se pudo seleccionar habilidades en %', v_curso; end if;
  end loop;

  v_revision := public.guardar_cuaderno_socioemocional_costa(
    'costa-qa','costa-qa-t1','CUR-001','costa-qa-a',1,pg_temp.habilidades(),v_observaciones);
  select * into strict v_actual from public.cuadernos_por_insumos
  where periodo_id = 'costa-qa' and trimestre_id = 'costa-qa-t1' and curso_id = 'CUR-001'
    and paralelo_id = 'costa-qa-a' and asignatura_id = 'ASIG-00A';
  if v_revision <> 2 or v_actual.observaciones_parciales <> v_observaciones
    or v_actual.notas <> '{}'::jsonb or jsonb_array_length(v_actual.insumos) <> 9
  then raise exception 'La selección o las observaciones por parcial no se conservaron'; end if;
  raise notice 'Selección de nueve habilidades en 12 cursos y parciales independientes verificados';
end
$$;

select pg_temp.exige_error('PT409', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',1,
    pg_temp.habilidades(),'{}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',2,
    jsonb_set(pg_temp.habilidades(),'{8,id}','"manejo_emociones_sentimientos"'),'{}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',2,
    pg_temp.habilidades(),'{"2":{"costa-qa-m1":{"empatia":250}}}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',2,
    pg_temp.habilidades(),'{"1":{"costa-qa-m1":{"pensamiento_etico":200}}}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',2,
    pg_temp.habilidades(),'{"1":{"costa-qa-m3":{"trabajo_equipo":200}}}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-anterior-t1','CUR-001','costa-qa-a',2,
    pg_temp.habilidades(),'{}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa-anterior','costa-qa-anterior-t1','CUR-001','costa-qa-a',0,
    pg_temp.habilidades(),'{}') $q$);
select pg_temp.exige_error('55000', $q$
  select public.guardar_cuaderno_por_insumos('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-00A',
    2,pg_temp.habilidades(),'{"costa-qa-m1":{"trabajo_equipo":400}}') $q$);

do $$
begin
  if not exists (select 1 from public.cuadernos_por_insumos
    where periodo_id = 'costa-qa' and curso_id = 'CUR-001' and asignatura_id = 'ASIG-00A' and revision = 2)
  then raise exception 'Una operación rechazada modificó la revisión'; end if;
  if public.guardar_cuaderno_por_insumos('costa-qa-anterior','costa-qa-anterior-t1','CUR-001','costa-qa-a',
    'ASIG-00A',0,pg_temp.habilidades(),'{"costa-qa-ant-m1":{"trabajo_equipo":300}}') <> 1
  then raise exception 'El guardado histórico cambió'; end if;
  raise notice 'Conflictos, validación de rúbrica y aislamiento histórico verificados';
end
$$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-000000002702"}',true);
select pg_temp.exige_error('42501', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',
    2,pg_temp.habilidades(),'{}') $q$);
do $$
begin
  if exists (select 1 from public.cuadernos_por_insumos where asignatura_id = 'ASIG-00A' and curso_id <> 'CUR-007')
  then raise exception 'RLS mostró el cuaderno de otro grupo'; end if;
  if not exists (select 1 from public.listar_plantillas_calificaciones('costa-qa')
    where curso_id = 'CUR-007' and asignatura_id = 'ASIG-00A')
    or not exists (select 1 from public.nomina_civica_costa('costa-qa','CUR-007','costa-qa-a')
      where id_estudiante = 'costa-qa-e5')
  then raise exception 'El tutor no puede abrir Cívica sin asignación docente en el grupo'; end if;
  if public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-007','costa-qa-a',1,
    pg_temp.habilidades(),'{"2":{"costa-qa-m5":{"empatia":300}}}') <> 2
  then raise exception 'El tutor no pudo guardar el parcial'; end if;
  raise notice 'Tutoría autorizada solo para el grupo asignado, sin requerir distributivo de Cívica';
end
$$;

select pg_temp.exige_error('42501', $q$
  select * from public.nomina_civica_costa('costa-qa','CUR-000','costa-qa-a') $q$);

set local role anon;
select pg_temp.exige_error('42501', $q$
  select public.guardar_cuaderno_socioemocional_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a',
    2,pg_temp.habilidades(),'{}') $q$);
rollback;
