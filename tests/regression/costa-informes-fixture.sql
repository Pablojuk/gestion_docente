-- Material sintético complementario para probar los informes en la demo Costa.
insert into public.trimestres (id_trimestre,periodo_id,numero,nombre,fecha_inicio,fecha_fin)
values ('costa-qa-t3','costa-qa',3,'Trimestre 3','2028-01-01','2028-03-01') on conflict do nothing;
insert into public.paralelos (id_paralelo,nombre)
values ('costa-qa-b','B · Demostración') on conflict do nothing;
insert into public.estudiantes (id_estudiante,codigo,apellidos,nombres)
values ('costa-qa-largo','COSTA-QA-LARGO','Apellido sintético extenso de verificación de diseño',
  'Estudiante de prueba con nombres largos para comprobar el ajuste') on conflict do nothing;
insert into public.matriculas (id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id,estado)
values ('costa-qa-mlargo','costa-qa-largo','CUR-001','costa-qa-b','costa-qa','activa') on conflict do nothing;
insert into public.tutores_curso (periodo_id,curso_id,paralelo_id,docente_id)
values ('costa-qa','CUR-001','costa-qa-b','costa-qa-doc') on conflict do nothing;
insert into public.asignaciones_docente
  (id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
values ('costa-qa-alterno','costa-qa-doc','ASIG-001','CUR-001','costa-qa-b','costa-qa'),
  ('costa-qa-lectura-media','costa-qa-doc','ASIG-00B','CUR-001','costa-qa-a','costa-qa') on conflict do nothing;

insert into public.asignaciones_docente
  (id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
select 'costa-qa-bgu-' || id_asignatura, 'costa-qa-doc', id_asignatura, 'CUR-007','costa-qa-a','costa-qa'
from public.asignaturas
where id_asignatura in ('ASIG-001','ASIG-002','ASIG-005','ASIG-006','ASIG-007','ASIG-008',
  'ASIG-009','ASIG-010','ASIG-011','ASIG-012','ASIG-013','ASIG-EPC')
on conflict do nothing;

insert into private.periodos_enlace_reporte_qa (periodo_id) values ('costa-qa') on conflict do nothing;
insert into private.periodos_certificado_publico_qa (periodo_id) values ('costa-qa') on conflict do nothing;

insert into private.recomendaciones_informe_parcial
  (trimestre_id,matricula_id,parcial,observaciones,recomendaciones,revision,actualizado_por)
values ('costa-qa-t1','costa-qa-m1',2,'Observación parcial sintética.',
  'Completar y revisar las actividades formativas.',1,'00000000-0000-4000-8000-000000002710');

insert into private.textos_documento_general
  (matricula_id,corte,tipo,observaciones,recomendaciones,automatico,revision,actualizado_por)
values ('costa-qa-m1','costa-qa-t1','trimestral','Observación trimestral sintética.',
  'Recomendación trimestral sintética.',false,1,'00000000-0000-4000-8000-000000002710');
