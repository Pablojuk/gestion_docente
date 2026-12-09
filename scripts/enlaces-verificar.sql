-- Usa el fixture de certificados dentro de la misma transacción desechable.
do $$
declare
  detalle text;
  previo text;
  cert text;
  vista jsonb;
  revision text;
  limpieza jsonb;
begin
  set local role authenticated;
  perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
  vista:=public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','vista');
  revision:=vista->>'version';
  previo:=public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','crear',revision)->>'token';
  cert:=public.emitir_certificado_compartido('mat-cert-elemental','tri-cert-2')->>'token';
  set local role anon;
  perform pg_temp.asumir_sesion('');
  if public.leer_detalle_notas(previo)#>>'{informe,notas,aporte-1}' is distinct from '955'
    or public.leer_detalle_notas(previo)::text like '%mat-cert-elemental%' then
    raise exception 'La copia de notas incumplió el contenido o la minimización.';
  end if;
  reset role;
  update public.cuadernos_por_insumos set notas='{"mat-cert-elemental":{"aporte-1":906}}'
  where periodo_id='per-cert' and curso_id='CUR-000' and trimestre_id='tri-cert-2';
  set local role authenticated;
  perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
  begin
    perform public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','crear',revision);
    raise exception 'Una vista anterior a la corrección permitió emitir de nuevo.';
  exception when serialization_failure then null;
  end;
  if public.leer_detalle_notas(previo)#>>'{informe,notas,aporte-1}' is distinct from '955' then
    raise exception 'La revisión anterior dejó de ser una instantánea.';
  end if;
  revision:=public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','vista')->>'version';
  detalle:=public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','crear',revision)->>'token';
  if public.leer_detalle_notas(previo) is not null
    or public.leer_detalle_notas(detalle)#>>'{informe,notas,aporte-1}' is distinct from '906' then
    raise exception 'La regeneración de detalle no sustituyó la revisión anterior.';
  end if;
  perform public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','revocar');
  if public.leer_detalle_notas(detalle) is not null then raise exception 'El detalle revocado se pudo consultar.'; end if;
  detalle:=public.gestionar_detalle_notas('mat-cert-elemental','tri-cert-2','ASIG-001','crear',revision)->>'token';
  reset role;

  update public.matriculas set estado='retirada' where id_matricula='mat-cert-elemental';
  update public.matriculas set estado='activa' where id_matricula='mat-cert-elemental';
  if public.leer_detalle_notas(detalle) is not null or public.consultar_certificado_compartido(cert) is not null then
    raise exception 'Un enlace volvió a abrir al reactivar una matrícula.';
  end if;
  update private.detalles_notas_compartidos set vence_en=now()-interval '2 days' where matricula_id='mat-cert-elemental';
  update private.certificados_compartidos set vence_en=now()-interval '2 days'
  where matricula_id='mat-cert-elemental' and corte='tri-cert-2';

  set local role authenticated;
  perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
  begin
    perform private.depurar_enlaces_temporales();
    raise exception 'La purga quedó disponible para un usuario de la API.';
  exception when insufficient_privilege then null;
  end;
  reset role;
  limpieza:=private.depurar_enlaces_temporales();
  if limpieza is distinct from '{"certificados":1,"detalles":1}'::jsonb
    or not exists(select 1 from private.certificados_compartidos where matricula_id='mat-cert-elemental' and corte='tri-cert')
    or not exists(select 1 from public.matriculas where id_matricula='mat-cert-elemental') then
    raise exception 'La limpieza de temporales incumplió el alcance o el plazo de retención.';
  end if;
end;
$$;
