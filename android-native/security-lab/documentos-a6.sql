-- Ejecutar en la transacción que carga costa-documentos-fixture.sql y costa-informes-fixture.sql.
\set ON_ERROR_STOP on
insert into private.android_oauth_client(client_id) values (:'client_id');
insert into auth.sessions(id,user_id,oauth_client_id)
select id,id,:'client_id'::uuid from auth.users
where id in ('00000000-0000-4000-8000-000000002701','00000000-0000-4000-8000-000000002702');
insert into auth.sessions(id,user_id) values
  ('00000000-0000-4000-8000-00000000a601','00000000-0000-4000-8000-000000002701'),
  ('00000000-0000-4000-8000-00000000a602','00000000-0000-4000-8000-000000002710'),
  ('00000000-0000-4000-8000-00000000a603','00000000-0000-4000-8000-000000002711'),
  ('00000000-0000-4000-8000-00000000a604','00000000-0000-4000-8000-000000002712');
update public.periodos_lectivos set fecha_inicio=current_date-90,fecha_fin=current_date+90 where id_periodo='costa-qa';
update public.cuadernos_por_insumos set insumos=jsonb_set(insumos,'{0,titulo}','"Actividad QA con nombre real"')
where (periodo_id,trimestre_id,curso_id,asignatura_id)=('costa-qa','costa-qa-t1','CUR-001','ASIG-001');

insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
values ('costa-qa-prep-a6','costa-qa-doc','ASIG-CIA','CUR-PREP','costa-qa-a','costa-qa');
insert into public.tutores_curso(periodo_id,curso_id,paralelo_id,docente_id)
values ('costa-qa','CUR-PREP','costa-qa-a','costa-qa-doc');
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres) values ('costa-qa-e6','QA-A6-PREP','Estudiante','Preparatoria');
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
values ('costa-qa-m6','costa-qa-e6','CUR-PREP','costa-qa-a','costa-qa','activa');
insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,revision,actualizado_por)
values ('costa-qa','costa-qa-t1','CUR-PREP','costa-qa-a','ASIG-CIA','[]',
  '{"costa-qa-m6":{"prep-identidad:d1":"A","prep-identidad:observacion":"Texto reservado A6"}}',1,'00000000-0000-4000-8000-000000002701');
insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
values ('costa-qa-m1','CUR-001','costa-qa-a',current_date-82,'00000000-0000-4000-8000-000000002710');
insert into public.sesiones_asistencia(id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,revision,actualizado_por)
values ('00000000-0000-4000-8000-00000000a610','costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
  current_date-30,1,1,'00000000-0000-4000-8000-000000002701');
insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
values ('00000000-0000-4000-8000-00000000a610','costa-qa-m1','FJ','Justificación sintética A6');

create function pg_temp.exige(ok boolean, titulo text) returns void language plpgsql as $$
begin
  if ok is distinct from true then raise exception '%',titulo; end if;
