-- Solo Supabase desechable con costa-fixture.sql. Todo el escenario revierte al terminar.
\set ON_ERROR_STOP on
begin;
insert into private.android_oauth_client(client_id) values (:'client_id');
insert into auth.sessions(id,user_id,oauth_client_id)
select id,id,:'client_id'::uuid from auth.users
where id in ('00000000-0000-4000-8000-000000002701','00000000-0000-4000-8000-000000002702');
insert into auth.users (id,email,raw_user_meta_data,email_confirmed_at,aud,role)
values ('00000000-0000-4000-8000-00000000a710','rector-a5@example.test','{}',now(),'authenticated','authenticated');
insert into private.user_roles (user_id,role) values ('00000000-0000-4000-8000-00000000a710','admin_general');
insert into auth.sessions(id,user_id) values
 ('00000000-0000-4000-8000-00000000a710','00000000-0000-4000-8000-00000000a710'),
 ('00000000-0000-4000-8000-00000000a701','00000000-0000-4000-8000-000000002701'),
 ('00000000-0000-4000-8000-00000000a702','00000000-0000-4000-8000-000000002702');

insert into public.tutores_curso(periodo_id,curso_id,paralelo_id,docente_id)
values ('costa-qa','CUR-001','costa-qa-a','costa-qa-doc');
update public.periodos_lectivos set fecha_inicio=current_date-91,fecha_fin=current_date+91 where id_periodo='costa-qa';
update public.trimestres set fecha_inicio=current_date-84,fecha_fin=current_date+49 where id_trimestre='costa-qa-t1';
update public.trimestres set fecha_inicio=current_date+50,fecha_fin=current_date+90 where id_trimestre='costa-qa-t2';
select current_date-15-((extract(isodow from current_date-15)::int+6)%7) as lunes \gset

create function pg_temp.plan(inicio int, despues int, minutos int) returns jsonb language sql as $$
select jsonb_build_object('inicio',inicio,'cantidad',7,'minutos',45,'duraciones','{}'::jsonb,
 'pausas',jsonb_build_array(jsonb_build_object('tipo','recreo','nombre','Recreo','despues',despues,'minutos',minutos)))
$$;

insert into public.jornadas_horario(id,periodo_id,nombre,desde,hasta,estado,configuracion,creado_por)
values
 ('00000000-0000-4000-8000-00000000a501','costa-qa','Escolar · Inicial a 7.º EGB',current_date-80,:'lunes'::date+14,
  'publicada',jsonb_build_object('dias','[1,2,3,4,5]'::jsonb,'base',pg_temp.plan(450,3,30),'especiales','{}'::jsonb),
  '00000000-0000-4000-8000-000000002701'),
 ('00000000-0000-4000-8000-00000000a502','costa-qa','Colegio · 8.º EGB a 3.º BGU',current_date-80,current_date+80,
  'publicada',jsonb_build_object('dias','[1,2,3,4,5]'::jsonb,'base',pg_temp.plan(450,4,60),'especiales','{}'::jsonb),
  '00000000-0000-4000-8000-000000002701');
insert into public.jornadas_horario(id,periodo_id,serie,nombre,desde,hasta,estado,configuracion,creado_por)
select '00000000-0000-4000-8000-00000000a503','costa-qa',serie,'Escolar · versión siguiente',:'lunes'::date+14,
  current_date+80,'publicada',jsonb_build_object('dias','[1,2,3,4,5]'::jsonb,'base',pg_temp.plan(460,3,30),'especiales','{}'::jsonb),
  '00000000-0000-4000-8000-000000002701'
from public.jornadas_horario where id='00000000-0000-4000-8000-00000000a501';

