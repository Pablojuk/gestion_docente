-- Contención reversible. Ejecutar como operador de base de datos tras verificar el entorno.
-- Mantiene los metadatos, las instantáneas, el historial y la autorización de los enlaces legados.
begin;
revoke execute on function public.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  private.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text) from authenticated;
update private.informes_aprendizaje_compartidos set revocado_en=statement_timestamp()
where revocado_en is null and vence_en>statement_timestamp();
commit;
