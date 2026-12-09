alter table public.cuadernos_por_insumos
  add column proyecto_individual jsonb not null default '{}'::jsonb
  check (jsonb_typeof(proyecto_individual) = 'object');

create function private.asignatura_con_proyecto(p_curso text, p_asignatura text)
returns boolean language sql immutable strict set search_path = ''
as $$
  select p_curso in ('CUR-001','CUR-002','CUR-003','CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009')
    and p_asignatura ~ '^ASIG-(00[1-9]|01[0-3]|EPC)$'
$$;

-- Materias regulares cuantitativas vigentes en la malla o en el distributivo del paralelo.
create function private.resumen_proyecto_interdisciplinar(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text
) returns jsonb language sql stable set search_path = ''
as $$
  with asignadas as (
    select distinct d.asignatura_id
    from public.asignaciones_docente d
    join public.docentes p on p.id_docente = d.docente_id and p.activo
    where (d.periodo_id,d.curso_id,d.paralelo_id) = (p_periodo,p_curso,p_paralelo) and d.activo
  ), materias as materialized (
    select a.id_asignatura as id, a.nombre, c.proyecto_individual as notas
    from public.asignaturas a
    left join public.asignaturas_por_curso m on m.curso_id = p_curso and m.asignatura_id = a.id_asignatura
    left join asignadas d on d.asignatura_id = a.id_asignatura
    left join public.cuadernos_por_insumos c
      on (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
        = (p_periodo,p_trimestre,p_curso,p_paralelo,a.id_asignatura)
    where a.activo and private.asignatura_con_proyecto(p_curso,a.id_asignatura)
      and (m.asignatura_id is not null or d.asignatura_id is not null)
  ), matriculados as materialized (
    select m.id_matricula as id
    from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
    where (m.periodo_id,m.curso_id,m.paralelo_id) = (p_periodo,p_curso,p_paralelo) and m.estado = 'activa'
  ), entregas as materialized (
    select a.id as materia, m.id as matricula, n.value::integer as nota
    from materias a
    cross join lateral jsonb_each_text(a.notas) n
    join matriculados m on m.id = n.key
  )
  select jsonb_build_object(
    'asignaturas',coalesce((
      select jsonb_agg(jsonb_build_object('id',a.id,'nombre',a.nombre,'pendientes',
        (select count(*) from matriculados) - a.entregadas) order by a.nombre,a.id)
      from (
        select m.id,m.nombre,count(e.nota) entregadas
        from materias m left join entregas e on e.materia = m.id
        group by m.id,m.nombre
      ) a
    ),'[]'::jsonb),
    'estudiantes',coalesce((
      select jsonb_object_agg(e.matricula,jsonb_build_object('nota',e.nota,'entregadas',e.entregadas))
      from (
        select matricula,(sum(nota)/count(*))::integer as nota,count(*) as entregadas
        from entregas group by matricula
      ) e
    ),'{}'::jsonb)
  )
$$;

create function private.consultar_proyecto_interdisciplinar(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not coalesce(private.asignatura_con_proyecto(p_curso,p_asignatura),false)
    or not coalesce(private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura),false)
  then
    raise exception 'No tienes acceso al proyecto de este grupo.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.trimestres t where (t.periodo_id,t.id_trimestre) = (p_periodo,p_trimestre)) then
    raise exception 'El trimestre no pertenece al período seleccionado.' using errcode = '22023';
  end if;
  return private.resumen_proyecto_interdisciplinar(p_periodo,p_trimestre,p_curso,p_paralelo);
end;
$$;

create function public.consultar_proyecto_interdisciplinar(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text
) returns jsonb language sql stable security invoker set search_path = ''
as $$
  select private.consultar_proyecto_interdisciplinar(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura)
$$;

create function private.guardar_cuaderno_con_proyecto(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text,
  p_revision integer,p_insumos jsonb,p_notas jsonb,p_mejoras jsonb,p_proyecto_individual jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_revision integer;
  v_anterior jsonb;
  v_matricula text;
begin
  if auth.uid() is null or not coalesce(private.asignatura_con_proyecto(p_curso,p_asignatura),false) then
    raise exception 'Este cuaderno no admite un proyecto individual.' using errcode = '42501';
  end if;
  if jsonb_typeof(p_proyecto_individual) is distinct from 'object'
    or pg_column_size(p_proyecto_individual) > 1000000 or exists (
      select 1 from jsonb_each(p_proyecto_individual) n
      where jsonb_typeof(n.value) <> 'number'
        or n.value::text !~ '^([1-9][0-9]{2}|1000)$'
    )
  then
    raise exception 'Ingresa notas de proyecto entre 1,00 y 10,00.' using errcode = 'P0001';
  end if;

  -- El guardado existente comprueba los permisos y la revisión y bloquea la fila.
  v_revision := private.guardar_cuaderno_y_mejoras(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,
    p_revision,p_insumos,p_notas,p_mejoras);
  select c.proyecto_individual into strict v_anterior
  from public.cuadernos_por_insumos c
  where (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
    = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura);

  if v_anterior is distinct from p_proyecto_individual then
    for v_matricula in
      select coalesce(n.key,a.key) from jsonb_each(p_proyecto_individual) n
      full join jsonb_each(v_anterior) a on a.key = n.key
      where n.value is distinct from a.value order by 1
    loop
      perform 1 from public.matriculas m
      join public.estudiantes e on e.id_estudiante = m.estudiante_id and e.activo
      where (m.periodo_id,m.curso_id,m.paralelo_id,m.id_matricula) = (p_periodo,p_curso,p_paralelo,v_matricula)
        and m.estado = 'activa' for share of m,e;
      if not found then
        raise exception 'La matrícula cambió. Actualiza la nómina antes de guardar el proyecto.' using errcode = 'P0001';
      end if;
    end loop;
    update public.cuadernos_por_insumos c set proyecto_individual = p_proyecto_individual
    where (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
      = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura);
  end if;
  return v_revision;
end;
$$;

create function public.guardar_cuaderno_con_proyecto(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text,
  p_revision integer,p_insumos jsonb,p_notas jsonb,p_mejoras jsonb,p_proyecto_individual jsonb
) returns integer language sql security invoker set search_path = ''
as $$
  select private.guardar_cuaderno_con_proyecto(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,
    p_revision,p_insumos,p_notas,p_mejoras,p_proyecto_individual)
$$;

revoke all on function private.asignatura_con_proyecto(text,text),
  private.resumen_proyecto_interdisciplinar(text,text,text,text),
  private.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  public.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  private.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb),
  public.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb)
  from public,anon,authenticated;
