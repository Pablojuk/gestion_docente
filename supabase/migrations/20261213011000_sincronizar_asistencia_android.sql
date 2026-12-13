-- Ledger privado, sin purga. El comprobante y la asistencia comparten transacción.
create table private.asistencia_android_operaciones (
  usuario uuid not null,
  operacion uuid not null,
  huella text not null check (huella ~ '^[0-9a-f]{64}$'),
  sesion uuid not null,
  revision integer not null,
  aplicado_en timestamptz not null,
  primary key (usuario, operacion)
);
alter table private.asistencia_android_operaciones enable row level security;
revoke all on private.asistencia_android_operaciones from public, anon, authenticated;

create function public.sincronizar_asistencia_android_v1(p_operacion uuid,p_captura text,p_huella text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := auth.uid();
  entrada jsonb;
  recibo private.asistencia_android_operaciones%rowtype;
  accion text;
  bloque uuid;
  sesion uuid;
  fecha date;
  revision integer;
  clase record;
  asignacion record;
begin
  if actor is null or not coalesce(private.has_role('docente'),false) then
    raise exception 'Acceso denegado' using errcode='42501';
  end if;
  if p_operacion is null or p_captura is null or octet_length(p_captura)>245760 or
      p_huella is distinct from encode(sha256(convert_to(p_captura,'UTF8')),'hex') then
    return jsonb_build_object('status','rejected','reason','invalid_capture');
  end if;
  begin
    entrada := p_captura::jsonb;
    accion := entrada->>'action';
    bloque := (entrada->>'bloque_id')::uuid;
    fecha := (entrada->>'fecha')::date;
    sesion := (entrada->>'session')::uuid;
    revision := (entrada->>'revision')::integer;
  exception when data_exception then
    return jsonb_build_object('status','rejected','reason','invalid_capture');
  end;
  if (entrada->>'version') is distinct from '1' or
      (entrada->>'account') is distinct from actor::text or
      not exists (select 1 from public.institucion i where i.id_institucion=entrada->>'institution') or
      accion is null or accion not in ('crear','marcar') or bloque is null or fecha is null or
      not isfinite(fecha) or fecha > (statement_timestamp() at time zone 'America/Guayaquil')::date or
      sesion is null or revision is null or revision<0 or
      (accion='crear' and (revision<>0 or entrada->'official' is distinct from 'null'::jsonb)) or
      (accion='marcar' and entrada->>'official' is distinct from sesion::text) then
    return jsonb_build_object('status','rejected','reason','invalid_context');
  end if;

  -- Orden compartido con el guardado por horario de la web.
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  select a.* into asignacion
  from public.horarios_docentes b
  join public.asignaciones_docente a on a.id_asignacion=b.asignacion_id
  join public.docentes d on d.id_docente=a.docente_id
  where b.id=bloque and a.id_asignacion=entrada->>'asignacion_id'
    and a.activo and d.activo and d.user_id=actor
  for share of a,d;
  if not found or (asignacion.periodo_id,asignacion.curso_id,asignacion.paralelo_id,asignacion.asignatura_id)
    is distinct from (entrada->>'periodo_id',entrada->>'curso_id',entrada->>'paralelo_id',entrada->>'asignatura_id') then
    raise exception 'Acceso denegado' using errcode='42501';
  end if;
  select * into recibo from private.asistencia_android_operaciones r
    where r.usuario=actor and r.operacion=p_operacion;
  if found then
    if recibo.huella<>p_huella then
      return jsonb_build_object('status','rejected','reason','uuid_reused');
    end if;
  else
    select * into clase from private.clases_horario(asignacion.periodo_id,fecha,fecha) h where h.bloque_id=bloque;
    if not found or not clase.habilitada or clase.trimestre_id is distinct from entrada->>'trimestre_id' then
      return jsonb_build_object('status','rejected','reason','class_changed');
    end if;
    begin
      revision := public.guardar_asistencia_horario(bloque,fecha,sesion,accion,revision,entrada->'marks');
    exception
      when serialization_failure or unique_violation then
        return jsonb_build_object('status','conflict','reason','revision_changed');
      when insufficient_privilege then
        return jsonb_build_object('status','rejected','reason','class_changed');
      when raise_exception then
        -- A web write using the group contract can create the occurrence while this transaction waits.
        if accion='crear' and exists (
          select 1 from private.clases_horario(asignacion.periodo_id,fecha,fecha) h
          where h.bloque_id=bloque and h.sesion_id is not null
        ) then
          return jsonb_build_object('status','conflict','reason','revision_changed');
        end if;
        return jsonb_build_object('status','rejected','reason','attendance_rules');
      when invalid_parameter_value or check_violation then
        return jsonb_build_object('status','rejected','reason','attendance_rules');
    end;
    insert into private.asistencia_android_operaciones(usuario,operacion,huella,sesion,revision,aplicado_en)
      values(actor,p_operacion,p_huella,sesion,revision,statement_timestamp()) returning * into recibo;
  end if;
  return jsonb_build_object('status','confirmed','operation',recibo.operacion,'fingerprint',recibo.huella,
    'session',recibo.sesion,'revision',recibo.revision,'appliedAt',recibo.aplicado_en);
end
$$;
revoke all on function public.sincronizar_asistencia_android_v1(uuid,text,text) from public,anon,authenticated;
grant execute on function public.sincronizar_asistencia_android_v1(uuid,text,text) to authenticated;
