do $$
begin
  if exists (select 1 from auth.users)
    and not exists (
      select 1 from private.user_roles r
      join public.profiles p on p.id = r.user_id and p.is_active
      join auth.users u on u.id = r.user_id and u.email_confirmed_at is not null
      where r.role = 'admin_general' and r.is_active
        and (u.banned_until is null or u.banned_until < now())
        and not private.is_account_restricted(r.user_id)
    )
  then
    raise exception 'Verifica y habilita explícitamente a un administrador general antes de continuar.';
  end if;
end;
$$;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function private.handle_new_user() from public, anon, authenticated, service_role;
