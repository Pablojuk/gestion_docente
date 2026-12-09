-- Solo dentro de una transacción del clúster aislado.
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000031'),
  ('00000000-0000-4000-8000-000000000032');
insert into auth.sessions(id,user_id)
select id,id from auth.users where id::text in ('00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000032');
insert into private.user_roles(user_id,role) values
  ('00000000-0000-4000-8000-000000000031','admin_general'),
  ('00000000-0000-4000-8000-000000000032','docente');
insert into public.institucion(nombre) values ('Institución de prueba');
insert into public.cursos(id_curso,nombre,nivel) values ('CUR-007','Curso simulado','BGU'),('CUR-000','Elemental simulado','EGB'),('CUR-00A','Tercero simulado','EGB'),('CUR-00B','Cuarto simulado','EGB') on conflict (id_curso) do nothing;
insert into public.paralelos(id_paralelo,nombre) values ('par-cert','Paralelo simulado'),('par-cert-b','Paralelo posterior');
insert into public.asignaturas(id_asignatura,nombre) values ('ASIG-001','Materia simulada') on conflict (id_asignatura) do nothing;
insert into public.asignaturas_por_curso(curso_id,asignatura_id) values ('CUR-007','ASIG-001') on conflict do nothing;
insert into public.periodos_lectivos(id_periodo,anio_inicio,anio_fin,estado) values ('per-cert',2040,2041,'activo');
insert into public.trimestres(id_trimestre,periodo_id,numero,nombre) values ('tri-cert','per-cert',1,'Corte simulado'), ('tri-cert-2','per-cert',2,'Segundo corte'), ('tri-cert-3','per-cert',3,'Cierre simulado');
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres,identificacion) values
  ('est-cert','SIM-001','Prueba','Estudiante','IDENTIFICACION_NO_PUBLICA'),
  ('est-cert-elemental','SIM-002','Prueba','Estudiante elemental',null),
  ('est-cert-tercero','SIM-003','Prueba','Estudiante tercero',null),
  ('est-cert-cuarto','SIM-004','Prueba','Estudiante cuarto',null);
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado) values
  ('mat-cert','est-cert','CUR-007','par-cert','per-cert','activa'),
  ('mat-cert-elemental','est-cert-elemental','CUR-000','par-cert','per-cert','activa'),
  ('mat-cert-tercero','est-cert-tercero','CUR-00A','par-cert','per-cert','activa'),
  ('mat-cert-cuarto','est-cert-cuarto','CUR-00B','par-cert','per-cert','activa');
insert into public.asignaturas_por_curso(curso_id,asignatura_id)
select curso_id,'ASIG-001' from public.matriculas where periodo_id='per-cert' and curso_id <> 'CUR-007'
on conflict do nothing;
insert into public.cuadernos_cualitativos(periodo_id,curso_id,paralelo_id,asignatura_id,perfil)
select periodo_id,curso_id,paralelo_id,'ASIG-001','elemental_00082_a'
from public.matriculas where periodo_id='per-cert' and curso_id <> 'CUR-007';
insert into public.calificaciones_cualitativas(cuaderno_id,trimestre_id,matricula_id,valoracion,revision,actualizado_por)
select q.id_cuaderno,t.id_trimestre,m.id_matricula,'C+',1,'00000000-0000-4000-8000-000000000031'
from public.cuadernos_cualitativos q
join public.matriculas m using (periodo_id,curso_id,paralelo_id)
join public.trimestres t using (periodo_id) where q.periodo_id='per-cert';
insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,actualizado_por)
select m.periodo_id,t.id_trimestre,m.curso_id,m.paralelo_id,'ASIG-001',
  '[{"id":"aporte-1","tipo":"aporte","titulo":"Insumo elemental privado"}]',
  jsonb_build_object(m.id_matricula,jsonb_build_object('aporte-1',955)),'00000000-0000-4000-8000-000000000031'
from public.matriculas m join public.trimestres t using (periodo_id)
where m.periodo_id='per-cert' and m.curso_id <> 'CUR-007' and t.numero=2;
insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,actualizado_por)
values ('per-cert','tri-cert','CUR-007','par-cert','ASIG-001',
  '[{"id":"aporte-1","tipo":"aporte","titulo":"Insumo privado"},{"id":"proyecto-1","tipo":"proyecto","titulo":"Proyecto"},{"id":"evaluacion-1","tipo":"evaluacion","titulo":"Evaluación"}]',
  '{"mat-cert":{"aporte-1":800,"proyecto-1":800,"evaluacion-1":900}}','00000000-0000-4000-8000-000000000031');

do $$
declare
  primero text;
  segundo text;
  publicado jsonb;
  matricula text;
  corte text;
  numero integer;
