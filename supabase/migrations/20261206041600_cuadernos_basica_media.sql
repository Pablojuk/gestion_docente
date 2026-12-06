-- Rectoría puede abrir la malla de los grupos matriculados aunque el distributivo esté pendiente.
create function public.listar_plantillas_egb(p_periodo text)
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
      and m.curso_id in ('CUR-000', 'CUR-00A', 'CUR-00B', 'CUR-001', 'CUR-002', 'CUR-003')
  )
  select c.id_curso, c.nombre::text, p.id_paralelo, p.nombre::text, a.id_asignatura, a.nombre::text
  from grupos g
  join public.cursos c on c.id_curso = g.curso_id and c.activo
  join public.paralelos p on p.id_paralelo = g.paralelo_id and p.activo
  join public.asignaturas_por_curso ac on ac.curso_id = g.curso_id
  join public.asignaturas a on a.id_asignatura = ac.asignatura_id and a.activo
  where a.id_asignatura in (
    'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007', 'ASIG-00A', 'ASIG-00B'
  )
$$;

revoke all on function public.listar_plantillas_egb(text) from public, anon, authenticated;
grant execute on function public.listar_plantillas_egb(text) to authenticated;

-- Mantener las opciones de Elemental en sesiones que aún cargan el cliente anterior.
create or replace function public.listar_plantillas_elemental(p_periodo text)
returns table (
  curso_id text, curso_nombre text, paralelo_id text, paralelo_nombre text,
  asignatura_id text, asignatura_nombre text
)
language sql stable security invoker set search_path = ''
as $$
  select * from public.listar_plantillas_egb(p_periodo) malla
  where malla.curso_id in ('CUR-000', 'CUR-00A', 'CUR-00B')
$$;

