-- El texto del tutor se guarda aparte de las notas y del documento generado.
create table private.recomendaciones_informe_parcial (
  trimestre_id text not null references public.trimestres (id_trimestre),
  matricula_id text not null references public.matriculas (id_matricula),
  parcial smallint not null check (parcial in (1, 2)),
  observaciones text not null check (char_length(observaciones) <= 1500),
  recomendaciones text not null check (char_length(recomendaciones) <= 1500),
  revision integer not null check (revision > 0),
  actualizado_por uuid not null references auth.users (id),
  actualizado_en timestamptz not null default statement_timestamp(),
  primary key (trimestre_id, matricula_id, parcial)
);
alter table private.recomendaciones_informe_parcial enable row level security;
revoke all on private.recomendaciones_informe_parcial from public, anon, authenticated;

create function private.validar_informe_parcial_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_matricula text, p_parcial smallint
) returns void language plpgsql stable set search_path = ''
as $$
begin
  if auth.uid() is null or not (
    private.is_academic_admin() or private.es_tutor_civica_costa(p_periodo, p_curso, p_paralelo)
  ) then
    raise exception 'Solo el tutor del grupo o Rectorado puede consultar el informe individual.' using errcode = '42501';
  end if;
  if p_parcial is null or p_parcial not in (1, 2) or p_curso is null or p_curso !~ '^CUR-00[0-9AB]$'
    or not exists (
      select 1 from public.periodos_lectivos p
      join public.trimestres t on t.periodo_id = p.id_periodo and t.numero in (1, 2, 3)
      join public.matriculas m on (m.periodo_id, m.curso_id, m.paralelo_id) = (p.id_periodo, p_curso, p_paralelo)
      join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
      where p.id_periodo = p_periodo and p.modelo_evaluacion = 'costa_2027'
        and t.id_trimestre = p_trimestre and m.id_matricula = p_matricula and m.estado = 'activa'
    ) then
    raise exception 'El informe requiere una matrícula activa del grupo y un parcial Costa válido.' using errcode = '22023';
  end if;
end;
$$;

create function private.consultar_informe_parcial_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_matricula text, p_parcial smallint
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_materias jsonb;
  v_civica jsonb;
  v_texto jsonb;
begin
  perform private.validar_informe_parcial_costa(p_periodo, p_trimestre, p_curso, p_paralelo, p_matricula, p_parcial);

  with hojas as (
    select c.asignatura_id, c.parciales_formativos, c.insumos,
      c.notas->p_matricula as notas, c.mejoras->p_matricula as mejoras
    from public.cuadernos_por_insumos c
    where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id) = (p_periodo, p_trimestre, p_curso, p_paralelo)
      and private.admite_parciales_costa(p_curso, c.asignatura_id)
  ), materias as (
    select asignatura_id from hojas
    union
    select d.asignatura_id
    from public.asignaciones_docente d join public.docentes t on t.id_docente = d.docente_id and t.activo
    where (d.periodo_id, d.curso_id, d.paralelo_id) = (p_periodo, p_curso, p_paralelo)
      and d.activo and private.admite_parciales_costa(p_curso, d.asignatura_id)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id_asignatura, 'nombre', a.nombre, 'insumos', coalesce(marcas.insumos, '[]'),
    'notas', coalesce(marcas.notas, '{}'), 'mejoras', coalesce(marcas.mejoras, '{}')
  ) order by a.nombre, a.id_asignatura), '[]') into v_materias
  from materias m
  join public.asignaturas a on a.id_asignatura = m.asignatura_id and a.activo
  left join hojas h on h.asignatura_id = a.id_asignatura
  left join lateral (
    select jsonb_agg(i.insumo || jsonb_build_object('parcial', p_parcial) order by i.pos) as insumos,
      jsonb_object_agg(i.insumo->>'id', h.notas->(i.insumo->>'id'))
        filter (where h.notas ? (i.insumo->>'id')) as notas,
      jsonb_object_agg(i.insumo->>'id', h.mejoras->(i.insumo->>'id'))
        filter (where h.mejoras ? (i.insumo->>'id')) as mejoras
    from jsonb_array_elements(h.insumos) with ordinality i(insumo, pos)
    where i.insumo->>'tipo' = 'aporte' and h.parciales_formativos->>(i.insumo->>'id') = p_parcial::text
  ) marcas on true;

  select jsonb_build_object('insumos', c.insumos,
    'notas', coalesce(c.observaciones_parciales->p_parcial::text->p_matricula, '{}'))
  into v_civica
  from public.cuadernos_por_insumos c
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (p_periodo, p_trimestre, p_curso, p_paralelo, 'ASIG-00A');

  select jsonb_build_object('observaciones', o.observaciones, 'recomendaciones', o.recomendaciones, 'revision', o.revision)
  into v_texto from private.recomendaciones_informe_parcial o
  where (o.trimestre_id, o.matricula_id, o.parcial) = (p_trimestre, p_matricula, p_parcial);

  return jsonb_build_object('materias', v_materias, 'civica', v_civica, 'texto',
    coalesce(v_texto, '{"observaciones":"","recomendaciones":"","revision":0}'::jsonb));
