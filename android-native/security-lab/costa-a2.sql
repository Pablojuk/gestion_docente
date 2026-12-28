-- Ejecutar únicamente en el Supabase desechable con los fixtures de Costa.
begin;

insert into private.android_oauth_client (client_id) values (:'client_id');
insert into auth.sessions (id, user_id, oauth_client_id)
select id,id,:'client_id'::uuid from auth.users
where id in ('00000000-0000-4000-8000-000000002701','00000000-0000-4000-8000-000000002702');
insert into auth.sessions (id, user_id)
values ('00000000-0000-4000-8000-000000002703','00000000-0000-4000-8000-000000002701');
insert into private.user_roles (user_id, role)
values ('00000000-0000-4000-8000-000000002701','admin_institucional');
insert into public.tutores_curso (periodo_id, curso_id, paralelo_id, docente_id)
values ('costa-qa','CUR-001','costa-qa-a','costa-qa-doc');

-- El hook reduce el alcance de la cuenta con doble rol al de la sesión docente.
select public.android_access_token_hook(jsonb_build_object(
  'user_id','00000000-0000-4000-8000-000000002701',
  'claims',jsonb_build_object('role','authenticated','client_id',:'client_id',
    'session_id','00000000-0000-4000-8000-000000002701')
)) #>> '{claims,role}' as role
\gset
select :'role' = 'android_docente' as hook_ok
\gset
\if :hook_ok
\else
  \echo 'El hook no emitió el alcance docente para Android.'
  select 1/0;
\endif

-- Registra aportes de ambos parciales desde una sesión web separada de OAuth Android.
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-000000002703","role":"authenticated"}',true);
select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
  0,'[{"id":"a","titulo":"Tarea QA","tipo":"aporte","parcial":1},
      {"id":"b","titulo":"Taller QA","tipo":"aporte","parcial":1},
      {"id":"c","titulo":"Trabajo QA","tipo":"aporte","parcial":2},
      {"id":"e1","titulo":"Evaluación","tipo":"evaluacion"},
      {"id":"e2","titulo":"Otra evaluación","tipo":"evaluacion"}]',
  '{"costa-qa-m1":{"a":800,"c":900}}','{}','{}');

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);

do $$
declare
  historico public.cuadernos_por_insumos;
begin
  if (select array_agg(role::text order by role) from public.roles_de_sesion()) is distinct from array['docente'] then
    raise exception 'El JWT Android debe conservar solo el rol docente';
  end if;
  if (select count(*) from public.periodos_lectivos where
      (id_periodo,modelo_evaluacion) in (('costa-qa','costa_2027'),('costa-qa-anterior','vigente'))) <> 2 then
    raise exception 'Android debe poder leer el modelo de ambos períodos';
  end if;
  if not exists (select from public.cuadernos_por_insumos
    where periodo_id='costa-qa' and asignatura_id='ASIG-001' and revision=1
      and parciales_formativos='{"a":1,"b":1,"c":2}' and notas #>> '{costa-qa-m1,c}'='900') then
    raise exception 'Android debe poder leer los datos confirmados del cuaderno Costa propio';
  end if;

  select * into strict historico from public.cuadernos_por_insumos
  where periodo_id='costa-qa-anterior' and asignatura_id='ASIG-001';
  if public.guardar_cuaderno_con_proyecto(historico.periodo_id,historico.trimestre_id,historico.curso_id,
      historico.paralelo_id,historico.asignatura_id,historico.revision,historico.insumos,
      jsonb_set(historico.notas,'{costa-qa-ant-m1,actividad-1}','810'),historico.mejoras,historico.proyecto_individual) <> historico.revision + 1 then
    raise exception 'El contrato anterior debe seguir disponible para el período histórico';
  end if;
  begin
    perform public.guardar_cuaderno_por_insumos('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',1,'[]','{}');
    raise exception 'Se esperaba el bloqueo del RPC anterior para Costa';
  exception when sqlstate '55000' then
    null;
  end;
  if has_function_privilege('public.guardar_cuaderno_costa_2027(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb)', 'execute')
    or has_function_privilege('public.guardar_cuaderno_socioemocional_costa(text,text,text,text,integer,jsonb,jsonb)', 'execute') then
    raise exception 'En A2 la sesión Android conserva el alcance de consulta Costa';
  end if;
  raise notice 'Tutor con doble rol: catálogo, lectura propia y escritura histórica verificados';
end $$;

select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002702','session_id','00000000-0000-4000-8000-000000002702',
  'role','android_docente','client_id',:'client_id')::text,true);

do $$
begin
  if not exists (select from public.asignaciones_docente where id_asignacion='costa-qa-media-otro') or
     exists (select from public.asignaciones_docente where id_asignacion='costa-qa-media') or
     exists (select from public.cuadernos_por_insumos where periodo_id='costa-qa' and asignatura_id='ASIG-001') then
    raise exception 'El docente de asignatura no debe acceder a un cuaderno ajeno';
  end if;
  raise notice 'Docente de asignatura: RLS conserva el aislamiento entre cuadernos';
end $$;

rollback;
