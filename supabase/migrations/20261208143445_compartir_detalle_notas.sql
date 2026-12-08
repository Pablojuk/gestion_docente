create table private.detalles_notas_compartidos (
  matricula_id text not null references public.matriculas (id_matricula) on delete cascade,
  trimestre_id text not null references public.trimestres (id_trimestre) on delete cascade,
  asignatura_id text not null references public.asignaturas (id_asignatura),
  curso_id text not null,
  paralelo_id text not null,
  token_hash bytea not null unique,
  informe jsonb not null,
  creado_en timestamptz not null,
  vence_en timestamptz not null,
  primary key (matricula_id, trimestre_id, asignatura_id)
);

alter table private.detalles_notas_compartidos enable row level security;
revoke all on table private.detalles_notas_compartidos from public, anon, authenticated;
create index detalles_notas_compartidos_vence on private.detalles_notas_compartidos (vence_en);

create function private.gestionar_detalle_notas(
  p_matricula text, p_trimestre text, p_asignatura text, p_accion text, p_version text
) returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  v_grupo record;
  v_fuente text := case when p_asignatura = 'ASIG-00C' then 'ASIG-00A' else p_asignatura end;
  v_insumos jsonb;
  v_notas jsonb;
  v_mejoras jsonb;
  v_directa text;
  v_informe jsonb;
  v_version text;
  v_token text;
  v_ahora timestamptz := statement_timestamp();
  v_vence timestamptz;
begin
  if auth.uid() is null or p_accion is null or p_accion not in ('vista', 'crear', 'revocar') then
    raise exception 'Operación no permitida.' using errcode = '42501';
  end if;

  select m.periodo_id, m.curso_id, m.paralelo_id, e.apellidos || ', ' || e.nombres as estudiante,
    case when m.curso_id = 'CUR-PREP' then 'Preparatoria (1.º de EGB)' else c.nombre end as curso,
    g.nombre as paralelo, t.nombre as trimestre, p.anio_inicio || '–' || p.anio_fin as periodo,
    a.nombre as materia, p.porcentaje_proyecto as peso
  into v_grupo
  from public.matriculas m
  join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
  join public.cursos c on c.id_curso = m.curso_id
  join public.paralelos g on g.id_paralelo = m.paralelo_id
  join public.periodos_lectivos p on p.id_periodo = m.periodo_id
  join public.trimestres t on t.periodo_id = m.periodo_id and t.id_trimestre = p_trimestre
  join public.asignaturas a on a.id_asignatura = p_asignatura
  where m.id_matricula = p_matricula and m.estado = 'activa';

  if not found or not (
    exists (
      select 1 from public.asignaciones_docente a
      where (a.periodo_id, a.curso_id, a.paralelo_id, a.asignatura_id)
        = (v_grupo.periodo_id, v_grupo.curso_id, v_grupo.paralelo_id, v_fuente)
        and private.is_teacher_for_assignment(a.id_asignacion)
    ) or (
      private.is_academic_admin() and (
        exists (select 1 from public.asignaturas_por_curso a
          where (a.curso_id, a.asignatura_id) = (v_grupo.curso_id, v_fuente))
        or exists (select 1 from public.asignaciones_docente a
          where (a.periodo_id, a.curso_id, a.paralelo_id, a.asignatura_id)
            = (v_grupo.periodo_id, v_grupo.curso_id, v_grupo.paralelo_id, v_fuente) and a.activo)
      )
    )
  ) then
    raise exception 'No tienes acceso al detalle de esta materia y estudiante.' using errcode = '42501';
  end if;

  if p_accion = 'revocar' then
    delete from private.detalles_notas_compartidos
    where (matricula_id, trimestre_id, asignatura_id) = (p_matricula, p_trimestre, p_asignatura);
    return to_jsonb(found);
  end if;

  select c.insumos, c.notas -> p_matricula, c.mejoras -> p_matricula
  into v_insumos, v_notas, v_mejoras
  from public.cuadernos_por_insumos c
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (v_grupo.periodo_id, p_trimestre, v_grupo.curso_id, v_grupo.paralelo_id, v_fuente);

  v_insumos := coalesce(v_insumos, '[]'::jsonb);
  v_notas := coalesce(v_notas, '{}'::jsonb);
  v_mejoras := coalesce(v_mejoras, '{}'::jsonb);

  if p_asignatura = 'ASIG-00C' then
    -- Comportamiento comparte cuaderno con Cívica. Se conservan únicamente sus indicadores.
    select coalesce(jsonb_agg(i.item order by i.orden), '[]'::jsonb) into v_insumos
    from jsonb_array_elements(v_insumos) with ordinality as i(item, orden)
    where i.item->>'id' in ('trabajo_equipo', 'conciencia_social', 'pensamiento_etico', 'empatia',
      'relaciones_interpersonales', 'comunicacion_efectiva_asertiva', 'conciencia_global',
      'manejo_emociones_sentimientos', 'manejo_estres_tension');
  end if;

  if v_grupo.curso_id in ('CUR-INI1', 'CUR-INI2', 'CUR-PREP') then
    select coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb) into v_notas
    from jsonb_each(v_notas) n where split_part(n.key, ':', 2) <> 'observacion';
  else
    select coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb) into v_notas
    from jsonb_each(v_notas) n where exists (
      select 1 from jsonb_array_elements(v_insumos) i where i->>'id' = n.key
    );
    select coalesce(jsonb_object_agg(n.key, n.value), '{}'::jsonb) into v_mejoras
    from jsonb_each(v_mejoras) n where exists (
      select 1 from jsonb_array_elements(v_insumos) i where i->>'id' = n.key
    );
  end if;

  select v.valoracion into v_directa from public.calificaciones_cualitativas v
  join public.cuadernos_cualitativos c on c.id_cuaderno = v.cuaderno_id
  where (c.periodo_id, c.curso_id, c.paralelo_id, c.asignatura_id, v.trimestre_id, v.matricula_id)
    = (v_grupo.periodo_id, v_grupo.curso_id, v_grupo.paralelo_id, p_asignatura, p_trimestre, p_matricula)
    and v_grupo.curso_id in ('CUR-000', 'CUR-00A', 'CUR-00B');

  v_informe := jsonb_build_object('estudiante', v_grupo.estudiante, 'curso', v_grupo.curso, 'paralelo', v_grupo.paralelo,
    'periodo', v_grupo.periodo, 'trimestre', v_grupo.trimestre, 'materia', v_grupo.materia,
    'curso_id', v_grupo.curso_id, 'asignatura_id', p_asignatura, 'peso', v_grupo.peso,
    'insumos', v_insumos, 'notas', v_notas, 'mejoras', v_mejoras, 'valoracion', v_directa);
  v_version := encode(sha256(convert_to(v_informe::text, 'UTF8')), 'hex');

  if p_accion = 'vista' then
    select d.vence_en into v_vence from private.detalles_notas_compartidos d
    where (d.matricula_id, d.trimestre_id, d.asignatura_id) = (p_matricula, p_trimestre, p_asignatura)
      and (d.curso_id, d.paralelo_id) = (v_grupo.curso_id, v_grupo.paralelo_id) and d.vence_en > v_ahora;
    return jsonb_build_object('informe', v_informe, 'version', v_version, 'vence_en', v_vence);
  end if;

  if p_version is distinct from v_version then
    raise exception 'Las notas cambiaron. Actualiza la vista previa antes de compartir.' using errcode = '40001';
  end if;

  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  v_vence := v_ahora + interval '7 days';
  delete from private.detalles_notas_compartidos where vence_en <= v_ahora;
  insert into private.detalles_notas_compartidos
    (matricula_id, trimestre_id, asignatura_id, curso_id, paralelo_id, token_hash, informe, creado_en, vence_en)
  values (p_matricula, p_trimestre, p_asignatura, v_grupo.curso_id, v_grupo.paralelo_id,
    sha256(convert_to(v_token, 'UTF8')), v_informe, v_ahora, v_vence)
  on conflict (matricula_id, trimestre_id, asignatura_id) do update set
    curso_id = excluded.curso_id, paralelo_id = excluded.paralelo_id, token_hash = excluded.token_hash,
    informe = excluded.informe, creado_en = excluded.creado_en, vence_en = excluded.vence_en;
  return jsonb_build_object('token', v_token, 'vence_en', v_vence);
