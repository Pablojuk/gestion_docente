create or replace function public.listar_plantillas_calificaciones(p_periodo text)
returns table (
  curso_id text, curso_nombre text, paralelo_id text, paralelo_nombre text,
  asignatura_id text, asignatura_nombre text
)
language sql stable security invoker set search_path = ''
as $$
  with grupos as (
    select distinct m.curso_id, m.paralelo_id
    from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where (select private.is_academic_admin())
      and m.periodo_id = p_periodo and m.estado = 'activa'
      and m.curso_id in ('CUR-007', 'CUR-008', 'CUR-009', 'CUR-INI1', 'CUR-INI2', 'CUR-PREP')
  )
  select * from public.listar_plantillas_egb(p_periodo)
  union all
  select c.id_curso, c.nombre::text, p.id_paralelo, p.nombre::text, a.id_asignatura, a.nombre::text
  from grupos g
  join public.cursos c on c.id_curso = g.curso_id and c.activo
  join public.paralelos p on p.id_paralelo = g.paralelo_id and p.activo
  join public.asignaturas_por_curso ac on ac.curso_id = g.curso_id
  join public.asignaturas a on a.id_asignatura = ac.asignatura_id and a.activo
  where case
    when c.id_curso in ('CUR-INI1', 'CUR-INI2') then a.id_asignatura = 'ASIG-CIA'
    when c.id_curso = 'CUR-PREP' then a.id_asignatura in ('ASIG-CIA', 'ASIG-006', 'ASIG-007')
    else a.id_asignatura = 'ASIG-00A' or private.es_asignatura_regular_bgu(a.id_asignatura)
  end
$$;

-- Cantidad de destrezas precargadas por franja y ámbito, en el orden del catálogo del cuaderno.
create function private.referencias_cuaderno_desarrollo(p_curso text, p_asignatura text)
returns jsonb language sql immutable strict set search_path = ''
as $$
  select case p_curso || '/' || p_asignatura
    when 'CUR-INI1/ASIG-CIA' then '{"23-vinculo": 4, "23-civica": 3, "23-entorno": 4, "23-lenguaje": 4,
      "23-motricidad": 4, "12-vinculo": 3, "12-civica": 3, "12-entorno": 3,
      "12-lenguaje": 3, "12-motricidad": 3, "612-vinculo": 3, "612-civica": 1,
      "612-entorno": 2, "612-lenguaje": 2, "612-motricidad": 3, "06-vinculo": 3,
      "06-civica": 1, "06-entorno": 2, "06-lenguaje": 2, "06-motricidad": 2}'::jsonb
    when 'CUR-INI2/ASIG-CIA' then '{"34-identidad": 4, "34-convivencia": 3, "34-civica": 3, "34-entorno": 3,
      "34-matematica": 4, "34-lenguaje": 4, "34-arte": 3, "34-motricidad": 3,
      "45-identidad": 4, "45-convivencia": 3, "45-civica": 3, "45-entorno": 3,
      "45-matematica": 4, "45-lenguaje": 4, "45-arte": 3, "45-motricidad": 4}'::jsonb
    when 'CUR-PREP/ASIG-CIA' then '{"prep-identidad": 6, "prep-convivencia": 5, "prep-civica": 3, "prep-entorno": 6,
      "prep-matematica": 8, "prep-lenguaje": 7, "prep-arte": 4, "prep-motricidad": 4}'::jsonb
    when 'CUR-PREP/ASIG-006' then '{"prep-arte": 10}'::jsonb
    when 'CUR-PREP/ASIG-007' then '{"prep-fisica": 13}'::jsonb
  end
$$;

revoke all on function private.referencias_cuaderno_desarrollo(text, text) from public, anon, authenticated;

