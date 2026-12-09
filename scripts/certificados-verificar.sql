-- Solo dentro de una transacción del clúster aislado.
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000031'),
  ('00000000-0000-4000-8000-000000000032');
insert into private.user_roles(user_id,role) values
  ('00000000-0000-4000-8000-000000000031','admin_general'),
  ('00000000-0000-4000-8000-000000000032','docente');
insert into public.institucion(nombre) values ('Institución de prueba');
insert into public.cursos(id_curso,nombre,nivel) values ('CUR-007','Curso simulado','BGU'),('CUR-000','Elemental simulado','EGB') on conflict (id_curso) do nothing;
insert into public.paralelos(id_paralelo,nombre) values ('par-cert','Paralelo simulado'),('par-cert-b','Paralelo posterior');
insert into public.asignaturas(id_asignatura,nombre) values ('ASIG-001','Materia simulada') on conflict (id_asignatura) do nothing;
insert into public.asignaturas_por_curso(curso_id,asignatura_id) values ('CUR-007','ASIG-001') on conflict do nothing;
insert into public.periodos_lectivos(id_periodo,anio_inicio,anio_fin,estado) values ('per-cert',2040,2041,'activo');
insert into public.trimestres(id_trimestre,periodo_id,numero,nombre) values ('tri-cert','per-cert',1,'Corte simulado'), ('tri-cert-3','per-cert',3,'Cierre simulado');
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres,identificacion) values
  ('est-cert','SIM-001','Prueba','Estudiante','IDENTIFICACION_NO_PUBLICA'),
  ('est-cert-elemental','SIM-002','Prueba','Estudiante elemental',null);
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado) values
  ('mat-cert','est-cert','CUR-007','par-cert','per-cert','activa'),
  ('mat-cert-elemental','est-cert-elemental','CUR-000','par-cert','per-cert','activa');
insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,actualizado_por)
values ('per-cert','tri-cert','CUR-007','par-cert','ASIG-001',
  '[{"id":"aporte-1","tipo":"aporte","titulo":"Insumo privado"},{"id":"proyecto-1","tipo":"proyecto","titulo":"Proyecto"},{"id":"evaluacion-1","tipo":"evaluacion","titulo":"Evaluación"}]',
  '{"mat-cert":{"aporte-1":800,"proyecto-1":800,"evaluacion-1":900}}','00000000-0000-4000-8000-000000000031');

do $$
declare
  primero text;
  segundo text;
  publicado jsonb;
begin
  set local role authenticated;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000032',true);
  begin
    perform public.emitir_certificado_compartido('mat-cert','tri-cert');
    raise exception 'Un docente emitió un certificado institucional.';
  exception when insufficient_privilege then null;
  end;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
  begin
    perform public.emitir_certificado_compartido('mat-cert-elemental','tri-cert');
    raise exception 'Elemental se habilitó sin aprobación.';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.crear_enlace_certificado('mat-cert','tri-cert',repeat('Texto no autorizado',20));
    raise exception 'Sigue disponible la emisión con HTML de cliente.';
  exception when insufficient_privilege then null;
  end;
  segundo:=public.emitir_certificado_compartido('mat-cert','tri-cert-3')->>'token';
  if (public.consultar_certificado_compartido(segundo)#>>'{instantanea,cierres,ASIG-001,t1}')::integer is distinct from 815 then
    raise exception 'La instantánea de T3 no conserva los datos autorizados de cierre.';
  end if;
  primero:=public.emitir_certificado_compartido('mat-cert','tri-cert')->>'token';
  reset role;
  set local role anon;
  perform set_config('request.jwt.claim.sub','',true);
  publicado:=public.consultar_certificado_compartido(primero);
  if (publicado#>>'{instantanea,puntajes,0,n}')::integer is distinct from 815
    or publicado::text like '%IDENTIFICACION_NO_PUBLICA%'
    or publicado::text like '%Insumo privado%' then
    raise exception 'El certificado publicó información distinta o excesiva.';
  end if;
  reset role;
  update public.cuadernos_por_insumos
    set notas=jsonb_set(notas,'{mat-cert,aporte-1}','900'::jsonb)
    where periodo_id='per-cert';
  set local role authenticated;
  perform set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000031',true);
  segundo:=public.emitir_certificado_compartido('mat-cert','tri-cert')->>'token';
  if segundo=primero or public.consultar_certificado_compartido(primero) is not null
    or (public.consultar_certificado_compartido(segundo)#>>'{instantanea,puntajes,0,n}')::int is distinct from 885 then
    raise exception 'La regeneración no creó una revisión nueva o no invalidó el enlace anterior.';
  end if;
  reset role;
  update private.certificados_compartidos set vence_en=now()-interval '1 minute' where matricula_id='mat-cert';
  if public.consultar_certificado_compartido(segundo) is not null then
    raise exception 'Un certificado expirado siguió visible.';
  end if;
  set local role authenticated;
  segundo:=public.emitir_certificado_compartido('mat-cert','tri-cert')->>'token';
  reset role;
  update public.matriculas set paralelo_id='par-cert-b' where id_matricula='mat-cert';
  if public.consultar_certificado_compartido(segundo) is not null then
    raise exception 'Cambió el contexto de matrícula pero el certificado anterior sigue visible.';
  end if;
  set local role authenticated;
  segundo:=public.emitir_certificado_compartido('mat-cert','tri-cert')->>'token';
  perform public.revocar_enlace_certificado('mat-cert','tri-cert');
  if public.consultar_certificado_compartido(segundo) is not null then
    raise exception 'El certificado revocado siguió visible.';
  end if;
  reset role;
end;
$$;