end;
$$;

create function public.gestionar_detalle_notas(
  p_matricula text, p_trimestre text, p_asignatura text, p_accion text, p_version text default null
) returns jsonb
language sql security invoker set search_path = ''
as $$
  select private.gestionar_detalle_notas(p_matricula, p_trimestre, p_asignatura, p_accion, p_version);
$$;

create function public.leer_detalle_notas(p_token text)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
  perform set_config('response.headers', '[{"Cache-Control":"no-store"}]', true);
  if p_token is null or length(p_token) <> 64 or p_token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  return (
    select jsonb_build_object('informe', d.informe, 'creado_en', d.creado_en, 'vence_en', d.vence_en)
    from private.detalles_notas_compartidos d
    join public.matriculas m on m.id_matricula = d.matricula_id and m.estado = 'activa'
      and (m.curso_id, m.paralelo_id) = (d.curso_id, d.paralelo_id)
    join public.trimestres t on t.id_trimestre = d.trimestre_id and t.periodo_id = m.periodo_id
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where d.token_hash = sha256(convert_to(p_token, 'UTF8')) and d.vence_en > statement_timestamp()
  );
end;
$$;

revoke all on function private.gestionar_detalle_notas(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.gestionar_detalle_notas(text, text, text, text, text) from public, anon, authenticated;
grant execute on function private.gestionar_detalle_notas(text, text, text, text, text) to authenticated;
grant execute on function public.gestionar_detalle_notas(text, text, text, text, text) to authenticated;
revoke all on function public.leer_detalle_notas(text) from public, anon, authenticated;
grant execute on function public.leer_detalle_notas(text) to anon, authenticated;
