-- Cargar exclusivamente en una base de pruebas desechable con las migraciones aplicadas.
insert into auth.users (id, email, raw_user_meta_data, email_confirmed_at, aud, role)
values ('00000000-0000-4000-8000-000000002701','docente.costa@example.test','{"full_name":"Docente Costa QA"}',now(),'authenticated','authenticated'),
       ('00000000-0000-4000-8000-000000002702','docente.otro@example.test','{"full_name":"Otro Docente QA"}',now(),'authenticated','authenticated')
on conflict (id) do nothing;

insert into private.user_roles (user_id, role)
values ('00000000-0000-4000-8000-000000002701','docente'),
       ('00000000-0000-4000-8000-000000002702','docente');
insert into public.institucion (nombre)
select 'Institución de demostración Costa' where not exists (select 1 from public.institucion);

insert into public.cursos (id_curso,nombre,nivel) values
 ('CUR-000','Segundo EGB','EGB'), ('CUR-001','Quinto EGB','EGB'), ('CUR-004','Octavo EGB','EGB'),
 ('CUR-007','Primero BGU','BGU')
on conflict (id_curso) do nothing;
insert into public.asignaturas (id_asignatura,nombre) values
 ('ASIG-001','Matemática'), ('ASIG-002','Lengua y Literatura'),
 ('ASIG-CYT','Ciencia y Tecnología'), ('ASIG-00A','Cívica')
on conflict (id_asignatura) do nothing;
insert into public.paralelos (id_paralelo,nombre) values ('costa-qa-a','A · Demostración');
insert into public.periodos_lectivos (id_periodo,anio_inicio,anio_fin,estado,porcentaje_proyecto,modelo_evaluacion)
values ('costa-qa',2027,2028,'activo',15,'costa_2027'),
       ('costa-qa-anterior',2026,2027,'planificado',15,'vigente');
insert into public.trimestres (id_trimestre,periodo_id,numero,nombre,fecha_inicio,fecha_fin) values
 ('costa-qa-t1','costa-qa',1,'Trimestre 1','2027-05-01','2027-08-31'),
 ('costa-qa-t2','costa-qa',2,'Trimestre 2','2027-09-01','2027-12-31'),
 ('costa-qa-anterior-t1','costa-qa-anterior',1,'Trimestre 1','2026-05-01','2026-08-31');
insert into public.docentes (id_docente,nombres,apellidos,identificacion,user_id) values
 ('costa-qa-doc','Docente','Costa QA','COSTA-QA-D1','00000000-0000-4000-8000-000000002701'),
 ('costa-qa-otro','Docente','Otro QA','COSTA-QA-D2','00000000-0000-4000-8000-000000002702');
insert into public.asignaciones_docente
 (id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
values ('costa-qa-media','costa-qa-doc','ASIG-001','CUR-001','costa-qa-a','costa-qa'),
 ('costa-qa-superior','costa-qa-doc','ASIG-001','CUR-004','costa-qa-a','costa-qa'),
 ('costa-qa-elemental','costa-qa-doc','ASIG-001','CUR-000','costa-qa-a','costa-qa'),
 ('costa-qa-bgu','costa-qa-doc','ASIG-CYT','CUR-007','costa-qa-a','costa-qa'),
 ('costa-qa-civica','costa-qa-doc','ASIG-00A','CUR-001','costa-qa-a','costa-qa'),
 ('costa-qa-media-otro','costa-qa-otro','ASIG-002','CUR-001','costa-qa-a','costa-qa'),
 ('costa-qa-media-ant','costa-qa-doc','ASIG-001','CUR-001','costa-qa-a','costa-qa-anterior');

insert into public.estudiantes (id_estudiante,codigo,apellidos,nombres) values
 ('costa-qa-e1','COSTA-QA-01','Demo','Andrea'),
 ('costa-qa-e2','COSTA-QA-02','Demo','Bruno'),
 ('costa-qa-e3','COSTA-QA-03','Demo','Camila'),
 ('costa-qa-e4','COSTA-QA-04','Demo','Daniel'),
 ('costa-qa-e5','COSTA-QA-05','Demo','Elena');
insert into public.matriculas (id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado) values
 ('costa-qa-m1','costa-qa-e1','CUR-001','costa-qa-a','costa-qa','activa'),
 ('costa-qa-m2','costa-qa-e2','CUR-001','costa-qa-a','costa-qa','activa'),
 ('costa-qa-m3','costa-qa-e3','CUR-004','costa-qa-a','costa-qa','activa'),
 ('costa-qa-m4','costa-qa-e4','CUR-000','costa-qa-a','costa-qa','activa'),
 ('costa-qa-m5','costa-qa-e5','CUR-007','costa-qa-a','costa-qa','activa'),
 ('costa-qa-ant-m1','costa-qa-e1','CUR-001','costa-qa-a','costa-qa-anterior','activa'),
 ('costa-qa-ant-m2','costa-qa-e2','CUR-001','costa-qa-a','costa-qa-anterior','activa');

insert into public.cuadernos_por_insumos
  (periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,revision,actualizado_por)
values ('costa-qa-anterior','costa-qa-anterior-t1','CUR-001','costa-qa-a','ASIG-001',
  (select jsonb_agg(jsonb_build_object('id','actividad-'||n,'titulo','Actividad '||n,'tipo','aporte') order by n)
   from generate_series(1,13) n)
    || '[{"id":"proyecto-1","titulo":"Proyecto 1","tipo":"proyecto"},{"id":"evaluacion-1","titulo":"Evaluación 1","tipo":"evaluacion"}]'::jsonb,
  '{"costa-qa-ant-m1":{"actividad-1":800,"actividad-2":900}}', 1,'00000000-0000-4000-8000-000000002701');
