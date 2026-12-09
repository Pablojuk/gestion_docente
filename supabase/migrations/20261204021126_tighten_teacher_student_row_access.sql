
begin;

drop policy if exists grade_records_select on public.grade_records;
create policy grade_records_select on public.grade_records
for select to authenticated using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists final_supplementary_select on public.final_supplementary;
create policy final_supplementary_select on public.final_supplementary
for select to authenticated using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists acompanamiento_eval_select on public.acompanamiento_evaluaciones;
create policy acompanamiento_eval_select on public.acompanamiento_evaluaciones
for select to authenticated using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists animacion_lectura_select on public.animacion_lectura_evaluaciones;
create policy animacion_lectura_select on public.animacion_lectura_evaluaciones
for select to authenticated using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists orientacion_vocacional_select on public.orientacion_vocacional_evaluaciones;
create policy orientacion_vocacional_select on public.orientacion_vocacional_evaluaciones
for select to authenticated using (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);

drop policy if exists attendance_records_select on public.attendance_records;
create policy attendance_records_select on public.attendance_records
for select to authenticated using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);

drop policy if exists attendance_justifications_select on public.attendance_justifications;
create policy attendance_justifications_select on public.attendance_justifications
for select to authenticated using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);

drop policy if exists generated_documents_select on public.generated_documents;
create policy generated_documents_select on public.generated_documents
for select to authenticated using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or (
    assignment_id is not null
    and private.student_belongs_to_assignment(student_id, assignment_id)
  )
);

commit;
