create table public.sesiones_asistencia (
  id uuid primary key,
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  trimestre_id text not null references public.trimestres(id_trimestre),
  curso_id text not null references public.cursos(id_curso),
  paralelo_id text not null references public.paralelos(id_paralelo),
  asignatura_id text not null references public.asignaturas(id_asignatura),
  fecha date not null,
  hora smallint not null check (hora between 1 and 7),
  tema text not null default '' check (char_length(tema) <= 40),
  revision integer not null default 0,
  actualizado_por uuid not null,
  actualizado_en timestamptz not null default statement_timestamp(),
  unique (periodo_id,curso_id,paralelo_id,asignatura_id,fecha,hora)
);
create index sesiones_asistencia_cuaderno_idx
  on public.sesiones_asistencia (periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora);

create table public.marcas_asistencia (
  sesion_id uuid not null references public.sesiones_asistencia(id) on delete cascade,
  matricula_id text not null references public.matriculas(id_matricula),
  estado text not null check (estado in ('P','FI','AT','FJ')),
  observacion text not null default '' check (char_length(observacion) <= 160),
  primary key (sesion_id,matricula_id)
);
create index marcas_asistencia_matricula_idx on public.marcas_asistencia (matricula_id);

alter table public.sesiones_asistencia enable row level security;
alter table public.marcas_asistencia enable row level security;
revoke all on public.sesiones_asistencia,public.marcas_asistencia from public,anon,authenticated;
grant select on public.sesiones_asistencia,public.marcas_asistencia to authenticated;
create policy sesiones_asistencia_lectura on public.sesiones_asistencia for select to authenticated using (
  private.puede_consultar_cuaderno_cualitativo(periodo_id,curso_id,paralelo_id,asignatura_id)
);
create policy marcas_asistencia_lectura on public.marcas_asistencia for select to authenticated using (
  exists (select 1 from public.sesiones_asistencia s where s.id=sesion_id)
);

create function private.cambiar_asistencia(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text,
  p_id uuid,p_accion text,p_revision integer,p_fecha date,p_hora integer,p_tema text,p_marcas jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_sesion public.sesiones_asistencia%rowtype;
  v_desde date;
  v_hasta date;
  v_marca record;
begin
  if v_usuario is null or not coalesce(private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura),false) then
    raise exception 'No tienes acceso a esta asistencia.' using errcode='42501';
  end if;

  select greatest(p.fecha_inicio,t.fecha_inicio),least(p.fecha_fin,t.fecha_fin) into v_desde,v_hasta
  from public.periodos_lectivos p join public.trimestres t on t.periodo_id=p.id_periodo
  where p.id_periodo=p_periodo and t.id_trimestre=p_trimestre and p.estado in ('planificado','activo')
  for share of p,t;
  if not found then
    raise exception 'El período o trimestre no admite cambios.' using errcode='P0001';
  end if;

  if p_accion is null or p_accion not in ('crear','marcar','eliminar') or p_id is null or p_revision is null
    or p_revision<0 or jsonb_typeof(p_marcas) is distinct from 'object' or pg_column_size(p_marcas)>1000000 then
    raise exception 'Registro de asistencia inválido.' using errcode='22023';
  end if;

  if p_accion='crear' then
    if not (
      exists (
        select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id and d.activo
        where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura) and a.activo
      ) or exists (
        select 1 from public.listar_plantillas_calificaciones(p_periodo) a
        where (a.curso_id,a.paralelo_id,a.asignatura_id)=(p_curso,p_paralelo,p_asignatura)
      )
    ) then
      raise exception 'El grupo no está habilitado para registrar asistencia.' using errcode='P0001';
    end if;
    if p_fecha is null or p_hora is null or p_hora not between 1 and 7 or char_length(coalesce(p_tema,''))>40
      or p_fecha<v_desde or p_fecha>v_hasta then
      raise exception 'Revisa la hora y elige una fecha dentro del trimestre seleccionado.' using errcode='P0001';
    end if;
    insert into public.sesiones_asistencia
      (id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,tema,actualizado_por)
    values (p_id,p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,p_fecha,p_hora,coalesce(p_tema,''),v_usuario)
    on conflict do nothing;
    if not found then
      raise exception 'Ya existe una sesión para esta fecha y hora en la materia.' using errcode='P0001';
    end if;
  end if;

  select * into v_sesion from public.sesiones_asistencia s where s.id=p_id
    and (s.periodo_id,s.trimestre_id,s.curso_id,s.paralelo_id,s.asignatura_id)=(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura)
  for update;
  if not found or v_sesion.revision<>p_revision then
    raise exception 'La sesión cambió. Recarga la asistencia.' using errcode='40001';
  end if;

  if p_accion='eliminar' then
    delete from public.sesiones_asistencia where id=p_id;
    return p_revision+1;
  end if;

  for v_marca in select * from jsonb_each(p_marcas) order by key
  loop
    if jsonb_typeof(v_marca.value) is distinct from 'object'
      or coalesce(v_marca.value->>'estado','') not in ('P','FI','AT','FJ')
      or jsonb_typeof(v_marca.value->'observacion') is distinct from 'string'
      or char_length(v_marca.value->>'observacion')>160 then
      raise exception 'Revisa el estado y la observación de asistencia.' using errcode='P0001';
    end if;
    perform 1 from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where m.id_matricula=v_marca.key and m.estado='activa'
      and (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo)
    for share of m,e;
    if not found then
      raise exception 'La matrícula cambió. Recarga la asistencia antes de guardar.' using errcode='P0001';
    end if;
    insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
    values (p_id,v_marca.key,v_marca.value->>'estado',v_marca.value->>'observacion')
    on conflict (sesion_id,matricula_id) do update set estado=excluded.estado,observacion=excluded.observacion;
  end loop;
  update public.sesiones_asistencia set revision=revision+1,actualizado_por=v_usuario,
    actualizado_en=statement_timestamp() where id=p_id;
  return p_revision+1;
end
$$;

create function public.cambiar_asistencia(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text,
  p_id uuid,p_accion text,p_revision integer,p_fecha date,p_hora integer,p_tema text,p_marcas jsonb
) returns integer language sql security invoker set search_path = ''
as $$
  select private.cambiar_asistencia(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,
    p_id,p_accion,p_revision,p_fecha,p_hora,p_tema,p_marcas)
$$;
revoke all on function private.cambiar_asistencia(text,text,text,text,text,uuid,text,integer,date,integer,text,jsonb) from public,anon,authenticated;
revoke all on function public.cambiar_asistencia(text,text,text,text,text,uuid,text,integer,date,integer,text,jsonb) from public,anon,authenticated;
grant execute on function private.cambiar_asistencia(text,text,text,text,text,uuid,text,integer,date,integer,text,jsonb) to authenticated;
grant execute on function public.cambiar_asistencia(text,text,text,text,text,uuid,text,integer,date,integer,text,jsonb) to authenticated;
