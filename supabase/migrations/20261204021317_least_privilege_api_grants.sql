
begin;

-- Remove broad/default table privileges and re-grant only CRUD explicitly.
revoke all privileges on all tables in schema public from anon, authenticated, public;
revoke all privileges on all tables in schema private from anon, authenticated, public;

grant select on private.user_roles to authenticated;
grant select on public.my_roles to authenticated;
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;

grant select, insert, update, delete on
  public.institucion, public.configuracion_sistema, public.docentes, public.cursos,
  public.paralelos, public.asignaturas, public.periodos_lectivos, public.estudiantes,
  public.matriculas, public.asignaciones_docente, public.trimestres,
  public.grade_activity_config, public.grade_records, public.final_supplementary,
  public.acompanamiento_evaluaciones, public.acompanamiento_habilidades_config,
  public.animacion_lectura_evaluaciones, public.orientacion_vocacional_evaluaciones,
  public.attendance_records, public.attendance_justifications,
  public.document_import_batches, public.document_templates, public.generated_documents
to authenticated;

-- Private schema is not exposed by PostgREST. Only approved authorization helpers are executable.
revoke all privileges on all functions in schema private from public, anon, authenticated;
grant execute on function private.has_role(public.app_role) to authenticated;
grant execute on function private.has_any_role(public.app_role[]) to authenticated;
grant execute on function private.is_academic_admin() to authenticated;
grant execute on function private.is_teacher_for_assignment(text) to authenticated;
grant execute on function private.is_teacher_for_student(text) to authenticated;
grant execute on function private.student_belongs_to_assignment(text, text) to authenticated;
grant execute on function private.assign_user_role(uuid, public.app_role, boolean) to authenticated;

revoke all on function public.assign_user_role(uuid, public.app_role, boolean) from public, anon;
grant execute on function public.assign_user_role(uuid, public.app_role, boolean) to authenticated;

commit;
