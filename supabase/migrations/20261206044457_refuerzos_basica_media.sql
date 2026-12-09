alter table public.cuadernos_por_insumos
  add column mejoras jsonb not null default '{}'::jsonb check (jsonb_typeof(mejoras) = 'object');

create function private.tipo_mejora_cuaderno(p_tipo text, p_nota jsonb)
returns text language sql immutable strict set search_path = ''
as $$
  select case
    when p_tipo = 'aporte' and p_nota::integer between 100 and 699 then 'formativa'
    when p_tipo in ('proyecto', 'evaluacion') and p_nota::integer between 100 and 699 then 'refuerzo'
    when p_tipo in ('proyecto', 'evaluacion') and p_nota::integer between 701 and 899 then 'directa'
  end
$$;

create function private.guardar_cuaderno_y_mejoras(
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
  if v_mejoras <> '{}'::jsonb and (
    p_curso not in ('CUR-001', 'CUR-002', 'CUR-003') or p_asignatura not in (
      'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007'
    )
  ) then
    raise exception 'La mejora corresponde a una asignatura regular de Básica Media.' using errcode = 'P0001';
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

revoke all on function private.tipo_mejora_cuaderno(text, jsonb) from public, anon, authenticated;
revoke all on function private.guardar_cuaderno_por_insumos(text, text, text, text, text, integer, jsonb, jsonb)
from public, anon, authenticated;
revoke all on function private.guardar_cuaderno_y_mejoras(text, text, text, text, text, integer, jsonb, jsonb, jsonb)
from public, anon, authenticated;
grant execute on function private.guardar_cuaderno_y_mejoras(text, text, text, text, text, integer, jsonb, jsonb, jsonb)
to authenticated;

create or replace function public.guardar_cuaderno_por_insumos(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb
) returns integer language sql security invoker set search_path = ''
as $$
  select private.guardar_cuaderno_y_mejoras(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_insumos, p_notas, null
  )
$$;

create function public.guardar_cuaderno_con_mejoras(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb, p_mejoras jsonb
) returns integer language sql security invoker set search_path = ''
as $$
  select private.guardar_cuaderno_y_mejoras(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_insumos, p_notas, p_mejoras
  )
$$;

revoke all on function public.guardar_cuaderno_con_mejoras(text, text, text, text, text, integer, jsonb, jsonb, jsonb)
from public, anon, authenticated;
grant execute on function public.guardar_cuaderno_con_mejoras(text, text, text, text, text, integer, jsonb, jsonb, jsonb)
to authenticated;
