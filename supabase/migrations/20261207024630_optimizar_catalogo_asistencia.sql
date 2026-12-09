-- Rectoría consulta el catálogo tras una comprobación explícita de su rol, sin repetir políticas por matrícula.
create function private.listar_plantillas_calificaciones_admin(p_periodo text)
returns table (
  curso_id text, curso_nombre text, paralelo_id text, paralelo_nombre text,
  asignatura_id text, asignatura_nombre text
)
language sql stable security definer set search_path = ''
as $$
  with grupos as (
    select distinct m.curso_id, m.paralelo_id
    from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where (select auth.uid()) is not null and (select private.is_academic_admin())
      and m.periodo_id = p_periodo and m.estado = 'activa'
      and m.curso_id in ('CUR-007', 'CUR-008', 'CUR-009', 'CUR-INI1', 'CUR-INI2', 'CUR-PREP')
  )
  select e.* from public.listar_plantillas_egb(p_periodo) e
  where (select auth.uid()) is not null and (select private.is_academic_admin())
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
$$;

revoke all on function private.listar_plantillas_calificaciones_admin(text) from public, anon, authenticated;
grant execute on function private.listar_plantillas_calificaciones_admin(text) to authenticated;

create or replace function public.listar_plantillas_calificaciones(p_periodo text)
returns table (
  curso_id text, curso_nombre text, paralelo_id text, paralelo_nombre text,
  asignatura_id text, asignatura_nombre text
)
language sql stable security invoker set search_path = ''
as $$
  select * from private.listar_plantillas_calificaciones_admin(p_periodo)
$$;
