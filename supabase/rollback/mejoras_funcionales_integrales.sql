-- Ejecutar exclusivamente en QA, junto con la restitución de la compilación anterior.
-- La contención conserva las fichas, las marcas, las instantáneas y las auditorías.
begin;
revoke execute on function public.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text),
  public.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  public.importar_fichas_docentes(jsonb),
  public.consultar_certificado_tutoria(text,text),
  public.listar_estudiantes_jornada(text,text,text)
  from authenticated;
do $$
begin
  if to_regprocedure('public.gestionar_texto_documento_general(text,text,text,text,integer,text,text)') is not null then
    revoke execute on function public.gestionar_texto_documento_general(text,text,text,text,integer,text,text),
      public.restablecer_recomendaciones_parcial_costa(text,text,text,text,text,smallint,integer) from authenticated;
    alter table public.sesiones_asistencia disable trigger auditoria_retiro_sesion;
  end if;
end
$$;
update private.informes_aprendizaje_compartidos set revocado_en=statement_timestamp()
where asignatura_id is not null and revocado_en is null;
alter table public.marcas_asistencia disable trigger auditoria_rectificacion_asistencia;
alter table public.cuadernos_por_insumos disable trigger auditoria_rectificacion_cuaderno;
alter table public.calificaciones_cualitativas disable trigger auditoria_rectificacion_cualitativa;
commit;