-- Conservar la función y los permisos del cuaderno existente.
create or replace function private.guardar_cuaderno_por_insumos(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_anterior public.cuadernos_por_insumos%rowtype;
  v_fila record;
  v_nota record;
  v_columnas text[];
  v_es_elemental boolean := coalesce(p_curso in ('CUR-000', 'CUR-00A', 'CUR-00B'), false);
  v_es_media boolean := coalesce(p_curso in ('CUR-001', 'CUR-002', 'CUR-003'), false);
  v_es_civica boolean := coalesce(p_asignatura = 'ASIG-00A', false);
  v_es_lectura boolean := coalesce(p_asignatura = 'ASIG-00B', false);
  v_cognitivas constant text[] := array[
    'autoconocimiento', 'pensamiento_critico', 'toma_decisiones', 'manejo_problemas', 'pensamiento_creativo'
  ];
  v_sociales constant text[] := array[
    'manejo_conflictos', 'trabajo_equipo', 'conciencia_social', 'pensamiento_etico', 'empatia',
    'relaciones_interpersonales', 'comunicacion_efectiva_asertiva', 'conciencia_global'
  ];
  v_emocionales constant text[] := array['manejo_emociones_sentimientos', 'manejo_estres_tension'];
begin
  if v_usuario is null or not private.puede_consultar_cuaderno_cualitativo(p_periodo, p_curso, p_paralelo, p_asignatura) then
    raise exception 'No tienes acceso a este cuaderno.' using errcode = '42501';
  end if;

  perform 1 from public.periodos_lectivos p
  join public.trimestres t on t.periodo_id = p.id_periodo
  where p.id_periodo = p_periodo and t.id_trimestre = p_trimestre
    and (v_es_elemental or v_es_media or (p.anio_inicio = 2027 and p.anio_fin = 2028))
    and p.estado in ('activo', 'planificado')
  for share of p, t;
  if not found or p_curso is null or p_curso not in (
    'CUR-000', 'CUR-001', 'CUR-002', 'CUR-003', 'CUR-004', 'CUR-005', 'CUR-006', 'CUR-007', 'CUR-008', 'CUR-009', 'CUR-00A', 'CUR-00B'
  ) or p_asignatura is null or (not ((v_es_elemental or v_es_media) and (v_es_civica or v_es_lectura)) and p_asignatura not in (
    'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007', 'ASIG-008', 'ASIG-009',
    'ASIG-010', 'ASIG-011', 'ASIG-012', 'ASIG-013', 'ASIG-EPC'
  )) or not (
    exists (
      select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id
      where a.periodo_id = p_periodo and a.curso_id = p_curso and a.paralelo_id = p_paralelo
        and a.asignatura_id = p_asignatura and a.activo and d.activo
    ) or ((v_es_elemental or v_es_media) and exists (
      select 1 from public.listar_plantillas_egb(p_periodo) malla
      where malla.curso_id = p_curso and malla.paralelo_id = p_paralelo and malla.asignatura_id = p_asignatura
    ))
  ) then
    raise exception 'El cuaderno no admite borradores para esta selección.' using errcode = '22023';
  end if;

  if p_revision is null or p_revision < 0 or jsonb_typeof(p_insumos) is distinct from 'array'
    or jsonb_typeof(p_notas) is distinct from 'object' or pg_column_size(p_notas) > 1000000
  then
    raise exception 'El borrador tiene un formato inválido.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_insumos) > 40 or pg_column_size(p_insumos) > 15000 or exists (
    select 1 from jsonb_array_elements(p_insumos) e
    where jsonb_typeof(e) <> 'object'
      or coalesce(jsonb_typeof(e->'id'), '') <> 'string' or coalesce(e->>'id', '') !~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,44}$'
      or coalesce(jsonb_typeof(e->'titulo'), '') <> 'string' or length(trim(e->>'titulo')) not between 1 and (case when v_es_lectura then 160 else 80 end)
      or coalesce(e->>'tipo','') not in ('aporte', 'proyecto', 'evaluacion')
      or e - 'id' - 'titulo' - 'tipo' <> '{}'::jsonb
      or ((v_es_elemental or v_es_civica or v_es_lectura) and e->>'tipo' <> 'aporte')
  ) or exists (
    select 1 from jsonb_array_elements(p_insumos) c group by c->>'id' having count(*) > 1
  ) then
    raise exception 'Los insumos deben ser válidos, únicos y tener nombre.' using errcode = '22023';
  end if;
  select coalesce(array_agg(c->>'id'), array[]::text[]) into v_columnas from jsonb_array_elements(p_insumos) c;

  -- Comportamiento se consolida con cuatro de las mismas observaciones de Cívica.
  if v_es_civica and (
    cardinality(v_columnas) <> 9
    or not (v_columnas @> array['autoconocimiento', 'pensamiento_critico', 'toma_decisiones', 'manejo_conflictos'])
    or (select count(*) from unnest(v_columnas) c(id) where c.id = any(v_cognitivas)) <> 4
    or (select count(*) from unnest(v_columnas) c(id) where c.id = any(v_sociales)) <> 4
    or (select count(*) from unnest(v_columnas) c(id) where c.id = any(v_emocionales)) <> 1
  ) then
    raise exception 'Elige las nueve habilidades de Cívica, respetando los cupos por categoría.' using errcode = '22023';
  end if;
  if v_es_lectura and (
    cardinality(v_columnas) <> (case when v_es_media then 14 else 8 end)
    or not (v_columnas @> array(
      select (case when v_es_media then 'lectura-media-' else 'lectura-' end) || pos
      from generate_series(1, case when v_es_media then 14 else 8 end) as indicadores(pos)
    ))
  ) then
    raise exception 'El cuaderno de lectura exige los indicadores del subnivel seleccionado.' using errcode = '22023';
  end if;

  insert into public.cuadernos_por_insumos
    (periodo_id, trimestre_id, curso_id, paralelo_id, asignatura_id, actualizado_por)
  values (p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, v_usuario)
  on conflict do nothing;

  select * into strict v_anterior from public.cuadernos_por_insumos g
  where g.periodo_id = p_periodo and g.trimestre_id = p_trimestre and g.curso_id = p_curso
    and g.paralelo_id = p_paralelo and g.asignatura_id = p_asignatura
  for update;
  if v_anterior.revision <> p_revision then
    raise exception 'Se guardó otra versión del cuaderno.' using errcode = '40001';
  end if;

  if exists (
    select 1 from jsonb_each(v_anterior.notas) f cross join lateral jsonb_each(f.value) n
    where not (n.key = any(v_columnas))
  ) then
    raise exception 'Solo se pueden quitar insumos sin notas guardadas.' using errcode = '22023';
  end if;

  for v_fila in
    select coalesce(n.key, a.key) as matricula, n.value as nueva
    from jsonb_each(p_notas) n full join jsonb_each(v_anterior.notas) a on a.key = n.key
    where n.value is distinct from a.value order by 1
  loop
    perform 1 from public.matriculas m join public.estudiantes e on e.id_estudiante = m.estudiante_id
    where m.id_matricula = v_fila.matricula and m.periodo_id = p_periodo and m.curso_id = p_curso
      and m.paralelo_id = p_paralelo and m.estado = 'activa' and e.activo
    for share of m, e;
    if not found then
      raise exception 'La matrícula cambió. Actualiza la nómina antes de guardar.' using errcode = '22023';
    end if;
    if v_fila.nueva is null then continue; end if;
    if jsonb_typeof(v_fila.nueva) <> 'object' then
      raise exception 'Registro de notas inválido.' using errcode = '22023';
    end if;
    for v_nota in select * from jsonb_each(v_fila.nueva)
    loop
      if not (v_nota.key = any(v_columnas)) or jsonb_typeof(v_nota.value) <> 'number'
        or (case when v_nota.value::text ~ '^[0-9]{3,4}$'
          then (v_nota.value::text)::integer not between 100 and 1000 else true end)
        or (v_es_civica and v_nota.value::text not in ('100', '200', '300', '400'))
      then
        if v_es_civica then
          raise exception 'La frecuencia debe estar entre Nunca y Siempre.' using errcode = '22023';
        end if;
        raise exception 'Ingresa una nota entre 1,00 y 10,00.' using errcode = '22023';
      end if;
    end loop;
  end loop;

  update public.cuadernos_por_insumos g set insumos = p_insumos, notas = p_notas,
    revision = g.revision + 1, actualizado_en = statement_timestamp(), actualizado_por = v_usuario
  where g.periodo_id = p_periodo and g.trimestre_id = p_trimestre and g.curso_id = p_curso
    and g.paralelo_id = p_paralelo and g.asignatura_id = p_asignatura;
  return v_anterior.revision + 1;
end;
$$;
