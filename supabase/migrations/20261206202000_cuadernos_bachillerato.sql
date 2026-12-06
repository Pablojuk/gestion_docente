-- Asignaturas cuantitativas disponibles en el catálogo institucional de Bachillerato.
create function private.es_asignatura_regular_bgu(p_asignatura text)
returns boolean language sql immutable strict set search_path = ''
as $$
  select p_asignatura in (
    'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007', 'ASIG-008', 'ASIG-009',
    'ASIG-010', 'ASIG-011', 'ASIG-012', 'ASIG-013', 'ASIG-EPC',
    'ASIG-CYT', 'ASIG-MATS', 'ASIG-PSI', 'ASIG-QUIS', 'ASIG-RC'
  )
$$;

revoke all on function private.es_asignatura_regular_bgu(text) from public, anon, authenticated;
grant execute on function private.es_asignatura_regular_bgu(text) to authenticated;

create function public.listar_plantillas_calificaciones(p_periodo text)
returns table (
  curso_id text, curso_nombre text, paralelo_id text, paralelo_nombre text,
  asignatura_id text, asignatura_nombre text
)
language sql stable security invoker set search_path = ''
as $$
  with grupos_bgu as (
    select distinct m.curso_id, m.paralelo_id
    from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where (select private.is_academic_admin())
      and m.periodo_id = p_periodo and m.estado = 'activa'
      and m.curso_id in ('CUR-007', 'CUR-008', 'CUR-009')
  )
  select * from public.listar_plantillas_egb(p_periodo)
  union all
  select c.id_curso, c.nombre::text, p.id_paralelo, p.nombre::text, a.id_asignatura, a.nombre::text
  from grupos_bgu g
  join public.cursos c on c.id_curso = g.curso_id and c.activo
  join public.paralelos p on p.id_paralelo = g.paralelo_id and p.activo
  join public.asignaturas_por_curso ac on ac.curso_id = g.curso_id
  join public.asignaturas a on a.id_asignatura = ac.asignatura_id and a.activo
  where a.id_asignatura = 'ASIG-00A' or private.es_asignatura_regular_bgu(a.id_asignatura)
$$;

revoke all on function public.listar_plantillas_calificaciones(text) from public, anon, authenticated;
grant execute on function public.listar_plantillas_calificaciones(text) to authenticated;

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
  v_es_superior boolean := coalesce(p_curso in ('CUR-004', 'CUR-005', 'CUR-006'), false);
  v_es_bgu boolean := coalesce(p_curso in ('CUR-007', 'CUR-008', 'CUR-009'), false);
  v_egb_completa boolean := v_es_elemental or v_es_media or v_es_superior;
  v_es_civica boolean := coalesce(p_asignatura = 'ASIG-00A', false);
  v_es_lectura boolean := coalesce(p_asignatura = 'ASIG-00B', false);
  v_es_ovp boolean := coalesce(p_asignatura = 'ASIG-000', false);
  v_cuaderno_especial boolean := (v_es_civica or (v_egb_completa and v_es_lectura)) or (v_es_superior and v_es_ovp);
  v_cantidad_lectura integer := case when v_es_superior then 17 when v_es_media then 14 else 8 end;
  v_prefijo_lectura text := case when v_es_superior then 'lectura-superior-' when v_es_media then 'lectura-media-' else 'lectura-' end;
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
    and p.estado in ('activo', 'planificado')
  for share of p, t;
  if not found or not (v_egb_completa or v_es_bgu) or p_asignatura is null
    or (not v_cuaderno_especial and case
      when v_es_bgu then not private.es_asignatura_regular_bgu(p_asignatura)
      else p_asignatura not in (
        'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007', 'ASIG-008', 'ASIG-009',
        'ASIG-010', 'ASIG-011', 'ASIG-012', 'ASIG-013', 'ASIG-EPC'
      )
    end) or not (
    exists (
      select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id
      where a.periodo_id = p_periodo and a.curso_id = p_curso and a.paralelo_id = p_paralelo
        and a.asignatura_id = p_asignatura and a.activo and d.activo
    ) or exists (
      select 1 from public.listar_plantillas_calificaciones(p_periodo) malla
      where malla.curso_id = p_curso and malla.paralelo_id = p_paralelo and malla.asignatura_id = p_asignatura
    )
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
      or coalesce(jsonb_typeof(e->'titulo'), '') <> 'string' or length(trim(e->>'titulo')) not between 1 and (case when v_es_lectura or v_es_ovp then 160 else 80 end)
      or coalesce(e->>'tipo','') not in ('aporte', 'proyecto', 'evaluacion')
      or e - 'id' - 'titulo' - 'tipo' <> '{}'::jsonb
      or ((v_es_elemental or v_es_civica or v_es_lectura or v_es_ovp) and e->>'tipo' <> 'aporte')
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
    cardinality(v_columnas) <> v_cantidad_lectura
    or not (v_columnas @> array(
      select v_prefijo_lectura || pos
      from generate_series(1, v_cantidad_lectura) as indicadores(pos)
    ))
  ) then
    raise exception 'El cuaderno de lectura exige los indicadores del subnivel seleccionado.' using errcode = '22023';
  end if;

  if v_es_ovp and (
    cardinality(v_columnas) <> 5
    or not (v_columnas @> array['ovp-1', 'ovp-2', 'ovp-3', 'ovp-4', 'ovp-5'])
  ) then
    raise exception 'El cuaderno de OVP requiere los cinco indicadores del curso.' using errcode = '22023';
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
        or (v_es_ovp and v_nota.value::text not in ('200', '300', '400'))
      then
        if v_es_civica then
          raise exception 'La frecuencia debe estar entre Nunca y Siempre.' using errcode = '22023';
        end if;
        if v_es_ovp then
          raise exception 'En OVP elige Ocasionalmente, Frecuentemente o Siempre.' using errcode = '22023';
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

