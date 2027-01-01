begin;

create extension if not exists pgcrypto with schema extensions;

create function private.proteger_administracion_sesiones()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  -- Las tareas de mantenimiento sin sesión de usuario siguen sujetas a los grants.
  if (auth.uid() is not null or current_setting('role',true) in ('anon','authenticated'))
    and not coalesce(private.is_academic_admin(),false) then
    raise exception 'Solo Rectorado puede preparar, crear o eliminar sesiones de asistencia.' using errcode='42501';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end
$$;
revoke all on function private.proteger_administracion_sesiones() from public,anon,authenticated;
create trigger proteger_administracion_sesiones before insert or delete on public.sesiones_asistencia
for each row execute function private.proteger_administracion_sesiones();

commit;