insert into public.horarios_docentes(id,jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
values
 ('00000000-0000-4000-8000-00000000a510','00000000-0000-4000-8000-00000000a501','costa-qa-media',1,1,
   current_date-75,:'lunes'::date+14,'00000000-0000-4000-8000-000000002701'),
 ('00000000-0000-4000-8000-00000000a511','00000000-0000-4000-8000-00000000a501','costa-qa-media-otro',1,2,
   current_date-75,:'lunes'::date+14,'00000000-0000-4000-8000-000000002701'),
 ('00000000-0000-4000-8000-00000000a512','00000000-0000-4000-8000-00000000a502','costa-qa-superior',1,4,
   current_date-75,current_date+75,'00000000-0000-4000-8000-000000002701'),
 ('00000000-0000-4000-8000-00000000a513','00000000-0000-4000-8000-00000000a503','costa-qa-media',1,1,
   :'lunes'::date+14,current_date+75,'00000000-0000-4000-8000-000000002701');

insert into public.excepciones_horario(jornada_id,fecha,motivo,plan) values
 ('00000000-0000-4000-8000-00000000a501',:'lunes'::date+7,'Suspensión de la jornada escolar',null),
 ('00000000-0000-4000-8000-00000000a502',:'lunes'::date+7,'Horario especial de colegio',pg_temp.plan(465,4,60));
insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
values ('costa-qa-m1','CUR-001','costa-qa-a',current_date-83,'00000000-0000-4000-8000-000000002701');

create function pg_temp.exige(ok boolean, mensaje text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%',mensaje; end if;
end $$;
create function pg_temp.rechazo(codigo text, sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Se esperaba SQLSTATE %',codigo;
exception when others then
  if sqlstate<>codigo then raise; end if;
end $$;

set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige((select count(*) from public.tutorias_asistencia_android('costa-qa'))=1,'Grupo propio de tutoría');
select pg_temp.exige((select count(*) from public.listar_estudiantes_jornada('costa-qa','CUR-001','costa-qa-a'))=2,
  'Nómina oficial de tutoría');
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes',:'lunes'))=3,'Dos clases propias y una del grupo');
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes',:'lunes') a
  where a->>'propia'='true')=2,'Las clases propias se verifican con la asignación');
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes',:'lunes') a
  where a->>'tutoria'='true' and a->>'propia'='false' and a->>'asignacion_id'='costa-qa-media-otro')=1,'Clase ajena de consulta');
