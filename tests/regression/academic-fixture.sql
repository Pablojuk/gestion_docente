-- Los llamantes deben abrir una transacción contra el stack local desechable.
insert into auth.users(id) values ('00000000-0000-4000-8000-000000000071'),
 ('00000000-0000-4000-8000-000000000072'), ('00000000-0000-4000-8000-000000000073');
insert into auth.sessions(id,user_id)
select id,id from auth.users where id::text like '00000000-0000-4000-8000-00000000007%';
insert into private.user_roles(user_id,role) values
 ('00000000-0000-4000-8000-000000000071','admin_general'),
 ('00000000-0000-4000-8000-000000000072','docente'), ('00000000-0000-4000-8000-000000000073','docente');
insert into public.institucion(nombre)
select 'Institución QA' where not exists (select 1 from public.institucion);
insert into public.cursos(id_curso,nombre,nivel) values ('CUR-001','Curso QA Media','EGB'),
 ('CUR-004','Curso QA Superior','EGB'), ('CUR-007','Curso QA BGU','BGU'), ('CUR-PREP','Curso QA Preparatoria','EGB')
on conflict (id_curso) do nothing;
insert into public.paralelos(id_paralelo,nombre) values ('qa-a','QA A'), ('qa-b','QA B');
insert into public.asignaturas(id_asignatura,nombre) values ('ASIG-001','Materia QA 1'), ('ASIG-002','Materia QA 2'),
 ('ASIG-CIA','Currículo QA'), ('ASIG-00A','Cívica QA') on conflict (id_asignatura) do nothing;
-- Fijar la malla sintética del curso estudiado en la transacción local.
delete from public.asignaturas_por_curso where curso_id='CUR-001';
insert into public.asignaturas_por_curso(curso_id,asignatura_id) values ('CUR-001','ASIG-001'), ('CUR-001','ASIG-002'),
 ('CUR-004','ASIG-001'), ('CUR-007','ASIG-001'), ('CUR-PREP','ASIG-CIA') on conflict do nothing;
insert into public.periodos_lectivos(id_periodo,anio_inicio,anio_fin,estado,fecha_inicio,fecha_fin)
values ('qa-period',2024,2025,'activo','2024-01-01','2040-06-30'), ('qa-history',2023,2024,'cerrado','2023-01-01','2023-12-31');
insert into public.trimestres(id_trimestre,periodo_id,numero,nombre,fecha_inicio,fecha_fin) values
 ('qa-t1','qa-period',1,'Corte QA 1','2024-01-01','2040-01-31'),
 ('qa-t2','qa-period',2,'Corte QA 2','2040-02-01','2040-03-31'),
 ('qa-t3','qa-period',3,'Corte QA 3','2040-04-01','2040-06-30');
insert into public.docentes(id_docente,nombres,apellidos,identificacion,user_id) values
 ('qa-doc1','Docente','Prueba Uno','QA-D1','00000000-0000-4000-8000-000000000072'),
 ('qa-doc2','Docente','Prueba Dos','QA-D2','00000000-0000-4000-8000-000000000073');
insert into public.asignaciones_docente(docente_id,asignatura_id,curso_id,paralelo_id,periodo_id) values
 ('qa-doc1','ASIG-001','CUR-001','qa-a','qa-period'),
 ('qa-doc2','ASIG-001','CUR-001','qa-a','qa-period'),
 ('qa-doc2','ASIG-002','CUR-001','qa-a','qa-period');
insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres) values
 ('qa-e1','QA-E1','Prueba','Estudiante Uno'), ('qa-e2','QA-E2','Prueba','Estudiante Dos'),
 ('qa-e3','QA-E3','Prueba','Estudiante Tres'), ('qa-e4','QA-E4','Prueba','Estudiante Cuatro');
insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado) values
 ('qa-m1','qa-e1','CUR-001','qa-a','qa-period','activa'), ('qa-m2','qa-e2','CUR-001','qa-a','qa-period','activa'),
 ('qa-old','qa-e1','CUR-007','qa-b','qa-history','finalizada');
