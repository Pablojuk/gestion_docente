create or replace function private.is_academic_admin_user(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select not private.is_account_restricted(_user_id)
    and exists (
      select 1 from private.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = _user_id
        and ur.role in ('admin_general'::public.app_role, 'admin_institucional'::public.app_role)
        and ur.is_active and p.is_active
    );
$function$;
