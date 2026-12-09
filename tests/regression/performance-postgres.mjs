import { sql } from './postgres.mjs'

const result = sql(`
  select jsonb_build_object(
    'postgresql', current_setting('server_version'),
    'fk_sin_indice_prefijo', count(*) filter (where not exists (
      select 1 from pg_catalog.pg_index i
      where i.indrelid=c.conrelid and i.indisvalid and i.indpred is null
        and i.indnkeyatts>=cardinality(c.conkey)
        and array(select i.indkey[k] from generate_series(0,cardinality(c.conkey)-1) k) @> c.conkey
    )),
    'fk_total', count(*)
  )
  from pg_catalog.pg_constraint c join pg_catalog.pg_class t on t.oid=c.conrelid
  join pg_catalog.pg_namespace n on n.oid=t.relnamespace
  where c.contype='f' and n.nspname in ('public','private');

  begin;
  create temp table qa_distributivo (like public.asignaciones_docente including defaults including indexes);
  create temp table qa_mediciones(filas int, variante text, tiempo double precision, bloques int, operador text);
  do $$
  declare n int; p json;
    consulta text := 'select docente_id from pg_temp.qa_distributivo where periodo_id=''actual''
      and curso_id=''c12'' and paralelo_id=''p2'' and asignatura_id=''a3'' and activo';
    variante text;
  begin
    foreach n in array array[600,6000] loop
      truncate pg_temp.qa_distributivo;
      insert into pg_temp.qa_distributivo(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id,activo)
      select 'qa-'||i,'d'||i,'a'||(i%13),'c'||(i%30),'p'||(i%5),
        case when i%4=0 then 'anterior' else 'actual' end,i%17<>0
      from generate_series(1,n) i;
      analyze qa_distributivo;
      foreach variante in array array['actual','indice_candidato'] loop
        if variante='indice_candidato' then
          create index qa_distributivo_contexto on qa_distributivo(periodo_id,curso_id,paralelo_id,asignatura_id) where activo;
        end if;
        for i in 0..5 loop
          execute 'explain (analyze,buffers,format json) '||consulta into p;
          if i>0 then
            insert into qa_mediciones values(n,variante,(p->0->>'Execution Time')::double precision,
              coalesce((p->0->'Plan'->>'Local Hit Blocks')::int,0) + coalesce((p->0->'Plan'->>'Local Read Blocks')::int,0),
              p->0->'Plan'->>'Node Type');
          end if;
        end loop;
      end loop;
      drop index qa_distributivo_contexto;
    end loop;
  end;
  $$;
  select jsonb_agg(to_jsonb(m) order by filas,variante) from (
    select filas,variante,percentile_cont(0.5) within group(order by tiempo) as mediana_ms,
      max(bloques) as bloques_maximos,min(operador) as operador
    from qa_mediciones group by filas,variante
  ) m;
  rollback;
`)

const [catalog, timings] = result.split('\n').map(line => JSON.parse(line))
console.log(JSON.stringify({ catalogo: catalog, distributivo: timings }, null, 2))
