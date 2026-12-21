alter table public.cuadernos_por_insumos
  add column observaciones_parciales jsonb not null default '{}'::jsonb
  check (jsonb_typeof(observaciones_parciales) = 'object'
    and observaciones_parciales - '1' - '2' = '{}'::jsonb
    and (asignatura_id = 'ASIG-00A' or observaciones_parciales = '{}'::jsonb));

-- Proteger tanto la selección compartida como las observaciones trimestrales preexistentes.
create function private.proteger_observaciones_civica_costa()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.notas is distinct from old.notas and exists (
    select 1 from public.periodos_lectivos p
    where p.id_periodo = old.periodo_id and p.modelo_evaluacion = 'costa_2027'
  ) then
    raise exception 'Las observaciones nuevas de Cívica para Costa 2027–2028 se registran por parcial.'
      using errcode = '55000';
  end if;

  if new.insumos is distinct from old.insumos and exists (
    select 1 from jsonb_each(old.observaciones_parciales) parcial
    cross join lateral jsonb_each(parcial.value) fila
    cross join lateral jsonb_object_keys(fila.value) habilidad(id)
    where not exists (select 1 from jsonb_array_elements(new.insumos) i where i->>'id' = habilidad.id)
  ) then
    raise exception 'No se puede quitar una habilidad con observaciones guardadas en algún parcial.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger proteger_observaciones_civica_costa
before update of insumos, notas on public.cuadernos_por_insumos
for each row when (old.asignatura_id = 'ASIG-00A')
execute function private.proteger_observaciones_civica_costa();

revoke all on function private.proteger_observaciones_civica_costa() from public, anon, authenticated;

create function public.guardar_cuaderno_socioemocional_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text,
  p_revision integer, p_insumos jsonb, p_observaciones jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_asignatura constant text := 'ASIG-00A';
  v_anterior public.cuadernos_por_insumos%rowtype;
  v_parcial text;
  v_observaciones jsonb;
  v_fila record;
  v_columnas text[];
  v_revision integer;
begin
  if not private.puede_consultar_cuaderno_cualitativo(p_periodo, p_curso, p_paralelo, v_asignatura) then
    raise exception 'No tienes acceso a este cuaderno.' using errcode = '42501';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(
    'cuaderno:' || jsonb_build_array(p_periodo, p_trimestre, p_curso, p_paralelo, v_asignatura)::text, 0
  ));
  perform 1 from public.periodos_lectivos
  where id_periodo = p_periodo and modelo_evaluacion = 'costa_2027' for share;
  if not found then
    raise exception 'Este cuaderno no usa el modelo Costa 2027–2028.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_observaciones) is distinct from 'object'
    or p_observaciones - '1' - '2' <> '{}'::jsonb or pg_column_size(p_observaciones) > 2000000
  then
    raise exception 'Las observaciones por parcial tienen un formato inválido.' using errcode = '22023';
  end if;

  select * into v_anterior from public.cuadernos_por_insumos c
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (p_periodo, p_trimestre, p_curso, p_paralelo, v_asignatura);

  -- Reutilizar la validación de cupos, los bloqueos y la revisión del cuaderno de Cívica.
  begin
    v_revision := private.guardar_cuaderno_por_insumos(
      p_periodo, p_trimestre, p_curso, p_paralelo, v_asignatura, p_revision,
      p_insumos, coalesce(v_anterior.notas, '{}'::jsonb)
    );
  exception when serialization_failure then
    raise exception 'Se guardó otra versión del cuaderno.' using errcode = 'PT409';
  end;
  select array_agg(i->>'id') into v_columnas from jsonb_array_elements(p_insumos) i;

  foreach v_parcial in array array['1', '2'] loop
    v_observaciones := coalesce(p_observaciones->v_parcial, '{}'::jsonb);
    if jsonb_typeof(v_observaciones) <> 'object' or pg_column_size(v_observaciones) > 1000000 then
      raise exception 'El registro del parcial tiene un formato inválido.' using errcode = '22023';
    end if;

    for v_fila in
      select coalesce(n.key, a.key) as matricula, n.value as nueva
      from jsonb_each(v_observaciones) n
      full join jsonb_each(coalesce(v_anterior.observaciones_parciales->v_parcial, '{}'::jsonb)) a on a.key = n.key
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
      if jsonb_typeof(v_fila.nueva) <> 'object' or v_fila.nueva = '{}'::jsonb then
        raise exception 'Registro de observaciones inválido.' using errcode = '22023';
      end if;
      if exists (
        select 1 from jsonb_each(v_fila.nueva) n
        where not (n.key = any(v_columnas)) or n.value::text not in ('100', '200', '300', '400')
      ) then
        raise exception 'Selecciona una habilidad del cuaderno y una frecuencia entre Nunca y Siempre.'
          using errcode = '22023';
      end if;
    end loop;
  end loop;

  update public.cuadernos_por_insumos c set observaciones_parciales = p_observaciones
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (p_periodo, p_trimestre, p_curso, p_paralelo, v_asignatura);
  return v_revision;
end;
$$;

revoke all on function public.guardar_cuaderno_socioemocional_costa(text,text,text,text,integer,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.guardar_cuaderno_socioemocional_costa(text,text,text,text,integer,jsonb,jsonb)
  to authenticated;