begin
  set local role authenticated;
  perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000032');
  begin
    perform public.emitir_certificado_compartido('mat-cert','tri-cert');
    raise exception 'Un docente emitió un certificado institucional.';
  exception when insufficient_privilege then null;
  end;
  perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
  foreach matricula in array array['mat-cert-elemental','mat-cert-tercero','mat-cert-cuarto'] loop
    for numero in 1..3 loop
      corte:=case numero when 1 then 'tri-cert' else 'tri-cert-'||numero end;
      segundo:=public.emitir_certificado_compartido(matricula,corte)->>'token';
      set local role anon;
      perform pg_temp.asumir_sesion('');
      publicado:=public.consultar_certificado_compartido(segundo)->'instantanea';
      if publicado->>'corte' is distinct from corte or jsonb_array_length(publicado->'trimestres') is distinct from numero
        or publicado::text like '%Insumo elemental privado%'
        or not exists(select 1 from jsonb_array_elements(publicado->'puntajes') x
          where x->>'id'='ASIG-001' and x->>'id_trimestre'='tri-cert' and x->>'oficial_directa'='C+')
        or (numero>=2 and not exists(select 1 from jsonb_array_elements(publicado->'puntajes') x
          where x->>'id'='ASIG-001' and x->>'id_trimestre'='tri-cert-2' and x->>'n'='955')) then
        raise exception 'Contenido Elemental incorrecto para % / %.',matricula,corte;
      end if;
      set local role authenticated;
      perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
    end loop;
    begin
      perform public.emitir_certificado_compartido(matricula,'anual');
      raise exception 'Se aceptó un corte Elemental inválido.';
    exception when invalid_parameter_value then null;
    end;
    perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000032');
    begin
      perform public.emitir_certificado_compartido(matricula,'tri-cert');
      raise exception 'Un docente emitió un certificado Elemental.';
    exception when insufficient_privilege then null;
    end;
    perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
  end loop;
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
  perform pg_temp.asumir_sesion('');
  publicado:=public.consultar_certificado_compartido(primero);
  if (publicado#>>'{instantanea,puntajes,0,n}')::integer is distinct from 815
    or publicado::text like '%IDENTIFICACION_NO_PUBLICA%'
    or publicado::text like '%Insumo privado%' then
    raise exception 'El certificado publicó información distinta o excesiva.';
  end if;
  reset role;
  update public.cuadernos_por_insumos
    set notas=jsonb_set(notas,'{mat-cert,aporte-1}','900'::jsonb)
    where periodo_id='per-cert' and curso_id='CUR-007';
  set local role authenticated;
  perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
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

-- Cubrir todos los grados autorizados y los cortes anuales de desarrollo.
insert into public.cursos(id_curso,nombre,nivel)
select curso, 'Curso de prueba '||curso, nivel from (values
  ('CUR-INI1','Inicial'),('CUR-INI2','Inicial'),('CUR-PREP','EGB'),
  ('CUR-001','EGB'),('CUR-002','EGB'),('CUR-003','EGB'),('CUR-004','EGB'),('CUR-005','EGB'),('CUR-006','EGB'),
  ('CUR-008','BGU'),('CUR-009','BGU')
) as casos(curso,nivel) on conflict do nothing;

insert into public.asignaturas(id_asignatura,nombre) values ('ASIG-CIA','Currículo Integrado')
on conflict do nothing;
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres)
select 'est-nivel-'||id_curso, 'SIM-'||id_curso, 'Ficticio','Estudiante de prueba'
from public.cursos where id_curso in ('CUR-INI1','CUR-INI2','CUR-PREP','CUR-001','CUR-002','CUR-003',
  'CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009');
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
select 'mat-nivel-'||c.id_curso,e.id_estudiante,c.id_curso,'par-cert','per-cert','activa'
from public.cursos c join public.estudiantes e on e.id_estudiante='est-nivel-'||c.id_curso;
insert into public.asignaturas_por_curso(curso_id,asignatura_id)
select curso_id,case when curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP') then 'ASIG-CIA' else 'ASIG-001' end
from public.matriculas where id_matricula like 'mat-nivel-%' on conflict do nothing;

insert into public.cuadernos_por_insumos(periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,actualizado_por)
select periodo_id,'tri-cert',curso_id,paralelo_id,'ASIG-CIA','[]',
  jsonb_build_object(id_matricula,jsonb_build_object(
    case curso_id when 'CUR-INI1' then '23-vinculo:d1'
      when 'CUR-INI2' then '34-identidad:d1' else 'prep-identidad:d1' end,'A'
  )),'00000000-0000-4000-8000-000000000031'
from public.matriculas where id_matricula like 'mat-nivel-%' and curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP');

do $$
declare
  grupo record;
  corte text;
  token text;
  instantanea jsonb;
begin
  for grupo in select id_matricula,curso_id from public.matriculas where id_matricula like 'mat-nivel-%'
  loop
    for corte in select 'tri-cert' union all select 'anual' where grupo.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP')
    loop
      set local role authenticated;
      perform pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000031');
      token:=public.emitir_certificado_compartido(grupo.id_matricula,corte)->>'token';
      set local role anon;
      perform pg_temp.asumir_sesion('');
      instantanea:=public.consultar_certificado_compartido(token)->'instantanea';
      if instantanea#>>'{grupo,curso_id}' is distinct from grupo.curso_id
        or instantanea->>'corte' is distinct from corte or instantanea->'materias'='{}'::jsonb then
        raise exception 'El certificado del nivel % no conservó su contexto.',grupo.curso_id;
      end if;
      reset role;
    end loop;
  end loop;
end;
$$;
