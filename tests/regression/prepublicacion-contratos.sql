-- Solo lectura. Ejecutar después de aplicar las migraciones candidatas en el
-- destino Supabase aislado. Completar con pruebas de sesiones y operaciones.
with rpc_requeridos(nombre) as (
  values ('identificar_sesion_android'), ('revocar_sesion_android'),
    ('consultar_cierre_android'), ('consultar_agenda_android'),
    ('tutorias_asistencia_android'), ('guardar_asistencia_android'), ('ausencia_jornada'),
    ('listar_nomina_asistencia'), ('nomina_civica_costa'), ('nomina_informes'),
    ('consultar_proyecto_interdisciplinar'), ('datos_boletin_android'),
    ('representantes_informe_android'), ('guardar_supletorios_android'),
    ('firmantes_documento_android'), ('firmantes_certificado_android')
), rpc as (
  select 'RPC Android: ' || r.nombre as control,
    case
      when count(p.oid) = 0 then 'FALTA'
      when not coalesce(bool_or(has_function_privilege(to_regrole('android_docente'),p.oid,'EXECUTE')),false)
        then 'SIN EXECUTE PARA ANDROID'
      else 'OK'
    end as estado
  from rpc_requeridos r
  left join pg_proc p on p.proname=r.nombre and p.pronamespace='public'::regnamespace
  group by r.nombre
), configuracion as (
  select 'Modelo lectivo Costa' as control,
    case when exists (select 1 from information_schema.columns
      where table_schema='public' and table_name='periodos_lectivos' and column_name='modelo_evaluacion')
      then 'OK' else 'FALTA' end as estado
  union all
  select 'Storage: fotografías privadas JPEG, hasta 256 KiB',
    case when exists (select 1 from storage.buckets
      where id='fotografias-perfil' and not public and file_size_limit=262144
        and allowed_mime_types=array['image/jpeg']::text[])
      then 'OK' else 'FALTA' end
  union all
  select 'Storage: activa la política de fotografía propia',
    case when exists (select 1 from pg_policies
      where schemaname='storage' and tablename='objects' and policyname='foto_perfil_propia')
      then 'OK' else 'FALTA' end
)
select control, estado from rpc
union all
select control, estado from configuracion
order by 1;
