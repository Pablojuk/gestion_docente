-- Solo en QA. Ejercita el mismo cierre con las dos sesiones y revierte todos los datos.
begin;

do $$
declare
  teacher uuid;
  tutor uuid;
  client uuid;
  admin uuid := gen_random_uuid();
  web_teacher uuid := gen_random_uuid();
  web_admin uuid := gen_random_uuid();
  app_teacher uuid := gen_random_uuid();
  app_tutor uuid := gen_random_uuid();
begin
  select user_id into strict teacher from public.docentes where id_docente='a7-android-asignatura';
  select user_id into strict tutor from public.docentes where id_docente='a7-android-tutor';
  select client_id into strict client from private.android_oauth_client;
  insert into auth.users(id,email,email_confirmed_at) values(admin,'cierre-sintetico@example.test',now());
  insert into public.profiles(id,full_name) values(admin,'Rectorado sintético') on conflict(id) do nothing;
  insert into private.user_roles(user_id,role) values(admin,'admin_institucional');
  insert into auth.sessions(id,user_id,oauth_client_id,created_at,updated_at,not_after) values
    (web_teacher,teacher,null,now(),now(),now()+interval '5 min'),
    (web_admin,admin,null,now(),now(),now()+interval '5 min'),
    (app_teacher,teacher,client,now(),now(),now()+interval '5 min'),
    (app_tutor,tutor,client,now(),now(),now()+interval '5 min');
  perform set_config('gc.admin',jsonb_build_object('sub',admin,'role','authenticated','session_id',web_admin)::text,true);
  perform set_config('gc.web',jsonb_build_object('sub',teacher,'role','authenticated','session_id',web_teacher)::text,true);
  perform set_config('gc.docente',jsonb_build_object('sub',teacher,'role','android_docente','session_id',app_teacher,'client_id',client)::text,true);
  perform set_config('gc.tutor',jsonb_build_object('sub',tutor,'role','android_docente','session_id',app_tutor,'client_id',client)::text,true);

  insert into public.periodos_lectivos(id_periodo,anio_inicio,anio_fin,fecha_inicio,fecha_fin,estado,modelo_evaluacion)
    values('QA-A7-CIERRE',2027,2028,'2027-05-03','2028-02-15','planificado','costa_2027');
  insert into public.trimestres(id_trimestre,periodo_id,numero,nombre)
    select 'qa-a7-cierre-t'||n,'QA-A7-CIERRE',n,'Trimestre '||n from generate_series(1,3) n;
  insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
    values('qa-a7-cierre-d','a7-android-asignatura','ASIG-002','CUR-001','a7-android-qa','QA-A7-CIERRE');
  insert into public.tutores_curso(periodo_id,curso_id,paralelo_id,docente_id)
    values('QA-A7-CIERRE','CUR-001','a7-android-qa','a7-android-tutor');
  insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id)
    select 'qa-a7-cierre-m',estudiante_id,'CUR-001','a7-android-qa','QA-A7-CIERRE'
    from public.matriculas where id_matricula='a7-2027-a7-esc-a';
  insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,revision,actualizado_por)
    select 'QA-A7-CIERRE','qa-a7-cierre-t'||n,'CUR-001','a7-android-qa','ASIG-002',
      '[{"id":"aporte-1","titulo":"Aporte 1","tipo":"aporte","parcial":1},{"id":"aporte-2","titulo":"Aporte 2","tipo":"aporte","parcial":2},{"id":"proyecto","titulo":"Proyecto","tipo":"proyecto"},{"id":"evaluacion","titulo":"Evaluación","tipo":"evaluacion"}]',
      '{"qa-a7-cierre-m":{"aporte-1":680,"aporte-2":680,"proyecto":680,"evaluacion":680}}',1,teacher
    from generate_series(1,3) n;
end
$$;

set local role android_docente;
select set_config('request.jwt.claims',current_setting('gc.docente'),true) is not null;

do $$
declare
  r jsonb := public.consultar_cierre_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002');
  s jsonb := public.firmantes_documento_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',false);
