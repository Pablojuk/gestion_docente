-- Administrative account recovery and security controls.
-- The tables are intentionally inaccessible to anon/authenticated; only trusted server code may read/write them.

begin;

create table if not exists public.account_security_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  is_suspended boolean not null default false,
  must_change_password boolean not null default false,
  updated_by uuid,
  updated_at timestamptz not null default now()
);

alter table public.account_security_state enable row level security;
revoke all on table public.account_security_state from anon, authenticated;
grant all on table public.account_security_state to service_role;

create table if not exists public.account_security_audit (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid not null,
  target_user_id uuid not null,
  action text not null check (action in (
    'temporary_password_issued',
    'email_changed',
    'account_suspended',
    'account_reactivated',
    'password_changed_by_user'
  )),
  reason text not null check (char_length(btrim(reason)) between 8 and 500),
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists account_security_audit_target_created_idx
  on public.account_security_audit (target_user_id, created_at desc);

alter table public.account_security_audit enable row level security;
revoke all on table public.account_security_audit from anon, authenticated;
grant select, insert on table public.account_security_audit to service_role;

create or replace function private.is_account_restricted(_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select exists (
    select 1
    from public.account_security_state s
    where s.user_id = _user_id
      and (s.is_suspended or s.must_change_password)
  );
$function$;

revoke all on function private.is_account_restricted(uuid) from public, anon, authenticated;
grant execute on function private.is_account_restricted(uuid) to service_role;

create or replace function private.has_role(_role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select auth.uid()) is not null
    and not private.is_account_restricted((select auth.uid()))
    and exists (
      select 1
      from private.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = (select auth.uid())
        and ur.role = _role
        and ur.is_active
        and p.is_active
    );
$function$;

create or replace function private.has_any_role(_roles public.app_role[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $function$
  select (select auth.uid()) is not null
    and not private.is_account_restricted((select auth.uid()))
    and exists (
      select 1
      from private.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = (select auth.uid())
        and ur.role = any(_roles)
        and ur.is_active
        and p.is_active
    );
$function$;

create or replace function public.get_current_account_security_status()
returns table (
  is_suspended boolean,
  must_change_password boolean
)
language sql
stable
security definer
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

commit;
