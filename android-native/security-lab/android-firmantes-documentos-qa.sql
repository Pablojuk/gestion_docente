-- Usa únicamente los perfiles sintéticos de QA y revierte las sesiones de prueba.
begin;

do $$
declare
  tutor uuid;
  docente uuid;
  cliente uuid;
  sesion_tutor uuid := gen_random_uuid();
  sesion_docente uuid := gen_random_uuid();
begin
  select user_id into strict tutor from public.docentes where id_docente='a7-android-tutor';
  select user_id into strict docente from public.docentes where id_docente='a7-android-asignatura';
  select client_id into strict cliente from private.android_oauth_client;
  insert into auth.sessions(id,user_id,oauth_client_id,created_at,updated_at,not_after) values
    (sesion_tutor,tutor,cliente,now(),now(),now()+interval '5 minutes'),
    (sesion_docente,docente,cliente,now(),now(),now()+interval '5 minutes');
  perform set_config('prueba.tutor',jsonb_build_object('sub',tutor,'role','android_docente',
    'session_id',sesion_tutor,'client_id',cliente)::text,true);
  perform set_config('prueba.docente',jsonb_build_object('sub',docente,'role','android_docente',
    'session_id',sesion_docente,'client_id',cliente)::text,true);
  perform set_config('prueba.activos',(select count(*) from public.docentes where activo)::text,true);
end
$$;

set local role android_docente;
select set_config('request.jwt.claims',current_setting('prueba.tutor'),true) is not null;
do $$
declare
  opciones jsonb := public.firmantes_certificado_android('PER-2027-2028','CUR-001','a7-android-qa');
  previo jsonb := public.firmantes_documento_android('PER-2027-2028','CUR-001','a7-android-qa',null,true);
begin
  if jsonb_array_length(opciones->'opciones') is distinct from current_setting('prueba.activos')::int
    or previo->'rector' is distinct from opciones->'rector' or opciones#>>'{tutor,apellidos}' is null
    or previo->'opciones' is distinct from '[]'::jsonb
    or previo->'tutor' is distinct from opciones->'tutor' then
    raise exception 'El directorio, las firmas iniciales o el contrato de 0.1.8 no coinciden.';
  end if;
  if not exists(select from jsonb_array_elements(opciones->'opciones') o where o->>'id'='a7-android-asignatura')
    or exists(select from jsonb_array_elements(opciones->'opciones') o where o - array['id','nombres','apellidos','titulo'] <> '{}'::jsonb) then
    raise exception 'El directorio debe permitir otras firmas activas y devolver solo sus datos documentales.';
  end if;
end
$$;

select set_config('request.jwt.claims',current_setting('prueba.docente'),true) is not null;
do $$
declare
  opciones jsonb := public.firmantes_documento_android('PER-2027-2028','CUR-001','a7-android-qa','ASIG-002',false);
begin
  if jsonb_array_length(opciones->'opciones') is distinct from current_setting('prueba.activos')::int
    or opciones#>>'{docente,apellidos}' is null then
    raise exception 'El reporte y el boletín no conservan su directorio de la asignatura autorizada.';
  end if;
  begin
    perform public.firmantes_certificado_android('PER-2027-2028','CUR-001','a7-android-qa');
    raise exception 'Un docente sin tutoría obtuvo el directorio de certificados.';
  exception when insufficient_privilege then null; end;
  begin
    perform public.consultar_certificado_tutoria('a7-2027-a7-esc-a','anual');
    raise exception 'Ser elegible para firmar concedió acceso a certificados.';
  exception when insufficient_privilege then null; end;
  begin
    perform public.firmantes_documento_android('PER-2027-2028','CUR-001','a7-android-qa','ASIG-001',false);
    raise exception 'El docente consultó los firmantes de una asignatura ajena.';
  exception when insufficient_privilege then null; end;
end
$$;

reset role;
do $$
begin
  if has_function_privilege('anon','public.firmantes_certificado_android(text,text,text)','execute')
    or has_function_privilege('authenticated','public.firmantes_certificado_android(text,text,text)','execute') then
    raise exception 'El directorio de Android admitió una sesión ajena a su ámbito.';
  end if;
end
$$;

select 'Directorios activos, firmas iniciales, permisos y compatibilidad verificados' as resultado;
rollback;
