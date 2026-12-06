create function public.matricular_estudiantes_en_grupo(
  p_periodo text, p_curso text, p_paralelo text, p_estudiantes text[]
) returns integer language plpgsql security invoker set search_path = ''
as $$
declare
  v_insertadas integer;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede registrar matrículas.' using errcode = '42501';
  end if;
  if coalesce(cardinality(p_estudiantes), 0) = 0 or array_position(p_estudiantes, null) is not null then
    raise exception 'Selecciona al menos un estudiante válido.';
  end if;

  -- Mantiene el mismo orden de bloqueo de las altas individuales y de la importación.
  lock table public.estudiantes, public.matriculas in share row exclusive mode;
  perform 1 from public.periodos_lectivos
    where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  if not exists (select 1 from public.cursos where id_curso = p_curso and activo)
    or not exists (select 1 from public.paralelos where id_paralelo = p_paralelo and activo) then
    raise exception 'Selecciona un curso y un paralelo activos.';
  end if;

  if exists (
    select 1 from unnest(p_estudiantes) as seleccion(id)
    where not exists (select 1 from public.estudiantes e where e.id_estudiante = seleccion.id and e.activo)
  ) then
    raise exception 'Hay estudiantes inactivos o que ya no están disponibles. Actualiza la selección.';
  end if;

  if exists (
    select 1 from public.matriculas m
    where m.periodo_id = p_periodo and m.estudiante_id = any(p_estudiantes)
      and (m.curso_id <> p_curso or m.paralelo_id <> p_paralelo or m.estado <> 'activa')
  ) then
    raise exception 'Algún estudiante ya tiene una matrícula en otro grupo o con otro estado en este período. Revisa su ficha.';
  end if;

  insert into public.matriculas (estudiante_id, periodo_id, curso_id, paralelo_id)
  select distinct seleccion.id, p_periodo, p_curso, p_paralelo
  from unnest(p_estudiantes) as seleccion(id)
  where not exists (
    select 1 from public.matriculas m
    where m.estudiante_id = seleccion.id and m.periodo_id = p_periodo
  );
  get diagnostics v_insertadas = row_count;
  return v_insertadas;
end;
$$;

revoke all on function public.matricular_estudiantes_en_grupo(text, text, text, text[])
  from public, anon, authenticated;
grant execute on function public.matricular_estudiantes_en_grupo(text, text, text, text[])
  to authenticated;
