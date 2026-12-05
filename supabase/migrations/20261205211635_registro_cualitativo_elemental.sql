create table public.cuadernos_cualitativos (
  id_cuaderno uuid primary key default gen_random_uuid(),
  periodo_id text not null references public.periodos_lectivos (id_periodo) on delete restrict,
  curso_id text not null references public.cursos (id_curso) on delete restrict,
  paralelo_id text not null references public.paralelos (id_paralelo) on delete restrict,
  asignatura_id text not null references public.asignaturas (id_asignatura) on delete restrict,
  perfil text not null check (perfil = 'elemental_00082_a'),
  unique (periodo_id, curso_id, paralelo_id, asignatura_id)
);

create table public.calificaciones_cualitativas (
  cuaderno_id uuid not null references public.cuadernos_cualitativos (id_cuaderno) on delete restrict,
  trimestre_id text not null references public.trimestres (id_trimestre) on delete restrict,
  matricula_id text not null references public.matriculas (id_matricula) on delete restrict,
  valoracion text check (valoracion in ('A+', 'A-', 'B+', 'B-', 'C+', 'C-', 'D+', 'D-', 'E+', 'E-')),
  revision integer not null check (revision > 0),
  actualizado_en timestamptz not null default statement_timestamp(),
  actualizado_por uuid not null,
  primary key (cuaderno_id, trimestre_id, matricula_id)
);

create index calificaciones_cualitativas_matricula_idx on public.calificaciones_cualitativas (matricula_id);
create index calificaciones_cualitativas_trimestre_idx on public.calificaciones_cualitativas (trimestre_id);

alter table public.cuadernos_cualitativos enable row level security;
alter table public.calificaciones_cualitativas enable row level security;

revoke all on public.cuadernos_cualitativos, public.calificaciones_cualitativas from public, anon, authenticated;
grant select on public.cuadernos_cualitativos, public.calificaciones_cualitativas to authenticated;

create function private.puede_consultar_cuaderno_cualitativo(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text
) returns boolean language sql stable security invoker set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    private.is_academic_admin() or exists (
      select 1 from public.asignaciones_docente a
      where a.periodo_id = p_periodo and a.curso_id = p_curso
        and a.paralelo_id = p_paralelo and a.asignatura_id = p_asignatura
        and a.activo and private.is_teacher_for_assignment(a.id_asignacion)
    )
  );
$$;

revoke all on function private.puede_consultar_cuaderno_cualitativo(text, text, text, text) from public, anon, authenticated;
grant execute on function private.puede_consultar_cuaderno_cualitativo(text, text, text, text) to authenticated;

create policy cuadernos_cualitativos_lectura on public.cuadernos_cualitativos
for select to authenticated using (
  private.puede_consultar_cuaderno_cualitativo(periodo_id, curso_id, paralelo_id, asignatura_id)
);

create policy calificaciones_cualitativas_lectura on public.calificaciones_cualitativas
for select to authenticated using (
  exists (
    select 1 from public.cuadernos_cualitativos c
    where c.id_cuaderno = calificaciones_cualitativas.cuaderno_id
  )
);

-- The write path is private and rejects edits outside the selected class, term, and revision.
create function private.guardar_borrador_cualitativo(
  p_cuaderno uuid, p_trimestre text, p_cambios jsonb
) returns table (matricula_id text, valoracion text, revision integer)
language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_cuaderno public.cuadernos_cualitativos%rowtype;
  v_cambio record;
  v_nueva public.calificaciones_cualitativas%rowtype;
