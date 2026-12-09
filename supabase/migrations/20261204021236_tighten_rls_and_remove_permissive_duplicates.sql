
begin;

-- Evitar políticas SELECT permisivas duplicadas: cada tabla tendrá SELECT separado
-- y políticas de escritura administrativas explícitas.
drop policy if exists cursos_manage_admin on public.cursos;
create policy cursos_insert_admin on public.cursos for insert to authenticated
with check (private.is_academic_admin());
create policy cursos_update_admin on public.cursos for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy cursos_delete_admin on public.cursos for delete to authenticated
using (private.is_academic_admin());

drop policy if exists paralelos_manage_admin on public.paralelos;
create policy paralelos_insert_admin on public.paralelos for insert to authenticated
with check (private.is_academic_admin());
create policy paralelos_update_admin on public.paralelos for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy paralelos_delete_admin on public.paralelos for delete to authenticated
using (private.is_academic_admin());

drop policy if exists asignaturas_manage_admin on public.asignaturas;
create policy asignaturas_insert_admin on public.asignaturas for insert to authenticated
with check (private.is_academic_admin());
create policy asignaturas_update_admin on public.asignaturas for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy asignaturas_delete_admin on public.asignaturas for delete to authenticated
using (private.is_academic_admin());

drop policy if exists periodos_manage_admin on public.periodos_lectivos;
create policy periodos_insert_admin on public.periodos_lectivos for insert to authenticated
with check (private.is_academic_admin());
create policy periodos_update_admin on public.periodos_lectivos for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy periodos_delete_admin on public.periodos_lectivos for delete to authenticated
using (private.is_academic_admin());

drop policy if exists trimestres_manage_admin on public.trimestres;
create policy trimestres_insert_admin on public.trimestres for insert to authenticated
with check (private.is_academic_admin());
create policy trimestres_update_admin on public.trimestres for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy trimestres_delete_admin on public.trimestres for delete to authenticated
using (private.is_academic_admin());

drop policy if exists estudiantes_manage_admin on public.estudiantes;
create policy estudiantes_insert_admin on public.estudiantes for insert to authenticated
with check (private.is_academic_admin());
create policy estudiantes_update_admin on public.estudiantes for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy estudiantes_delete_admin on public.estudiantes for delete to authenticated
using (private.is_academic_admin());

drop policy if exists matriculas_manage_admin on public.matriculas;
create policy matriculas_insert_admin on public.matriculas for insert to authenticated
with check (private.is_academic_admin());
create policy matriculas_update_admin on public.matriculas for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy matriculas_delete_admin on public.matriculas for delete to authenticated
using (private.is_academic_admin());

drop policy if exists asignaciones_manage_admin on public.asignaciones_docente;
create policy asignaciones_insert_admin on public.asignaciones_docente for insert to authenticated
with check (private.is_academic_admin());
create policy asignaciones_update_admin on public.asignaciones_docente for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy asignaciones_delete_admin on public.asignaciones_docente for delete to authenticated
using (private.is_academic_admin());

drop policy if exists grade_activity_config_manage on public.grade_activity_config;
create policy grade_activity_config_insert on public.grade_activity_config for insert to authenticated
with check (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy grade_activity_config_update on public.grade_activity_config for update to authenticated
using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
)
with check (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy grade_activity_config_delete_admin on public.grade_activity_config for delete to authenticated
using (private.is_academic_admin());

drop policy if exists acompanamiento_cfg_manage on public.acompanamiento_habilidades_config;
create policy acompanamiento_cfg_insert on public.acompanamiento_habilidades_config for insert to authenticated
with check (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy acompanamiento_cfg_update on public.acompanamiento_habilidades_config for update to authenticated
using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
)
with check (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy acompanamiento_cfg_delete_admin on public.acompanamiento_habilidades_config for delete to authenticated
using (private.is_academic_admin());

drop policy if exists document_templates_manage_admin on public.document_templates;
create policy document_templates_insert_admin on public.document_templates for insert to authenticated
with check (private.is_academic_admin());
create policy document_templates_update_admin on public.document_templates for update to authenticated
using (private.is_academic_admin()) with check (private.is_academic_admin());
create policy document_templates_delete_admin on public.document_templates for delete to authenticated
using (private.is_academic_admin());

-- Refuerzo de la lectura docente: solo registros de estudiantes matriculados
-- en la asignación concreta del docente.
drop policy if exists grade_records_select on public.grade_records;
create policy grade_records_select on public.grade_records for select to authenticated
using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists final_supplementary_select on public.final_supplementary;
create policy final_supplementary_select on public.final_supplementary for select to authenticated
using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists acompanamiento_eval_select on public.acompanamiento_evaluaciones;
create policy acompanamiento_eval_select on public.acompanamiento_evaluaciones for select to authenticated
using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists animacion_lectura_select on public.animacion_lectura_evaluaciones;
create policy animacion_lectura_select on public.animacion_lectura_evaluaciones for select to authenticated
using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists orientacion_vocacional_select on public.orientacion_vocacional_evaluaciones;
create policy orientacion_vocacional_select on public.orientacion_vocacional_evaluaciones for select to authenticated
using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists attendance_records_select on public.attendance_records;
create policy attendance_records_select on public.attendance_records for select to authenticated
using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);

drop policy if exists attendance_justifications_select on public.attendance_justifications;
create policy attendance_justifications_select on public.attendance_justifications for select to authenticated
using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);

commit;
