create function public.cambiar_estado_matricula_grupo(
  p_matricula text, p_periodo text, p_curso text, p_paralelo text, p_estado text
) returns boolean language plpgsql security invoker set search_path = ''
as $$
declare
  v_matricula public.matriculas%rowtype;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede gestionar el estado de una matrícula.' using errcode = '42501';
  end if;
  if p_estado is null or p_estado not in ('activa', 'retirada') then
    raise exception 'Selecciona un estado de matrícula válido.';
  end if;

  -- Comparte el orden de bloqueo de los registros de matrícula y de la importación.
  lock table public.estudiantes, public.matriculas in share row exclusive mode;
  perform 1 from public.periodos_lectivos
    where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  select * into v_matricula from public.matriculas
  where id_matricula = p_matricula and periodo_id = p_periodo
    and curso_id = p_curso and paralelo_id = p_paralelo;
  if not found then
    raise exception 'La matrícula ya no pertenece al grupo seleccionado. Actualiza la lista.';
  end if;
  if v_matricula.estado = p_estado then
    return false;
  end if;
  if v_matricula.estado not in ('activa', 'retirada') then
    raise exception 'Solo se pueden cancelar matrículas activas o reactivar matrículas retiradas.';
  end if;

  if p_estado = 'activa' and (
    not exists (select 1 from public.estudiantes where id_estudiante = v_matricula.estudiante_id and activo)
    or not exists (select 1 from public.cursos where id_curso = p_curso and activo)
    or not exists (select 1 from public.paralelos where id_paralelo = p_paralelo and activo)
  ) then
    raise exception 'Para reactivar la matrícula, la ficha del estudiante, el curso y el paralelo deben estar activos.';
  end if;

  update public.matriculas set estado = p_estado where id_matricula = p_matricula;
  return true;
end;
$$;

revoke all on function public.cambiar_estado_matricula_grupo(text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.cambiar_estado_matricula_grupo(text, text, text, text, text)
  to authenticated;