select pg_temp.exige((select array_agg(distinct (a#>>'{pausas,0,inicio}')::int order by (a#>>'{pausas,0,inicio}')::int)
  from public.consultar_agenda_android('costa-qa',:'lunes',:'lunes') a)=array[585,630],'Recreos 09:45 y 10:30');
select pg_temp.exige((select array_agg(distinct (a#>>'{pausas,0,fin}')::int order by (a#>>'{pausas,0,fin}')::int)
  from public.consultar_agenda_android('costa-qa',:'lunes',:'lunes') a)=array[615,690],'Fin de recreo 10:15 y 11:30');
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes'::date+7,:'lunes'::date+7) a
  where a->>'suspendida'='true' and a->>'habilitada'='false' and a->'pausas'='[]')=2,'Suspensión en la jornada correcta');
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes'::date+7,:'lunes'::date+7) a
  where a->>'motivo'='Horario especial de colegio' and a#>>'{pausas,0,inicio}'='645')=1,'Excepción, cambia el recreo de Colegio');
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes'::date+14,:'lunes'::date+14) a
  where a->>'asignacion_id'='costa-qa-media' and a#>>'{pausas,0,inicio}'='595' and a->>'jornada_id'='00000000-0000-4000-8000-00000000a503')=1,
  'Cambio de vigencia conserva una sola jornada en la fecha de corte');
select pg_temp.rechazo('22023',format('select * from public.consultar_agenda_android(%L,%L,%L)','costa-qa',:'lunes',:'lunes'::date+31));
select pg_temp.rechazo('42501',format('select public.guardar_asistencia_android(%L,%L,%L,%L,0,%L)',
  '00000000-0000-4000-8000-00000000a511',:'lunes','00000000-0000-4000-8000-00000000a525','crear','{"costa-qa-m1":{"estado":"FI","observacion":""}}'));
select pg_temp.rechazo('42501',format('select public.guardar_asistencia_android(%L,%L,%L,%L,0,%L)',
  '00000000-0000-4000-8000-00000000a510',:'lunes'::date+7,'00000000-0000-4000-8000-00000000a525','crear','{"costa-qa-m1":{"estado":"FI","observacion":""}}'));
select pg_temp.rechazo('22023',format('select public.guardar_asistencia_android(%L,%L,%L,%L,0,%L)',
  '00000000-0000-4000-8000-00000000a513',:'lunes'::date+28,'00000000-0000-4000-8000-00000000a525','crear','{"costa-qa-m1":{"estado":"FI","observacion":""}}'));
select pg_temp.rechazo('42501',format('select public.guardar_asistencia_android(%L,%L,%L,%L,0,%L)',
  '00000000-0000-4000-8000-00000000a510',:'lunes','00000000-0000-4000-8000-00000000a520','crear','{"costa-qa-m1":{"estado":"FI","observacion":""}}'));

reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-00000000a710","session_id":"00000000-0000-4000-8000-00000000a710","role":"authenticated"}',true);
select pg_temp.exige(public.cambiar_asistencia('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
  '00000000-0000-4000-8000-00000000a520','crear',0,:'lunes',1,'','{}')=1,'Rectorado prepara la primera clase');
select pg_temp.exige(public.cambiar_asistencia('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',
  '00000000-0000-4000-8000-00000000a521','crear',0,:'lunes',2,'','{}')=1,'Rectorado prepara la segunda clase');

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.rechazo('22023',format('select public.guardar_asistencia_android(%L,%L,%L,%L,1,%L)',
  '00000000-0000-4000-8000-00000000a510',:'lunes','00000000-0000-4000-8000-00000000a520','marcar','{"costa-qa-m2":{"estado":"AT","observacion":""}}'));
select pg_temp.exige(public.guardar_asistencia_android('00000000-0000-4000-8000-00000000a510',:'lunes',
  '00000000-0000-4000-8000-00000000a520','marcar',1,'{"costa-qa-m1":{"estado":"FI","observacion":"Android"}}')=2,'Asistencia FI desde Android');
select pg_temp.rechazo('40001',format('select public.guardar_asistencia_android(%L,%L,%L,%L,1,%L)',
  '00000000-0000-4000-8000-00000000a510',:'lunes','00000000-0000-4000-8000-00000000a520','marcar','{"costa-qa-m1":{"estado":"FI","observacion":"Android"}}'));
select pg_temp.exige(not has_function_privilege('public.guardar_asistencia_horario(uuid,date,uuid,text,integer,jsonb)','EXECUTE'),
  'La sesión Android utiliza el guardado con límite temporal');

reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-00000000a701","role":"authenticated"}',true);
select pg_temp.exige((select count(*) from public.marcas_asistencia
  where sesion_id='00000000-0000-4000-8000-00000000a520' and estado='FI')=1,'La web lee la marca Android una sola vez');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-00000000a702","role":"authenticated"}',true);
select pg_temp.exige(public.guardar_asistencia_horario('00000000-0000-4000-8000-00000000a511',:'lunes',
  '00000000-0000-4000-8000-00000000a521','marcar',1,'{"costa-qa-m1":{"estado":"AT","observacion":"Web"}}')=2,'Atraso desde web');

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002702','session_id','00000000-0000-4000-8000-000000002702',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige((select count(*) from public.consultar_agenda_android('costa-qa',:'lunes',:'lunes') a
  where a->>'propia'='true' and a->>'sesion_id'='00000000-0000-4000-8000-00000000a521')=1,'Android lee ID oficial de la sesión web');
select pg_temp.exige((select count(*) from public.marcas_asistencia
  where sesion_id='00000000-0000-4000-8000-00000000a521' and estado='AT')=1,'Android lee la marca AT de la web');
select pg_temp.exige(jsonb_array_length(public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->'sesiones')=1,
  'Docente sin tutoría ve solo su sesión');
select pg_temp.exige((select count(*) from public.listar_estudiantes_jornada('costa-qa','CUR-001','costa-qa-a'))=0,
  'Docente sin tutoría queda fuera de la nómina de jornada del grupo');

select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige(jsonb_array_length(public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->'sesiones')=2,
  'Tutor previsualiza las dos sesiones del grupo');
