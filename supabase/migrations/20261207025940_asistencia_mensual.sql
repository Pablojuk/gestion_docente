create function private.gestionar_mes_asistencia(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_accion text, p_mes date, p_fechas date[], p_hora integer
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_desde date;
  v_hasta date;
  v_fin_mes date;
  v_hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  v_sesiones uuid[];
  v_cantidad integer;
begin
  if v_usuario is null or not coalesce(private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura),false) then
    raise exception 'No tienes acceso a esta asistencia.' using errcode = '42501';
  end if;

  select greatest(p.fecha_inicio,t.fecha_inicio), least(p.fecha_fin,t.fecha_fin)
    into v_desde,v_hasta
  from public.periodos_lectivos p
  join public.trimestres t on t.periodo_id = p.id_periodo
  where p.id_periodo = p_periodo and t.id_trimestre = p_trimestre and p.estado in ('planificado','activo')
  for share of p,t;
  if not found then
    raise exception 'El período o trimestre no admite cambios.' using errcode = 'P0001';
  end if;

  if p_mes is null or not isfinite(p_mes) or extract(day from p_mes) <> 1
    or p_accion is null or p_accion not in ('generar','completar') then
    raise exception 'Elige un mes válido.' using errcode = 'P0001';
  end if;
  v_fin_mes := (p_mes + interval '1 month - 1 day')::date;

  if p_accion = 'generar' then
    if p_hora is null or p_hora not between 1 and 7
      or coalesce(cardinality(p_fechas),0) not between 1 and 31
      or exists (
        select 1 from unnest(p_fechas) as d(fecha)
        where d.fecha is null or d.fecha < p_mes or d.fecha > v_fin_mes
          or d.fecha < v_desde or d.fecha > v_hasta or extract(isodow from d.fecha) not between 1 and 5
      ) then
      raise exception 'Selecciona fechas de lunes a viernes dentro del mes y del trimestre.' using errcode = 'P0001';
    end if;

    if not (
      exists (
        select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id and d.activo
        where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id) = (p_periodo,p_curso,p_paralelo,p_asignatura) and a.activo
      ) or exists (
        select 1 from public.listar_plantillas_calificaciones(p_periodo) a
        where (a.curso_id,a.paralelo_id,a.asignatura_id) = (p_curso,p_paralelo,p_asignatura)
      )
    ) then
      raise exception 'El grupo no está habilitado para registrar asistencia.' using errcode = 'P0001';
    end if;

    insert into public.sesiones_asistencia (id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,actualizado_por)
    select gen_random_uuid(),p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,d.fecha,p_hora,v_usuario
    from (select distinct fecha from unnest(p_fechas) as seleccion(fecha)) d
    order by d.fecha
    on conflict (periodo_id,curso_id,paralelo_id,asignatura_id,fecha,hora) do nothing;
    get diagnostics v_cantidad = row_count;
    return v_cantidad;
  end if;

  -- Bloquear primero las sesiones, en el mismo orden que usa la edición individual respecto de la matrícula.
  select array(
    select s.id from public.sesiones_asistencia s
    where (s.periodo_id,s.trimestre_id,s.curso_id,s.paralelo_id,s.asignatura_id) = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura)
      and s.fecha between p_mes and least(v_fin_mes,v_hoy)
    order by s.id
    for update
  ) into v_sesiones;

  with matriculas_activas as materialized (
    select m.id_matricula from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where (m.periodo_id,m.curso_id,m.paralelo_id) = (p_periodo,p_curso,p_paralelo) and m.estado = 'activa'
    order by m.id_matricula
    for share of m,e
  ), nuevas as (
    insert into public.marcas_asistencia (sesion_id,matricula_id,estado)
    select s.id,m.id_matricula,'P'
    from unnest(v_sesiones) s(id) cross join matriculas_activas m
    on conflict (sesion_id,matricula_id) do nothing
    returning sesion_id
  )
  update public.sesiones_asistencia s
    set revision = s.revision + 1, actualizado_por = v_usuario, actualizado_en = statement_timestamp()
  where s.id in (select n.sesion_id from nuevas n);
  get diagnostics v_cantidad = row_count;
  return v_cantidad;
end
$$;

create function public.gestionar_mes_asistencia(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_accion text, p_mes date, p_fechas date[], p_hora integer
) returns integer language sql security invoker set search_path = ''
as $$
  select private.gestionar_mes_asistencia(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,p_accion,p_mes,p_fechas,p_hora)
$$;

revoke all on function private.gestionar_mes_asistencia(text,text,text,text,text,text,date,date[],integer) from public,anon,authenticated;
revoke all on function public.gestionar_mes_asistencia(text,text,text,text,text,text,date,date[],integer) from public,anon,authenticated;
grant execute on function private.gestionar_mes_asistencia(text,text,text,text,text,text,date,date[],integer) to authenticated;
grant execute on function public.gestionar_mes_asistencia(text,text,text,text,text,text,date,date[],integer) to authenticated;