begin
  if r->>'estado' is distinct from 'borrador' or r->>'editable' is distinct from 'false'
     or r#>>'{filas,0,promedio}' is distinct from '680'
     or r#>>'{filas,0,definitiva}' is not null then raise exception 'Cierre previo incoherente: %',r; end if;
  if coalesce(jsonb_array_length(s->'opciones'),0)=0 or s#>>'{docente,apellidos}' is null then
    raise exception 'Faltan opciones de firma para el boletín.';
  end if;
  begin
    perform public.firmantes_documento_android('QA-A7-CIERRE','CUR-001','a7-android-qa',null,true);
    raise exception 'Un docente sin tutoría consultó las firmas del certificado.';
  exception when insufficient_privilege then null; end;
  begin
    perform public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',0,'{"qa-a7-cierre-m":720}');
    raise exception 'Se aceptó un supletorio en un período planificado.' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
end
$$;

select set_config('request.jwt.claims',current_setting('gc.tutor'),true) is not null;
do $$
declare f jsonb := public.firmantes_documento_android('QA-A7-CIERRE','CUR-001','a7-android-qa',null,true);
begin
  if f#>>'{tutor,apellidos}' is null or jsonb_array_length(f->'opciones') is distinct from 0 then
    raise exception 'Las firmas del certificado no quedaron reservadas.';
  end if;
  begin
    perform public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',0,'{"qa-a7-cierre-m":720}');
    raise exception 'La tutoría obtuvo permiso para una materia ajena.';
  exception when insufficient_privilege then null; end;
end
$$;

reset role;
update public.periodos_lectivos set estado='activo' where id_periodo='QA-A7-CIERRE';
set local role android_docente;
select set_config('request.jwt.claims',current_setting('gc.docente'),true) is not null;
do $$
begin
  begin
    perform public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',0,'{"qa-a7-cierre-m":720}');
    raise exception 'Se aceptó el guardado antes de abrir los supletorios.' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
end
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims',current_setting('gc.admin'),true) is not null;
select public.gestionar_cierre_anual('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002','abrir',0,null,null)->>'estado';

reset role;
set local role android_docente;
select set_config('request.jwt.claims',current_setting('gc.docente'),true) is not null;
do $$
declare r jsonb;
begin
  r := public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',1,'{"qa-a7-cierre-m":720}');
  if r#>>'{filas,0,supletorio}' is distinct from '720' or r#>>'{filas,0,definitiva}' is distinct from '700' then
    raise exception 'El resultado del supletorio no coincide con la regla oficial.';
  end if;
  begin
    perform public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',1,'{"qa-a7-cierre-m":720}');
    raise exception 'El reintento duplicó una operación ya confirmada.';
  exception when serialization_failure then null; end;
  begin
    perform public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',2,'{"fuera-del-grupo":800}');
    raise exception 'Se permitió guardar sobre una matrícula fuera del grupo.' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
end
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims',current_setting('gc.web'),true) is not null;
do $$
declare r jsonb;
begin
  r := public.gestionar_cierre_anual('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002','consultar',null,null,null);
  if r#>>'{filas,0,supletorio}' is distinct from '720' then raise exception 'La web no leyó el guardado de Android.'; end if;
  perform public.gestionar_cierre_anual('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002','guardar',2,'{"qa-a7-cierre-m":"NR"}',null);
end
$$;
select set_config('request.jwt.claims',current_setting('gc.admin'),true) is not null;
select public.gestionar_cierre_anual('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002','cerrar',3,null,null)->>'estado';

reset role;
set local role android_docente;
select set_config('request.jwt.claims',current_setting('gc.docente'),true) is not null;
do $$
declare r jsonb := public.consultar_cierre_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002');
begin
  if r->>'estado' is distinct from 'cerrado' or r#>>'{filas,0,supletorio}' is distinct from 'NR' then
    raise exception 'Android no reflejó la operación web y el cierre definitivo.';
  end if;
  begin
    perform public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',4,'{"qa-a7-cierre-m":750}');
    raise exception 'Se aceptó el guardado después del cierre definitivo.' using errcode='XX000';
  exception when sqlstate 'P0001' then null; end;
end
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims',current_setting('gc.admin'),true) is not null;
select public.gestionar_cierre_anual('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002','reabrir',4,null,'Verificación sintética QA')->>'estado';

reset role;
set local role android_docente;
select set_config('request.jwt.claims',current_setting('gc.docente'),true) is not null;
select public.guardar_supletorios_android('QA-A7-CIERRE','CUR-001','a7-android-qa','ASIG-002',5,'{"qa-a7-cierre-m":750}')#>>'{filas,0,supletorio}' = '750' as reabierto;
reset role;
select (count(*)=6) as seis_operaciones_sin_duplicados from private.historial_cierres_anuales where periodo_id='QA-A7-CIERRE';
rollback;