end $$;
create function pg_temp.rechazo(codigo text,sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Se esperaba SQLSTATE %',codigo;
exception when others then if sqlstate<>codigo then raise; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002710","session_id":"00000000-0000-4000-8000-00000000a602","role":"authenticated"}',true);
select public.gestionar_representante_documental('costa-qa-m1','vincular','representante.costa@example.test');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-00000000a601","role":"authenticated"}',true);
select set_config('a6.tutor_vista',public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',0::smallint,'vista')::text,true);

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000002701',
  'session_id','00000000-0000-4000-8000-000000002701','role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige(jsonb_array_length(public.nomina_informes('costa-qa','CUR-001','costa-qa-a'))=2,'Nómina de tutoría');
select pg_temp.exige(public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',0::smallint,'vista')
  =current_setting('a6.tutor_vista')::jsonb,'Android y web comparten instantánea, firmas, texto y revisión trimestral');
select pg_temp.exige(public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',0::smallint,'vista')
  #>>'{informe,texto_general,observaciones}'='Observación trimestral sintética.','El informe conserva observaciones');
select pg_temp.exige(public.gestionar_informe_aprendizaje('costa-qa-ant-m1','costa-qa-anterior','costa-qa-anterior-t1',0::smallint,'vista')
  #>>'{informe,periodo,modelo_evaluacion}'='vigente','Informe histórico conserva el modelo');
select pg_temp.exige(public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa',null,0::smallint,'vista')
  #>>'{informe,definitivo}'='false','El consolidado incompleto es provisional');
select pg_temp.rechazo('55000',$q$select public.gestionar_enlace_informe_qa(
  'costa-qa-m1','costa-qa',null,0::smallint,'crear','')$q$);
select pg_temp.rechazo('22023',$q$select public.gestionar_informe_aprendizaje(
  'costa-qa-ant-m1','costa-qa-anterior','costa-qa-anterior-t1',1::smallint,'vista')$q$);
select pg_temp.exige(public.consultar_certificado_tutoria('costa-qa-m1','costa-qa-t1')#>>'{grupo,curso_id}'='CUR-001',
  'Certificado académico autorizado');
select pg_temp.exige(public.consultar_certificado_tutoria('costa-qa-m6','anual')#>>'{grupo,curso_id}'='CUR-PREP',
  'Certificado anual de desarrollo autorizado');
select public.gestionar_certificado_publico('costa-qa-m6','costa-qa-t1','crear')->>'token' as cert_token \gset

select pg_temp.exige(public.datos_boletin_android('costa-qa','CUR-001','costa-qa-a','ASIG-001','costa-qa-t1','asistencia')
  #>>'{datos,sesiones,0,marcas_asistencia,0,estado}'='FJ','Asistencia conserva las marcas oficiales');
select pg_temp.exige(public.datos_boletin_android('costa-qa','CUR-001','costa-qa-a','ASIG-001','costa-qa-t1','notas')
  #>>'{datos,cuadernos,0,insumos,0,titulo}'='Actividad QA con nombre real','Boletín conserva nombres de actividades');
select pg_temp.exige(jsonb_array_length(public.datos_boletin_android('costa-qa','CUR-001','costa-qa-a','ASIG-001',null,'notas')
  ->'trimestres')=3,'Boletín anual usa los tres trimestres');
select pg_temp.exige(public.datos_boletin_android('costa-qa','CUR-PREP','costa-qa-a','ASIG-CIA','costa-qa-t1','desarrollo','costa-qa-m6')
  #>>'{datos,cuadernos,0,notas,costa-qa-m6,prep-identidad:observacion}'='Texto reservado A6',
  'El boletín de desarrollo conserva la observación del ámbito');
select public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'vista')
  ->>'revision' as reporte_revision \gset
select pg_temp.exige(public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'vista')
  #>>'{informe,insumos,0,titulo}'='Actividad QA con nombre real','Reporte de notas P1 del Android');
select pg_temp.rechazo('PT409',$q$select public.gestionar_enlace_reporte(
  'costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'crear','vista anticuada')$q$);
select public.gestionar_enlace_reporte('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'crear',:'reporte_revision')
  ->>'token' as reporte_token \gset
select pg_temp.exige(public.representantes_informe_android('costa-qa-m1')->0->>'correo'='representante.costa@example.test',
  'El directorio permite seleccionar al representante verificado');
select public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'vista')->>'revision' as informe_revision \gset
select public.gestionar_informe_aprendizaje('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'crear',
  '00000000-0000-4000-8000-000000002711',:'informe_revision')->>'token' as informe_token \gset
select public.gestionar_enlace_informe_qa('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'crear',:'informe_revision')
  ->>'token' as informe_qa \gset

select set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000002702',
  'session_id','00000000-0000-4000-8000-000000002702','role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.rechazo('42501',$q$select public.consultar_certificado_tutoria('costa-qa-m1','costa-qa-t1')$q$);
select pg_temp.rechazo('42501',$q$select public.nomina_informes('costa-qa','CUR-001','costa-qa-a')$q$);
select pg_temp.rechazo('42501',$q$select public.representantes_informe_android('costa-qa-m1')$q$);
select pg_temp.rechazo('42501',$q$select public.datos_boletin_android('costa-qa','CUR-001','costa-qa-a','ASIG-001','costa-qa-t1','notas')$q$);
select pg_temp.exige(public.gestionar_reporte_asignatura('costa-qa-m1','ASIG-002','costa-qa-t1',1::smallint,'vista')
  #>>'{informe,asignatura}'<> '', 'Docente sin tutoría consulta su asignatura');

reset role;
set local role anon;
select set_config('request.jwt.claims','{}',true);
select pg_temp.exige(public.leer_certificado_publico(:'cert_token')->>'estado'='vigente','Certificado desde receptor web');
select pg_temp.exige(strpos(public.leer_certificado_publico(:'cert_token')::text,'Texto reservado A6')=0,
  'La instantánea pública de Certificados carece de la observación');
select pg_temp.exige(public.leer_enlace_informe_qa(:'informe_qa')->>'estado'='vigente','El informe definitivo QA abre en la web');
select pg_temp.exige(public.leer_enlace_reporte(:'reporte_token')->>'estado'='vigente','El reporte parcial abre con su ruta web');
-- Tampoco se exponen boletines en las rutas públicas sin una sesión autorizada.
select pg_temp.exige(not has_function_privilege('public.datos_boletin_android(text,text,text,text,text,text,text)','EXECUTE'),
  'La consulta de boletín exige sesión Android');
reset role;

set local role authenticated;
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002711","session_id":"00000000-0000-4000-8000-00000000a603","role":"authenticated"}',true);
select pg_temp.exige(public.leer_informe_aprendizaje(:'informe_token')#>>'{informe,clase}'='parcial','El representante autorizado puede abrir el informe');
select set_config('request.jwt.claims',
  '{"sub":"00000000-0000-4000-8000-000000002712","session_id":"00000000-0000-4000-8000-00000000a604","role":"authenticated"}',true);
select pg_temp.exige(public.leer_informe_aprendizaje(:'informe_token') is null,'El enlace autenticado excluye otra cuenta');

reset role;
set local role android_docente;
select set_config('request.jwt.claims',jsonb_build_object('sub','00000000-0000-4000-8000-000000002701',
  'session_id','00000000-0000-4000-8000-000000002701','role','android_docente','client_id',:'client_id')::text,true);
select pg_temp.exige(public.gestionar_certificado_publico('costa-qa-m6','costa-qa-t1','revocar')='true','Revoca certificado');
select pg_temp.exige(public.gestionar_enlace_reporte('costa-qa-m1','ASIG-001','costa-qa-t1',1::smallint,'revocar')='true','Revoca reporte');
select pg_temp.exige(public.gestionar_enlace_informe_qa('costa-qa-m1','costa-qa','costa-qa-t1',1::smallint,'revocar')='true','Revoca informe público');
reset role;
set local role anon;
select set_config('request.jwt.claims','{}',true);
select pg_temp.exige(public.leer_certificado_publico(:'cert_token')->>'estado'='revocado','El certificado revocado dejó de abrir');
select pg_temp.exige(public.leer_enlace_reporte(:'reporte_token')->>'estado'='revocado','El reporte revocado dejó de abrir');
select pg_temp.exige(public.leer_enlace_informe_qa(:'informe_qa')->>'estado'='revocado','El informe revocado dejó de abrir');
rollback;
