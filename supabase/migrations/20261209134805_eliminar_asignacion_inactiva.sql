create function private.eliminar_asignacion_inactiva(p_asignacion text)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_asignacion public.asignaciones_docente%rowtype;
  v_estado text;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo un administrador puede eliminar asignaciones.' using errcode = '42501';
  end if;

  select * into v_asignacion from public.asignaciones_docente a
    where a.id_asignacion = p_asignacion for update;
  if not found or v_asignacion.activo is distinct from false then
    raise exception 'Desactiva la asignación antes de eliminarla.' using errcode = 'P0001';
  end if;

  select p.estado::text into v_estado from public.periodos_lectivos p
    where p.id_periodo = v_asignacion.periodo_id for share;
  if v_estado is null or v_estado not in ('planificado', 'activo') then
    raise exception 'El período está cerrado para cambios en el distributivo.' using errcode = 'P0001';
  end if;

  -- Las claves foráneas históricas pueden borrar registros en cascada.
  -- El bloqueo de la asignación impide nuevas referencias mientras se comprueba y elimina.
  if exists (select 1 from public.grade_activity_config where asignacion_id = p_asignacion)
    or exists (select 1 from public.grade_records where asignacion_id = p_asignacion)
    or exists (select 1 from public.acompanamiento_evaluaciones where asignacion_id = p_asignacion)
    or exists (select 1 from public.final_supplementary where asignacion_id = p_asignacion)
    or exists (select 1 from public.acompanamiento_habilidades_config where asignacion_id = p_asignacion)
    or exists (select 1 from public.animacion_lectura_evaluaciones where asignacion_id = p_asignacion)
    or exists (select 1 from public.orientacion_vocacional_evaluaciones where asignacion_id = p_asignacion)
    or exists (select 1 from public.attendance_records where assignment_id = p_asignacion)
    or exists (select 1 from public.attendance_justifications where assignment_id = p_asignacion)
    or exists (select 1 from public.generated_documents where assignment_id = p_asignacion)
  then
    raise exception 'La asignación tiene registros históricos. Déjala desactivada para conservarlos.' using errcode = 'P0001';
  end if;

  delete from public.asignaciones_docente where id_asignacion = p_asignacion;
end;
$$;

create function public.eliminar_asignacion_inactiva(p_asignacion text)
returns void language sql security invoker set search_path = ''
as $$
  select private.eliminar_asignacion_inactiva(p_asignacion)
$$;

revoke delete on public.asignaciones_docente from public, anon, authenticated;
revoke all on function private.eliminar_asignacion_inactiva(text), public.eliminar_asignacion_inactiva(text)
  from public, anon, authenticated;
grant execute on function private.eliminar_asignacion_inactiva(text), public.eliminar_asignacion_inactiva(text)
  to authenticated;
