insert into public.cursos(id_curso,nombre,nivel) values ('CUR-001','Grado sintético M6','EGB'),
  ('CUR-PREP','Preparatoria sintética M6','EGB') on conflict (id_curso) do nothing;
insert into public.asignaturas(id_asignatura,nombre,codigo) values
  ('ASIG-001','Asignatura sintética M6','M6-M'),('ASIG-CIA','Desarrollo sintético M6','M6-D')
  on conflict (id_asignatura) do nothing;
insert into public.paralelos(id_paralelo,nombre) values ('m6-notas','Cuaderno sintético M6');
insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
values ('m6-assignment','mobile-qa-two','ASIG-001','CUR-001','m6-notas','mobile-period'),
       ('m6-development','mobile-qa-one','ASIG-CIA','CUR-PREP','m6-notas','mobile-period');
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres)
  select 'm6-student-'||i,'M6-E-'||i,'Apellido sintético '||i,'Nombre sintético '||i from generate_series(1,200) i;
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
  select 'm6-student-'||i,'m6-student-'||i,case when i=200 then 'CUR-PREP' else 'CUR-001' end,
    'm6-notas','mobile-period','activa' from generate_series(1,200) i;
insert into public.cuadernos_cualitativos(id_cuaderno,periodo_id,curso_id,paralelo_id,asignatura_id,perfil)
  values ('6a600000-0000-4000-8000-000000000001','mobile-period','CUR-001','m6-notas','ASIG-001','elemental_00082_a');
