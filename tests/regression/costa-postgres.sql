-- Ejecutar después de costa-fixture.sql. La transacción devuelve la base al fixture inicial.
begin;

insert into auth.sessions (id,user_id)
select id,id from auth.users where id::text like '00000000-0000-4000-8000-00000000270%';

create function pg_temp.exige_error(codigo text, sentencia text) returns void language plpgsql as $$
begin
  execute sentencia;
  raise exception 'Se esperaba SQLSTATE %', codigo;
exception when others then
  if sqlstate <> codigo then raise; end if;
end
$$;

create function pg_temp.insumos_costa() returns jsonb language sql as $$
  select '[{"id":"a","titulo":"Tarea","tipo":"aporte","parcial":1},
    {"id":"b","titulo":"Taller","tipo":"aporte","parcial":1},
    {"id":"c","titulo":"Trabajo","tipo":"aporte","parcial":2},
    {"id":"ev","titulo":"Evaluación","tipo":"evaluacion"},
    {"id":"ev2","titulo":"Otra evaluación","tipo":"evaluacion"}]'::jsonb
$$;

set local role authenticated;
select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000002701","session_id":"00000000-0000-4000-8000-000000002701"}',true);

do $$
declare
  v_revision integer;
begin
  v_revision := public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    0,pg_temp.insumos_costa(),'{"costa-qa-m1":{"a":600,"b":800,"c":900,"ev":1000}}',
    '{"costa-qa-m1":{"a":901}}','{"costa-qa-m1":800}');
  if v_revision <> 1 or not exists (
    select 1 from public.cuadernos_por_insumos
    where (periodo_id,trimestre_id,curso_id,asignatura_id) = ('costa-qa','costa-qa-t1','CUR-001','ASIG-001')
      and revision = 1 and parciales_formativos = '{"a":1,"b":1,"c":2}'
      and notas#>>'{costa-qa-m1,c}' = '900' and mejoras#>>'{costa-qa-m1,a}' = '901'
      and proyecto_individual#>>'{costa-qa-m1}' = '800' and insumos->0->'parcial' is null
  ) then raise exception 'Proyección, revisiones o almacenamiento incorrectos'; end if;

  if public.consultar_proyecto_interdisciplinar('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001')
       #>> '{estudiantes,costa-qa-m1,nota}' is distinct from '800'
  then raise exception 'El proyecto consolidado debe conservar su valor'; end if;
  raise notice 'Guardado atómico y proyecto consolidado verificados';
end
$$;

select pg_temp.exige_error('PT409', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    0,pg_temp.insumos_costa(),'{}','{}','{}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,jsonb_set(pg_temp.insumos_costa(),'{2,parcial}','1'),
    '{"costa-qa-m1":{"a":600,"b":800,"c":900,"ev":1000}}','{"costa-qa-m1":{"a":901}}','{"costa-qa-m1":800}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,pg_temp.insumos_costa() - 2,'{"costa-qa-m1":{"a":600,"b":800,"ev":1000}}','{}','{}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,pg_temp.insumos_costa() #- '{0,parcial}','{}','{}','{}') $q$);
select pg_temp.exige_error('P0001', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,pg_temp.insumos_costa() - 4,'{}','{}','{}') $q$);
select pg_temp.exige_error('22023', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa-anterior','costa-qa-anterior-t1','CUR-001','costa-qa-a','ASIG-001',
    1,pg_temp.insumos_costa(),'{}','{}','{}') $q$);
