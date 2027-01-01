-- Aplicar primero a una copia aislada. No forma parte de las migraciones de producción.
create role android_docente nologin noinherit;
grant android_docente to authenticator;
grant usage on schema public, private to android_docente;

create table private.android_oauth_client (
  singleton boolean primary key default true check (singleton),
  client_id uuid not null unique references auth.oauth_clients(id) on delete cascade
);
alter table private.android_oauth_client enable row level security;
revoke all on private.android_oauth_client from public, anon, authenticated, service_role;

create function private.android_perfil_activo(p_usuario uuid)
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (
    select from public.profiles p
    join private.user_roles r on r.user_id=p.id and r.is_active and r.role='docente'
    where p.id=p_usuario and p.is_active
  ) and not private.is_account_restricted(p_usuario)
    and exists (select from public.docentes d where d.user_id=p_usuario and d.activo);
$$;
revoke all on function private.android_perfil_activo(uuid) from public, anon, authenticated, service_role;

-- El hook se ejecuta dentro de la transacción de GoTrue. app_metadata y user_metadata
-- no se utilizan para determinar el ámbito. Las sesiones web conservan sus claims.
create function public.android_access_token_hook(event jsonb)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  claim jsonb := event->'claims';
  client uuid;
  actor uuid := (event->>'user_id')::uuid;
begin
  select s.oauth_client_id into client from auth.sessions s
    where s.id=(claim->>'session_id')::uuid and s.user_id=actor;
  if client is null and claim->>'client_id' is null then
    return event;
  end if;
  if client is null or claim->>'client_id' is distinct from client::text
    or not exists (
      select from private.android_oauth_client c join auth.oauth_clients a on a.id=c.client_id
      where c.client_id=client and a.deleted_at is null
    )
    or not private.android_perfil_activo(actor)
    or not private.sesion_vigente(actor,(claim->>'session_id')::uuid) then
    return jsonb_build_object('error',jsonb_build_object('http_code',403,
      'message','Se requiere un perfil docente activo.'));
  end if;
  return jsonb_set(event,'{claims,role}',to_jsonb('android_docente'::text));
end;
$$;
revoke all on function public.android_access_token_hook(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.android_access_token_hook(jsonb) to supabase_auth_admin;

create function private.android_sesion_id()
returns uuid language sql stable set search_path=''
as $$
  select case when (select auth.jwt()->>'session_id') ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
    then (select auth.jwt()->>'session_id')::uuid end;
$$;
revoke all on function private.android_sesion_id() from public, anon, authenticated, service_role;

create function private.sesion_docente_android()
returns boolean language sql stable security definer set search_path=''
as $$
  select coalesce(auth.jwt()->>'role'='android_docente', false)
    and private.sesion_vigente()
    and private.android_perfil_activo(auth.uid())
    and exists (
      select from auth.sessions s join private.android_oauth_client c on c.client_id=s.oauth_client_id
      join auth.oauth_clients a on a.id=c.client_id and a.deleted_at is null
      where s.id=(select private.android_sesion_id()) and s.user_id=auth.uid()
        and c.client_id::text=auth.jwt()->>'client_id'
    );
$$;
revoke all on function private.sesion_docente_android() from public, anon, authenticated, service_role;
grant execute on function private.sesion_docente_android() to android_docente;

create or replace function private.roles_de_sesion()
returns table(role public.app_role) language sql stable security definer set search_path=''
as $$
  select r.role from private.user_roles r
  join public.profiles p on p.id=r.user_id and p.is_active
  where r.user_id=(select auth.uid()) and r.is_active and (select private.sesion_vigente())
    and not private.is_account_restricted((select auth.uid()))
    and (
      (r.role='docente' and (select private.sesion_docente_android()))
      or ((select auth.jwt()->>'role') is distinct from 'android_docente' and (select auth.jwt()->>'client_id') is null
        and exists (select from auth.sessions s
          where s.id=(select private.android_sesion_id()) and s.user_id=(select auth.uid())
            and s.oauth_client_id is null))
    )
$$;

create or replace function private.has_any_role(_roles public.app_role[])
returns boolean language sql stable security definer set search_path=''
as $$
  select exists (select from private.roles_de_sesion() r where r.role=any(_roles));
$$;

-- Accounts and provisioning Edge Functions also check session scope when using service_role.
create or replace function public.verificar_sesion_cuenta(p_usuario uuid,p_sesion uuid,p_admin boolean)
returns boolean language sql stable security definer set search_path=''
as $$
  select private.sesion_vigente(p_usuario,p_sesion)
    and exists (select from auth.sessions s where s.id=p_sesion and s.user_id=p_usuario
      and s.oauth_client_id is null)
    and (not p_admin or (
      private.is_academic_admin_user(p_usuario) and not private.is_account_restricted(p_usuario)
    ));
$$;

create function public.identificar_sesion_android()
returns jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not private.sesion_docente_android() then
    raise exception 'La sesión docente perdió su autorización.' using errcode='42501';
  end if;
  return (
    select jsonb_build_object('id',u.id,'email',u.email,'teacher_id',d.id_docente,
      'name',concat_ws(' ',d.nombres,d.apellidos))
    from public.docentes d join auth.users u on u.id=d.user_id
    where d.activo and u.id=auth.uid()
  );
end;
$$;

create function public.revocar_sesion_android()
returns void language sql security definer set search_path=''
as $$
  delete from auth.sessions s using private.android_oauth_client c
  where s.id=(select private.android_sesion_id()) and s.user_id=auth.uid()
    and s.oauth_client_id=c.client_id and c.client_id::text=auth.jwt()->>'client_id'
    and auth.jwt()->>'role'='android_docente';
$$;

create function public.consultar_cierre_android(p_periodo text,p_curso text,p_paralelo text,p_asignatura text)
returns jsonb language sql security definer set search_path=''
as $$
  select private.gestionar_cierre_anual(p_periodo,p_curso,p_paralelo,p_asignatura,
    'consultar',null,null,null);
$$;

revoke all on function public.identificar_sesion_android(), public.revocar_sesion_android(),
  public.consultar_cierre_android(text,text,text,text) from public, anon, authenticated, service_role;

grant execute on function public.identificar_sesion_android(), public.revocar_sesion_android(),
  public.consultar_cierre_android(text,text,text,text),
  public.roles_de_sesion(), private.roles_de_sesion(),
  public.consultar_horario(text,date,date),
  public.listar_nomina_asistencia(text,text,text,text), private.listar_nomina_asistencia(text,text,text,text),
  public.gestionar_detalle_notas(text,text,text,text,text), private.gestionar_detalle_notas(text,text,text,text,text),
  public.guardar_asistencia_horario(uuid,date,uuid,text,integer,jsonb),
  public.guardar_cuaderno_por_insumos(text,text,text,text,text,integer,jsonb,jsonb),
  public.guardar_cuaderno_con_mejoras(text,text,text,text,text,integer,jsonb,jsonb,jsonb),
  private.guardar_cuaderno_y_mejoras(text,text,text,text,text,integer,jsonb,jsonb,jsonb),
  public.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb),
  private.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb)