create function private.guardar_cuaderno_desarrollo(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_destrezas jsonb, p_valoraciones jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_referencias jsonb := private.referencias_cuaderno_desarrollo(p_curso, p_asignatura);
  v_anterior public.cuadernos_por_insumos%rowtype;
  v_fila record;
  v_celda record;
  v_grupo text;
  v_destreza text;
  v_texto text;
begin
  if v_usuario is null or not private.puede_consultar_cuaderno_cualitativo(p_periodo, p_curso, p_paralelo, p_asignatura) then
    raise exception 'No tienes acceso a este cuaderno.' using errcode = '42501';
  end if;

  perform 1 from public.periodos_lectivos p
  join public.trimestres t on t.periodo_id = p.id_periodo
  where p.id_periodo = p_periodo and t.id_trimestre = p_trimestre and p.estado in ('planificado', 'activo')
  for share of p, t;
  if not found or v_referencias is null or not (
    exists (
      select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id and d.activo
      where a.periodo_id = p_periodo and a.curso_id = p_curso and a.paralelo_id = p_paralelo
        and a.asignatura_id = p_asignatura and a.activo
    ) or exists (
      select 1 from public.listar_plantillas_calificaciones(p_periodo) c
      where c.curso_id = p_curso and c.paralelo_id = p_paralelo and c.asignatura_id = p_asignatura
    )
  ) then
    raise exception 'Este cuaderno no admite cambios para la selección actual.' using errcode = 'P0001';
  end if;

  if p_revision is null or p_revision < 0 or jsonb_typeof(p_destrezas) is distinct from 'array'
    or jsonb_typeof(p_valoraciones) is distinct from 'object' or pg_column_size(p_valoraciones) > 1000000 then
    raise exception 'El borrador tiene un formato inválido.' using errcode = '22023';
  end if;

  if jsonb_array_length(p_destrezas) > 160 or exists (
    select 1 from jsonb_array_elements(p_destrezas) d
    where jsonb_typeof(d) <> 'object'
      or jsonb_typeof(d->'id') is distinct from 'string'
      or coalesce(d->>'id', '') !~ '^local-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      or jsonb_typeof(d->'grupo') is distinct from 'string'
      or not (v_referencias ? (d->>'grupo'))
      or jsonb_typeof(d->'titulo') is distinct from 'string'
      or length(trim(d->>'titulo')) not between 1 and 260
      or (d ? 'codigo' and (jsonb_typeof(d->'codigo') <> 'string' or length(d->>'codigo') > 30))
      or d - 'id' - 'grupo' - 'titulo' - 'codigo' <> '{}'::jsonb
  ) or exists (
    select 1 from jsonb_array_elements(p_destrezas) d group by d->>'id' having count(*) > 1
  ) then
    raise exception 'Revisa los nombres, códigos y ámbitos de las destrezas añadidas.' using errcode = 'P0001';
  end if;

  insert into public.cuadernos_por_insumos
    (periodo_id, trimestre_id, curso_id, paralelo_id, asignatura_id, actualizado_por)
  values (p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, v_usuario)
  on conflict do nothing;

  select * into strict v_anterior from public.cuadernos_por_insumos c
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura)
  for update;
  if v_anterior.revision <> p_revision then
    raise exception 'Se guardó otra versión del cuaderno.' using errcode = '40001';
  end if;

  if exists (
    select 1 from jsonb_array_elements(v_anterior.insumos) d
    where not (p_destrezas @> jsonb_build_array(jsonb_build_object('id', d->>'id', 'grupo', d->>'grupo')))
  ) then
    raise exception 'Conserva las destrezas guardadas en su ámbito.' using errcode = 'P0001';
  end if;

  for v_fila in
    select coalesce(n.key, a.key) as matricula, n.value as nueva
    from jsonb_each(p_valoraciones) n full join jsonb_each(v_anterior.notas) a on a.key = n.key
    where n.value is distinct from a.value order by 1
  loop
    perform 1 from public.matriculas m join public.estudiantes e on e.id_estudiante = m.estudiante_id
    where m.id_matricula = v_fila.matricula and (m.periodo_id, m.curso_id, m.paralelo_id) = (p_periodo, p_curso, p_paralelo)
      and m.estado = 'activa' and e.activo
    for share of m, e;
    if not found then
      raise exception 'La matrícula cambió. Actualiza la nómina antes de guardar.' using errcode = 'P0001';
    end if;
    if v_fila.nueva is null then continue; end if;
    if jsonb_typeof(v_fila.nueva) <> 'object' or v_fila.nueva = '{}'::jsonb then
      raise exception 'El registro del estudiante tiene un formato inválido.' using errcode = '22023';
    end if;

    for v_celda in select * from jsonb_each(v_fila.nueva)
    loop
      v_grupo := split_part(v_celda.key, ':', 1);
      v_destreza := split_part(v_celda.key, ':', 2);
      v_texto := v_celda.value #>> '{}';
      if not (v_referencias ? v_grupo) or v_celda.key <> v_grupo || ':' || v_destreza
        or jsonb_typeof(v_celda.value) <> 'string' then
        raise exception 'La valoración debe pertenecer a un ámbito del cuaderno.' using errcode = 'P0001';
      end if;
      if v_destreza = 'observacion' then
        if length(v_texto) not between 1 and 800 then
          raise exception 'La observación admite hasta 800 caracteres.' using errcode = 'P0001';
        end if;
      elsif v_texto not in ('A', 'A+', 'A-', 'B+', 'B-', 'EP', 'C+', 'C-', 'I', 'D+', 'D-', 'E+', 'E-', 'NE')
        or not (
          case when v_destreza ~ '^d[1-9][0-9]?$'
            then substring(v_destreza from 2)::int <= (v_referencias->>v_grupo)::int
            else p_destrezas @> jsonb_build_array(jsonb_build_object('id', v_destreza, 'grupo', v_grupo))
          end
        ) then
        raise exception 'Selecciona una valoración válida para una destreza del ámbito.' using errcode = 'P0001';
      end if;
    end loop;
  end loop;

  update public.cuadernos_por_insumos c set insumos = p_destrezas, notas = p_valoraciones, revision = c.revision + 1,
    actualizado_en = statement_timestamp(), actualizado_por = v_usuario
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura);
  return v_anterior.revision + 1;
end;
$$;

create function public.guardar_cuaderno_desarrollo(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_destrezas jsonb, p_valoraciones jsonb
) returns integer language sql security invoker set search_path = ''
as $$
  select private.guardar_cuaderno_desarrollo(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_destrezas, p_valoraciones
  )
$$;

revoke all on function private.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb) from public, anon, authenticated;
revoke all on function public.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb) from public, anon, authenticated;
grant execute on function private.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb) to authenticated;
grant execute on function public.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb) to authenticated;
