-- Trusted server-side authorization helpers for account management.
create or replace function private.is_academic_admin_user(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from private.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = _user_id
      and ur.role in ('admin_general'::public.app_role, 'admin_institucional'::public.app_role)
      and ur.is_active and p.is_active
  );
$function$;

create or replace function private.is_teacher_account(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1 from private.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = _user_id
      and ur.role = 'docente'::public.app_role
      and ur.is_active and p.is_active
  )
  and not exists (
    select 1 from private.user_roles ur
    where ur.user_id = _user_id
      and ur.role in ('admin_general'::public.app_role, 'admin_institucional'::public.app_role)
      and ur.is_active
  );
$function$;

revoke all on function private.is_academic_admin_user(uuid) from public, anon, authenticated;
revoke all on function private.is_teacher_account(uuid) from public, anon, authenticated;
grant execute on function private.is_academic_admin_user(uuid) to service_role;
grant execute on function private.is_teacher_account(uuid) to service_role;
