-- The academic schema is scoped to one institution per Supabase project.
alter table public.account_security_audit
  drop constraint account_security_audit_action_check,
  add constraint account_security_audit_action_check check (action in (
    'temporary_password_issued', 'email_changed', 'account_suspended', 'account_reactivated',
    'password_changed_by_user', 'teacher_access_enabled', 'recovery_requested',
    'sessions_revoked', 'email_change_requested', 'email_reconciled'
  ));

alter table private.account_operations
  drop constraint account_operations_action_check,
  add constraint account_operations_action_check check (action in (
    'suspend', 'reactivate', 'change_email', 'reset_password', 'recovery_email'
  ));

create table private.teacher_email_requests (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email text not null check (length(email) between 3 and 254),
  requested_at timestamptz not null default now()
);
alter table private.teacher_email_requests enable row level security;
revoke all on private.teacher_email_requests from public,anon,authenticated,service_role;

create or replace function public.verificar_sesion_cuenta(p_usuario uuid,p_sesion uuid,p_admin boolean)
returns boolean language sql stable security definer set search_path=''
as $$
  select private.sesion_vigente(p_usuario,p_sesion)
    and (not p_admin or (
      private.is_academic_admin_user(p_usuario) and not private.is_account_restricted(p_usuario)
    ));
$$;

create function public.gestionar_cuenta_docente(
  p_actor uuid,p_sesion uuid,p_target uuid,p_accion text,p_email text default null
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  ficha public.docentes%rowtype;
  cuenta auth.users%rowtype;
  pendiente text;
begin
  perform pg_advisory_xact_lock(hashtextextended('account:'||p_target::text,0));
  if not public.verificar_sesion_cuenta(p_actor,p_sesion,true) or p_actor=p_target
    or not private.is_teacher_account(p_target) then
    raise exception 'Cuenta no autorizada.' using errcode='42501';
  end if;
  select * into ficha from public.docentes where user_id=p_target for update;
  if not found then raise exception 'Cuenta sin ficha docente.' using errcode='42501'; end if;
  select * into cuenta from auth.users where id=p_target and deleted_at is null for share;
  if not found then raise exception 'Cuenta de Auth no disponible.' using errcode='42501'; end if;
  select email into pendiente from private.teacher_email_requests where user_id=p_target;
  if p_accion='consultar' then
    return jsonb_build_object('email',cuenta.email,'verified',cuenta.email_confirmed_at is not null,
      'suspended',coalesce(cuenta.banned_until>now(),false) or exists(
        select 1 from public.account_security_state where user_id=p_target and is_suspended),
      'email_pending',pendiente);
  end if;
  if exists(select 1 from private.account_operations where target=p_target and finished_at is null) then
    raise exception 'Finaliza primero la operación pendiente.' using errcode='23514';
  end if;
  if p_accion='revocar' then
    delete from auth.sessions where user_id=p_target;
    insert into public.account_security_audit(actor_user_id,target_user_id,action,reason)
      values(p_actor,p_target,'sessions_revoked','Revocación desde el directorio docente.');
  elsif p_accion='solicitar_correo' then
    if not ficha.activo or cuenta.email_confirmed_at is null or cuenta.banned_until>now()
      or private.is_account_restricted(p_target) or p_email is null
      or length(p_email)>254 or p_email !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
      or lower(p_email)=lower(cuenta.email) then
      raise exception 'La cuenta o el nuevo correo no permiten el cambio.' using errcode='22023';
    end if;
    insert into private.teacher_email_requests(user_id,email) values(p_target,p_email)
      on conflict(user_id) do update set email=excluded.email,requested_at=now()
      where teacher_email_requests.email<>excluded.email;
    if found then
      insert into public.account_security_audit(actor_user_id,target_user_id,action,reason)
        values(p_actor,p_target,'email_change_requested','Solicitud de confirmación por el titular.');
    end if;
  elsif p_accion='reconciliar' then
    if cuenta.email_confirmed_at is null or cuenta.email is null or (pendiente is not null and pendiente<>lower(cuenta.email)) then
      raise exception 'El titular aún debe confirmar el correo en Auth.' using errcode='23514';
    end if;
    update public.docentes set correo_contacto=lower(cuenta.email),updated_at=now()
      where id_docente=ficha.id_docente and correo_contacto is distinct from lower(cuenta.email);
    if found then
      insert into public.account_security_audit(actor_user_id,target_user_id,action,reason)
        values(p_actor,p_target,'email_reconciled','Correo verificado reconciliado desde Auth.');
    end if;
    delete from private.teacher_email_requests where user_id=p_target;
  else
    raise exception 'Acción no reconocida.' using errcode='22023';
  end if;
  return jsonb_build_object('completed',true);
end;
$$;
revoke all on function public.gestionar_cuenta_docente(uuid,uuid,uuid,text,text) from public,anon,authenticated;
grant execute on function public.gestionar_cuenta_docente(uuid,uuid,uuid,text,text) to service_role;

create function public.mi_cambio_correo_docente()
returns text language sql stable security definer set search_path=''
as $$
  select r.email from private.teacher_email_requests r
  join public.docentes d on d.user_id=r.user_id and d.activo
  join auth.users u on u.id=r.user_id
  where r.user_id=(select auth.uid()) and (select private.has_role('docente'))
    and lower(u.email) is distinct from r.email;
$$;
revoke all on function public.mi_cambio_correo_docente() from public,anon,authenticated;
grant execute on function public.mi_cambio_correo_docente() to authenticated;

create function private.proteger_baja_ficha_docente()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if old.user_id is not null or exists(
    select 1 from public.asignaciones_docente where docente_id=old.id_docente
  ) then
    raise exception 'La ficha tiene una cuenta o historial. Desactívala para conservar sus registros.' using errcode='23503';
  end if;
  return old;
end;
$$;
revoke all on function private.proteger_baja_ficha_docente() from public,anon,authenticated;
create trigger proteger_baja_ficha_docente before delete on public.docentes
for each row execute function private.proteger_baja_ficha_docente();

create or replace function public.finalizar_operacion_cuenta(p_id uuid,p_worker uuid,p_reason text,p_success boolean)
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
    when 'recovery_email' then 'recovery_requested'
    else 'temporary_password_issued' end,p_reason,jsonb_build_object('operation_id',p_id));
  update private.account_operations set finished_at=now(),worker=null,lease_until=null where id=p_id;
  return true;
end;
$$;
