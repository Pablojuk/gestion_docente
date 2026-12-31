-- Verifica el escenario persistente de QA. Las marcas y sesiones de esta prueba se revierten.
begin;

do $$
declare
  docente uuid;
  cliente uuid;
  android uuid := gen_random_uuid();
  web uuid := gen_random_uuid();
begin
  select user_id into strict docente from public.docentes where id_docente='qa-android-asistencia' and activo;
  select client_id into strict cliente from private.android_oauth_client;
  insert into auth.sessions(id,user_id,oauth_client_id,created_at,updated_at,not_after) values
    (android,docente,cliente,now(),now(),now()+interval '5 minutes'),
    (web,docente,null,now(),now(),now()+interval '5 minutes');
  perform set_config('prueba.android',jsonb_build_object('sub',docente,'role','android_docente',
    'session_id',android,'client_id',cliente)::text,true);
  perform set_config('prueba.web',jsonb_build_object('sub',docente,'role','authenticated','session_id',web)::text,true);
end
$$;

set local role android_docente;
select set_config('request.jwt.claims',current_setting('prueba.android'),true) is not null;
do $$
declare
  p constant text := 'PER-2026-2027';
  d constant date := date '2026-12-30';
  f constant date := date '2027-01-06';
  clase jsonb;
  futura jsonb;
  marcas jsonb;
  primera text;
  sesion uuid;
  bloque uuid;
begin
  select a into strict clase from public.consultar_agenda_android(p,d,d) a
    where a->>'asignacion_id'='qa-android-asistencia-lengua' and a->>'propia'='true';
  if clase->>'estado_asistencia' is distinct from 'sesion_creada' or clase->>'habilitada' is distinct from 'true' then
    raise exception 'La sesión reservada para el teléfono debe estar habilitada y vacía.';
  end if;
  sesion := (clase->>'sesion_id')::uuid;
  bloque := (clase->>'bloque_id')::uuid;
  select jsonb_object_agg(id,jsonb_build_object('estado',(array['P','FI','FJ','AT'])[indice],'observacion','QA transaccional')),
         min(id)
  into marcas,primera
  from (
    select id,row_number() over(order by id)::int indice
    from public.listar_nomina_asistencia(p,'CUR-001','qa-android-asistencia','ASIG-002')
    where editable and exists(select from jsonb_array_elements(vigencias) v
      where d >= (v->>'desde')::date and ((v->>'hasta') is null or d < (v->>'hasta')::date))
  ) alumnos;
  if (select count(*) from jsonb_object_keys(marcas))<>4 then
    raise exception 'Debe haber cuatro matrículas sintéticas vigentes.';
  end if;
  select a into strict futura from public.consultar_agenda_android(p,f,f) a where a->>'asignacion_id'='qa-android-asistencia-lengua';
  if futura->>'sesion_id' is not null then raise exception 'La clase futura no debe tener registros.'; end if;
  if f > (now() at time zone 'America/Guayaquil')::date then
    begin
      perform public.guardar_asistencia_android((futura->>'bloque_id')::uuid,f,sesion,'marcar',0,marcas);
      raise exception 'El servidor permitió escribir sobre una fecha futura.';
    exception when invalid_parameter_value then null; end;
  end if;
  begin
    perform public.guardar_asistencia_android(bloque,date '2026-05-03',sesion,'marcar',0,marcas);
    raise exception 'El servidor permitió registrar antes del inicio oficial.';
  exception when insufficient_privilege then null; end;
  if public.guardar_asistencia_android(bloque,d,sesion,'marcar',0,marcas) is distinct from 1 then
    raise exception 'No se guardaron las cuatro marcas.';
  end if;
  perform set_config('prueba.bloque',bloque::text,true);
  perform set_config('prueba.sesion',sesion::text,true);
  perform set_config('prueba.primera',primera,true);
end
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims',current_setting('prueba.web'),true) is not null;
do $$
begin
  if (select array_agg(estado order by estado) from public.marcas_asistencia
      where sesion_id=current_setting('prueba.sesion')::uuid) is distinct from array['AT','FI','FJ','P'] then
    raise exception 'La sesión web no ve las cuatro marcas del RPC Android.';
  end if;
end
$$;

reset role;
set local role android_docente;
select set_config('request.jwt.claims',current_setting('prueba.android'),true) is not null;
do $$
declare
  b uuid := current_setting('prueba.bloque')::uuid;
  s uuid := current_setting('prueba.sesion')::uuid;
  correccion jsonb := jsonb_build_object(current_setting('prueba.primera'),jsonb_build_object('estado','AT','observacion','Corrección QA'));
begin
  if public.guardar_asistencia_android(b,date '2026-12-30',s,'marcar',1,correccion) is distinct from 2 then
    raise exception 'No se confirmó la corrección.';
  end if;
  begin
    perform public.guardar_asistencia_android(b,date '2026-12-30',s,'marcar',1,correccion);
    raise exception 'Se aceptó una revisión desactualizada.';
  exception when serialization_failure then null; end;
end
$$;

reset role;
set local role authenticated;
select set_config('request.jwt.claims',current_setting('prueba.web'),true) is not null;
do $$
begin
  if (select array_agg(estado order by estado) from public.marcas_asistencia
      where sesion_id=current_setting('prueba.sesion')::uuid) is distinct from array['AT','AT','FI','FJ'] then
    raise exception 'La web no refleja la corrección o duplicó una marca.';
  end if;
end
$$;

reset role;
select 'P, FI, FJ, AT, revisión, corrección y lectura web verificados; las marcas se revierten' as resultado;
rollback;
