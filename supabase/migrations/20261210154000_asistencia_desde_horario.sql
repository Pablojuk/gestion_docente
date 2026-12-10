create function private.clases_horario(p_periodo text,p_desde date,p_hasta date)
returns table (
  bloque_id uuid,fecha date,ordinal int,inicio int,fin int,motivo text,suspendida boolean,habilitada boolean,
  curso_id text,curso_nombre text,paralelo_id text,paralelo_nombre text,
  asignatura_id text,asignatura_nombre text,docente_nombre text,trimestre_id text,
  trimestre_nombre text,trimestre_inicio date,trimestre_fin date,
  sesion_id uuid,estado_asistencia text,pausas jsonb
)
language sql stable set search_path=''
as $$
  select h.id,f.fecha,h.ordinal,b.inicio,b.fin,e.motivo,(e.fecha is not null and e.plan is null),
    (e.fecha is null or e.plan is not null) and h.ordinal between 1 and 7 and t.id is not null
      and a.activo and d.activo and p.estado in ('activo','planificado'),
    a.curso_id,c.nombre,a.paralelo_id,l.nombre,a.asignatura_id,m.nombre,
    concat_ws(' ',d.nombres,d.apellidos),t.id,t.nombre,t.desde,t.hasta,
    s.id,case when s.id is null then 'sin_sesion'
      when exists(select 1 from public.marcas_asistencia x where x.sesion_id=s.id) then 'con_marcas'
      else 'sesion_creada' end,v.pausas
  from public.horarios_docentes h
  join public.jornadas_horario j on j.id=h.jornada_id and j.estado='publicada' and j.periodo_id=p_periodo
  join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
  join public.docentes d on d.id_docente=a.docente_id
  join public.periodos_lectivos p on p.id_periodo=j.periodo_id
  join public.cursos c on c.id_curso=a.curso_id
  join public.paralelos l on l.id_paralelo=a.paralelo_id
  join public.asignaturas m on m.id_asignatura=a.asignatura_id
  cross join lateral generate_series(0,least(h.hasta-1,coalesce(j.hasta-1,p_hasta),p_hasta,p.fecha_fin)
    -greatest(h.desde,j.desde,p_desde,p.fecha_inicio)) n(i)
  cross join lateral (select greatest(h.desde,j.desde,p_desde,p.fecha_inicio)+n.i fecha) f
  left join public.excepciones_horario e on e.jornada_id=j.id and e.fecha=f.fecha
  cross join lateral (select coalesce(e.plan,j.configuracion->'especiales'->h.dia::text,j.configuracion->'base') plan) q
  cross join lateral private.bloques_jornada(q.plan) b
  cross join lateral (
    select coalesce(jsonb_agg(jsonb_build_object('tipo',r.tipo,'nombre',r.nombre,'inicio',r.inicio,'fin',r.fin)
      order by r.inicio),'[]'::jsonb) pausas
    from private.bloques_jornada(q.plan) r
    where r.ordinal is null and (e.fecha is null or e.plan is not null)
  ) v
  left join lateral (
    select min(t.id_trimestre) id,min(t.nombre) nombre,min(t.fecha_inicio) desde,min(t.fecha_fin) hasta
    from public.trimestres t where t.periodo_id=p_periodo and f.fecha between t.fecha_inicio and t.fecha_fin
    having count(*)=1
  ) t on true
  left join public.sesiones_asistencia s on (s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id,s.fecha,s.hora)=
    (p_periodo,a.curso_id,a.paralelo_id,a.asignatura_id,f.fecha,h.ordinal)
  where extract(isodow from f.fecha)::int=h.dia and b.ordinal=h.ordinal
    and (private.is_academic_admin() or (private.has_role('docente') and d.user_id=auth.uid()
      and d.activo and a.activo))
$$;

create function public.consultar_horario(p_periodo text,p_desde date,p_hasta date)
returns setof jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not (private.is_academic_admin() or private.has_role('docente')) then
    raise exception 'No tienes acceso al horario.' using errcode='42501';
  end if;
  if p_desde is null or p_hasta is null or not isfinite(p_desde) or not isfinite(p_hasta)
    or p_hasta-p_desde not between 0 and 30 then
    raise exception 'Consulta un intervalo de hasta 31 días.' using errcode='22023';
  end if;
  return query select to_jsonb(h) from private.clases_horario(p_periodo,p_desde,p_hasta) h
    order by h.fecha,h.inicio,h.bloque_id;
end
$$;

create function public.guardar_asistencia_horario(
  p_bloque uuid,p_fecha date,p_id uuid,p_accion text,p_revision int,p_marcas jsonb
) returns int language plpgsql security definer set search_path=''
as $$
declare
  periodo text;
  clase record;
begin
  if not (private.is_academic_admin() or private.has_role('docente')) then
    raise exception 'No tienes acceso a esta clase.' using errcode='42501';
  end if;
  if p_fecha is null or not isfinite(p_fecha) or p_accion is null or p_accion not in ('crear','marcar')
    or jsonb_typeof(p_marcas) is distinct from 'object' or p_marcas='{}'::jsonb then
    raise exception 'Confirma al menos una marca para esta clase.' using errcode='22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  select j.periodo_id into periodo from public.horarios_docentes h
    join public.jornadas_horario j on j.id=h.jornada_id where h.id=p_bloque;
  select * into clase from private.clases_horario(periodo,p_fecha,p_fecha) h where h.bloque_id=p_bloque;
  if not found or not clase.habilitada then
    raise exception 'La clase no está habilitada para registrar asistencia.' using errcode='42501';
  end if;
  if (p_accion='crear' and clase.sesion_id is not null) or
     (p_accion='marcar' and (clase.sesion_id is null or clase.sesion_id is distinct from p_id)) then
    raise exception 'La sesión cambió. Recarga la asistencia.' using errcode='40001';
  end if;
  return private.cambiar_asistencia(periodo,clase.trimestre_id,clase.curso_id,clase.paralelo_id,
    clase.asignatura_id,p_id,p_accion,p_revision,p_fecha,clase.ordinal,'',p_marcas);
end
$$;

revoke all on function private.clases_horario(text,date,date),public.consultar_horario(text,date,date),
  public.guardar_asistencia_horario(uuid,date,uuid,text,int,jsonb) from public,anon,authenticated;
grant execute on function public.consultar_horario(text,date,date),
  public.guardar_asistencia_horario(uuid,date,uuid,text,int,jsonb) to authenticated;
