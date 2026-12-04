-- Let each authenticated user read only their own account-security flags.
grant select on table public.account_security_state to authenticated;
drop policy if exists account_security_state_select_own on public.account_security_state;
create policy account_security_state_select_own
on public.account_security_state
for select
to authenticated
using (user_id = (select auth.uid()));

create or replace function public.get_current_account_security_status()
returns table (
  is_suspended boolean,
  must_change_password boolean
)
language sql
stable
security invoker
set search_path = ''
as $function$
  select
    coalesce(s.is_suspended, false),
    coalesce(s.must_change_password, false)
  from (select (select auth.uid()) as user_id) caller
  left join public.account_security_state s on s.user_id = caller.user_id
  where caller.user_id is not null;
$function$;

revoke all on function public.get_current_account_security_status() from public, anon;
grant execute on function public.get_current_account_security_status() to authenticated, service_role;
