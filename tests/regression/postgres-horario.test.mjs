import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { sql } from './postgres.mjs'

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8')
const base = { inicio: 420, cantidad: 7, minutos: 45, duraciones: {}, pausas: [{ tipo: 'recreo', despues: 4, minutos: 30, nombre: '' }] }
const plan = minutos => `$config$${JSON.stringify({ dias: [1, 2, 3, 4, 5], base: { ...base, minutos }, especiales: {} })}$config$::jsonb`
const admin = '00000000-0000-4000-8000-000000000071'
const docente = '00000000-0000-4000-8000-000000000072'
const lunes = "(date_trunc('week',(now() at time zone 'America/Guayaquil'))::date+7)"
const asignacion = "(select id_asignacion from public.asignaciones_docente where docente_id='qa-doc1' and asignatura_id='ASIG-001')"
const rival = "(select id_asignacion from public.asignaciones_docente where docente_id='qa-doc2' and asignatura_id='ASIG-002')"
const fixture = `${read('../../scripts/auth-fixture.sql')} ${read('./academic-fixture.sql')}`
const helpers = `
create function pg_temp.check_it(ok boolean,title text) returns void language plpgsql as $$$
begin if ok is distinct from true then raise exception 'Horario QA: %',title; end if; end
$$$;
create function pg_temp.reject_it(statement text,expected text) returns void language plpgsql as $$$
begin
  begin execute statement; exception when others then
    if sqlstate=expected then return; end if;
    raise;
  end;
  raise exception 'La operación debía rechazar %',expected;
end
$$$;`.replaceAll('$$$', '$body$')

test('HOR-01 PostgreSQL reproduce las salidas de 45, 40 y 50 minutos', () => {
  const actual = sql(`select string_agg(fin::text,',' order by duracion desc) from (
    select i.duracion,max(b.fin) fin from (values ${[45, 40, 50].map(m => `(${m},${plan(m)})`).join(',')}) i(duracion,config)
    cross join lateral private.bloques_jornada(i.config->'base') b group by i.duracion) v;`)
  assert.equal(actual, '800,765,730')
})

test('HOR-02 publicación, copia controlada, conflicto, historial y rechazo a docente', () => {
  sql(`begin; ${fixture} ${helpers}
    set local role authenticated; select pg_temp.asumir_sesion('${admin}');
    create temporary table qa_jornada1 as select public.guardar_jornada_horario(null,null,'qa-period',null,'Matutina',${lunes},${lunes}+35,${plan(45)}) j;
    select public.activar_jornada_horario((select (j).id from qa_jornada1),1);
    select public.guardar_bloques_horario((select (j).id from qa_jornada1),${asignacion},1,1,2,${lunes},${lunes}+35,null);
    select pg_temp.reject_it($query$select public.guardar_bloques_horario((select (j).id from qa_jornada1),${rival},1,1,1,${lunes},${lunes}+35,null)$query$,'23P01');
    create temporary table qa_jornada2 as select public.guardar_jornada_horario(null,null,'qa-period',(select (j).serie from qa_jornada1),
      'Matutina',${lunes}+7,${lunes}+35,${plan(40)}) j;
    select pg_temp.check_it((public.prever_activacion_jornada((select (j).id from qa_jornada2))->>'afectados')::int=2,'vista previa');
    select public.activar_jornada_horario((select (j).id from qa_jornada2),1);
    select pg_temp.check_it((select hasta from public.jornadas_horario where id=(select (j).id from qa_jornada1))=${lunes}+7,'corte historial');
    select pg_temp.check_it((select count(*) from public.horarios_docentes where jornada_id=(select (j).id from qa_jornada2))=2,'bloques copiados');
    select public.configurar_excepcion_horario((select (j).id from qa_jornada2),${lunes}+7,'Suspensión sintética',null,false);
    select pg_temp.asumir_sesion('${docente}');
    select pg_temp.check_it((select count(*) from public.jornadas_horario)=0,'RLS de planificación directa');
    select pg_temp.reject_it($query$select public.finalizar_bloque_horario('b74a2a13-14f0-4947-b1d2-de7044c8aaf1',${lunes}+7)$query$,'42501');
  rollback;`)
})

