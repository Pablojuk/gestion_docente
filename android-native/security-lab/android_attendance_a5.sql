-- QA aislado. Ejecutar después de android_teacher_oauth.sql y android_costa_a4.sql.
begin;

-- Proyectar la agenda oficial con la identidad de la asignación y la versión de la jornada.
-- La función web decide qué filas puede ver el docente; el cliente no deduce autoría por nombre.
create function public.consultar_agenda_android(p_periodo text,p_desde date,p_hasta date)
returns setof jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not private.sesion_docente_android() or not private.has_role('docente'::public.app_role) then
    raise exception 'No tienes acceso al horario Android.' using errcode='42501';
  end if;
  return query
    select clase || jsonb_build_object(
      'asignacion_id', a.id_asignacion, 'jornada_id', j.id, 'jornada_nombre', j.nombre,
      'propia', d.user_id=auth.uid() and d.activo and a.activo,
      'tutoria', private.puede_gestionar_informe(a.periodo_id,a.curso_id,a.paralelo_id)
    )
    from public.consultar_horario(p_periodo,p_desde,p_hasta) clase
    join public.horarios_docentes h on h.id=(clase->>'bloque_id')::uuid
    join public.jornadas_horario j on j.id=h.jornada_id
    join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
    join public.docentes d on d.id_docente=a.docente_id
    order by clase->>'fecha',(clase->>'inicio')::int, h.id;
end
$$;

-- El modo offline puede enviar un borrador más tarde. Se valida el día también al enviarlo.
-- Se usa el mismo guardado transaccional de la web con los mismos IDs y revisiones.
create function public.guardar_asistencia_android(
  p_bloque uuid,p_fecha date,p_id uuid,p_accion text,p_revision integer,p_marcas jsonb
) returns integer language plpgsql security definer set search_path=''
as $$
begin
  if not private.sesion_docente_android() then
    raise exception 'No tienes acceso a la asistencia Android.' using errcode='42501';
  end if;
  if p_fecha is null or not isfinite(p_fecha) or p_fecha>private.planificacion_hoy() then
    raise exception 'Elige una fecha de clase válida.' using errcode='22023';
  end if;
  return public.guardar_asistencia_horario(p_bloque,p_fecha,p_id,p_accion,p_revision,p_marcas);
end
$$;

-- La misma regla de tutoría de la agenda también incluye Inicial, Preparatoria y años históricos.
-- La aplicación A4 sigue filtrando su nómina de Cívica con el RPC correspondiente.
create function public.tutorias_asistencia_android(p_periodo text)
returns table(curso_id text,paralelo_id text,curso_nombre text,paralelo_nombre text)
language sql stable security definer set search_path=''
as $$
  select t.curso_id,t.paralelo_id,c.nombre::text,a.nombre::text
  from public.tutores_curso t
  join public.cursos c on c.id_curso=t.curso_id
  join public.paralelos a on a.id_paralelo=t.paralelo_id
  where t.periodo_id=p_periodo and private.sesion_docente_android()
    and private.puede_gestionar_informe(t.periodo_id,t.curso_id,t.paralelo_id)
  order by t.curso_id,t.paralelo_id
$$;

revoke all on function public.consultar_agenda_android(text,date,date),
  public.guardar_asistencia_android(uuid,date,uuid,text,integer,jsonb),
  public.tutorias_asistencia_android(text) from public,anon,authenticated,service_role;
revoke execute on function public.guardar_asistencia_horario(uuid,date,uuid,text,integer,jsonb) from android_docente;
grant execute on function public.consultar_agenda_android(text,date,date),
  public.guardar_asistencia_android(uuid,date,uuid,text,integer,jsonb),public.tutorias_asistencia_android(text),
  public.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  private.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  public.listar_estudiantes_jornada(text,text,text),
  private.listar_estudiantes_jornada(text,text,text)
to android_docente;
commit;
