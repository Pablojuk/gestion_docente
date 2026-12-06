create function public.importar_estudiantes_por_periodo(
  p_periodo text, p_filas jsonb, p_confirmar boolean default false
) returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  v_preparadas jsonb;
  v_errores jsonb;
  v_resumen jsonb;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede importar estudiantes.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_filas) is distinct from 'array' then
    raise exception 'La importación debe contener una lista de filas.';
  end if;
  if jsonb_array_length(p_filas) not between 1 and 2000 then
    raise exception 'El archivo debe contener entre 1 y 2.000 estudiantes.';
  end if;

  if p_confirmar then
    -- Serializa el cotejo con las altas, ediciones y matrículas concurrentes.
    lock table public.estudiantes, public.matriculas in share row exclusive mode;
    perform 1 from public.periodos_lectivos where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  else
    perform 1 from public.periodos_lectivos where id_periodo = p_periodo and estado in ('planificado', 'activo');
  end if;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  with excel as (
    select x.fila, btrim(x.identificacion) as identificacion, btrim(x.nombres) as nombres,
      btrim(x.apellidos) as apellidos, x.curso_id, x.paralelo_id,
      count(*) over (partition by btrim(x.identificacion)) as repeticiones,
      count(*) over (partition by x.fila) as veces_fila
    from jsonb_to_recordset(p_filas) as x (
      fila integer, identificacion text, nombres text, apellidos text, curso_id text, paralelo_id text
    )
  ), padron as (
    select d.*, count(*) over (partition by d.documento) as coincidencias
    from (
      select e.id_estudiante, e.nombres, e.apellidos, e.activo,
        regexp_replace(e.identificacion, '[[:space:]-]', '', 'g') as documento
      from public.estudiantes e
    ) d
    where d.documento in (select identificacion from excel)
  ), fichas as (
    select distinct on (documento) * from padron order by documento, id_estudiante
  ), comprobadas as (
    select x.fila, x.identificacion, x.nombres, x.apellidos, x.curso_id, x.paralelo_id,
      coalesce(e.id_estudiante, gen_random_uuid()::text) as id_estudiante,
      e.id_estudiante is null as nueva_ficha, m.id_matricula is null as nueva_matricula,
      e.id_estudiante is not null and (
        lower(regexp_replace(x.nombres, '[[:space:]]+', ' ', 'g')) <>
          lower(regexp_replace(btrim(e.nombres), '[[:space:]]+', ' ', 'g')) or
        lower(regexp_replace(x.apellidos, '[[:space:]]+', ' ', 'g')) <>
          lower(regexp_replace(btrim(e.apellidos), '[[:space:]]+', ' ', 'g'))
      ) as nombres_distintos,
      case
        when x.fila is null or x.fila < 2 or x.veces_fila > 1 then 'Revisa el número de fila.'
        when coalesce(x.identificacion, '') !~ '^[0-9]{10}$' then 'Verifica la cédula de 10 dígitos.'
        when x.repeticiones > 1 then 'La cédula está repetida en el archivo.'
        when coalesce(char_length(x.nombres), 0) not between 1 and 100
          or coalesce(char_length(x.apellidos), 0) not between 1 and 100 then 'Completa los nombres y apellidos.'
        when c.id_curso is null or p.id_paralelo is null then 'Selecciona un curso y paralelo activos.'
        when e.coincidencias > 1 then 'Hay más de una ficha con esta cédula en el padrón.'
        when e.activo is false then 'La ficha del estudiante está inactiva. Revisa su estado en el padrón.'
        when m.id_matricula is not null and m.estado <> 'activa' then 'La matrícula existente requiere revisión de su estado.'
        when m.id_matricula is not null and (m.curso_id <> x.curso_id or m.paralelo_id <> x.paralelo_id)
          then 'Ya tiene matrícula en otro grupo de este período.'
      end as error
    from excel x
    left join fichas e on e.documento = x.identificacion
    left join public.cursos c on c.id_curso = x.curso_id and c.activo
    left join public.paralelos p on p.id_paralelo = x.paralelo_id and p.activo
    left join public.matriculas m on m.estudiante_id = e.id_estudiante and m.periodo_id = p_periodo
  )
  select
    jsonb_agg(to_jsonb(f) order by f.fila) filter (where f.error is null),
    coalesce(jsonb_agg(jsonb_build_object('fila', f.fila, 'mensaje', f.error) order by f.fila)
      filter (where f.error is not null), '[]'::jsonb),
    jsonb_build_object(
      'estudiantes_nuevos', count(*) filter (where f.error is null and f.nueva_ficha),
      'estudiantes_existentes', count(*) filter (where f.error is null and not f.nueva_ficha),
      'matriculas_nuevas', count(*) filter (where f.error is null and f.nueva_matricula),
      'matriculas_existentes', count(*) filter (where f.error is null and not f.nueva_matricula),
      'nombres_distintos', count(*) filter (where f.error is null and f.nombres_distintos)
    )
  into v_preparadas, v_errores, v_resumen
  from comprobadas f;

  if p_confirmar and v_errores = '[]'::jsonb then
    insert into public.estudiantes (id_estudiante, codigo, nombres, apellidos, identificacion)
    select id_estudiante, 'EST-' || upper(left(replace(id_estudiante, '-', ''), 16)), nombres, apellidos, identificacion
    from jsonb_to_recordset(v_preparadas) as x (
      id_estudiante text, nombres text, apellidos text, identificacion text, nueva_ficha boolean
    )
    where nueva_ficha;

    insert into public.matriculas (estudiante_id, curso_id, paralelo_id, periodo_id)
    select id_estudiante, curso_id, paralelo_id, p_periodo
    from jsonb_to_recordset(v_preparadas) as x (
      id_estudiante text, curso_id text, paralelo_id text, nueva_matricula boolean
    )
    where nueva_matricula;
  end if;

  return jsonb_build_object(
    'errores', v_errores, 'resumen', v_resumen,
    'confirmada', coalesce(p_confirmar, false) and v_errores = '[]'::jsonb
  );
end;
$$;

revoke all on function public.importar_estudiantes_por_periodo(text, jsonb, boolean)
  from public, anon, authenticated;
grant execute on function public.importar_estudiantes_por_periodo(text, jsonb, boolean)
  to authenticated;
