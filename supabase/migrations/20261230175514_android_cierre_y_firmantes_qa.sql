-- Contratos de la aplicación Android institucional. Los RPC web, RLS y la administración del cierre se conservan.
create function private.guardar_supletorios_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_revision integer, p_notas jsonb
) returns jsonb language plpgsql security definer set search_path=''
as $$
begin
  if not coalesce(private.sesion_docente_android(),false) or not exists (
    select from public.asignaciones_docente a
    where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura)
      and a.activo and private.is_teacher_for_assignment(a.id_asignacion)
  ) then
    raise exception 'No tienes permiso para registrar este supletorio.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  return private.gestionar_cierre_anual(p_periodo,p_curso,p_paralelo,p_asignatura,'guardar',p_revision,p_notas,null);
end
$$;

create function public.guardar_supletorios_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_revision integer, p_notas jsonb
) returns jsonb language sql security invoker set search_path=''
return private.guardar_supletorios_android(p_periodo,p_curso,p_paralelo,p_asignatura,p_revision,p_notas);

create function private.firmantes_documento_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_certificado boolean
) returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  docente jsonb;
  tutor jsonb;
  rector text;
  directorio jsonb := '[]'::jsonb;
begin
  if p_certificado is null or not coalesce(private.sesion_docente_android(),false) then
    raise exception 'No tienes permiso para consultar las firmas.' using errcode='42501';
  end if;
  if p_certificado then
    if not coalesce(private.puede_gestionar_informe(p_periodo,p_curso,p_paralelo),false) then
      raise exception 'Solo la tutoría autorizada puede consultar las firmas del certificado.' using errcode='42501';
    end if;
  else
    select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo) into docente
    from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id and d.activo
    where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura)
      and a.activo and private.is_teacher_for_assignment(a.id_asignacion);
    if not found then
      raise exception 'No tienes permiso para consultar las firmas de este boletín.' using errcode='42501';
    end if;
    select coalesce(jsonb_agg(to_jsonb(f) order by f.apellidos,f.nombres,f.id),'[]') into directorio
    from private.listar_firmantes_documentos() f;
  end if;
  select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo) into tutor
  from public.tutores_curso t join public.docentes d on d.id_docente=t.docente_id and d.activo
  where (t.periodo_id,t.curso_id,t.paralelo_id)=(p_periodo,p_curso,p_paralelo);
  select i.rector into rector from public.institucion i where i.singleton;
  return jsonb_build_object('docente',docente,'tutor',tutor,'rector',rector,'opciones',directorio);
end
$$;

create function public.firmantes_documento_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_certificado boolean
) returns jsonb language sql stable security invoker set search_path=''
return private.firmantes_documento_android(p_periodo,p_curso,p_paralelo,p_asignatura,p_certificado);

revoke all on function private.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  public.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  private.firmantes_documento_android(text,text,text,text,boolean),public.firmantes_documento_android(text,text,text,text,boolean)
  from public,anon,authenticated,service_role;
grant execute on function private.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  public.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  private.firmantes_documento_android(text,text,text,text,boolean),public.firmantes_documento_android(text,text,text,text,boolean)
  to android_docente;
