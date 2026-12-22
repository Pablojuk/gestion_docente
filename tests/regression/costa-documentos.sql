-- El fixture documental vive dentro de la transacción del ensayo.
\set ON_ERROR_STOP on
begin;
\ir costa-documentos-fixture.sql

insert into public.trimestres (id_trimestre,periodo_id,numero,nombre)
values ('costa-qa-t3','costa-qa',3,'Trimestre 3');

insert into auth.sessions (id,user_id)
select id,id from auth.users where email like '%@example.test' on conflict do nothing;

create function pg_temp.sesion(id text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims',jsonb_build_object('sub',id,'session_id',id)::text,true);
end
$$;
create function pg_temp.verificar(ok boolean, mensaje text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%',mensaje; end if;
end
$$;
create function pg_temp.rechazo(esperado text,sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Faltó rechazar la operación con SQLSTATE %',esperado;
exception when others then
  if sqlstate<>esperado then raise; end if;
end
$$;

set local role authenticated;
select pg_temp.sesion('00000000-0000-4000-8000-000000002710');
select pg_temp.verificar(jsonb_array_length(public.gestionar_representante_documental(
  'costa-qa-m1','vincular','representante.costa@example.test'))=1,'Vinculación por Rectorado fallida');
select pg_temp.verificar(jsonb_array_length(public.gestionar_representante_documental(
  'costa-qa-m2','vincular','otro.representante@example.test'))=1,'Vinculación de otra matrícula fallida');

select pg_temp.sesion('00000000-0000-4000-8000-000000002701');
select pg_temp.rechazo('42501',$sql$select public.gestionar_representante_documental(
  'costa-qa-m1','vincular','otro.representante@example.test')$sql$);
select pg_temp.rechazo('42501',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-m1','costa-qa-anterior','costa-qa-t1',1::smallint,'vista')$sql$);
select pg_temp.rechazo('22023',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-m1','costa-qa','costa-qa-anterior-t1',1::smallint,'vista')$sql$);
select pg_temp.rechazo('22023',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-ant-m1','costa-qa-anterior','costa-qa-anterior-t1',1::smallint,'vista')$sql$);
select pg_temp.rechazo('55000',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-m2','costa-qa','costa-qa-t1',0::smallint,'crear','00000000-0000-4000-8000-000000002712')$sql$);

do $$
declare
  s jsonb;
begin
  s := public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',0::smallint,'vista')->'informe';
  perform pg_temp.verificar(s->>'clase'='trimestral' and jsonb_array_length(s->'trimestres')=1,
    'El trimestral debe limitarse al corte elegido');
  perform pg_temp.verificar(exists(select 1 from jsonb_array_elements(s->'puntajes') p where p->>'id'='ASIG-001' and p->>'n'='872'),
    'La nota cuantitativa del informe no corresponde al ejemplo 8,72');
  perform pg_temp.verificar(exists(select 1 from jsonb_array_elements(s->'puntajes') p where p->>'id'='ASIG-00C' and (p->>'n')::numeric=16),
    'El comportamiento debe usar las ocho frecuencias');
  s := public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa',null,0::smallint,'vista')->'informe';
  perform pg_temp.verificar(s->>'clase'='anual' and jsonb_array_length(s->'trimestres')=3 and s->>'definitivo'='false',
    'Anual exige los tres trimestres y el cierre anual');
  s := public.gestionar_informe_aprendizaje('costa-qa-ant-m1','costa-qa-anterior','costa-qa-anterior-t1',0::smallint,'vista')->'informe';
  perform pg_temp.verificar(s#>>'{periodo,modelo_evaluacion}'='vigente','Los históricos deben conservar su modelo');
end
$$;

do $$ begin
  perform set_config('qa.revision',public.gestionar_informe_aprendizaje(
    'costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'vista')->>'revision',true);
end $$;
select pg_temp.rechazo('PT409',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'crear','00000000-0000-4000-8000-000000002711','revision anticuada')$sql$);
select pg_temp.rechazo('42501',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'crear','00000000-0000-4000-8000-000000002712',current_setting('qa.revision'))$sql$);
do $$
begin
  perform set_config('qa.token',public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,
    'crear','00000000-0000-4000-8000-000000002711',current_setting('qa.revision'))->>'token',true);
  perform pg_temp.verificar(length(current_setting('qa.token'))=64,'No se emitió el enlace parcial');
end
$$;

select pg_temp.sesion('00000000-0000-4000-8000-000000002702');
select pg_temp.rechazo('42501',$sql$select public.gestionar_informe_aprendizaje(
  'costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'vista')$sql$);
select pg_temp.sesion('00000000-0000-4000-8000-000000002701');
do $$
declare
  v text;
begin
  v := public.gestionar_detalle_notas('costa-qa-m1','costa-qa-t1','ASIG-001','vista')->>'version';
  perform set_config('qa.legacy_notas',public.gestionar_detalle_notas(
    'costa-qa-m1','costa-qa-t1','ASIG-001','crear',v)->>'token',true);
end
$$;
select pg_temp.sesion('00000000-0000-4000-8000-000000002710');
do $$ begin
  perform set_config('qa.legacy_certificado',public.emitir_certificado_compartido(
    'costa-qa-m1','costa-qa-t1')->>'token',true);
end $$;
select pg_temp.sesion('00000000-0000-4000-8000-000000002712');
select pg_temp.verificar(public.leer_informe_aprendizaje(current_setting('qa.token')) is null,'El representante de otra matrícula debe quedar fuera');
select pg_temp.sesion('00000000-0000-4000-8000-000000002711');
select pg_temp.verificar(public.leer_informe_aprendizaje(current_setting('qa.token')) #>> '{informe,alumno,nombre}'='Demo, Andrea',
  'El representante autorizado recibe el informe de Andrea');
select pg_temp.verificar(public.leer_informe_aprendizaje(current_setting('qa.token')) #>> '{informe,parcial}'='1',
  'El representante recibió otro corte');
select pg_temp.verificar(public.leer_detalle_notas(current_setting('qa.legacy_notas')) #>> '{informe,estudiante}'='Demo, Andrea',
  'La ruta anterior de detalle debe conservar el documento de la matrícula');
select pg_temp.verificar(public.consultar_certificado_compartido(current_setting('qa.legacy_certificado'))
  #>> '{instantanea,alumno,nombre}'='Demo, Andrea','La ruta anterior de certificados debe conservar el documento');
select pg_temp.verificar(not has_table_privilege('authenticated','private.informes_aprendizaje_compartidos','SELECT'),
  'Las instantáneas deben mantenerse privadas');

set local role anon;
select pg_temp.rechazo('42501',$sql$select public.leer_informe_aprendizaje(current_setting('qa.token'))$sql$);
select pg_temp.rechazo('42501',$sql$select public.leer_detalle_notas(repeat('a',64))$sql$);
select pg_temp.rechazo('42501',$sql$select public.consultar_certificado_compartido(repeat('a',64))$sql$);
reset role;
update private.informes_aprendizaje_compartidos set vence_en=statement_timestamp()-interval '1 second';
set local role authenticated;
select pg_temp.verificar(public.leer_informe_aprendizaje(current_setting('qa.token')) is null,'El enlace debe caducar');

select pg_temp.sesion('00000000-0000-4000-8000-000000002701');
do $$
begin
  perform set_config('qa.token',public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,
    'crear','00000000-0000-4000-8000-000000002711',current_setting('qa.revision'))->>'token',true);
end
$$;
select pg_temp.verificar(public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,
  'revocar','00000000-0000-4000-8000-000000002711')='true'::jsonb,'El tutor debe poder revocar');
select pg_temp.verificar((select count(*)=3 from public.historial_documental where tipo='informe'),
  'Conservar la trazabilidad de emisión y revocación');
select pg_temp.sesion('00000000-0000-4000-8000-000000002711');
select pg_temp.verificar(public.leer_informe_aprendizaje(current_setting('qa.token')) is null,'El enlace revocado debe quedar cerrado');
select pg_temp.verificar((select count(*)=0 from public.historial_documental),'El representante no debe consultar el historial institucional');

rollback;