end;
$$;

create function private.guardar_recomendaciones_parcial_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_matricula text, p_parcial smallint,
  p_revision integer, p_observaciones text, p_recomendaciones text
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_revision integer;
begin
  perform private.validar_informe_parcial_costa(p_periodo, p_trimestre, p_curso, p_paralelo, p_matricula, p_parcial);
  perform 1 from public.periodos_lectivos p join public.matriculas m on m.periodo_id = p.id_periodo
  join public.estudiantes e on e.id_estudiante = m.estudiante_id
  where p.id_periodo = p_periodo and p.modelo_evaluacion = 'costa_2027' and p.estado in ('activo', 'planificado')
    and (m.id_matricula, m.curso_id, m.paralelo_id) = (p_matricula, p_curso, p_paralelo)
    and m.estado = 'activa' and e.activo
  for share of p, m, e;
  if not found then raise exception 'El informe ya no admite cambios.' using errcode = '55000'; end if;
  if p_revision is null or p_revision < 0 or p_observaciones is null or p_recomendaciones is null
    or char_length(p_observaciones) > 1500 or char_length(p_recomendaciones) > 1500 then
    raise exception 'El texto o la revisión del informe no es válido.' using errcode = '22023';
  end if;

  if p_revision = 0 then
    insert into private.recomendaciones_informe_parcial
      (trimestre_id, matricula_id, parcial, observaciones, recomendaciones, revision, actualizado_por)
    values (p_trimestre, p_matricula, p_parcial, trim(p_observaciones), trim(p_recomendaciones), 1, auth.uid())
    on conflict do nothing returning revision into v_revision;
  else
    update private.recomendaciones_informe_parcial o
    set observaciones = trim(p_observaciones), recomendaciones = trim(p_recomendaciones),
      revision = o.revision + 1, actualizado_por = auth.uid(), actualizado_en = statement_timestamp()
    where (o.trimestre_id, o.matricula_id, o.parcial, o.revision) = (p_trimestre, p_matricula, p_parcial, p_revision)
    returning o.revision into v_revision;
  end if;
  if v_revision is null then raise exception 'Otra sesión actualizó el informe.' using errcode = 'PT409'; end if;
  return v_revision;
end;
$$;

create function public.consultar_informe_parcial_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_matricula text, p_parcial smallint
) returns jsonb language sql stable security invoker set search_path = ''
as $$
  select private.consultar_informe_parcial_costa(p_periodo, p_trimestre, p_curso, p_paralelo, p_matricula, p_parcial)
$$;

create function public.guardar_recomendaciones_parcial_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_matricula text, p_parcial smallint,
  p_revision integer, p_observaciones text, p_recomendaciones text
) returns integer language sql security invoker set search_path = ''
as $$
  select private.guardar_recomendaciones_parcial_costa(p_periodo, p_trimestre, p_curso, p_paralelo, p_matricula,
    p_parcial, p_revision, p_observaciones, p_recomendaciones)
$$;

revoke all on function private.validar_informe_parcial_costa(text,text,text,text,text,smallint),
  private.consultar_informe_parcial_costa(text,text,text,text,text,smallint),
  private.guardar_recomendaciones_parcial_costa(text,text,text,text,text,smallint,integer,text,text),
  public.consultar_informe_parcial_costa(text,text,text,text,text,smallint),
  public.guardar_recomendaciones_parcial_costa(text,text,text,text,text,smallint,integer,text,text)
  from public, anon, authenticated;
grant execute on function private.consultar_informe_parcial_costa(text,text,text,text,text,smallint),
  private.guardar_recomendaciones_parcial_costa(text,text,text,text,text,smallint,integer,text,text),
  public.consultar_informe_parcial_costa(text,text,text,text,text,smallint),
  public.guardar_recomendaciones_parcial_costa(text,text,text,text,text,smallint,integer,text,text)
  to authenticated;
