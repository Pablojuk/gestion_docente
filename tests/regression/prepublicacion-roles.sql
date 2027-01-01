-- Solo lectura. Ejecutar en el destino Supabase de recuperación.
-- No comprueba SMTP, la configuración activa del hook ni un flujo de usuario.
with membresias_esperadas(miembro, rol) as (
  values ('authenticator', 'anon'), ('authenticator', 'authenticated'),
    ('authenticator', 'service_role'), ('authenticator', 'android_docente'),
    ('supabase_storage_admin', 'authenticator')
), miembros as (
  select e.miembro, e.rol, coalesce(m.set_option and not m.inherit_option and not m.admin_option, false) as cumple
  from membresias_esperadas e
  left join pg_roles g on g.rolname = e.miembro
  left join pg_roles r on r.rolname = e.rol
  left join pg_auth_members m on m.member = g.oid and m.roleid = r.oid
), tablas as (
  select c.oid, c.relname, c.relowner, c.relacl, n.oid as nsp
  from pg_class c
  join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'private'
    and c.relname in ('cierres_anuales_materia', 'contador_codigo_estudiante', 'historial_cierres_anuales')
), clientes as (
  select oid, rolname from pg_roles
  where rolname in ('anon', 'authenticated', 'android_docente', 'service_role',
    'authenticator', 'supabase_auth_admin', 'supabase_storage_admin')
), acl_expuestas as (
  select t.relname, c.rolname
  from tablas t cross join clientes c
  where has_any_column_privilege(c.oid, t.oid, 'SELECT,INSERT,UPDATE,REFERENCES')
    or has_table_privilege(c.oid, t.oid, 'DELETE,TRUNCATE,TRIGGER,MAINTAIN')
), checks as (
  select 'Membresía: ' || miembro || ' → ' || rol as control, bool_and(cumple) as cumple
  from miembros group by 1
  union all
  select 'Auth: acceso al hook',
    coalesce(has_schema_privilege(to_regrole('supabase_auth_admin'), 'public', 'USAGE')
      and has_function_privilege(to_regrole('supabase_auth_admin'),
        to_regprocedure('public.android_access_token_hook(jsonb)'), 'EXECUTE'), false)
  union all
  select 'Hook: sin ejecución para clientes',
    to_regprocedure('public.android_access_token_hook(jsonb)') is not null
    and not exists (
      select 1 from clientes c
      where c.rolname in ('anon', 'authenticated', 'android_docente')
        and has_function_privilege(c.oid, to_regprocedure('public.android_access_token_hook(jsonb)'), 'EXECUTE')
    )
  union all
  select 'Tablas privadas: presentes y sin ACL directa de aplicación',
    (select count(*) from tablas) = 3 and (select count(*) from clientes) = 7
    and not exists (select 1 from acl_expuestas)
    and not exists (
      select 1 from tablas t cross join lateral aclexplode(coalesce(t.relacl, acldefault('r',t.relowner))) a
      where a.grantee = 0
    )
)
select control, cumple from checks order by control;
