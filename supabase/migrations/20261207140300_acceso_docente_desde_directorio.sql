alter table public.account_security_audit
  drop constraint account_security_audit_action_check,
  add constraint account_security_audit_action_check check (action in (
    'temporary_password_issued', 'email_changed', 'account_suspended', 'account_reactivated',
    'password_changed_by_user', 'teacher_access_enabled'
  ));

create function private.habilitar_acceso_docente(
  p_actor uuid, p_sesion uuid, p_docente text, p_correo text, p_confirmar boolean
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_docente public.docentes%rowtype;
  v_usuario auth.users%rowtype;
  v_correo text := pg_catalog.lower(pg_catalog.btrim(p_correo));
  v_enlace boolean;
  v_vinculado boolean;
  v_nuevo_rol boolean;
begin
  perform 1 from auth.sessions s
  join private.user_roles r on r.user_id = s.user_id
  where s.id = p_sesion and s.user_id = p_actor and r.is_active
    and r.role in ('admin_general','admin_institucional')
  for share of s,r;
  if not found then
    raise exception using errcode = '42501', message = 'Solo Rectorado puede habilitar cuentas docentes.';
  end if;
  if p_confirmar is null or coalesce(char_length(v_correo),0) not between 3 and 254
    or v_correo !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception using errcode = 'P0001', message = 'Ingresa un correo electrónico válido.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('alta-docente:' || v_correo,0));
  select * into v_docente from public.docentes d where d.id_docente = p_docente for update;
  if not found or not v_docente.activo then
    raise exception using errcode = 'P0001', message = 'Debes seleccionar una ficha docente activa.';
  end if;

  select * into v_usuario from auth.users u
  where pg_catalog.lower(u.email) = v_correo and not coalesce(u.is_sso_user,false) and u.deleted_at is null
  for share;
  if not found then
    if v_docente.user_id is not null then
      raise exception using errcode = 'P0001', message = 'La ficha ya tiene una cuenta vinculada con otro correo.';
    end if;
    if p_confirmar then
      raise exception using errcode = 'P0001', message = 'No se pudo confirmar la cuenta. Revisa el correo e inténtalo nuevamente.';
    end if;
    return jsonb_build_object('crear',true);
  end if;
  v_vinculado := v_docente.user_id is not null;

  if (v_vinculado and v_docente.user_id <> v_usuario.id)
    or exists (select 1 from public.docentes d where d.user_id = v_usuario.id and d.id_docente <> p_docente)
    or (v_usuario.raw_app_meta_data ? 'ueeh_docente_alta' and
      (v_usuario.raw_app_meta_data->>'ueeh_docente_alta') is distinct from p_docente) then
    raise exception using errcode = 'P0001', message = 'El correo está asociado a otra ficha o la ficha ya tiene una cuenta distinta.';
  end if;
  if v_usuario.id = p_actor or exists (
    select 1 from private.user_roles r where r.user_id = v_usuario.id and r.is_active and r.role <> 'docente'
  ) then
    raise exception using errcode = 'P0001', message = 'Ese correo pertenece a una cuenta con otro rol institucional. Usa el correo del docente.';
  end if;
  if v_usuario.email_confirmed_at is null or v_usuario.banned_until > now() or exists (
    select 1 from public.account_security_state s where s.user_id = v_usuario.id and (s.is_suspended or s.must_change_password)
  ) or exists (
    select 1 from private.user_roles r where r.user_id = v_usuario.id and r.role = 'docente' and not r.is_active
  ) then
    raise exception using errcode = 'P0001', message = 'Esa cuenta ya existe y requiere revisar su confirmación o su estado de acceso.';
  end if;

  if p_confirmar then
    insert into private.user_roles (user_id, role, is_active, assigned_by)
    values (v_usuario.id,'docente',true,p_actor)
    on conflict (user_id,role) do nothing;
    v_nuevo_rol := found;
    if not exists (
      select 1 from private.user_roles r where r.user_id = v_usuario.id and r.role = 'docente' and r.is_active
    ) then
      raise exception using errcode = 'P0001', message = 'El rol docente está deshabilitado para esta cuenta.';
    end if;

    if not v_vinculado then
      update public.docentes set user_id = v_usuario.id, correo_contacto = v_correo, updated_at = now()
        where id_docente = p_docente;
    end if;
    if not v_vinculado or v_nuevo_rol then
      insert into public.account_security_audit (actor_user_id,target_user_id,action,reason,details)
      values (p_actor,v_usuario.id,'teacher_access_enabled','Alta de acceso desde el directorio docente.',
        jsonb_build_object('docente_id',p_docente));
    end if;
  end if;

  -- Solo se emiten enlaces para cuentas creadas aquí que aún no han iniciado sesión.
  v_enlace := (v_usuario.raw_app_meta_data->>'ueeh_docente_alta') = p_docente
    and v_usuario.last_sign_in_at is null;
  return jsonb_build_object('crear',false,'habilitada',p_confirmar or v_vinculado,'primer_ingreso',coalesce(v_enlace,false));
end;
$$;

create function public.habilitar_acceso_docente(
  p_actor uuid, p_sesion uuid, p_docente text, p_correo text, p_confirmar boolean
) returns jsonb language sql security invoker set search_path = ''
as $$
  select private.habilitar_acceso_docente(p_actor,p_sesion,p_docente,p_correo,p_confirmar)
$$;
revoke all on function public.habilitar_acceso_docente(uuid,uuid,text,text,boolean) from public,anon,authenticated;
revoke all on function private.habilitar_acceso_docente(uuid,uuid,text,text,boolean) from public,anon,authenticated;
grant usage on schema private to service_role;
grant execute on function public.habilitar_acceso_docente(uuid,uuid,text,text,boolean) to service_role;
grant execute on function private.habilitar_acceso_docente(uuid,uuid,text,text,boolean) to service_role;
