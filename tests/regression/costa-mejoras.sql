-- Ejecutar sobre el fixture sintético Costa, en una transacción independiente.
\set ON_ERROR_STOP on
begin;
\ir costa-documentos-fixture.sql

insert into auth.sessions(id,user_id)
select id,id from auth.users where email like '%@example.test' on conflict do nothing;

create function pg_temp.sesion(sufijo text) returns void language sql as $$
  select set_config('request.jwt.claims',jsonb_build_object(
    'sub','00000000-0000-4000-8000-00000000'||sufijo,'session_id','00000000-0000-4000-8000-00000000'||sufijo)::text,true)
$$;
create function pg_temp.comprobar(ok boolean,mensaje text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%',mensaje; end if;
end $$;
create function pg_temp.rechazo(esperado text,sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Se esperaba SQLSTATE %',esperado;
exception when others then
  if sqlstate<>esperado then raise; end if;
end $$;

update public.periodos_lectivos set fecha_inicio=current_date-90,fecha_fin=current_date+90 where id_periodo='costa-qa';
insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
values ('costa-qa-m1','CUR-001','costa-qa-a',current_date-80,'00000000-0000-4000-8000-000000002710');
select current_date - 15 - ((extract(isodow from current_date-15)::int+6)%7) as lunes \gset
insert into public.jornadas_horario(id,periodo_id,nombre,desde,hasta,estado,configuracion,creado_por)
values ('00000000-0000-4000-8000-000000009001','costa-qa','Básica Media',current_date-80,current_date+80,'publicada',
   '{"dias":[1,2,3,4,5],"base":{"inicio":420,"cantidad":7,"minutos":40,"duraciones":{},"pausas":[{"tipo":"recreo","nombre":"Recreo Media","despues":3,"minutos":30}]},"especiales":{}}',
   '00000000-0000-4000-8000-000000002710'),
  ('00000000-0000-4000-8000-000000009002','costa-qa','Básica Superior',current_date-80,current_date+80,'publicada',
   '{"dias":[1,2,3,4,5],"base":{"inicio":420,"cantidad":7,"minutos":40,"duraciones":{},"pausas":[{"tipo":"recreo","nombre":"Recreo Superior","despues":4,"minutos":30}]},"especiales":{}}',
   '00000000-0000-4000-8000-000000002710');
insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
values ('00000000-0000-4000-8000-000000009001','costa-qa-media',1,1,current_date-75,current_date+75,'00000000-0000-4000-8000-000000002710'),
  ('00000000-0000-4000-8000-000000009001','costa-qa-media-otro',1,2,current_date-75,current_date+75,'00000000-0000-4000-8000-000000002710'),
  ('00000000-0000-4000-8000-000000009002','costa-qa-superior',1,3,current_date-75,current_date+75,'00000000-0000-4000-8000-000000002710');
insert into public.sesiones_asistencia(id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,revision,actualizado_por)
values ('00000000-0000-4000-8000-000000009101','costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',:'lunes',1,1,'00000000-0000-4000-8000-000000002701'),
  ('00000000-0000-4000-8000-000000009102','costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',:'lunes',2,1,'00000000-0000-4000-8000-000000002702'),
  ('00000000-0000-4000-8000-000000009103','costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',:'lunes',7,1,'00000000-0000-4000-8000-000000002701');
insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
values ('00000000-0000-4000-8000-000000009101','costa-qa-m1','P','Marca previa');

set local role authenticated;
select pg_temp.sesion('2710');
select pg_temp.comprobar(public.importar_fichas_docentes(
  '[{"fila":2,"identificacion":"0000000001","nombres":"Alex","apellidos":"Ejemplo","activo":false}]'
)->>'creadas'='1','Alta Excel fallida');
select pg_temp.comprobar(exists(select 1 from public.docentes where identificacion='0000000001' and not activo and user_id is null),
  'El alta debe respetar estado explícito y carecer de cuenta');
select pg_temp.rechazo('22023',$sql$select public.importar_fichas_docentes(
  '[{"fila":2,"identificacion":"D","nombres":"A","apellidos":"B"},{"fila":3,"identificacion":"D","nombres":"C","apellidos":"D"}]')$sql$);
select public.gestionar_representante_documental('costa-qa-m1','vincular','representante.costa@example.test');
select pg_temp.comprobar((select count(distinct j->'pausas'->0->>'inicio') from public.consultar_horario('costa-qa',:'lunes',:'lunes') j)=2,
  'Los dos grupos deben tener recreos distintos');

select pg_temp.comprobar(public.gestionar_texto_documento_general('costa-qa-m1','costa-qa-t1','certificado','guardar',0,
  'Observación institucional de prueba','Recomendación institucional de prueba')->>'revision'='1',
  'Deben guardarse textos del certificado');
select pg_temp.comprobar(public.consultar_certificado_tutoria('costa-qa-m1','costa-qa-t1')#>>'{texto_general,observaciones}'
  ='Observación institucional de prueba','La instantánea del certificado debe conservar sus textos');
select pg_temp.rechazo('40001',$sql$select public.gestionar_texto_documento_general(
  'costa-qa-m1','costa-qa-t1','certificado','guardar',0,'Anterior','Anterior')$sql$);

select pg_temp.sesion('2702');
select pg_temp.rechazo('42501',$sql$select public.nomina_informes('costa-qa','CUR-001','costa-qa-a')$sql$);
select pg_temp.rechazo('42501',$sql$select public.importar_fichas_docentes('[]')$sql$);
select pg_temp.rechazo('42501',$sql$select public.solicitar_asignacion_docente('costa-qa','CUR-001','costa-qa-a','ASIG-001','Prueba')$sql$);
select pg_temp.comprobar(jsonb_array_length(public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->'sesiones')=1,
  'Docente no tutor debe ver solo sus sesiones');

select pg_temp.rechazo('42501',$sql$select public.gestionar_texto_documento_general(
  'costa-qa-m1','costa-qa-t1','trimestral','consultar')$sql$);
select pg_temp.rechazo('42501',$sql$select public.consultar_certificado_tutoria(
  'costa-qa-m1','costa-qa-t1')$sql$);

select pg_temp.sesion('2701');
select pg_temp.comprobar(public.gestionar_texto_documento_general('costa-qa-m1','costa-qa-t1','trimestral','guardar',0,
  'Texto trimestral personalizado','Seguimiento pedagógico')->>'revision'='1','Tutoría puede personalizar el trimestral');
select pg_temp.comprobar(public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',0::smallint,
  'vista')#>>'{informe,texto_general,observaciones}'='Texto trimestral personalizado','La instantánea trimestral conserva el texto');
select pg_temp.comprobar(public.gestionar_texto_documento_general('costa-qa-m1','costa-qa-t1','trimestral','restablecer',1)
  ->>'automatico'='true','La restauración debe devolver el documento a la sugerencia automática');
select public.guardar_recomendaciones_parcial_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','costa-qa-m1',1::smallint,
  0,'Observación parcial','Recomendación parcial');
select public.restablecer_recomendaciones_parcial_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','costa-qa-m1',1::smallint,1);
select pg_temp.comprobar(public.consultar_informe_parcial_costa('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','costa-qa-m1',1::smallint)
  #>>'{texto,automatico}'='true','El parcial debe poder restaurarse a la sugerencia automática');
select pg_temp.rechazo('42501',$sql$select public.gestionar_reporte_asignatura(
  'costa-qa-m1','ASIG-002','costa-qa-t1',1::smallint,'vista')$sql$);
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'vista') as reporte \gset
select pg_temp.comprobar(jsonb_array_length((:'reporte'::jsonb)#>'{informe,insumos}')=3
  and (:'reporte'::jsonb)#>'{informe,notas}'='{"a":800,"b":900,"c":700}','El reporte debe excluir sumativa y otros parciales');
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,
  'crear','00000000-0000-4000-8000-000000002711',(:'reporte'::jsonb)->>'revision')->>'token' as enlace \gset
select pg_temp.comprobar(jsonb_array_length(public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->'sesiones')=2,
  'Tutor ve las dos clases programadas con sesión');
select public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->>'revision' as huella \gset
select pg_temp.rechazo('22023',format('select public.ausencia_jornada(%L,%L,%L,%L,%L,%L,false)',
  'costa-qa-m1',:'lunes','registrar','FJ','Ausencia confirmada',:'huella'));
select pg_temp.comprobar(public.ausencia_jornada('costa-qa-m1',:'lunes','registrar','FJ','Ausencia confirmada',:'huella',true)->>'cantidad'='2',
  'El registro debe actualizar las dos clases');
select public.ausencia_jornada('costa-qa-m1',:'lunes','prever')->>'revision' as huella_nueva \gset
select pg_temp.comprobar(public.ausencia_jornada('costa-qa-m1',:'lunes','registrar','FJ','Ausencia confirmada',:'huella_nueva',false)->>'cantidad'='0',
  'Repetir el registro no debe generar duplicados');
select public.ausencia_jornada('costa-qa-m1',:'lunes','historial')->0->>'id' as evento \gset
select pg_temp.comprobar(public.ausencia_jornada('costa-qa-m1',:'lunes','revertir',p_rectificacion=>:'evento'::uuid)->>'cantidad'='2',
  'Reversión de ambas sesiones fallida');

select pg_temp.sesion('2712');
select pg_temp.comprobar(public.leer_informe_aprendizaje(:'enlace') is null,'El representante distinto no puede consultar el reporte');
select pg_temp.sesion('2711');
select pg_temp.comprobar(public.leer_informe_aprendizaje(:'enlace')#>>'{informe,clase}'='asignatura','Acceso del destinatario fallido');

select pg_temp.sesion('2710');
select pg_temp.rechazo('22023',format('select public.cambiar_asistencia(%L,%L,%L,%L,%L,%L,%L,3,%L,2,%L,%L)',
  'costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002','00000000-0000-4000-8000-000000009102','marcar',:'lunes','','{"costa-qa-m1":{"estado":"AT","observacion":""}}'));
select set_config('request.headers','{"x-gestion-motivo":"UmV2aXNpb24gaW5zdGl0dWNpb25hbA=="}',true);
select public.cambiar_asistencia('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',
  '00000000-0000-4000-8000-000000009102','marcar',3,:'lunes',2,'','{"costa-qa-m1":{"estado":"AT","observacion":""}}');
select pg_temp.sesion('2701');
select pg_temp.comprobar(public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,
  'revocar','00000000-0000-4000-8000-000000002711')='true','La revocación debe afectar al reporte emitido');
select pg_temp.sesion('2711');
select pg_temp.comprobar(public.leer_informe_aprendizaje(:'enlace') is null,'El enlace revocado debe dejar de funcionar');

reset role;
select pg_temp.comprobar((select count(*) from private.accesos_informe_compartido)=1,'Registra exactamente la lectura autorizada');
select pg_temp.comprobar(exists(select 1 from private.historial_rectificaciones_academicas where ambito='asistencia' and motivo='Revision institucional'
  and contexto->>'matricula'='costa-qa-m1' and nuevo->>'estado'='AT'),'Debe conservarse la rectificación administrativa');
select pg_temp.comprobar(exists(select 1 from public.marcas_asistencia where sesion_id='00000000-0000-4000-8000-000000009101'
  and estado='P' and observacion='Marca previa'),'La reversión debe recuperar el valor anterior');
select pg_temp.comprobar(not exists(select 1 from public.marcas_asistencia where sesion_id='00000000-0000-4000-8000-000000009103'),
  'Una sesión ajena al horario no debe modificarse');

-- Segunda revisión QA: preparación administrativa y enlace por posesión.
set local role authenticated;
select pg_temp.sesion('2702');
select pg_temp.rechazo('42501',format('select public.cambiar_asistencia(%L,%L,%L,%L,%L,%L,%L,0,%L,3,%L,%L)',
  'costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',gen_random_uuid(),'crear',:'lunes','','{}'));
select pg_temp.rechazo('42501',format('select public.gestionar_mes_asistencia(%L,%L,%L,%L,%L,%L,%L,array[%L::date],3)',
  'costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002','generar',date_trunc('month',:'lunes'::date)::date,:'lunes'));
select pg_temp.rechazo('42501',format('select public.guardar_asistencia_horario(%L,%L,%L,%L,0,%L)',
  (select bloque_id from public.consultar_horario('costa-qa',(:'lunes'::date+7),(:'lunes'::date+7)) h
    cross join lateral (select (h->>'bloque_id')::uuid bloque_id) contexto limit 1),
  :'lunes'::date+7,gen_random_uuid(),'crear','{"costa-qa-m1":{"estado":"AT","observacion":""}}'));
select public.cambiar_asistencia('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',
  '00000000-0000-4000-8000-000000009102','marcar',4,:'lunes',2,'','{"costa-qa-m1":{"estado":"FJ","observacion":"Prueba docente"}}');
select pg_temp.rechazo('42501',$sql$select public.gestionar_enlace_reporte(
  'costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'estado')$sql$);

select pg_temp.sesion('2701');
select pg_temp.rechazo('42501',format('select public.cambiar_asistencia(%L,%L,%L,%L,%L,%L,%L,0,%L,3,%L,%L)',
  'costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',gen_random_uuid(),'crear',:'lunes','','{}'));
select pg_temp.rechazo('42501',$sql$select public.gestionar_enlace_reporte(
  'costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'estado')$sql$);
reset role;
select set_config('request.jwt.claims','{}',true);
insert into private.periodos_enlace_reporte_qa values ('costa-qa');

set local role authenticated;
select pg_temp.sesion('2710');
select public.cambiar_asistencia('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-002',
  '00000000-0000-4000-8000-000000009106','crear',0,:'lunes',3,'','{}');

select pg_temp.sesion('2701');
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,
  'guardar_textos',p_revision=>'0',p_observacion=>'Texto original',p_recomendacion=>'Recomendación original');
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'vista')->>'revision' as revision \gset
select pg_temp.rechazo('PT409',$sql$select public.gestionar_enlace_reporte(
  'costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'crear','revision-obsoleta')$sql$);
select public.gestionar_enlace_reporte('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'crear',:'revision')->>'token' as publico \gset
select pg_temp.comprobar(length(:'publico')=64,'El token debe tener 32 bytes codificados en hex');
select pg_temp.rechazo('PT409', format('select public.gestionar_enlace_reporte(%L,%L,%L,1::smallint,%L,%L)',
  'costa-qa-m1','ASIG-001','costa-qa-t1','crear',:'revision'));
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,
  'guardar_textos',p_revision=>'1',p_observacion=>'Texto posterior',p_recomendacion=>'Recomendación posterior');
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',2::smallint,'vista')->>'revision' as revision2 \gset
select public.gestionar_enlace_reporte('costa-qa-m1','ASIG-001','costa-qa-t1',2::smallint,'crear',:'revision2')->>'token' as publico2 \gset

reset role;
select set_config('request.jwt.claims','{}',true);
select pg_temp.comprobar((select vence_en-emitido_en=interval '168 hours' from private.enlaces_reporte_asignatura
  where token_hash=sha256(convert_to(:'publico','UTF8'))),'Vigencia exacta de siete días y almacenamiento por huella');
update private.enlaces_reporte_asignatura set emitido_en=statement_timestamp()-interval '169 hours',
  vence_en=statement_timestamp()-interval '1 hour' where token_hash=sha256(convert_to(:'publico2','UTF8'));
set local role anon;
select pg_temp.rechazo('42501','select * from public.estudiantes');
select pg_temp.rechazo('42501','select * from private.enlaces_reporte_asignatura');
select pg_temp.rechazo('42501',$sql$select public.gestionar_enlace_reporte(
  'costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'estado')$sql$);
select pg_temp.comprobar(public.leer_enlace_reporte('alterado')->>'estado'='invalido','Token inválido');
select pg_temp.comprobar(public.leer_enlace_reporte(:'publico2')->>'estado'='vencido','Límite temporal comprobado por el servidor');
select public.leer_enlace_reporte(:'publico') as instantanea \gset
select pg_temp.comprobar((:'instantanea'::jsonb)->>'estado'='vigente'
  and (:'instantanea'::jsonb)#>>'{informe,textos,observacion}'='Texto original'
  and (:'instantanea'::jsonb)#>'{informe,notas}'='{"a":800,"b":900,"c":700}'
  and not ((:'instantanea'::jsonb)->'informe' ?| array['cedula','correo','representante','matricula_id','direccion','telefono']),
  'Solo el documento emitido y sus textos originales deben estar disponibles');
select pg_temp.comprobar(current_setting('response.headers')::jsonb @> '[{"Cache-Control":"private, no-store, max-age=0"}]',
  'La respuesta pública exige no-store');

set local role authenticated;
select pg_temp.sesion('2701');
select pg_temp.comprobar(public.gestionar_enlace_reporte(
  'costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'revocar')='true','Revocación del enlace temporal');
select set_config('request.jwt.claims','{}',true);
set local role anon;
select pg_temp.comprobar(public.leer_enlace_reporte(:'publico')->>'estado'='revocado','Revocación inmediata');
select pg_temp.comprobar((select public.leer_enlace_reporte('alterado')->>'estado' from generate_series(1,65) offset 64)='limitado',
  'Los intentos excesivos deben quedar limitados');

-- Tercera revisión QA: los filtros de Rectorado y el certificado por posesión.
reset role;
select set_config('request.jwt.claims','{}',true);
select pg_temp.comprobar(exists(select from public.configuracion_sistema where id=1),
  'La configuración institucional debe contar con parámetros iniciales');
insert into private.periodos_certificado_publico_qa values ('costa-qa');

set local role authenticated;
select pg_temp.sesion('2710');
select pg_temp.comprobar((select count(*)=1 and bool_and(h->>'asignatura_id'='ASIG-002')
  from public.consultar_horario_docente('costa-qa',:'lunes',:'lunes','costa-qa-otro') h),
  'Rectorado debe ver únicamente las clases de la ficha seleccionada');
select pg_temp.comprobar((select count(*)=2 and bool_and(h->>'asignatura_id'<>'ASIG-002')
  from public.consultar_horario_docente('costa-qa',:'lunes',:'lunes','costa-qa-doc') h),
  'Cambiar de docente no debe combinar las agendas');
insert into public.docentes(id_docente,nombres,apellidos,identificacion,correo_contacto)
values ('qa-correo','Correo','Sintético','COSTA-QA-CORREO','  QA-CORREO@EXAMPLE.TEST  ');
select pg_temp.comprobar((select correo_contacto='qa-correo@example.test' from public.docentes where id_docente='qa-correo'),
  'Normaliza el correo de la ficha');
select pg_temp.rechazo('23505',$sql$insert into public.docentes(id_docente,nombres,apellidos,identificacion,correo_contacto)
  values ('qa-correo-duplicado','Otro','Sintético','COSTA-QA-CORREO-2','QA-CORREO@EXAMPLE.TEST')$sql$);
select pg_temp.rechazo('23514',$sql$update public.docentes set correo_contacto='correo-invalido'
  where id_docente='qa-correo'$sql$);
select pg_temp.rechazo('23514',$sql$update public.docentes set correo_contacto='qa-falso@example.test'
  where id_docente='costa-qa-doc'$sql$);
select public.gestionar_certificado_publico('costa-qa-m1','costa-qa-t1','crear')->>'token' as cert_anterior \gset

select pg_temp.sesion('2702');
select pg_temp.rechazo('42501',format('select public.consultar_horario_docente(%L,%L,%L,%L)',
  'costa-qa',:'lunes',:'lunes','costa-qa-doc'));
select pg_temp.rechazo('42501',$sql$select public.gestionar_certificado_publico('costa-qa-m1','costa-qa-t1','crear')$sql$);
select pg_temp.sesion('2701');
select pg_temp.rechazo('42501',$sql$select public.gestionar_certificado_publico(
  'costa-qa-m1','costa-qa-t1','crear','costa-qa-otro',null)$sql$);
select public.gestionar_certificado_publico('costa-qa-m1','costa-qa-t1','crear')->>'token' as cert_publico \gset

reset role;
select set_config('request.jwt.claims','{}',true);
select pg_temp.rechazo('P0001',$sql$select public.habilitar_acceso_docente(
  '00000000-0000-4000-8000-000000002710','00000000-0000-4000-8000-000000002710',
  'costa-qa-otro','qa-correo@example.test',false)$sql$);
select pg_temp.rechazo('23505',$sql$select public.gestionar_cuenta_docente(
  '00000000-0000-4000-8000-000000002710','00000000-0000-4000-8000-000000002710',
  '00000000-0000-4000-8000-000000002701','solicitar_correo','qa-correo@example.test')$sql$);
select pg_temp.comprobar((select vence_en-emitido_en=interval '168 hours' from private.certificados_publicos
  where token_hash=sha256(convert_to(:'cert_publico','UTF8'))),'Token de siete días almacenado mediante su huella');
set local role anon;
select pg_temp.rechazo('42501',$sql$select * from private.certificados_publicos$sql$);
select pg_temp.rechazo('42501',$sql$select public.gestionar_certificado_publico('costa-qa-m1','costa-qa-t1','crear')$sql$);
select pg_temp.rechazo('42501',$sql$select public.consultar_certificado_compartido('invalido')$sql$);
select pg_temp.comprobar(public.leer_certificado_publico(:'cert_anterior')->>'estado'='revocado','Un enlace nuevo reemplaza al anterior');
select pg_temp.comprobar(public.leer_certificado_publico('invalido')->>'estado'='invalido','Se rechaza el token inválido');
select public.leer_certificado_publico(:'cert_publico') as certificado \gset
select pg_temp.comprobar((:'certificado'::jsonb)->>'estado'='vigente'
  and (:'certificado'::jsonb)#>>'{instantanea,alumno,nombre}'='Demo, Andrea'
  and (:'certificado'::jsonb)#>>'{instantanea,alumno,id}'='alumno'
  and not ((:'certificado'::jsonb)->'instantanea' ? 'texto_general'),
  'El enlace por posesión solo devuelve los datos autorizados del certificado');
select pg_temp.comprobar(current_setting('response.headers')::jsonb @> '[{"Cache-Control":"private, no-store, max-age=0"}]',
  'Un certificado compartido no es cacheable');
set local role authenticated;
select pg_temp.sesion('2701');
select pg_temp.comprobar(public.gestionar_certificado_publico('costa-qa-m1','costa-qa-t1','revocar')='true','Revocación');
select set_config('request.jwt.claims','{}',true);
set local role anon;
select pg_temp.comprobar(public.leer_certificado_publico(:'cert_publico')->>'estado'='revocado','Revocación inmediata');
rollback;
