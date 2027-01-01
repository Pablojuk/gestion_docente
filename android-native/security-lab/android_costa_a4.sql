-- Aplicar después de android_teacher_oauth.sql y del esquema aprobado de la web.
-- Las funciones oficiales conservan las comprobaciones de sesión, rol y grupo.
begin;
grant execute on function public.guardar_cuaderno_costa_2027(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb),
  public.guardar_cuaderno_socioemocional_costa(text,text,text,text,integer,jsonb,jsonb),
  public.nomina_civica_costa(text,text,text),
  public.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  private.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  public.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb),
  private.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb),
  private.es_tutor_civica_costa(text,text,text)
to android_docente;

grant select (periodo_id, curso_id, paralelo_id) on public.tutores_curso to android_docente;
create policy lectura_android_civica_costa on public.tutores_curso for select to android_docente
using (private.es_tutor_civica_costa(periodo_id, curso_id, paralelo_id));
commit;