test('HOR-03 asistencia desde horario y flujo tradicional comparten sesión, vigencia y revisión', () => {
  const sesion = '00000000-0000-4000-8000-000000000093'
  const uno = '{"qa-m1":{"estado":"FI","observacion":"Sintética"}}'
  const dos = '{"qa-m1":{"estado":"FJ","observacion":"Justificada"}}'
  const fuera = '{"qa-m2":{"estado":"FI","observacion":""}}'
  const crear = (marks, date = lunes) =>
    `public.guardar_asistencia_horario((select id from qa_clase),${date},'${sesion}','crear',0,'${marks}')`
  sql(`begin; ${fixture} ${helpers}
    set local role authenticated; select pg_temp.asumir_sesion('${admin}');
    select public.gestionar_vigencia_matricula('qa-m1','qa-period','CUR-001','qa-a','confirmar','2024-01-01');
    select public.gestionar_vigencia_matricula('qa-m2','qa-period','CUR-001','qa-a','confirmar',${lunes}+7);
    create temporary table qa_jornada as select public.guardar_jornada_horario(null,null,'qa-period',null,'Matutina',
      ${lunes},${lunes}+28,${plan(45)}) j;
    select public.activar_jornada_horario((select (j).id from qa_jornada),1);
    create temporary table qa_clase as select unnest(public.guardar_bloques_horario((select (j).id from qa_jornada),
      ${asignacion},1,1,1,${lunes},${lunes}+28,null)) id;
    select public.configurar_excepcion_horario((select (j).id from qa_jornada),${lunes}+7,'Suspensión QA',null,false);
    select pg_temp.asumir_sesion('00000000-0000-4000-8000-000000000073');
    select pg_temp.check_it((select count(*) from public.consultar_horario('qa-period',${lunes},${lunes}))=0,'docente ajeno sin lectura');
    select pg_temp.reject_it($query$select ${crear(uno)}$query$,'42501');
    select pg_temp.asumir_sesion('${docente}');
    select pg_temp.check_it((select h->>'estado_asistencia' from public.consultar_horario('qa-period',${lunes},${lunes}) h)='sin_sesion','agenda solo lectura');
    select pg_temp.check_it((select count(*) from public.sesiones_asistencia where periodo_id='qa-period')=0,'sin sesión al navegar');
    select pg_temp.reject_it($query$select ${crear(uno,lunes+'+7')}$query$,'42501');
    select pg_temp.reject_it($query$select ${crear(fuera)}$query$,'22023');
    select pg_temp.check_it(${crear(uno)}=1,'creación explícita');
    select pg_temp.reject_it($query$select ${crear(uno)}$query$,'40001');
    select pg_temp.check_it(public.cambiar_asistencia('qa-period','qa-t1','CUR-001','qa-a','ASIG-001',
      '${sesion}','marcar',1,${lunes},1,'','${dos}')=2,'edición tradicional de la misma sesión');
    select pg_temp.reject_it($query$select public.guardar_asistencia_horario((select id from qa_clase),${lunes},
      '${sesion}','marcar',1,'${uno}')$query$,'40001');
    select pg_temp.check_it((select h->>'sesion_id' from public.consultar_horario('qa-period',${lunes},${lunes}) h)='${sesion}','identidad canónica');
    select pg_temp.check_it((select estado from public.marcas_asistencia where sesion_id='${sesion}' and matricula_id='qa-m1')='FJ','marca canónica');
    select pg_temp.check_it((select count(*) from public.sesiones_asistencia where periodo_id='qa-period')=1,'sin duplicados');
    reset role;
    create temporary table qa_cert_horario as select private.instantanea_certificado('qa-m1','qa-t1',null,null) documento;
    set local role authenticated; select pg_temp.asumir_sesion('${docente}');
    select public.cambiar_asistencia('qa-period','qa-t1','CUR-001','qa-a','ASIG-001',
      '${sesion}','eliminar',2,${lunes},1,'','{}');
    select public.cambiar_asistencia('qa-period','qa-t1','CUR-001','qa-a','ASIG-001',
      '00000000-0000-4000-8000-000000000094','crear',0,${lunes},1,'','${dos}');
    reset role;
    select pg_temp.check_it((select documento->'asistencia' from qa_cert_horario)=
      private.instantanea_certificado('qa-m1','qa-t1',null,null)->'asistencia','equivalencia documental de las dos vías');
    select pg_temp.check_it((select documento#>>'{asistencia,T1,justificacion}' from qa_cert_horario)='1','falta justificada en documento');
  rollback;`)
})
