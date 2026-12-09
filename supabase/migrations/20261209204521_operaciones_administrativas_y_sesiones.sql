create function private.sesion_vigente(p_usuario uuid,p_sesion uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists(
    select 1 from auth.sessions s join auth.users u on u.id=s.user_id
    where s.id=p_sesion and s.user_id=p_usuario and (s.not_after is null or s.not_after>now())
      and (u.banned_until is null or u.banned_until<=now())
  )
$$;
revoke all on function private.sesion_vigente(uuid,uuid) from public,anon,authenticated,service_role;

create function private.sesion_vigente()
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.sesion_vigente((select auth.uid()),
    case when (select auth.jwt()->>'session_id') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then (select auth.jwt()->>'session_id')::uuid end)
$$;
revoke all on function private.sesion_vigente() from public,anon,authenticated,service_role;

create or replace function private.has_role(_role public.app_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.has_any_role(array[_role]);
$$;

create or replace function private.has_any_role(_roles public.app_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select private.sesion_vigente())
    and not private.is_account_restricted((select auth.uid()))
    and exists (
      select 1 from private.user_roles ur join public.profiles p on p.id=ur.user_id and p.is_active
      where ur.user_id=(select auth.uid()) and ur.is_active and ur.role=any(_roles)
    );
$$;

create function private.roles_de_sesion()
returns table(role public.app_role) language sql stable security definer set search_path = ''
as $$
  select r.role from private.user_roles r
  join public.profiles p on p.id=r.user_id and p.is_active
  where r.user_id=(select auth.uid()) and r.is_active and (select private.sesion_vigente())
    and not private.is_account_restricted((select auth.uid()))
$$;
create function public.roles_de_sesion()
returns table(role public.app_role) language sql stable security invoker set search_path = ''
as $$ select * from private.roles_de_sesion() $$;
revoke all on function private.roles_de_sesion(),public.roles_de_sesion() from public,anon,authenticated;
grant execute on function private.roles_de_sesion(),public.roles_de_sesion() to authenticated;

create function public.verificar_sesion_cuenta(p_usuario uuid,p_sesion uuid,p_admin boolean)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.sesion_vigente(p_usuario,p_sesion)
    and (not p_admin or private.is_academic_admin_user(p_usuario));
$$;
revoke all on function public.verificar_sesion_cuenta(uuid,uuid,boolean) from public,anon,authenticated;
grant execute on function public.verificar_sesion_cuenta(uuid,uuid,boolean) to service_role;

create or replace function public.habilitar_acceso_docente(
  p_actor uuid, p_sesion uuid, p_docente text, p_correo text, p_confirmar boolean
) returns jsonb language plpgsql security invoker set search_path = ''
as $$
begin
  if not public.verificar_sesion_cuenta(p_actor,p_sesion,true) then
    raise exception 'La sesión administrativa perdió su autorización.' using errcode='42501';
  end if;
  return private.habilitar_acceso_docente(p_actor,p_sesion,p_docente,p_correo,p_confirmar);
end;
$$;

-- Todos los cambios institucionales de rol pasan por este bloqueo transaccional.
create or replace function private.assign_user_role(_user_id uuid,_role public.app_role,_is_active boolean default true)
returns void language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('rol-administrativo-institucional',0));
  if not private.has_role('admin_general') and (
    not private.has_role('admin_institucional') or _role not in ('docente','personal','consulta')
  ) then
    raise exception 'No tienes permisos para asignar este rol.' using errcode='42501';
  end if;
  if _role in ('admin_general','admin_institucional') and _is_active then
    perform pg_advisory_xact_lock(hashtextextended('account:'||_user_id::text,0));
    if exists(select 1 from private.account_operations where target=_user_id and finished_at is null) then
      raise exception 'Finaliza la operación de cuenta antes de conceder privilegios.' using errcode='23514';
    end if;
  end if;
  if not exists(select 1 from auth.users where id=_user_id) then
    raise exception 'El usuario indicado no existe en Auth.' using errcode='22023';
  end if;
  if _role='admin_general' and not _is_active
    and exists(select 1 from private.user_roles where user_id=_user_id and role='admin_general' and is_active)
    and not exists (
      select 1 from private.user_roles r join public.profiles p on p.id=r.user_id and p.is_active
      join auth.users u on u.id=r.user_id and u.email_confirmed_at is not null
      where r.role='admin_general' and r.is_active and r.user_id<>_user_id
        and (u.banned_until is null or u.banned_until<=now()) and not private.is_account_restricted(r.user_id)
    ) then
    raise exception 'Se requiere otro administrador general operativo.' using errcode='23514';
  end if;
  insert into private.user_roles(user_id,role,is_active,assigned_by,assigned_at)
  values (_user_id,_role,_is_active,auth.uid(),now())
  on conflict (user_id,role) do update set is_active=excluded.is_active,assigned_by=excluded.assigned_by,assigned_at=excluded.assigned_at;
end;
$$;

alter table public.account_security_state add column if not exists password_reset_stamp bytea;
-- Evita exponer la huella técnica al selector REST de la ficha propia.
revoke select on public.account_security_state from authenticated;
grant select(user_id,is_suspended,must_change_password,updated_at,updated_by) on public.account_security_state to authenticated;

create table private.account_operations (
  id uuid primary key,
  actor uuid not null,
  target uuid not null,
  action text not null check(action in ('suspend','reactivate','change_email','reset_password')),
  fingerprint text not null check(fingerprint~'^[0-9a-f]{64}$'),
  worker uuid,
  lease_until timestamptz,
  created_at timestamptz not null default now(),
  finished_at timestamptz
);
alter table private.account_operations enable row level security;
revoke all on private.account_operations from public,anon,authenticated,service_role;
create unique index account_operations_pending on private.account_operations(target) where finished_at is null;

create function public.iniciar_operacion_cuenta(
  p_id uuid,p_actor uuid,p_sesion uuid,p_target uuid,p_action text,p_fingerprint text,p_worker uuid
) returns text language plpgsql security definer set search_path = ''
as $$
declare
  anterior private.account_operations%rowtype;
begin
  perform pg_advisory_xact_lock(hashtextextended('account:'||p_target::text,0));
  if not public.verificar_sesion_cuenta(p_actor,p_sesion,true)
    or not private.is_teacher_account(p_target) or p_actor=p_target then
    raise exception 'Cuenta u operación no autorizada.' using errcode='42501';
  end if;
  select * into anterior from private.account_operations where id=p_id for update;
  if found then
    if (anterior.actor,anterior.target,anterior.action,anterior.fingerprint)
      is distinct from (p_actor,p_target,p_action,p_fingerprint) then
      return 'conflict';
    end if;
    if anterior.finished_at is not null then return 'completed'; end if;
    if anterior.lease_until>now() then return 'busy'; end if;
  else
    if exists(select 1 from private.account_operations where target=p_target and finished_at is null) then return 'busy'; end if;
    if p_action='reset_password' and exists(
      select 1 from public.account_security_state where user_id=p_target and is_suspended
    ) then return 'suspended'; end if;
    insert into private.account_operations(id,actor,target,action,fingerprint)
    values(p_id,p_actor,p_target,p_action,p_fingerprint);
  end if;
  update private.account_operations set worker=p_worker,lease_until=now()+interval '10 minutes' where id=p_id;
  if p_action='suspend' or p_action='reset_password' then
    insert into public.account_security_state(user_id,is_suspended,must_change_password,updated_by)
    values(p_target,p_action='suspend',p_action='reset_password',p_actor)
    on conflict(user_id) do update set
      is_suspended=excluded.is_suspended or account_security_state.is_suspended,
      must_change_password=excluded.must_change_password or account_security_state.must_change_password,
      updated_by=excluded.updated_by,updated_at=now();
  end if;
  return 'acquired';
end;
$$;

create function public.finalizar_operacion_cuenta(p_id uuid,p_worker uuid,p_reason text,p_success boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare
  op private.account_operations%rowtype;
begin
  select * into op from private.account_operations where id=p_id for update;
  if op.worker is distinct from p_worker or op.finished_at is not null then return false; end if;
  if not p_success then
    update private.account_operations set worker=null,lease_until=null where id=p_id;
    return true;
  end if;
  if op.action='reactivate' then
    update public.account_security_state set is_suspended=false,updated_by=op.actor,updated_at=now()
    where user_id=op.target;
  elsif op.action='reset_password' then
    update public.account_security_state
    set password_reset_stamp=(select sha256(convert_to(encrypted_password,'UTF8')) from auth.users where id=op.target)
    where user_id=op.target;
  end if;
  insert into public.account_security_audit(actor_user_id,target_user_id,action,reason,details)
  values (op.actor,op.target,case op.action when 'suspend' then 'account_suspended'
    when 'reactivate' then 'account_reactivated' when 'change_email' then 'email_changed'
    else 'temporary_password_issued' end,p_reason,jsonb_build_object('operation_id',p_id));
  update private.account_operations set finished_at=now(),worker=null,lease_until=null where id=p_id;
  return true;
end;
$$;

create function public.completar_renovacion_cuenta(p_usuario uuid,p_sesion uuid)
returns boolean language plpgsql security definer set search_path = ''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('account:'||p_usuario::text,0));
  if not private.sesion_vigente(p_usuario,p_sesion)
    or exists(select 1 from private.account_operations where target=p_usuario and finished_at is null) then
    return false;
  end if;
  update public.account_security_state s
  set must_change_password=false,password_reset_stamp=null,updated_by=p_usuario,updated_at=now()
  from auth.users u where u.id=p_usuario and s.user_id=u.id and not s.is_suspended and s.must_change_password
    and s.password_reset_stamp is not null and u.encrypted_password is not null
    and s.password_reset_stamp<>sha256(convert_to(u.encrypted_password,'UTF8'));
  if not found then return false; end if;
  insert into public.account_security_audit(actor_user_id,target_user_id,action,reason,details)
  values(p_usuario,p_usuario,'password_changed_by_user','El docente completó el cambio obligatorio.',
    jsonb_build_object('source','required_first_login'));
  return true;
end;
$$;
revoke all on function public.iniciar_operacion_cuenta(uuid,uuid,uuid,uuid,text,text,uuid),
  public.finalizar_operacion_cuenta(uuid,uuid,text,boolean),public.completar_renovacion_cuenta(uuid,uuid) from public,anon,authenticated;
grant execute on function public.iniciar_operacion_cuenta(uuid,uuid,uuid,uuid,text,text,uuid),
  public.finalizar_operacion_cuenta(uuid,uuid,text,boolean),public.completar_renovacion_cuenta(uuid,uuid) to service_role;
