-- Ejecutar en PostgreSQL aislado después de costa-fixture.sql.
begin;
insert into auth.sessions (id,user_id)
select id,id from auth.users where id::text like '00000000-0000-4000-8000-00000000270%'
on conflict do nothing;

insert into public.tutores_curso (periodo_id,curso_id,paralelo_id,docente_id)
values ('costa-qa','CUR-001','costa-qa-a','costa-qa-doc') on conflict do nothing;

create function pg_temp.debe_rechazar(p_codigo text, p_sql text) returns void language plpgsql as $$
begin
  execute p_sql;
  raise exception 'Falta rechazar con %', p_codigo;
exception when others then
  if sqlstate <> p_codigo then raise; end if;
end
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-000000002701"}',true);

do $$
declare
  v_insumos jsonb :=
    '[{"id":"tarea","titulo":"Tarea","tipo":"aporte","parcial":1},
      {"id":"leccion","titulo":"Lección","tipo":"aporte","parcial":2},
      {"id":"examen","titulo":"Examen","tipo":"evaluacion"}]';
  v_revision integer;
  v_primero jsonb;
  v_segundo jsonb;
begin
  select coalesce((select c.revision from public.cuadernos_por_insumos c
    where (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
      = ('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','ASIG-001')),0) into v_revision;
  perform public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','ASIG-001',
    v_revision,v_insumos,'{"costa-qa-m1":{"tarea":600,"leccion":925,"examen":1000}}',
    '{"costa-qa-m1":{"tarea":800}}','{}');

  v_primero := public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',1::smallint);
  v_segundo := public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',2::smallint);
  if not exists (
    select 1 from jsonb_array_elements(v_primero->'materias') m where m->>'id' = 'ASIG-001'
      and m->'notas' = '{"tarea":600}' and m->'mejoras' = '{"tarea":800}' and jsonb_array_length(m->'insumos') = 1
  ) or not exists (
    select 1 from jsonb_array_elements(v_segundo->'materias') m where m->>'id' = 'ASIG-001'
      and m->'notas' = '{"leccion":925}' and m->'mejoras' = '{}' and jsonb_array_length(m->'insumos') = 1
  ) then raise exception 'El informe mezcló parciales, mejoras o evaluaciones sumativas'; end if;

  if public.guardar_recomendaciones_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',
    1::smallint,0,'Observación sintética','Revisar el trabajo formativo') <> 1 then
    raise exception 'El tutor no pudo registrar el texto';
  end if;
  if public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',1::smallint)
      #>> '{texto,recomendaciones}' is distinct from 'Revisar el trabajo formativo'
    or public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',2::smallint)
      #>> '{texto,revision}' is distinct from '0'
  then raise exception 'El texto del tutor salió de su parcial'; end if;
end
$$;

select pg_temp.debe_rechazar('PT409', $q$
  select public.guardar_recomendaciones_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',
    1::smallint,0,'Revisión anterior','') $q$);
select pg_temp.debe_rechazar('22023', $q$
  select public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m3',1::smallint) $q$);

select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-000000002702"}',true);
select pg_temp.debe_rechazar('42501', $q$
  select public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',1::smallint) $q$);
select pg_temp.debe_rechazar('42501', $q$
  select public.guardar_recomendaciones_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',1::smallint,1,'','') $q$);
set local role anon;
select pg_temp.debe_rechazar('42501', $q$
  select public.consultar_informe_parcial_costa('costa-qa','costa-qa-t2','CUR-001','costa-qa-a','costa-qa-m1',1::smallint) $q$);
rollback;
