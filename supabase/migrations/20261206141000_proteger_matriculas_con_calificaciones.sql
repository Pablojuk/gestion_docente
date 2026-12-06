create or replace function private.eliminar_lista_estudiantes(p_periodo text, p_version text, p_confirmacion text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_borrar boolean := p_confirmacion is not null or p_version is not null;
  v_fichas text[];
  v_total integer;
  v_protegidas integer;
  v_version text;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede eliminar una lista.' using errcode = '42501';
  end if;

  if v_borrar then
    if p_confirmacion is distinct from 'ELIMINAR' or p_version is null then
      raise exception 'Confirma la eliminación de la lista del período.';
    end if;
    lock table public.estudiantes, public.matriculas in share row exclusive mode;
    perform 1 from public.periodos_lectivos
      where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  else
    perform 1 from public.periodos_lectivos
      where id_periodo = p_periodo and estado in ('planificado', 'activo');
  end if;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  if v_borrar then
    lock table public.asignaciones_docente, public.grade_records, public.final_supplementary,
      public.acompanamiento_evaluaciones, public.animacion_lectura_evaluaciones,
      public.orientacion_vocacional_evaluaciones, public.attendance_records,
      public.attendance_justifications, public.generated_documents in share mode;

    -- Esperar los guardados en curso y proteger las matrículas frente a guardados nuevos.
    perform 1 from public.matriculas m where m.periodo_id = p_periodo
      order by m.id_matricula for update;
  end if;

  with lista as (
    select m.id_matricula, m.estudiante_id, m.curso_id, m.paralelo_id, m.estado
    from public.matriculas m where m.periodo_id = p_periodo
  ), anotaciones as (
    select estudiante_id, asignacion_id from public.grade_records
    union all select estudiante_id, asignacion_id from public.final_supplementary
    union all select estudiante_id, asignacion_id from public.acompanamiento_evaluaciones
    union all select estudiante_id, asignacion_id from public.animacion_lectura_evaluaciones
    union all select estudiante_id, asignacion_id from public.orientacion_vocacional_evaluaciones
    union all select student_id, assignment_id from public.attendance_records
    union all select student_id, assignment_id from public.attendance_justifications
  ), historial as (
    select n.estudiante_id, a.periodo_id
    from anotaciones n left join public.asignaciones_docente a on a.id_asignacion = n.asignacion_id
    where n.estudiante_id in (select estudiante_id from lista)
    union all
    select d.student_id, case
      when d.period_id is not null and a.periodo_id is not null and d.period_id <> a.periodo_id then null
      else coalesce(d.period_id, a.periodo_id)
    end
    from public.generated_documents d
    left join public.asignaciones_docente a on a.id_asignacion = d.assignment_id
    where d.student_id in (select estudiante_id from lista)
    union all
    select l.estudiante_id, p_periodo
    from lista l
    where exists (
      select 1 from public.calificaciones_cualitativas c where c.matricula_id = l.id_matricula
    ) or exists (
      select 1 from public.cuadernos_por_insumos c
      where c.periodo_id = p_periodo and (c.notas ? l.id_matricula or c.mejoras ? l.id_matricula)
    )
  ), comprobadas as (
    select l.*,
      not exists (
        select 1 from public.matriculas m where m.estudiante_id = l.estudiante_id and m.periodo_id <> p_periodo
      ) and not exists (
        select 1 from historial h where h.estudiante_id = l.estudiante_id
      ) as eliminar_ficha,
      exists (
        select 1 from historial h where h.estudiante_id = l.estudiante_id
          and (h.periodo_id = p_periodo or h.periodo_id is null)
      ) as protegida
    from lista l
  )
  select coalesce(array_agg(estudiante_id) filter (where eliminar_ficha), '{}'::text[]),
    count(*), count(*) filter (where protegida),
    md5(coalesce(string_agg(
      concat_ws('|', id_matricula, estudiante_id, curso_id, paralelo_id, estado, eliminar_ficha, protegida),
      E'\n' order by id_matricula
    ), ''))
  into v_fichas, v_total, v_protegidas, v_version
  from comprobadas;

  if v_borrar then
    if p_version is distinct from v_version then
      raise exception 'La lista cambió después de la revisión. Consulta nuevamente antes de eliminar.';
    end if;
    if v_protegidas > 0 then
      raise exception 'La lista tiene calificaciones, asistencia u otros registros académicos del período.';
    end if;
    if v_total = 0 then
      raise exception 'El período ya está vacío.';
    end if;

    delete from public.matriculas where periodo_id = p_periodo;
    delete from public.estudiantes where id_estudiante = any(v_fichas);
  end if;

  return jsonb_build_object(
    'matriculas', v_total,
    'fichas_eliminables', cardinality(v_fichas),
    'fichas_conservadas', v_total - cardinality(v_fichas),
    'protegidas', v_protegidas,
    'version', v_version,
    'eliminada', v_borrar
  );
end;
$$;
