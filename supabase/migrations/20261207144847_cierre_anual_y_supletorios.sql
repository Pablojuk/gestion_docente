create table private.cierres_anuales_materia (
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  curso_id text not null references public.cursos(id_curso),
  paralelo_id text not null references public.paralelos(id_paralelo),
  asignatura_id text not null references public.asignaturas(id_asignatura),
  estado text not null check (estado in ('supletorios','cerrado')),
  filas jsonb not null check (jsonb_typeof(filas) = 'array'),
  revision integer not null,
  primary key (periodo_id,curso_id,paralelo_id,asignatura_id)
);

create table private.historial_cierres_anuales (
  id bigint generated always as identity primary key,
  periodo_id text not null,
  curso_id text not null,
  paralelo_id text not null,
  asignatura_id text not null,
  revision integer not null,
  accion text not null,
  motivo text,
  cambios jsonb not null,
  actor uuid not null,
  fecha timestamptz not null default statement_timestamp(),
  foreign key (periodo_id,curso_id,paralelo_id,asignatura_id)
    references private.cierres_anuales_materia(periodo_id,curso_id,paralelo_id,asignatura_id)
);
revoke all on private.cierres_anuales_materia,private.historial_cierres_anuales from public,anon,authenticated;

-- Usa el mismo esquema en centésimas de los cuadernos cuantitativos.
create function private.nota_trimestral_para_cierre(p_insumos jsonb,p_notas jsonb,p_mejoras jsonb,p_proyecto smallint)
returns integer language sql immutable set search_path = ''
as $$
  with insumos as (
    select i->>'tipo' tipo, (p_notas->>(i->>'id'))::integer nota,
      (p_mejoras->>(i->>'id'))::integer mejora
    from jsonb_array_elements(p_insumos) i
  ), aplicadas as (
    select tipo, case
      when mejora is null then nota
      when tipo='aporte' and nota<700 then least(1000,(nota+mejora)/2)
      when tipo in ('proyecto','evaluacion') and nota<700 then least(700,(nota+mejora)/2)
      when tipo in ('proyecto','evaluacion') and nota between 701 and 899 then least(900,(nota+mejora)/2)
      else nota end nota
    from insumos
  ), resumen as (
    select count(*) total,count(nota) calificadas,
      avg(nota) filter(where tipo='aporte') formativa,
      avg(nota) filter(where tipo='proyecto') proyecto,
      avg(nota) filter(where tipo='evaluacion') evaluacion,
      avg(nota) filter(where tipo in ('proyecto','evaluacion')) sumativa,
      count(*) filter(where tipo='aporte') n_f,
      count(*) filter(where tipo='proyecto') n_p,
      count(*) filter(where tipo='evaluacion') n_e,
      sum(nota) filter(where tipo='aporte') s_f,
      sum(nota) filter(where tipo='proyecto') s_p,
      sum(nota) filter(where tipo='evaluacion') s_e
    from aplicadas
  )
  select case when total=calificadas and formativa is not null and proyecto is not null and evaluacion is not null
    -- Dividir una sola vez evita diferencias cerca de los umbrales por truncamientos intermedios.
    then case when p_proyecto is null
      then ((70*s_f*(n_p+n_e)+30*(s_p+s_e)*n_f)/(100*n_f*(n_p+n_e)))::integer
      else ((70*s_f*n_p*n_e+(p_proyecto*s_p*n_e+(30-p_proyecto)*s_e*n_p)*n_f)/(100*n_f*n_p*n_e))::integer
    end end
  from resumen
$$;
revoke all on function private.nota_trimestral_para_cierre(jsonb,jsonb,jsonb,smallint) from public,anon,authenticated;

create function private.gestionar_cierre_anual(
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
    ), trimestres as (
      select t.numero,c.insumos,c.notas,c.mejoras from public.trimestres t
      left join public.cuadernos_por_insumos c on (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
        =(p_periodo,t.id_trimestre,p_curso,p_paralelo,p_asignatura)
      where t.periodo_id=p_periodo and t.numero between 1 and 3
    ), calificaciones as (
      select m.*,t.numero,private.nota_trimestral_para_cierre(t.insumos,t.notas->m.id_matricula,
        t.mejoras->m.id_matricula,v_periodo.porcentaje_proyecto) nota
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

create function public.gestionar_cierre_anual(
  p_periodo text,p_curso text,p_paralelo text,p_asignatura text,p_accion text,
  p_revision integer default null,p_notas jsonb default '{}'::jsonb,p_motivo text default null
) returns jsonb language sql security invoker set search_path = ''
as $$
  select private.gestionar_cierre_anual(p_periodo,p_curso,p_paralelo,p_asignatura,p_accion,p_revision,p_notas,p_motivo)
$$;
revoke all on function private.gestionar_cierre_anual(text,text,text,text,text,integer,jsonb,text) from public,anon,authenticated;
revoke all on function public.gestionar_cierre_anual(text,text,text,text,text,integer,jsonb,text) from public,anon,authenticated;
grant execute on function private.gestionar_cierre_anual(text,text,text,text,text,integer,jsonb,text) to authenticated;
grant execute on function public.gestionar_cierre_anual(text,text,text,text,text,integer,jsonb,text) to authenticated;