create or replace function private.guardar_cuaderno_y_mejoras(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb, p_mejoras jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_anterior public.cuadernos_por_insumos%rowtype;
  v_mejoras jsonb;
  v_revision integer;
  v_celda record;
  v_estudiante text;
  v_afectados text[] := '{}';
  v_tipo text;
begin
  if not private.puede_consultar_cuaderno_cualitativo(p_periodo, p_curso, p_paralelo, p_asignatura) then
    raise exception 'No tienes acceso a este cuaderno.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'cuaderno:' || jsonb_build_array(p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura)::text, 0
  ));
  select * into v_anterior from public.cuadernos_por_insumos c
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
      = (p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura)
  for update;
  v_mejoras := coalesce(p_mejoras, v_anterior.mejoras, '{}'::jsonb);
  if jsonb_typeof(v_mejoras) is distinct from 'object' or pg_column_size(v_mejoras) > 1000000 then
    raise exception 'El registro de mejoras tiene un formato inválido.' using errcode = '22023';
  end if;
  if v_mejoras <> '{}'::jsonb and not (
    (p_curso in ('CUR-001', 'CUR-002', 'CUR-003', 'CUR-004', 'CUR-005', 'CUR-006') and p_asignatura in (
      'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007'
    ))
    or (p_curso in ('CUR-007', 'CUR-008', 'CUR-009') and private.es_asignatura_regular_bgu(p_asignatura))
  ) then
    raise exception 'La mejora corresponde a una asignatura regular de Básica Media, Superior o Bachillerato.' using errcode = 'P0001';
  end if;

  -- Reutilizar las reglas del cuaderno, sus permisos y la comprobación de revisión.
  v_revision := private.guardar_cuaderno_por_insumos(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_insumos, p_notas
  );
  if exists (
    select 1 from jsonb_each(v_mejoras) f where jsonb_typeof(f.value) <> 'object' or f.value = '{}'::jsonb
  ) then
    raise exception 'El registro de mejoras tiene un formato inválido.' using errcode = '22023';
  end if;

  for v_celda in
    with anteriores as (
      select f.key matricula, m.key insumo, m.value nota
      from jsonb_each(coalesce(v_anterior.mejoras, '{}'::jsonb)) f
      cross join lateral jsonb_each(f.value) m
    ), actuales as (
      select f.key matricula, m.key insumo, m.value nota
      from jsonb_each(v_mejoras) f cross join lateral jsonb_each(f.value) m
    )
    select coalesce(a.matricula, n.matricula) matricula, coalesce(a.insumo, n.insumo) insumo,
      a.nota anterior, n.nota nueva
    from anteriores a full join actuales n using (matricula, insumo)
    order by 1, 2
  loop
    if v_celda.nueva is not null then
      select i->>'tipo' into v_tipo from jsonb_array_elements(p_insumos) i where i->>'id' = v_celda.insumo;
      if private.tipo_mejora_cuaderno(v_tipo, p_notas->v_celda.matricula->v_celda.insumo) is null then
        raise exception 'Esta nota original no admite una mejora.' using errcode = 'P0001';
      end if;
      if v_celda.anterior is not null and (
        (v_anterior.notas->v_celda.matricula->v_celda.insumo) is distinct from (p_notas->v_celda.matricula->v_celda.insumo)
        or v_tipo is distinct from (
          select i->>'tipo' from jsonb_array_elements(v_anterior.insumos) i where i->>'id' = v_celda.insumo
        )
      ) then
        raise exception 'Quita primero la mejora si necesitas cambiar su nota original o el tipo de insumo.' using errcode = 'P0001';
      end if;
      if jsonb_typeof(v_celda.nueva) <> 'number'
        or (case when v_celda.nueva::text ~ '^[0-9]{3,4}$'
          then v_celda.nueva::integer not between 100 and 1000 else true end)
      then
        raise exception 'Ingresa una nota adicional entre 1,00 y 10,00.' using errcode = 'P0001';
      end if;
    end if;

    if v_celda.anterior is not distinct from v_celda.nueva then continue; end if;
    select m.estudiante_id into v_estudiante
    from public.matriculas m join public.estudiantes e on e.id_estudiante = m.estudiante_id
    where m.id_matricula = v_celda.matricula and (m.periodo_id, m.curso_id, m.paralelo_id) = (p_periodo, p_curso, p_paralelo)
      and m.estado = 'activa' and e.activo
    for share of m, e;
    if not found then
      raise exception 'La matrícula cambió. Actualiza la nómina antes de guardar la mejora.' using errcode = 'P0001';
    end if;
    v_afectados := array_append(v_afectados, v_estudiante);
  end loop;

  if v_mejoras is distinct from coalesce(v_anterior.mejoras, '{}'::jsonb) then
    -- Serializar los cambios del mismo estudiante y año, incluso entre asignaturas o trimestres.
    for v_estudiante in select distinct e from unnest(v_afectados) e order by e loop
      perform pg_advisory_xact_lock(hashtextextended('mejora:' || p_periodo || ':' || v_estudiante, 0));
    end loop;

    update public.cuadernos_por_insumos c set mejoras = v_mejoras
    where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
        = (p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura);

    select cupo.tipo into v_tipo from (
      select m.estudiante_id, c.asignatura_id,
        private.tipo_mejora_cuaderno(i->>'tipo', c.notas->m.id_matricula->n.key) tipo
      from public.matriculas m
      join public.cuadernos_por_insumos c on c.periodo_id = m.periodo_id
      cross join lateral jsonb_each(c.mejoras->m.id_matricula) n
      join lateral jsonb_array_elements(c.insumos) i on i->>'id' = n.key
      where m.periodo_id = p_periodo and m.estudiante_id = any(v_afectados)
    ) cupo
    where cupo.tipo in ('directa', 'refuerzo')
    group by grouping sets ((estudiante_id, tipo, asignatura_id), (estudiante_id, tipo))
    having count(*) > case
      when cupo.tipo = 'directa' then case when grouping(asignatura_id) = 1 then 3 else 1 end
      else case when grouping(asignatura_id) = 1 then 6 else 2 end
    end
    limit 1;
    if found then
      if v_tipo = 'directa' then
        raise exception 'Límite anual de mejora directa: 1 evaluación por asignatura y 3 en total por estudiante.' using errcode = 'P0001';
      end if;
      raise exception 'Límite anual de refuerzo sumativo: 2 evaluaciones por asignatura y 6 en total por estudiante.' using errcode = 'P0001';
    end if;
  end if;
  return v_revision;
end;
$$;
