alter policy matriculas_select_authorized on public.matriculas
using (
  (select private.is_academic_admin())
  or (select private.has_any_role(array['personal', 'consulta']::public.app_role[]))
  or exists (
    select 1 from public.asignaciones_docente a
    where (a.periodo_id, a.curso_id, a.paralelo_id)
      = (matriculas.periodo_id, matriculas.curso_id, matriculas.paralelo_id)
      and a.activo
      and private.is_teacher_for_assignment(a.id_asignacion)
  )
);
