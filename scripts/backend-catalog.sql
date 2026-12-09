-- Inventario de objetos de la aplicación. No consulta filas académicas.
with relaciones as (
  select c.oid, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity, c.reloptions,
    n.nspname as esquema, n.nspname || '.' || c.relname as objeto
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname in ('public','private') and c.relkind in ('r','p','v')
), entradas as (
  select 'relacion' tipo, objeto, jsonb_build_array(relkind, relrowsecurity, relforcerowsecurity, reloptions,
    case when relkind='v' then pg_get_viewdef(oid, false) end) valor from relaciones
  union all
  select 'columna', r.objeto || '.' || a.attname, jsonb_build_array(format_type(a.atttypid,a.atttypmod),
    a.attnotnull, a.attidentity, a.attgenerated, pg_get_expr(d.adbin,d.adrelid))
  from relaciones r join pg_attribute a on a.attrelid=r.oid
  left join pg_attrdef d on (d.adrelid,d.adnum)=(a.attrelid,a.attnum)
  where a.attnum>0 and not a.attisdropped
  union all
  select 'restriccion', r.objeto || '.' || c.conname, to_jsonb(pg_get_constraintdef(c.oid,false))
  from relaciones r join pg_constraint c on c.conrelid=r.oid
  union all
  select 'indice', r.objeto || '.' || c.relname, to_jsonb(pg_get_indexdef(i.indexrelid))
  from relaciones r join pg_index i on i.indrelid=r.oid join pg_class c on c.oid=i.indexrelid
  union all
  select 'politica', schemaname||'.'||tablename||'.'||policyname, jsonb_build_array(permissive, roles, cmd, qual, with_check)
  from pg_policies where schemaname in ('private','public') or (schemaname='storage' and policyname='identidad_grafica_insert_admin')
  union all
  select 'funcion', n.nspname || '.' || p.proname || '(' || oidvectortypes(p.proargtypes) || ')',
    jsonb_build_array(pg_get_functiondef(p.oid),
      has_function_privilege('anon',p.oid,'EXECUTE'),
      has_function_privilege('authenticated',p.oid,'EXECUTE'),
      has_function_privilege('service_role',p.oid,'EXECUTE'))
  from pg_proc p join pg_namespace n on n.oid=p.pronamespace
  where n.nspname in ('private','public') and p.prokind in ('f','p','w')
    and not exists (select 1 from pg_depend d where d.objid=p.oid and d.classid='pg_proc'::regclass and d.deptype='e')
  union all
  select 'privilegios', r.objeto || ':' || u.rol, jsonb_build_array(
    has_table_privilege(u.rol,r.oid,'SELECT'), has_table_privilege(u.rol,r.oid,'INSERT'),
    has_table_privilege(u.rol,r.oid,'UPDATE'), has_table_privilege(u.rol,r.oid,'DELETE'))
  from relaciones r cross join (values ('anon'), ('authenticated')) u(rol)
  union all
  select 'trigger', r.objeto || '.' || t.tgname, to_jsonb(pg_get_triggerdef(t.oid,false))
  from pg_trigger t join relaciones r on r.oid=t.tgrelid where not t.tgisinternal
  union all
  select 'trigger', 'auth.users.' || t.tgname, to_jsonb(pg_get_triggerdef(t.oid,false))
  from pg_trigger t where t.tgrelid='auth.users'::regclass and t.tgname='on_auth_user_created_profile'
  union all
  select 'enum', n.nspname || '.' || t.typname, jsonb_agg(e.enumlabel order by e.enumsortorder)
  from pg_enum e join pg_type t on t.oid=e.enumtypid join pg_namespace n on n.oid=t.typnamespace
  where n.nspname in ('private','public') group by n.nspname,t.typname
  union all
  select 'bucket', 'identidad-grafica', jsonb_build_array(public,file_size_limit,allowed_mime_types)
  from storage.buckets where id='identidad-grafica'
)
select tipo, objeto, encode(sha256(convert_to(valor::text,'UTF8')),'hex') as huella
from entradas order by tipo, objeto;
