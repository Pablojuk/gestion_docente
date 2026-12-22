-- Solo para el stack sintético Costa. El período se conserva para validar su activación exclusiva.
insert into auth.users (id,email,raw_user_meta_data,email_confirmed_at,aud,role)
values
  ('00000000-0000-4000-8000-000000002710','rectorado.costa@example.test','{}',now(),'authenticated','authenticated'),
  ('00000000-0000-4000-8000-000000002711','representante.costa@example.test','{}',now(),'authenticated','authenticated'),
  ('00000000-0000-4000-8000-000000002712','otro.representante@example.test','{}',now(),'authenticated','authenticated')
on conflict (id) do nothing;
insert into private.user_roles (user_id, role) values ('00000000-0000-4000-8000-000000002710','admin_general');
insert into public.tutores_curso (periodo_id,curso_id,paralelo_id,docente_id) values
  ('costa-qa','CUR-001','costa-qa-a','costa-qa-doc'),
  ('costa-qa','CUR-000','costa-qa-a','costa-qa-doc'),
  ('costa-qa','CUR-004','costa-qa-a','costa-qa-doc'),
  ('costa-qa','CUR-007','costa-qa-a','costa-qa-doc'),
  ('costa-qa-anterior','CUR-001','costa-qa-a','costa-qa-doc');
-- Una fecha relativa para probar el corte cerrado en cualquier fecha de ejecución.
update public.trimestres set fecha_inicio=current_date-80,fecha_fin=current_date-10
where id_trimestre='costa-qa-t1';
insert into public.cuadernos_por_insumos
  (periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,insumos,notas,observaciones_parciales,revision,actualizado_por)
select 'costa-qa','costa-qa-t1',curso,'costa-qa-a','ASIG-00A',
  (select jsonb_agg(jsonb_build_object('id',id,'titulo',id,'tipo','aporte')) from jsonb_object_keys(valoracion) i(id)),
  '{}',jsonb_build_object('1',jsonb_build_object(matricula,valoracion),'2',jsonb_build_object(matricula,valoracion)),
  1,'00000000-0000-4000-8000-000000002701'
from (values ('CUR-001','costa-qa-m1'),('CUR-000','costa-qa-m4'),('CUR-004','costa-qa-m3'),('CUR-007','costa-qa-m5')) m(curso,matricula)
cross join (values ('{"autoconocimiento":400,"pensamiento_critico":400,"toma_decisiones":400,"manejo_problemas":400,
  "manejo_conflictos":400,"trabajo_equipo":400,"empatia":400,"relaciones_interpersonales":400,"manejo_estres_tension":400}'::jsonb)) r(valoracion);

insert into public.cuadernos_por_insumos (periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,
  insumos,notas,parciales_formativos,proyecto_individual,revision,actualizado_por)
select 'costa-qa','costa-qa-t1',curso,'costa-qa-a',materia,
  '[{"id":"a","titulo":"Tarea","tipo":"aporte"},{"id":"b","titulo":"Taller","tipo":"aporte"},
    {"id":"c","titulo":"Lección","tipo":"aporte"},{"id":"d","titulo":"Actividad","tipo":"aporte"},
    {"id":"e","titulo":"Trabajo","tipo":"aporte"},{"id":"ev","titulo":"Evaluación","tipo":"evaluacion"}]',
  jsonb_build_object(matricula,'{"a":800,"b":900,"c":700,"d":1000,"e":900,"ev":1000}'::jsonb),
  '{"a":1,"b":1,"c":1,"d":2,"e":2}',jsonb_build_object(matricula,800),1,'00000000-0000-4000-8000-000000002701'
from (values ('CUR-001','ASIG-001','costa-qa-m1'),('CUR-001','ASIG-002','costa-qa-m1'),
  ('CUR-004','ASIG-001','costa-qa-m3'),('CUR-007','ASIG-CYT','costa-qa-m5')) f(curso,materia,matricula);

insert into public.cuadernos_por_insumos (periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,
  insumos,notas,parciales_formativos,revision,actualizado_por)
values ('costa-qa','costa-qa-t1','CUR-000','costa-qa-a','ASIG-001',
  '[{"id":"a","titulo":"Tarea","tipo":"aporte"},{"id":"b","titulo":"Taller","tipo":"aporte"}]',
  '{"costa-qa-m4":{"a":800,"b":900}}','{"a":1,"b":2}',1,'00000000-0000-4000-8000-000000002701');