select pg_temp.exige_error('55000', $q$
  select public.guardar_cuaderno_por_insumos('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,'[]','{}') $q$);
select pg_temp.exige_error('55000', $q$
  select public.guardar_cuaderno_con_mejoras('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,'[]','{}','{}') $q$);
select pg_temp.exige_error('55000', $q$
  select public.guardar_cuaderno_con_proyecto('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,'[]','{}','{}','{}') $q$);

do $$
declare
  v_captura text;
begin
  if exists (
    select 1 from public.cuadernos_por_insumos c
    where c.periodo_id = 'costa-qa' and c.curso_id = 'CUR-001' and c.revision <> 1
  ) then raise exception 'Un guardado rechazado alteró la revisión'; end if;

  if to_regprocedure('public.contexto_calificaciones_android_v1(text,text)') is not null then
    perform pg_temp.exige_error('55000',
      $q$select public.contexto_calificaciones_android_v1('costa-qa-media','costa-qa-t1')$q$);
    if public.contexto_calificaciones_android_v1('costa-qa-media-ant','costa-qa-anterior-t1')
        #>> '{matrix,revision}' is distinct from '1'
    then raise exception 'Android v1 debe conservar lectura del período anterior'; end if;
    if public.contexto_calificaciones_android_v1('costa-qa-civica','costa-qa-t1')
        ->>'gradeSubject' is distinct from 'ASIG-00A'
    then raise exception 'Android v1 debe conservar lectura de Cívica'; end if;

    v_captura := jsonb_build_object(
      'asignacion_id','costa-qa-media','term','costa-qa-t1','version','1','kind','grades',
      'account',auth.uid(),'institution',(select id_institucion from public.institucion limit 1),
      'revision',1,'mode','matrix','session','sesion-qa',
      'marks','{"notes":{"costa-qa-m1":{"c":700}}}'::jsonb)::text;
    perform pg_temp.exige_error('55000',format(
      'select public.sincronizar_calificaciones_android_v1(%L,%L,%L,false)',
      '0c000000-0000-4000-8000-000000002701',v_captura,encode(sha256(convert_to(v_captura,'UTF8')),'hex')
    ));
    raise notice 'Contrato Android v1 bloqueado para Costa y disponible para Cívica e históricos';
  end if;
end
$$;

do $$
declare
  v_columnas jsonb;
  v_revision integer;
begin
  select jsonb_agg(jsonb_build_object('id', id, 'titulo', id, 'tipo', 'aporte'))
  into v_columnas from unnest(array[
    'autoconocimiento','pensamiento_critico','toma_decisiones','manejo_problemas','manejo_conflictos',
    'trabajo_equipo','conciencia_social','empatia','manejo_estres_tension'
  ]) id;
  v_revision := public.guardar_cuaderno_socioemocional_costa(
    'costa-qa','costa-qa-t1','CUR-001','costa-qa-a',0,v_columnas,
    '{"1":{"costa-qa-m1":{"autoconocimiento":400}}}'
  );
  if v_revision <> 1 or not exists (
    select 1 from public.cuadernos_por_insumos where periodo_id = 'costa-qa'
      and asignatura_id = 'ASIG-00A' and parciales_formativos = '{}' and revision = 1
      and observaciones_parciales #>> '{1,costa-qa-m1,autoconocimiento}' = '400'
  ) then raise exception 'Cívica debe guardar sus observaciones en su propia ruta'; end if;
  raise notice 'Cívica guarda por su ruta socioemocional sin crear aportes formativos';
end
$$;

select set_config('request.jwt.claims','{"sub":"00000000-0000-4000-8000-000000002702","session_id":"00000000-0000-4000-8000-000000002702"}',true);
select pg_temp.exige_error('42501', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,pg_temp.insumos_costa(),'{}','{}','{}') $q$);
do $$
begin
  if exists (select 1 from public.cuadernos_por_insumos where periodo_id = 'costa-qa' and asignatura_id = 'ASIG-001') then
    raise exception 'RLS mostró cuadernos de otra asignación';
  end if;
  raise notice 'RLS de docente sin asignación verificada';
end
$$;

set local role anon;
select pg_temp.exige_error('42501', $q$
  select public.guardar_cuaderno_costa_2027('costa-qa','costa-qa-t1','CUR-001','costa-qa-a','ASIG-001',
    1,pg_temp.insumos_costa(),'{}','{}','{}') $q$);

reset role;
select pg_temp.exige_error('55000', $q$
  update public.periodos_lectivos set modelo_evaluacion = 'vigente' where id_periodo = 'costa-qa' $q$);
select pg_temp.exige_error('23514', $q$
  insert into public.periodos_lectivos (id_periodo,anio_inicio,anio_fin,modelo_evaluacion)
  values ('costa-qa-invalido',2026,2027,'costa_2027') $q$);
select pg_temp.exige_error('55000', $q$
  update public.periodos_lectivos set modelo_evaluacion = 'costa_2027' where id_periodo = 'costa-qa-anterior' $q$);

do $$
begin
  if not exists (
    select 1 from public.cuadernos_por_insumos where periodo_id = 'costa-qa-anterior'
      and revision = 1 and parciales_formativos = '{}' and notas#>>'{costa-qa-ant-m1,actividad-2}' = '900'
  ) then raise exception 'El cuaderno anterior fue modificado'; end if;
  raise notice 'Modelo histórico, activación explícita y revisiones verificados';
end
$$;
rollback;
