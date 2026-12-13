-- Disposable representative workload. The entire fixture rolls back after measurement.
begin;
do $$
declare
  hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  docente uuid;
begin
  select user_id into strict docente from public.docentes where id_docente='mobile-qa-one';
  insert into public.asignaturas(id_asignatura,nombre,codigo)
    select 'm4-cap-'||i,'Asignatura sintética representativa '||i,'CAP-'||i from generate_series(1,5) i;
  insert into public.paralelos(id_paralelo,nombre)
    select 'm4-cap-'||i,'Paralelo sintético '||i from generate_series(1,5) i;
  insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
    select 'm4-cap-'||i,'mobile-qa-one','m4-cap-'||i,'mobile-course','m4-cap-'||i,'mobile-period'
    from generate_series(1,5) i;
  insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres)
    select 'm4-cap-'||i,'CAP-E-'||i,'Apellidos sintéticos '||i,'Nombres sintéticos '||i from generate_series(1,200) i;
  insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
    select 'm4-cap-'||i,'m4-cap-'||i,'mobile-course','m4-cap-'||((i-1)/40+1),'mobile-period','activa'
    from generate_series(1,200) i;
  delete from private.vigencias_asistencia_matricula where matricula_id like 'm4-cap-%';
  insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
    select 'm4-cap-'||i,'mobile-course','m4-cap-'||((i-1)/40+1),hoy-16,docente from generate_series(1,200) i;
  insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
    select '4a420000-0000-4000-8000-000000000001','m4-cap-'||i,i,2,hoy-19,hoy+21,docente
    from generate_series(1,5) i;
  insert into public.sesiones_asistencia(id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,revision,actualizado_por)
    select md5('m4-cap-'||i)::uuid,'mobile-period','m42-trim','mobile-course','m4-cap-'||i,'m4-cap-'||i,
      hoy-((extract(isodow from hoy)::int-i+7)%7),2,1,docente from generate_series(1,5) i;
  insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
    select md5('m4-cap-'||((i-1)/40+1))::uuid,'m4-cap-'||i,
      case when i%4=0 then 'FI' else 'P' end,
      case when i%4=0 then 'Observación sintética para una falta registrada.' else '' end
    from generate_series(1,200) i;
end
$$;
