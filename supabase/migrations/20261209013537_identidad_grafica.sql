insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('identidad-grafica', 'identidad-grafica', true, 5242880, array['image/png']);

create policy identidad_grafica_insert_admin
on storage.objects for insert to authenticated
with check (
  bucket_id = 'identidad-grafica'
  and name ~ '^(institucional|mineduc)/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]png$'
  and (select private.is_academic_admin())
);

alter table public.institucion
  add constraint institucion_logo_path_valido
    check (logo_path ~ '^institucional/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]png$'),
  add constraint institucion_logo_ministerio_path_valido
    check (logo_ministerio_path ~ '^mineduc/[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}[.]png$');

create function private.identidad_grafica_publica()
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
    'logo_path', logo_path, 'logo_ministerio_path', logo_ministerio_path
  )
  from public.institucion
  where singleton = true;
$$;

revoke all on function private.identidad_grafica_publica() from public, anon, authenticated;
grant execute on function private.identidad_grafica_publica() to anon, authenticated;

create function public.identidad_grafica_publica()
returns jsonb language sql stable security invoker set search_path = ''
return private.identidad_grafica_publica();

revoke all on function public.identidad_grafica_publica() from public, anon, authenticated;
grant execute on function public.identidad_grafica_publica() to anon, authenticated;
