insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotografias-perfil', 'fotografias-perfil', false, 262144, array['image/jpeg']);

create function private.puede_gestionar_foto_perfil(p_ruta text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_ruta = (select auth.uid())::text || '/avatar.jpg'
    and (select private.sesion_vigente())
    and not private.is_account_restricted((select auth.uid()))
    and exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_active
    );
$$;

revoke all on function private.puede_gestionar_foto_perfil(text) from public, anon, authenticated;
grant execute on function private.puede_gestionar_foto_perfil(text) to authenticated;

create policy foto_perfil_propia on storage.objects
for all to authenticated
using (bucket_id = 'fotografias-perfil' and (select private.puede_gestionar_foto_perfil(name)))
with check (bucket_id = 'fotografias-perfil' and (select private.puede_gestionar_foto_perfil(name)));

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'android_docente') then
    grant usage on schema storage to android_docente;
    grant select, insert, update, delete on storage.objects to android_docente;
    grant select on storage.buckets to android_docente;
    grant execute on function private.puede_gestionar_foto_perfil(text) to android_docente;
    alter policy foto_perfil_propia on storage.objects to authenticated, android_docente;
  end if;
end;
$$;
