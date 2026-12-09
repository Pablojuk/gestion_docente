create or replace function public.account_management_is_admin(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_academic_admin_user(_user_id);
$function$;

create or replace function public.account_management_is_teacher(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select private.is_teacher_account(_user_id);
$function$;

revoke all on function public.account_management_is_admin(uuid) from public, anon, authenticated;
revoke all on function public.account_management_is_teacher(uuid) from public, anon, authenticated;
grant execute on function public.account_management_is_admin(uuid) to service_role;
grant execute on function public.account_management_is_teacher(uuid) to service_role;
