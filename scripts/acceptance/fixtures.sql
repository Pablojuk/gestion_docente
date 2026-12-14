-- Fixture exclusivo de aceptación. Calificaciones expresadas en centésimas.
do $$
declare
  hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  jornada uuid := '4a420000-0000-4000-8000-000000000001';
  actor uuid;
begin
  select user_id into strict actor from public.docentes where id_docente='mobile-qa-two';
  update public.institucion set codigo_amie='SINTETICO-M8', rector='Autoridad sintética'
    where id_institucion='principal';
  update public.periodos_lectivos set fecha_fin=hoy+153 where id_periodo='mobile-period';
  insert into public.trimestres(id_trimestre,numero,nombre,periodo_id,fecha_inicio,fecha_fin) values
    ('m8-trim-2',2,'Segundo trimestre sintético','mobile-period',hoy+23,hoy+87),
    ('m8-trim-3',3,'Tercer trimestre sintético','mobile-period',hoy+88,hoy+153);
  update public.horarios_docentes set hasta=hoy+153 where jornada_id=jornada;
  insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
    select jornada,'m6-assignment',dia,1,hoy-19,hoy+153,actor from generate_series(1,7) dia
    union all
    select jornada,'m6-development',dia,2,hoy-19,hoy+153,actor from generate_series(1,7) dia;
  insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,hasta,registrado_por)
    select id_matricula,curso_id,paralelo_id,hoy-15,null,actor from public.matriculas
    where periodo_id='mobile-period' and paralelo_id='m6-notas';
  insert into public.sesiones_asistencia(id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,revision,actualizado_por)
    select gen_random_uuid(),'mobile-period','m42-trim','CUR-001','m6-notas','ASIG-001',hoy-d,1,1,actor
    from generate_series(1,7) d;
  insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
    select s.id,m.id_matricula,case when m.id_matricula='m6-student-3' then 'FI' else 'P' end,''
    from public.sesiones_asistencia s
    join public.matriculas m on m.curso_id=s.curso_id and m.paralelo_id=s.paralelo_id and m.periodo_id=s.periodo_id
    where s.periodo_id='mobile-period' and s.curso_id='CUR-001' and s.paralelo_id='m6-notas';
  insert into public.tutores_curso(periodo_id,curso_id,paralelo_id,docente_id) values
    ('mobile-period','CUR-001','m6-notas','mobile-qa-two'),
    ('mobile-period','CUR-PREP','m6-notas','mobile-qa-one');
  insert into public.cuadernos_por_insumos(
    periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,mejoras,proyecto_individual,revision,actualizado_por
  )
    select 'mobile-period',t.id_trimestre,'CUR-001','m6-notas','ASIG-001',
      '[{"id":"aporte-1","titulo":"Aporte 1","tipo":"aporte"},{"id":"evaluacion-1","titulo":"Evaluación 1","tipo":"evaluacion"}]'::jsonb,
      (select jsonb_object_agg(s.id_matricula,jsonb_build_object('aporte-1',650+t.numero*25,'evaluacion-1',875))
       from public.matriculas s where s.curso_id='CUR-001' and s.paralelo_id='m6-notas'
         and s.periodo_id='mobile-period' and s.id_matricula<>'m6-student-2'),
      '{"m6-student-1":{"aporte-1":825}}','{"m6-student-1":915}',1,actor
    from public.trimestres t where t.periodo_id='mobile-period';
  insert into public.cuadernos_por_insumos(
    periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,revision,actualizado_por
  )
    select 'mobile-period',t.id_trimestre,'CUR-PREP','m6-notas','ASIG-CIA','[]',
      '{"m6-student-200":{"prep-identidad:d1":"EP"}}',1,actor
    from public.trimestres t where t.periodo_id='mobile-period';
  insert into public.calificaciones_cualitativas(cuaderno_id,trimestre_id,matricula_id,valoracion,revision,actualizado_por)
    select '6a600000-0000-4000-8000-000000000001',t.id_trimestre,'m6-student-1','B+',1,actor
    from public.trimestres t where t.periodo_id='mobile-period';
end
$$;
