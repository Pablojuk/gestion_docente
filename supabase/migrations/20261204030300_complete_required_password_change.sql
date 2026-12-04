create or replace function public.complete_required_password_change()
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  caller_id uuid := (select auth.uid());
begin
  if caller_id is null then
    raise exception 'No hay una sesión autenticada.';
  end if;

  update public.account_security_state
  set must_change_password = false,
      updated_at = now(),
      updated_by = caller_id
  where user_id = caller_id
    and is_suspended = false
    and must_change_password = true;

  if not found then
    raise exception 'La cuenta no requiere cambio de contraseña o está suspendida.';
  end if;

  insert into public.account_security_audit (
    actor_user_id, target_user_id, action, reason, details
  ) values (
    caller_id, caller_id, 'password_changed_by_user',
    'El docente completó el cambio obligatorio de contraseña.',
    jsonb_build_object('source', 'required_first_login')
  );
end;
$function$;

revoke all on function public.complete_required_password_change() from public, anon;
grant execute on function public.complete_required_password_change() to authenticated, service_role;