to android_docente;

-- Evalúa la identidad desde funciones locales. El rol Android carece de acceso
-- directo al esquema auth, incluso en una instalación administrada de Supabase.
create function private.android_cuenta()
returns uuid language sql stable security definer set search_path=''
as $$
  select auth.uid() where private.sesion_docente_android();
$$;

create function private.android_puede_consultar_grupo(p_periodo text,p_curso text,p_paralelo text,p_asignatura text)
returns boolean language sql stable security definer set search_path=''
as $$
  select private.sesion_docente_android()
    and private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura);
$$;

revoke all on function private.android_cuenta(),
  private.android_puede_consultar_grupo(text,text,text,text) from public, anon, authenticated, service_role;
grant execute on function private.android_cuenta(), private.is_teacher_for_assignment(text),
  private.android_puede_consultar_grupo(text,text,text,text) to android_docente;

grant select on public.docentes, public.periodos_lectivos, public.institucion, public.asignaciones_docente,
  public.cursos, public.paralelos, public.asignaturas, public.trimestres, public.historial_documental,
  public.sesiones_asistencia, public.marcas_asistencia, public.cuadernos_por_insumos to android_docente;

create policy lectura_android on public.docentes for select to android_docente
  using (user_id=(select private.android_cuenta()) and activo);
create policy lectura_android on public.asignaciones_docente for select to android_docente
  using (private.is_teacher_for_assignment(id_asignacion));
create policy lectura_android on public.historial_documental for select to android_docente
  using (usuario_id=(select private.android_cuenta()));
create policy lectura_android on public.sesiones_asistencia for select to android_docente
  using (private.android_puede_consultar_grupo(periodo_id,curso_id,paralelo_id,asignatura_id));
create policy lectura_android on public.cuadernos_por_insumos for select to android_docente
  using (private.android_puede_consultar_grupo(periodo_id,curso_id,paralelo_id,asignatura_id));
create policy lectura_android on public.marcas_asistencia for select to android_docente
  using (exists (select from public.sesiones_asistencia s where s.id=sesion_id));

-- Los catálogos compartidos son de lectura para las sesiones docentes activas.
do $$
declare
  catalogo text;
begin
  foreach catalogo in array array['periodos_lectivos','institucion','cursos','paralelos','asignaturas','trimestres']
  loop
    execute format('create policy lectura_android on public.%I for select
      to android_docente using ((select private.sesion_docente_android()))',catalogo);
  end loop;
end;
$$;
