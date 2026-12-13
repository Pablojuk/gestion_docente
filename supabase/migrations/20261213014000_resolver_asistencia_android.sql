-- Sella operaciones no aplicadas bajo el mismo bloqueo de planificación que M4.
create table private.asistencia_android_resoluciones (
  usuario uuid not null,
  operacion uuid not null,
  huella text not null check (huella ~ '^[0-9a-f]{64}$'),
  resultado jsonb not null,
  primary key (usuario,operacion)
);
alter table private.asistencia_android_resoluciones enable row level security;
revoke all on private.asistencia_android_resoluciones from public,anon,authenticated;

alter function public.sincronizar_asistencia_android_v1(uuid,text,text) set schema private;
revoke all on function private.sincronizar_asistencia_android_v1(uuid,text,text) from public,anon,authenticated;

create function public.sincronizar_asistencia_android_v2(
  p_operacion uuid,p_captura text,p_huella text,p_conciliar boolean default false
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := auth.uid();
  entrada jsonb;
  bloque uuid;
  fecha date;
  resultado jsonb;
  previa private.asistencia_android_resoluciones%rowtype;
  aplicada private.asistencia_android_operaciones%rowtype;
  clase record;
  contexto record;
begin
  if actor is null or not coalesce(private.has_role('docente'),false) then
    raise exception 'Acceso denegado' using errcode='42501';
  end if;
  if p_operacion is null or p_captura is null or p_conciliar is null
      or octet_length(p_captura)>245760
      or p_huella is distinct from encode(sha256(convert_to(p_captura,'UTF8')),'hex') then
    return jsonb_build_object('status','rejected','reason','invalid_capture');
  end if;
  begin
    entrada := p_captura::jsonb;
    bloque := (entrada->>'bloque_id')::uuid;
    fecha := (entrada->>'fecha')::date;
  exception when data_exception then
    return jsonb_build_object('status','rejected','reason','invalid_capture');
  end;
  if entrada->>'version' is distinct from '1' or entrada->>'account' is distinct from actor::text
      or not exists(select 1 from public.institucion i where i.id_institucion=entrada->>'institution')
      or bloque is null or fecha is null or not isfinite(fecha) then
    return jsonb_build_object('status','rejected','reason','invalid_context');
  end if;

  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  -- Check session again after obtaining the lock. Receipts and seals use the same boundary.
  if not coalesce(private.has_role('docente'),false) then
    raise exception 'Acceso denegado' using errcode='42501';
  end if;
  select a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id,p.estado into contexto
    from public.horarios_docentes b
    join public.asignaciones_docente a on a.id_asignacion=b.asignacion_id
    join public.docentes d on d.id_docente=a.docente_id
    join public.periodos_lectivos p on p.id_periodo=a.periodo_id
    where b.id=bloque and a.id_asignacion=entrada->>'asignacion_id'
      and a.activo and d.activo and d.user_id=actor
    for share of a,d,p;
  if not found or (contexto.periodo_id,contexto.curso_id,contexto.paralelo_id,contexto.asignatura_id)
      is distinct from (entrada->>'periodo_id',entrada->>'curso_id',entrada->>'paralelo_id',entrada->>'asignatura_id') then
    return jsonb_build_object('status','rejected','reason','assignment_changed');
  end if;
  select * into aplicada from private.asistencia_android_operaciones r
    where (r.usuario,r.operacion)=(actor,p_operacion);
  if found then
    if aplicada.huella<>p_huella then
      return jsonb_build_object('status','rejected','reason','uuid_reused');
    end if;
    return jsonb_build_object('status','confirmed','operation',aplicada.operacion,'fingerprint',aplicada.huella,
      'session',aplicada.sesion,'revision',aplicada.revision,'appliedAt',aplicada.aplicado_en);
  end if;
  select * into previa from private.asistencia_android_resoluciones r
    where (r.usuario,r.operacion)=(actor,p_operacion);
  if found then
    if previa.huella<>p_huella then
      return jsonb_build_object('status','rejected','reason','uuid_reused');
    end if;
    return previa.resultado;
  end if;

  if p_conciliar then
    resultado := jsonb_build_object('status','review','reason','not_applied');
  elsif contexto.estado not in ('planificado','activo') then
    resultado := jsonb_build_object('status','rejected','reason','period_closed');
  else
    select h.* into clase from private.clases_horario(contexto.periodo_id,fecha,fecha) h where h.bloque_id=bloque;
    if not found then
      resultado := jsonb_build_object('status','rejected','reason','class_changed');
    elsif clase.suspendida then
      resultado := jsonb_build_object('status','rejected','reason','class_suspended');
    elsif entrada->>'action'='crear' and clase.sesion_id is not null then
      resultado := jsonb_build_object('status','conflict','reason','concurrent_creation');
    else
      resultado := private.sincronizar_asistencia_android_v1(p_operacion,p_captura,p_huella);
    end if;
  end if;
  if resultado->>'status' in ('conflict','rejected','review') then
    resultado := resultado || jsonb_build_object('sealed',true,'operation',p_operacion,'fingerprint',p_huella);
    insert into private.asistencia_android_resoluciones values(actor,p_operacion,p_huella,resultado);
  end if;
  return resultado;
end
$$;

-- Existing M4 callers retain the same endpoint and denial semantics.
create function public.sincronizar_asistencia_android_v1(p_operacion uuid,p_captura text,p_huella text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare resultado jsonb;
begin
  resultado := public.sincronizar_asistencia_android_v2(p_operacion,p_captura,p_huella,false);
  if resultado->>'reason'='assignment_changed' then
    raise exception 'Acceso denegado' using errcode='42501';
  end if;
  return resultado;
end
$$;
revoke all on function public.sincronizar_asistencia_android_v1(uuid,text,text),
  public.sincronizar_asistencia_android_v2(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.sincronizar_asistencia_android_v1(uuid,text,text),
  public.sincronizar_asistencia_android_v2(uuid,text,text,boolean) to authenticated;
