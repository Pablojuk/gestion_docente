-- Tutoría asignada por Rectorado para el grupo y el período de Cívica.
create function private.es_tutor_civica_costa(p_periodo text, p_curso text, p_paralelo text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select p_curso ~ '^CUR-00[0-9AB]$' and private.has_role('docente'::public.app_role) and exists (
    select 1 from public.tutores_curso t
    join public.docentes d on d.id_docente = t.docente_id and d.activo
    join public.periodos_lectivos p on p.id_periodo = t.periodo_id and p.modelo_evaluacion = 'costa_2027'
    join public.cursos c on c.id_curso = t.curso_id and c.activo
    join public.paralelos a on a.id_paralelo = t.paralelo_id and a.activo
    where (t.periodo_id, t.curso_id, t.paralelo_id) = (p_periodo, p_curso, p_paralelo)
      and d.user_id = (select auth.uid())
  )
$$;

revoke all on function private.es_tutor_civica_costa(text,text,text) from public, anon, authenticated;
grant execute on function private.es_tutor_civica_costa(text,text,text) to authenticated;

create policy tutores_lectura_propia_costa on public.tutores_curso
for select to authenticated using (private.es_tutor_civica_costa(periodo_id, curso_id, paralelo_id));

create or replace function private.puede_consultar_cuaderno_cualitativo(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text
) returns boolean language sql stable security invoker set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    private.is_academic_admin()
    or (p_asignatura = 'ASIG-00A' and private.es_tutor_civica_costa(p_periodo, p_curso, p_paralelo))
    or exists (
      select 1 from public.asignaciones_docente a
      where a.periodo_id = p_periodo and a.curso_id = p_curso
        and a.paralelo_id = p_paralelo and a.asignatura_id = p_asignatura
        and a.activo and private.is_teacher_for_assignment(a.id_asignacion)
    )
  )
$$;

create or replace function public.listar_plantillas_calificaciones(p_periodo text)
returns table (
  curso_id text, curso_nombre text, paralelo_id text, paralelo_nombre text,
  asignatura_id text, asignatura_nombre text
)
language sql stable security invoker set search_path = ''
as $$
  with grupos as (
    select distinct m.curso_id, m.paralelo_id
    from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where (select private.is_academic_admin())
      and m.periodo_id = p_periodo and m.estado = 'activa'
      and m.curso_id in ('CUR-007', 'CUR-008', 'CUR-009', 'CUR-INI1', 'CUR-INI2', 'CUR-PREP')
  )
  select * from public.listar_plantillas_egb(p_periodo)
  union all
  select c.id_curso, c.nombre::text, p.id_paralelo, p.nombre::text, a.id_asignatura, a.nombre::text
  from grupos g
  join public.cursos c on c.id_curso = g.curso_id and c.activo
  join public.paralelos p on p.id_paralelo = g.paralelo_id and p.activo
  join public.asignaturas_por_curso ac on ac.curso_id = g.curso_id
  join public.asignaturas a on a.id_asignatura = ac.asignatura_id and a.activo
  where case
    when c.id_curso in ('CUR-INI1', 'CUR-INI2') then a.id_asignatura = 'ASIG-CIA'
    when c.id_curso = 'CUR-PREP' then a.id_asignatura in ('ASIG-CIA', 'ASIG-006', 'ASIG-007')
    else a.id_asignatura = 'ASIG-00A' or private.es_asignatura_regular_bgu(a.id_asignatura)
  end
  union all
  select c.id_curso, c.nombre::text, p.id_paralelo, p.nombre::text, a.id_asignatura, a.nombre::text
  from public.tutores_curso t
  join public.cursos c on c.id_curso = t.curso_id and c.activo
  join public.paralelos p on p.id_paralelo = t.paralelo_id and p.activo
  join public.asignaturas a on a.id_asignatura = 'ASIG-00A' and a.activo
  where t.periodo_id = p_periodo and not private.is_academic_admin()
    and private.es_tutor_civica_costa(t.periodo_id, t.curso_id, t.paralelo_id)
$$;

-- Entregar al tutor solo la nómina que necesita el cuaderno, sin ampliar las políticas de estudiantes.
create function public.nomina_civica_costa(p_periodo text, p_curso text, p_paralelo text)
returns table (id_estudiante text, codigo text, apellidos text, nombres text, matriculas jsonb)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if not exists (select 1 from public.periodos_lectivos p
      where p.id_periodo = p_periodo and p.modelo_evaluacion = 'costa_2027')
    or not private.puede_consultar_cuaderno_cualitativo(p_periodo, p_curso, p_paralelo, 'ASIG-00A')
  then
    raise exception 'No tienes acceso a esta nómina.' using errcode = '42501';
  end if;
  return query
  select e.id_estudiante, e.codigo::text, e.apellidos::text, e.nombres::text,
    jsonb_build_array(jsonb_build_object('id_matricula', m.id_matricula))
  from public.matriculas m
  join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
  where (m.periodo_id, m.curso_id, m.paralelo_id) = (p_periodo, p_curso, p_paralelo)
    and m.estado = 'activa';
end;
$$;

revoke all on function public.nomina_civica_costa(text,text,text) from public, anon, authenticated;
grant execute on function public.nomina_civica_costa(text,text,text) to authenticated;
