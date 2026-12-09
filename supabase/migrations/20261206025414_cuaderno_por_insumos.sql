create table public.cuadernos_por_insumos (
  periodo_id text not null references public.periodos_lectivos (id_periodo) on delete restrict,
  trimestre_id text not null references public.trimestres (id_trimestre) on delete restrict,
  curso_id text not null references public.cursos (id_curso) on delete restrict,
  paralelo_id text not null references public.paralelos (id_paralelo) on delete restrict,
  asignatura_id text not null references public.asignaturas (id_asignatura) on delete restrict,
  insumos jsonb not null default '[]',
  notas jsonb not null default '{}',
  revision integer not null default 0 check (revision >= 0),
  actualizado_en timestamptz not null default statement_timestamp(),
  actualizado_por uuid not null,
  primary key (periodo_id, trimestre_id, curso_id, paralelo_id, asignatura_id)
);

alter table public.cuadernos_por_insumos enable row level security;
revoke all on public.cuadernos_por_insumos from public, anon, authenticated;
grant select on public.cuadernos_por_insumos to authenticated;

create policy cuadernos_por_insumos_lectura on public.cuadernos_por_insumos
for select to authenticated using (
  private.puede_consultar_cuaderno_cualitativo(periodo_id, curso_id, paralelo_id, asignatura_id)
);

-- Single transaction for column definitions and marks. Row revision also protects column changes.
create function private.guardar_cuaderno_por_insumos(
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
begin
  if v_usuario is null or not private.puede_consultar_cuaderno_cualitativo(p_periodo, p_curso, p_paralelo, p_asignatura) then
    raise exception 'No tienes acceso a este cuaderno.' using errcode = '42501';
  end if;

  perform 1 from public.periodos_lectivos p
  join public.trimestres t on t.periodo_id = p.id_periodo
  where p.id_periodo = p_periodo and t.id_trimestre = p_trimestre
    and p.anio_inicio = 2027 and p.anio_fin = 2028 and p.estado in ('activo', 'planificado')
  for share of p, t;
  if not found or p_curso is null or p_curso not in (
    'CUR-000', 'CUR-001', 'CUR-002', 'CUR-003', 'CUR-004', 'CUR-005', 'CUR-006', 'CUR-007', 'CUR-008', 'CUR-009', 'CUR-00A', 'CUR-00B'
  ) or p_asignatura is null or p_asignatura not in (
    'ASIG-001', 'ASIG-002', 'ASIG-003', 'ASIG-004', 'ASIG-005', 'ASIG-006', 'ASIG-007', 'ASIG-008', 'ASIG-009',
    'ASIG-010', 'ASIG-011', 'ASIG-012', 'ASIG-013', 'ASIG-EPC'
  ) or not exists (
    select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id
    where a.periodo_id = p_periodo and a.curso_id = p_curso and a.paralelo_id = p_paralelo
      and a.asignatura_id = p_asignatura and a.activo and d.activo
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
      or coalesce(jsonb_typeof(e->'titulo'), '') <> 'string' or length(trim(e->>'titulo')) not between 1 and 80
      or coalesce(e->>'tipo','') not in ('aporte', 'proyecto', 'evaluacion')
      or e - 'id' - 'titulo' - 'tipo' <> '{}'::jsonb
      or (p_curso in ('CUR-000', 'CUR-00A', 'CUR-00B') and e->>'tipo' <> 'aporte')
  ) or exists (
    select 1 from jsonb_array_elements(p_insumos) c group by c->>'id' having count(*) > 1
  ) then
    raise exception 'Los insumos deben ser válidos, únicos y tener nombre.' using errcode = '22023';
  end if;
  select coalesce(array_agg(c->>'id'), array[]::text[]) into v_columnas from jsonb_array_elements(p_insumos) c;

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
      then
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

revoke all on function private.guardar_cuaderno_por_insumos(text, text, text, text, text, integer, jsonb, jsonb)
from public, anon, authenticated;
grant execute on function private.guardar_cuaderno_por_insumos(text, text, text, text, text, integer, jsonb, jsonb)
to authenticated;

create function public.guardar_cuaderno_por_insumos(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb
) returns integer language sql security invoker set search_path = ''
as $$
  select private.guardar_cuaderno_por_insumos(p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_insumos, p_notas)
$$;

revoke all on function public.guardar_cuaderno_por_insumos(text, text, text, text, text, integer, jsonb, jsonb)
from public, anon, authenticated;
grant execute on function public.guardar_cuaderno_por_insumos(text, text, text, text, text, integer, jsonb, jsonb)
to authenticated;
