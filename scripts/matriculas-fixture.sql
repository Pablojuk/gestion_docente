-- Fixtures desechables. El llamante ejecuta dentro de una transacción local.
insert into auth.users (id) values
  ('00000000-0000-4000-8000-000000000011'),
  ('00000000-0000-4000-8000-000000000012'),
  ('00000000-0000-4000-8000-000000000013'),
  ('00000000-0000-4000-8000-000000000014'),
  ('00000000-0000-4000-8000-000000000015');

insert into auth.sessions(id,user_id)
select id,id from auth.users where id::text like '00000000-0000-4000-8000-00000000001%';

insert into private.user_roles (user_id, role) values
  ('00000000-0000-4000-8000-000000000011','admin_general'),
  ('00000000-0000-4000-8000-000000000012','docente'),
  ('00000000-0000-4000-8000-000000000013','docente'),
  ('00000000-0000-4000-8000-000000000015','docente');
insert into public.account_security_state (user_id,is_suspended)
  values ('00000000-0000-4000-8000-000000000015',true);

insert into public.docentes (id_docente,nombres,apellidos,identificacion,user_id) values
  ('doc-prueba-a','Prueba','Docente A','DOC-A','00000000-0000-4000-8000-000000000012'),
  ('doc-prueba-b','Prueba','Docente B','DOC-B','00000000-0000-4000-8000-000000000013'),
  ('doc-prueba-c','Prueba','Docente C','DOC-C','00000000-0000-4000-8000-000000000015');
insert into public.cursos (id_curso,nombre,nivel) values ('curso-prueba-a','Curso A de prueba','EGB'),
  ('curso-prueba-b','Curso B de prueba','EGB');
insert into public.paralelos (id_paralelo,nombre) values ('par-prueba-a','Paralelo A de prueba'),
  ('par-prueba-b','Paralelo B de prueba');
insert into public.periodos_lectivos (id_periodo,anio_inicio,anio_fin,estado) values
  ('periodo-prueba-a',2030,2031,'activo'), ('periodo-prueba-b',2029,2030,'cerrado');
insert into public.asignaturas (id_asignatura,nombre) values ('materia-prueba','Materia de prueba');
insert into public.estudiantes (id_estudiante,codigo,apellidos,nombres) values
  ('alumno-prueba','FIX-RLS','Prueba','Estudiante RLS');
insert into public.matriculas (id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado) values
  ('mat-prueba-a','alumno-prueba','curso-prueba-a','par-prueba-a','periodo-prueba-a','activa'),
  ('mat-prueba-b','alumno-prueba','curso-prueba-b','par-prueba-b','periodo-prueba-b','finalizada');
insert into public.asignaciones_docente (docente_id,asignatura_id,curso_id,paralelo_id,periodo_id) values
  ('doc-prueba-a','materia-prueba','curso-prueba-a','par-prueba-a','periodo-prueba-a'),
  ('doc-prueba-b','materia-prueba','curso-prueba-a','par-prueba-b','periodo-prueba-a'),
  ('doc-prueba-c','materia-prueba','curso-prueba-a','par-prueba-a','periodo-prueba-a');
