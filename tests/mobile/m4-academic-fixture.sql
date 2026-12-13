do $$
declare
  hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  jornada uuid := '4a420000-0000-4000-8000-000000000001';
  sesion uuid := '4a420000-0000-4000-8000-000000000002';
  usuario uuid;
begin
  select user_id into strict usuario from public.docentes where id_docente='mobile-qa-one';
  update public.periodos_lectivos set fecha_inicio=hoy-20,fecha_fin=hoy+22 where id_periodo='mobile-period';
  insert into public.trimestres(id_trimestre,numero,nombre,periodo_id,fecha_inicio,fecha_fin)
    values ('m42-trim',1,'Trimestre M4','mobile-period',hoy-20,hoy+22);
  insert into public.paralelos(id_paralelo,nombre) values ('m42-b','Grupo B sintético');
  update public.asignaciones_docente set paralelo_id='m42-b' where id_asignacion='mobile-assignment-two';
  insert into public.jornadas_horario(id,periodo_id,nombre,desde,estado,configuracion,creado_por)
    values (jornada,'mobile-period','Jornada M4',hoy-20,'publicada',
      '{"dias":[1,2,3,4,5,6,7],"especiales":{},"base":{"cantidad":2,"minutos":40,"inicio":420,"duraciones":{"2":55},"pausas":[{"despues":1,"minutos":15,"tipo":"recreo","nombre":"Recreo M4"}]}}',usuario);
  insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
    select jornada,id,dia,ordinal,hoy-19,hoy+21,usuario
    from (values ('mobile-assignment-one',1),('mobile-assignment-two',2)) a(id,ordinal)
    cross join generate_series(1,7) dia;
  insert into public.excepciones_horario(jornada_id,fecha,motivo,plan) values (jornada,hoy+1,'Suspensión M4',null);
  insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres)
    values ('m42-a','M42-A','A','Canario M4'),('m42-b','M42-B','B','Canario M4'),
           ('m42-no','M42-N','N','Canario M4'),('m42-ret','M42-R','R','Canario M4');
  insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
    values ('m42-a','m42-a','mobile-course','mobile-a','mobile-period','activa'),
           ('m42-b','m42-b','mobile-course','m42-b','mobile-period','activa'),
           ('m42-no','m42-no','mobile-course','m42-b','mobile-period','activa'),
           ('m42-ret','m42-ret','mobile-course','m42-b','mobile-period','retirada');
  delete from private.vigencias_asistencia_matricula where matricula_id like 'm42-%';
  insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,hasta,registrado_por)
    values ('m42-a','mobile-course','mobile-a',hoy-15,null,usuario),
           ('m42-b','mobile-course','m42-b',hoy-15,null,usuario),
           ('m42-ret','mobile-course','m42-b',hoy-13,hoy-1,usuario);
  insert into public.sesiones_asistencia(id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,revision,actualizado_por)
    values (sesion,'mobile-period','m42-trim','mobile-course','m42-b','mobile-lang',hoy,2,7,usuario);
  insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion) values (sesion,'m42-b','AT','Observación sintética M4');
end
$$;
