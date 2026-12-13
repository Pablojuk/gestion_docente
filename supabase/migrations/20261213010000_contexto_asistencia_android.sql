-- Lectura consistente para el piloto Android. Sin cambios a los contratos web.
create function public.contexto_asistencia_android(p_asignaciones text[])
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  respuesta jsonb;
begin
  if not private.has_role('docente') then
    raise exception 'Acceso académico denegado.' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_asignaciones),0) not between 1 and 200
    or array_position(p_asignaciones,null) is not null then
    raise exception 'Ámbito académico inválido.' using errcode = '22023';
  end if;
  if exists (
    select 1 from unnest(p_asignaciones) requested(id)
    where not exists (
      select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id
      where a.id_asignacion=requested.id and a.activo and d.activo and d.user_id=auth.uid()
    )
  ) then
    raise exception 'Acceso académico denegado.' using errcode = '42501';
  end if;

  with alcance as materialized (
    select a.* from public.asignaciones_docente a where a.id_asignacion=any(p_asignaciones)
  ), periodos as (
    select distinct periodo_id from alcance
  ), clases as materialized (
    select h.*, b.asignacion_id, j.nombre jornada, p.periodo_id,
      s.revision,
      case when s.id is null or h.fecha>hoy then null else coalesce((
        select jsonb_object_agg(m.matricula_id,jsonb_build_object('estado',m.estado,'observacion',m.observacion))
        from public.marcas_asistencia m where m.sesion_id=s.id
      ),'{}'::jsonb) end marcas
    from periodos p cross join lateral private.clases_horario(p.periodo_id,hoy-14,hoy+16) h
    join public.horarios_docentes b on b.id=h.bloque_id
    join alcance a on a.id_asignacion=b.asignacion_id
    join public.jornadas_horario j on j.id=b.jornada_id
    left join public.sesiones_asistencia s on s.id=h.sesion_id
  )
  select jsonb_build_object(
    'hoy',hoy,'desde',hoy-14,'hasta',hoy+16,
    'asignaciones',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',a.id_asignacion,'periodo',a.periodo_id,'curso',a.curso_id,
        'paralelo',a.paralelo_id,'asignatura',a.asignatura_id,
        'nomina',case when exists (select 1 from clases c where c.asignacion_id=a.id_asignacion and c.fecha<=hoy)
          then coalesce((select jsonb_agg(to_jsonb(n) order by n.nombre,n.id)
            from public.listar_nomina_asistencia(a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id) n
            where exists (select 1 from clases c where c.asignacion_id=a.id_asignacion and c.fecha<=hoy and
              (n.editable or private.aplicabilidad_asistencia(n.id,a.curso_id,a.paralelo_id,c.fecha)='vigente'
                or c.marcas ? n.id))), '[]'::jsonb)
          else '[]'::jsonb end
      ) order by a.id_asignacion) from alcance a
    ),'[]'::jsonb),
    'clases',coalesce((
      select jsonb_agg(to_jsonb(c) order by c.fecha,c.inicio,c.bloque_id) from clases c
    ),'[]'::jsonb)
  ) into respuesta;
  if octet_length(respuesta::text)>245760 then
    raise exception 'El contexto supera la capacidad del piloto.' using errcode='22023';
  end if;
  return respuesta;
end
$$;

revoke all on function public.contexto_asistencia_android(text[]) from public,anon,authenticated;
grant execute on function public.contexto_asistencia_android(text[]) to authenticated;