select public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->>'revision' as revision \gset
select pg_temp.rechazo('22023',format('select public.ausencia_jornada(%L,%L,%L,%L,%L,%L,false)',
  'costa-qa-m1',:'lunes','registrar','FJ','Jornada justificada',:'revision'));
select pg_temp.exige(public.ausencia_jornada('costa-qa-m1',:'lunes','registrar','FJ','Jornada justificada',:'revision',true)->>'cantidad'='2',
  'Confirmación Android actualiza las dos marcas');
select pg_temp.rechazo('40001',format('select public.ausencia_jornada(%L,%L,%L,%L,%L,%L,true)',
  'costa-qa-m1',:'lunes','registrar','FJ','Jornada justificada',:'revision'));
select public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->>'revision' as revision_actual \gset
select pg_temp.exige(public.ausencia_jornada('costa-qa-m1',:'lunes','registrar','FJ','Jornada justificada',:'revision_actual',false)->>'cantidad'='0',
  'Misma ausencia con versión vigente converge sin duplicar');
select public.ausencia_jornada('costa-qa-m1',:'lunes','historial')->0->>'id' as evento \gset

reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-00000000a702","role":"authenticated"}',true);
select pg_temp.exige((select count(*) from public.marcas_asistencia
  where sesion_id='00000000-0000-4000-8000-00000000a521' and estado='FJ')=1,'La web refleja la jornada aplicada por el tutor Android');
select pg_temp.rechazo('42501',format('select public.ausencia_jornada(%L,%L,%L,p_rectificacion=>%L)',
  'costa-qa-m1',:'lunes','revertir',:'evento'));

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige(public.ausencia_jornada('costa-qa-m1',:'lunes','revertir',p_rectificacion=>:'evento')->>'cantidad'='2',
  'Reversión Android restaura ambas sesiones');
select pg_temp.exige(public.ausencia_jornada('costa-qa-m1',:'lunes','revertir',p_rectificacion=>:'evento')->>'cantidad'='0',
  'Repetir la reversión no cambia revisiones');
reset role;
select pg_temp.exige((select count(*) from public.marcas_asistencia where (sesion_id,estado,observacion) in (
  ('00000000-0000-4000-8000-00000000a520','FI','Android'),('00000000-0000-4000-8000-00000000a521','AT','Web')))=2,
  'La reversión restaura los datos de cada origen');
update private.rectificaciones_asistencia set registrada_en=registrada_en-interval '1 minute' where id=:'evento';
-- Otra corrección desde Android seguida por una edición web en una de las dos sesiones.
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->>'revision' as revision_conflicto \gset
select pg_temp.exige(public.ausencia_jornada('costa-qa-m1',:'lunes','registrar','FJ','Segunda prueba',:'revision_conflicto',true)->>'cantidad'='2',
  'Segunda jornada con revisión actual');
select public.ausencia_jornada('costa-qa-m1',:'lunes','historial')->0->>'id' as evento_conflicto \gset
reset role;
set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-00000000a702","role":"authenticated"}',true);
select pg_temp.exige(public.guardar_asistencia_horario('00000000-0000-4000-8000-00000000a511',:'lunes',
  '00000000-0000-4000-8000-00000000a521','marcar',5,'{"costa-qa-m1":{"estado":"AT","observacion":"Edición posterior web"}}')=6,
  'Edición web después de aplicar la jornada');
reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object(
  'sub','00000000-0000-4000-8000-000000002701','session_id','00000000-0000-4000-8000-000000002701',
  'role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.rechazo('40001',format('select public.ausencia_jornada(%L,%L,%L,p_rectificacion=>%L)',
  'costa-qa-m1',:'lunes','revertir',:'evento_conflicto'));
reset role;
select pg_temp.exige((select count(*) from public.marcas_asistencia where (sesion_id,estado,observacion) in (
  ('00000000-0000-4000-8000-00000000a520','FJ','Segunda prueba'),
  ('00000000-0000-4000-8000-00000000a521','AT','Edición posterior web')))=2,
  'El rechazo de la reversión conserva todas las marcas, sin aplicación parcial');
rollback;
