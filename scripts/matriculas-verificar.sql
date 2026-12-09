-- Se ejecuta junto a matriculas-fixture.sql dentro de una transacción reversible.
do $$
declare
  caso record;
  visibles text[];
begin
  set local role authenticated;
  for caso in
    select * from (values
      ('011', array['mat-prueba-a','mat-prueba-b']),
      ('012', array['mat-prueba-a']),
      ('013', array[]::text[]),
      ('014', array[]::text[]),
      ('015', array[]::text[])
    ) as casos(usuario, ids)
  loop
    perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000' || caso.usuario,true);
    select coalesce(array_agg(id_matricula order by id_matricula),'{}') into visibles
      from public.matriculas where estudiante_id = 'alumno-prueba';
    if visibles is distinct from caso.ids then
      raise exception 'La matriz de matrículas incumplió el alcance esperado para el caso %.', caso.usuario;
    end if;
  end loop;
  perform set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000012',true);
  if not exists (select 1 from public.estudiantes where id_estudiante='alumno-prueba') then
    raise exception 'El docente habilitado perdió el acceso a la ficha del estudiante.';
  end if;

  reset role;
  insert into public.asignaciones_docente (docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
    values ('doc-prueba-a','materia-prueba','curso-prueba-b','par-prueba-b','periodo-prueba-b');
  set local role authenticated;
  if not exists (select 1 from public.matriculas where id_matricula='mat-prueba-b') then
    raise exception 'La asignación histórica legítima no habilitó la matrícula de ese contexto.';
  end if;
  reset role;
  update public.asignaciones_docente set activo=false where docente_id='doc-prueba-a' and periodo_id='periodo-prueba-b';
  set local role authenticated;
  if exists (select 1 from public.matriculas where id_matricula='mat-prueba-b') then
    raise exception 'Una asignación histórica inactiva mantuvo el acceso.';
  end if;

  reset role;
  set local role anon;
  perform set_config('request.jwt.claim.sub', '',true);
  begin
    perform 1 from public.matriculas where id_matricula='mat-prueba-a';
    raise exception 'El rol anónimo tiene acceso directo a matrículas.';
  exception when insufficient_privilege then
    null;
  end;
  reset role;
end;
$$;