begin
  if v_usuario is null then
    raise exception 'La sesión debe estar activa.' using errcode = '42501';
  end if;

  select * into v_cuaderno from public.cuadernos_cualitativos c where c.id_cuaderno = p_cuaderno;
  if not found or not private.puede_consultar_cuaderno_cualitativo(
    v_cuaderno.periodo_id, v_cuaderno.curso_id, v_cuaderno.paralelo_id, v_cuaderno.asignatura_id
  ) then
    raise exception 'No tienes permiso para editar el cuaderno.' using errcode = '42501';
  end if;

  perform 1 from public.trimestres t
  join public.periodos_lectivos p on p.id_periodo = t.periodo_id
  where t.id_trimestre = p_trimestre and t.periodo_id = v_cuaderno.periodo_id
    and p.estado in ('planificado', 'activo')
  for share of p, t;
  if not found then
    raise exception 'El trimestre no está disponible para guardar borradores.' using errcode = '22023';
  end if;

  if jsonb_typeof(p_cambios) is distinct from 'array' then
    raise exception 'Envía una lista de valoraciones.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_cambios) not between 1 and 100 then
    raise exception 'Envía de 1 a 100 valoraciones por guardado.' using errcode = '22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_cambios) e
    where jsonb_typeof(e) <> 'object'
      or jsonb_typeof(e->'matricula_id') is distinct from 'string'
      or jsonb_typeof(e->'revision') is distinct from 'number'
      or coalesce(jsonb_typeof(e->'valoracion'), '') not in ('string', 'null')
  ) or exists (
    select 1 from jsonb_to_recordset(p_cambios) as x(matricula_id text, valoracion text, revision integer)
    group by x.matricula_id having count(*) > 1
  ) then
    raise exception 'Hay valoraciones duplicadas o inválidas.' using errcode = '22023';
  end if;

  for v_cambio in
    select x.matricula_id, x.valoracion, x.revision
    from jsonb_to_recordset(p_cambios) as x(matricula_id text, valoracion text, revision integer)
    order by x.matricula_id
  loop
    if v_cambio.revision < 0 or (v_cambio.valoracion is not null and v_cambio.valoracion not in (
      'A+', 'A-', 'B+', 'B-', 'C+', 'C-', 'D+', 'D-', 'E+', 'E-'
    )) then
      raise exception 'La valoración o su revisión no es válida.' using errcode = '22023';
    end if;

    perform 1 from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id
    where m.id_matricula = v_cambio.matricula_id and m.periodo_id = v_cuaderno.periodo_id
      and m.curso_id = v_cuaderno.curso_id and m.paralelo_id = v_cuaderno.paralelo_id
      and m.estado = 'activa' and e.activo
    for share of m, e;
    if not found then
      raise exception 'La matrícula no está activa en el grupo del cuaderno.' using errcode = '22023';
    end if;

    if v_cambio.revision = 0 then
      insert into public.calificaciones_cualitativas
        (cuaderno_id, trimestre_id, matricula_id, valoracion, revision, actualizado_por)
      values
        (p_cuaderno, p_trimestre, v_cambio.matricula_id, v_cambio.valoracion, 1, v_usuario)
      on conflict on constraint calificaciones_cualitativas_pkey do nothing
      returning * into v_nueva;
    else
      update public.calificaciones_cualitativas g
      set valoracion = v_cambio.valoracion, revision = g.revision + 1,
          actualizado_en = statement_timestamp(), actualizado_por = v_usuario
      where g.cuaderno_id = p_cuaderno and g.trimestre_id = p_trimestre
        and g.matricula_id = v_cambio.matricula_id and g.revision = v_cambio.revision
      returning * into v_nueva;
    end if;
    if not found then
      raise exception 'Otra persona actualizó una valoración. Revisa el borrador más reciente.'
        using errcode = '40001';
    end if;

    return query select v_nueva.matricula_id, v_nueva.valoracion, v_nueva.revision;
  end loop;
end;
$$;

revoke all on function private.guardar_borrador_cualitativo(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function private.guardar_borrador_cualitativo(uuid, text, jsonb) to authenticated;

create function public.guardar_borrador_cualitativo(
  p_cuaderno uuid, p_trimestre text, p_cambios jsonb
) returns table (matricula_id text, valoracion text, revision integer)
language sql security invoker set search_path = ''
as $$
  select * from private.guardar_borrador_cualitativo(p_cuaderno, p_trimestre, p_cambios);
$$;

revoke all on function public.guardar_borrador_cualitativo(uuid, text, jsonb) from public, anon, authenticated;
grant execute on function public.guardar_borrador_cualitativo(uuid, text, jsonb) to authenticated;

-- Configure named terms without assigning dates or activating the school year.
insert into public.trimestres (id_trimestre, periodo_id, numero, nombre)
select p.id_periodo || '-T' || t.numero, p.id_periodo, t.numero, 'Trimestre ' || t.numero
from public.periodos_lectivos p cross join generate_series(1, 3) as t(numero)
where p.id_periodo = 'PER-2027-2028' and p.estado in ('planificado', 'activo')
on conflict (periodo_id, numero) do nothing;

insert into public.cuadernos_cualitativos (periodo_id, curso_id, paralelo_id, asignatura_id, perfil)
select a.periodo_id, a.curso_id, a.paralelo_id, a.asignatura_id, 'elemental_00082_a'
from public.asignaciones_docente a
where a.periodo_id = 'PER-2027-2028' and a.curso_id = 'CUR-00A'
  and a.paralelo_id = 'PAR-001' and a.asignatura_id = 'ASIG-001' and a.activo
limit 1
on conflict (periodo_id, curso_id, paralelo_id, asignatura_id) do nothing;