grant execute on function private.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  public.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  private.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb),
  public.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb)
  to authenticated;

create function private.nota_trimestral_para_cierre(
  p_insumos jsonb,p_notas jsonb,p_mejoras jsonb,p_proyecto smallint,p_proyecto_consolidado integer
) returns integer language sql immutable set search_path = ''
as $$
  select case when p_proyecto_consolidado is null then
    private.nota_trimestral_para_cierre(p_insumos,p_notas,p_mejoras,p_proyecto)
  else private.nota_trimestral_para_cierre(
    (select coalesce(jsonb_agg(i), '[]'::jsonb) from jsonb_array_elements(p_insumos) i where i->>'tipo' <> 'proyecto')
      || '[{"id":"@proyecto-consolidado","tipo":"proyecto"}]'::jsonb,
    coalesce(p_notas,'{}'::jsonb) || jsonb_build_object('@proyecto-consolidado',p_proyecto_consolidado),
    p_mejoras,coalesce(p_proyecto,15::smallint)) end
$$;
revoke all on function private.nota_trimestral_para_cierre(jsonb,jsonb,jsonb,smallint,integer) from public,anon,authenticated;

create or replace function private.gestionar_cierre_anual(
  p_periodo text,p_curso text,p_paralelo text,p_asignatura text,p_accion text,
  p_revision integer,p_notas jsonb,p_motivo text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_admin boolean := coalesce(private.is_academic_admin(),false);
  v_periodo public.periodos_lectivos%rowtype;
  v_cierre private.cierres_anuales_materia%rowtype;
  v_filas jsonb;
  v_salida jsonb;
  v_motivo text := btrim(coalesce(p_motivo,''));
begin
  if v_actor is null or not coalesce(private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura),false) then
    raise exception 'No tienes acceso a este cierre anual.' using errcode='42501';
  end if;
  -- Las optativas y los espacios especiales no forman parte del supletorio.
  if not coalesce(p_curso in ('CUR-001','CUR-002','CUR-003','CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009'),false)
    or not coalesce(p_asignatura ~ '^ASIG-(00[1-9]|01[0-3]|EPC)$',false)
    or not exists (select 1 from public.asignaturas_por_curso a where (a.curso_id,a.asignatura_id)=(p_curso,p_asignatura)) then
    raise exception 'Esta asignatura no tiene registro de supletorio en el curso.' using errcode='P0001';
  end if;
  if p_accion is null or p_accion not in ('consultar','abrir','recalcular','guardar','cerrar','reabrir') then
    raise exception 'Acción de cierre no válida.' using errcode='22023';
  end if;

  if p_accion='consultar' then
    select * into v_periodo from public.periodos_lectivos p where p.id_periodo=p_periodo;
  else
    if p_accion<>'guardar' and not v_admin then
      raise exception 'Solo Rectorado puede administrar el cierre.' using errcode='42501';
    end if;
    select * into v_periodo from public.periodos_lectivos p where p.id_periodo=p_periodo for share;
    if v_periodo.estado is distinct from 'activo' then
      raise exception 'El registro solo se modifica durante un período lectivo activo.' using errcode='P0001';
    end if;
    perform pg_advisory_xact_lock(hashtextextended(jsonb_build_array('cierre-anual',p_periodo,p_curso,p_paralelo,p_asignatura)::text,0));
  end if;
  if v_periodo.id_periodo is null then
    raise exception 'El período lectivo no está disponible.' using errcode='P0001';
  end if;

  select * into v_cierre from private.cierres_anuales_materia c
    where (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura);
  if p_accion<>'consultar' and p_revision is distinct from coalesce(v_cierre.revision,0) then
    raise exception 'El cierre cambió. Actualiza la hoja y vuelve a intentarlo.' using errcode='40001';
  end if;

  if (p_accion='consultar' and v_cierre.revision is null) or p_accion in ('abrir','recalcular') then
    if (p_accion='abrir' and v_cierre.revision is not null)
      or (p_accion='recalcular' and v_cierre.estado is distinct from 'supletorios') then
      raise exception 'El cierre no admite esta operación en su estado actual.' using errcode='P0001';
    end if;
    if p_accion<>'consultar' then
      lock table public.cuadernos_por_insumos in share mode;
    end if;
    with matriculados as (
      select m.id_matricula,e.apellidos,e.nombres,e.codigo
      from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id
      where (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo)
        and m.estado='activa' and e.activo
    ), trimestres as materialized (
      select t.numero,c.insumos,c.notas,c.mejoras,
        private.resumen_proyecto_interdisciplinar(p_periodo,t.id_trimestre,p_curso,p_paralelo)->'estudiantes' proyecto
      from public.trimestres t
      left join public.cuadernos_por_insumos c on (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
        =(p_periodo,t.id_trimestre,p_curso,p_paralelo,p_asignatura)
      where t.periodo_id=p_periodo and t.numero between 1 and 3
    ), calificaciones as (
      select m.*,t.numero,private.nota_trimestral_para_cierre(t.insumos,t.notas->m.id_matricula,
        t.mejoras->m.id_matricula,v_periodo.porcentaje_proyecto,(t.proyecto->m.id_matricula->>'nota')::integer) nota
      from matriculados m left join trimestres t on true
    ), anuales as (
      select id_matricula,apellidos,nombres,codigo,
        max(nota) filter(where numero=1) t1,max(nota) filter(where numero=2) t2,max(nota) filter(where numero=3) t3,
        case when count(distinct numero) filter(where nota is not null)=3 then (sum(nota)/3)::integer end promedio
      from calificaciones group by id_matricula,apellidos,nombres,codigo
    )
    select coalesce(jsonb_agg(jsonb_build_object(
      'id',a.id_matricula,'nombre',a.apellidos||', '||a.nombres,'codigo',a.codigo,
      't1',a.t1,'t2',a.t2,'t3',a.t3,'promedio',a.promedio,'supletorio',prev.fila->'supletorio'
    ) order by a.apellidos,a.nombres,a.id_matricula),'[]'::jsonb) into v_filas
    from anuales a left join lateral (
      select f.fila from jsonb_array_elements(v_cierre.filas) f(fila)
      where f.fila->>'id'=a.id_matricula and (f.fila->>'promedio')::integer=a.promedio
    ) prev on true;

    if p_accion<>'consultar' then
      if v_filas='[]'::jsonb or exists(select 1 from jsonb_array_elements(v_filas) f where f->>'promedio' is null) then
        raise exception 'Completa las tres notas trimestrales de todos los estudiantes activos antes de abrir el cierre.' using errcode='P0001';
      end if;
      insert into private.cierres_anuales_materia values (p_periodo,p_curso,p_paralelo,p_asignatura,'supletorios',v_filas,1)
      on conflict (periodo_id,curso_id,paralelo_id,asignatura_id)
      do update set filas=excluded.filas,revision=cierres_anuales_materia.revision+1;
    end if;
  else
    v_filas := v_cierre.filas;
    if p_accion='guardar' then
      if v_cierre.estado is distinct from 'supletorios' then
        raise exception 'El registro de supletorios aún no está abierto o ya se cerró.' using errcode='P0001';
      end if;
      if jsonb_typeof(p_notas) is distinct from 'object' or p_notas='{}'::jsonb or pg_column_size(p_notas)>100000 or exists (
        select 1 from jsonb_each(p_notas) n
        where not exists (select 1 from jsonb_array_elements(v_filas) f where f->>'id'=n.key and (f->>'promedio')::integer between 401 and 699)
          or (n.value <> 'null'::jsonb and n.value <> '"NR"'::jsonb and
            case when jsonb_typeof(n.value)='number' and n.value::text ~ '^[0-9]{1,4}$'
              then n.value::text::integer not between 0 and 1000 else true end)
      ) then
        raise exception 'Revisa las notas y los estudiantes habilitados para supletorio.' using errcode='P0001';
      end if;
      select jsonb_agg(case when p_notas ? (fila->>'id')
        then jsonb_set(fila,'{supletorio}',p_notas->(fila->>'id')) else fila end order by pos)
        into v_filas from jsonb_array_elements(v_filas) with ordinality f(fila,pos);
      update private.cierres_anuales_materia c set filas=v_filas,revision=c.revision+1
        where (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura);
    elsif p_accion in ('cerrar','reabrir') then
      if p_accion='cerrar' and (v_cierre.estado is distinct from 'supletorios' or exists (
        select 1 from jsonb_array_elements(v_filas) f where (f->>'promedio')::integer between 401 and 699 and f->>'supletorio' is null
      )) then
        raise exception 'Registra la nota o «No rindió» para cada supletorio pendiente antes de cerrar.' using errcode='P0001';
      end if;
      if p_accion='reabrir' and (v_cierre.estado is distinct from 'cerrado' or char_length(v_motivo) not between 5 and 500) then
        raise exception 'Selecciona un cierre definitivo e indica el motivo de la reapertura.' using errcode='P0001';
      end if;
      update private.cierres_anuales_materia c
        set estado=case when p_accion='cerrar' then 'cerrado' else 'supletorios' end,revision=c.revision+1
        where (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura);
    end if;
  end if;

  if p_accion<>'consultar' then
    insert into private.historial_cierres_anuales
      (periodo_id,curso_id,paralelo_id,asignatura_id,revision,accion,motivo,cambios,actor)
    values (p_periodo,p_curso,p_paralelo,p_asignatura,p_revision+1,p_accion,nullif(v_motivo,''),
      case when p_accion='guardar' then jsonb_build_object('antes',v_cierre.filas,'notas',p_notas)
        when p_accion='recalcular' then jsonb_build_object('antes',v_cierre.filas) else '{}'::jsonb end,v_actor);
    select * into v_cierre from private.cierres_anuales_materia c
      where (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura);
  end if;

  select coalesce(jsonb_agg(f.fila || jsonb_build_object('definitiva',
    case when f.fila->>'promedio' is null then null
      when (f.fila->>'promedio')::integer between 401 and 699 and f.fila->>'supletorio' is null then null
      when (f.fila->>'promedio')::integer between 401 and 699
        and jsonb_typeof(f.fila->'supletorio')='number'
        then case when (f.fila->>'supletorio')::integer >=700 then 700 else (f.fila->>'promedio')::integer end
      else (f.fila->>'promedio')::integer end
  ) order by f.pos),'[]'::jsonb) into v_salida
  from jsonb_array_elements(v_filas) with ordinality f(fila,pos);
  return jsonb_build_object('estado',coalesce(v_cierre.estado,'borrador'),'revision',coalesce(v_cierre.revision,0),
    'editable',v_periodo.estado='activo','filas',v_salida);
end;
$$;

create or replace function private.gestionar_detalle_notas(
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
  v_proyecto integer;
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
  if private.asignatura_con_proyecto(v_grupo.curso_id,p_asignatura) then
    v_proyecto := (private.resumen_proyecto_interdisciplinar(v_grupo.periodo_id,p_trimestre,
      v_grupo.curso_id,v_grupo.paralelo_id)->'estudiantes'->p_matricula->>'nota')::integer;
    if v_proyecto is not null then
      v_informe := v_informe || jsonb_build_object('proyecto_consolidado',v_proyecto);
    end if;
  end if;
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

create or replace function private.eliminar_lista_estudiantes(p_periodo text, p_version text, p_confirmacion text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_borrar boolean := p_confirmacion is not null or p_version is not null;
  v_fichas text[];
  v_total integer;
  v_protegidas integer;
  v_version text;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede eliminar una lista.' using errcode = '42501';
  end if;

  if v_borrar then
    if p_confirmacion is distinct from 'ELIMINAR' or p_version is null then
      raise exception 'Confirma la eliminación de la lista del período.';
    end if;
    lock table public.estudiantes, public.matriculas in share row exclusive mode;
    perform 1 from public.periodos_lectivos
      where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  else
    perform 1 from public.periodos_lectivos
      where id_periodo = p_periodo and estado in ('planificado', 'activo');
  end if;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  if v_borrar then
    lock table public.asignaciones_docente, public.grade_records, public.final_supplementary,
      public.acompanamiento_evaluaciones, public.animacion_lectura_evaluaciones,
      public.orientacion_vocacional_evaluaciones, public.attendance_records,
      public.attendance_justifications, public.generated_documents in share mode;

    -- Esperar los guardados en curso y proteger las matrículas frente a guardados nuevos.
    perform 1 from public.matriculas m where m.periodo_id = p_periodo
      order by m.id_matricula for update;
  end if;

  with lista as (
    select m.id_matricula, m.estudiante_id, m.curso_id, m.paralelo_id, m.estado
    from public.matriculas m where m.periodo_id = p_periodo
  ), anotaciones as (
    select estudiante_id, asignacion_id from public.grade_records
    union all select estudiante_id, asignacion_id from public.final_supplementary
    union all select estudiante_id, asignacion_id from public.acompanamiento_evaluaciones
    union all select estudiante_id, asignacion_id from public.animacion_lectura_evaluaciones
    union all select estudiante_id, asignacion_id from public.orientacion_vocacional_evaluaciones
    union all select student_id, assignment_id from public.attendance_records
    union all select student_id, assignment_id from public.attendance_justifications
  ), historial as (
    select n.estudiante_id, a.periodo_id
    from anotaciones n left join public.asignaciones_docente a on a.id_asignacion = n.asignacion_id
    where n.estudiante_id in (select estudiante_id from lista)
    union all
    select d.student_id, case
      when d.period_id is not null and a.periodo_id is not null and d.period_id <> a.periodo_id then null
      else coalesce(d.period_id, a.periodo_id)
    end
    from public.generated_documents d
    left join public.asignaciones_docente a on a.id_asignacion = d.assignment_id
    where d.student_id in (select estudiante_id from lista)
    union all
    select l.estudiante_id, p_periodo
    from lista l
    where exists (
      select 1 from public.calificaciones_cualitativas c where c.matricula_id = l.id_matricula
    ) or exists (
      select 1 from public.cuadernos_por_insumos c
      where c.periodo_id = p_periodo and (c.notas ? l.id_matricula or c.mejoras ? l.id_matricula or c.proyecto_individual ? l.id_matricula)
    )
  ), comprobadas as (
    select l.*,
      not exists (
        select 1 from public.matriculas m where m.estudiante_id = l.estudiante_id and m.periodo_id <> p_periodo
      ) and not exists (
        select 1 from historial h where h.estudiante_id = l.estudiante_id
      ) as eliminar_ficha,
      exists (
        select 1 from historial h where h.estudiante_id = l.estudiante_id
          and (h.periodo_id = p_periodo or h.periodo_id is null)
      ) as protegida
    from lista l
  )
  select coalesce(array_agg(estudiante_id) filter (where eliminar_ficha), '{}'::text[]),
    count(*), count(*) filter (where protegida),
    md5(coalesce(string_agg(
      concat_ws('|', id_matricula, estudiante_id, curso_id, paralelo_id, estado, eliminar_ficha, protegida),
      E'\n' order by id_matricula
    ), ''))
  into v_fichas, v_total, v_protegidas, v_version
  from comprobadas;

  if v_borrar then
    if p_version is distinct from v_version then
      raise exception 'La lista cambió después de la revisión. Consulta nuevamente antes de eliminar.';
    end if;
    if v_protegidas > 0 then
      raise exception 'La lista tiene calificaciones, asistencia u otros registros académicos del período.';
    end if;
    if v_total = 0 then
      raise exception 'El período ya está vacío.';
    end if;

    delete from public.matriculas where periodo_id = p_periodo;
    delete from public.estudiantes where id_estudiante = any(v_fichas);
  end if;

  return jsonb_build_object(
    'matriculas', v_total,
    'fichas_eliminables', cardinality(v_fichas),
    'fichas_conservadas', v_total - cardinality(v_fichas),
    'protegidas', v_protegidas,
    'version', v_version,
    'eliminada', v_borrar
  );
end;
$$;
