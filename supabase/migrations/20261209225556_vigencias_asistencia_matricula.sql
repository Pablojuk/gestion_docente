-- Los registros anteriores conservan sus fechas desconocidas. No se completan a partir de created_at.
create table private.vigencias_asistencia_matricula (
  matricula_id text not null references public.matriculas(id_matricula) on delete cascade,
  curso_id text not null references public.cursos(id_curso),
  paralelo_id text not null references public.paralelos(id_paralelo),
  desde date,
  hasta date,
  registrado_por uuid not null,
  registrado_en timestamptz not null default statement_timestamp(),
  cerrado_por uuid,
  cerrado_en timestamptz,
  unique nulls not distinct (matricula_id, desde),
  check (desde is not null or hasta is not null),
  check (hasta is null or desde is null or desde < hasta)
);
alter table private.vigencias_asistencia_matricula enable row level security;
revoke all on private.vigencias_asistencia_matricula from public, anon, authenticated;

create function private.validar_fecha_matricula(p_periodo text, p_fecha date) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if auth.uid() is null or not coalesce(private.is_academic_admin(), false) then
    raise exception 'Solo la administración institucional puede registrar fechas de matrícula.' using errcode = '42501';
  end if;
  if p_fecha is null or not isfinite(p_fecha) or not exists (
    select 1 from public.periodos_lectivos p where p.id_periodo=p_periodo
      and p.estado in ('planificado','activo')
      and (p.fecha_inicio is null or p_fecha>=p.fecha_inicio)
      and (p.fecha_fin is null or p_fecha<=p.fecha_fin)
  ) then
    raise exception 'Indica una fecha efectiva dentro de un período lectivo abierto.' using errcode = '22023';
  end if;
end;
$$;

-- Las altas y cambios de grupo pasan por los contratos fechados. Las lecturas conservan RLS.
revoke insert, update on public.matriculas from anon, authenticated;
revoke execute on function public.registrar_matricula_individual(text,text,text,text,text,text,text,text),
  public.matricular_estudiantes_en_grupo(text,text,text,text[]),
  public.importar_estudiantes_por_periodo(text,jsonb,boolean),
  public.cambiar_estado_matricula_grupo(text,text,text,text,text)
from public, anon, authenticated;

create function private.registrar_matricula_individual(
  p_estudiante text, p_periodo text, p_curso text, p_paralelo text,
  p_codigo text, p_nombres text, p_apellidos text, p_identificacion text, p_fecha_efectiva date
) returns text language plpgsql security definer set search_path = '' as $$
declare v_estudiante text;
begin
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  v_estudiante := public.registrar_matricula_individual(p_estudiante,p_periodo,p_curso,p_paralelo,p_codigo,p_nombres,p_apellidos,p_identificacion);
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
  select m.id_matricula,m.curso_id,m.paralelo_id,p_fecha_efectiva,auth.uid()
  from public.matriculas m where (m.estudiante_id,m.periodo_id)=(v_estudiante,p_periodo);
  return v_estudiante;
end;
$$;

create function public.registrar_matricula_individual(
  p_estudiante text, p_periodo text, p_curso text, p_paralelo text,
  p_codigo text, p_nombres text, p_apellidos text, p_identificacion text, p_fecha_efectiva date
) returns text language sql security invoker set search_path = '' as $$
  select private.registrar_matricula_individual(p_estudiante,p_periodo,p_curso,p_paralelo,p_codigo,p_nombres,
    p_apellidos,p_identificacion,p_fecha_efectiva)
$$;

create function private.matricular_estudiantes_en_grupo(
  p_periodo text, p_curso text, p_paralelo text, p_estudiantes text[], p_fecha_efectiva date
) returns integer language plpgsql security definer set search_path = '' as $$
declare v_previas text[]; v_cantidad integer;
begin
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  lock table public.estudiantes, public.matriculas in share row exclusive mode;
  v_previas := array(select id_matricula from public.matriculas
    where periodo_id=p_periodo and estudiante_id=any(p_estudiantes));
  v_cantidad := public.matricular_estudiantes_en_grupo(p_periodo,p_curso,p_paralelo,p_estudiantes);
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
  select m.id_matricula,m.curso_id,m.paralelo_id,p_fecha_efectiva,auth.uid()
  from public.matriculas m where m.periodo_id=p_periodo and m.estudiante_id=any(p_estudiantes)
    and m.id_matricula<>all(v_previas);
  return v_cantidad;
end;
$$;

create function public.matricular_estudiantes_en_grupo(
  p_periodo text, p_curso text, p_paralelo text, p_estudiantes text[], p_fecha_efectiva date
) returns integer language sql security invoker set search_path = '' as $$
  select private.matricular_estudiantes_en_grupo(p_periodo,p_curso,p_paralelo,p_estudiantes,p_fecha_efectiva)
$$;

create function private.importar_estudiantes_por_periodo(
  p_periodo text, p_filas jsonb, p_confirmar boolean, p_fecha_efectiva date
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_previas text[]; v_resultado jsonb;
begin
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  if p_confirmar is not true then
    return public.importar_estudiantes_por_periodo(p_periodo,p_filas,false);
  end if;
  lock table public.estudiantes, public.matriculas in share row exclusive mode;
  v_previas := array(select id_matricula from public.matriculas where periodo_id=p_periodo);
  v_resultado := public.importar_estudiantes_por_periodo(p_periodo,p_filas,true);
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
  select m.id_matricula,m.curso_id,m.paralelo_id,p_fecha_efectiva,auth.uid()
  from public.matriculas m where m.periodo_id=p_periodo and m.id_matricula<>all(v_previas);
  return v_resultado;
end;
$$;

create function public.importar_estudiantes_por_periodo(
  p_periodo text, p_filas jsonb, p_confirmar boolean, p_fecha_efectiva date
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.importar_estudiantes_por_periodo(p_periodo,p_filas,p_confirmar,p_fecha_efectiva)
$$;

create function private.gestionar_vigencia_matricula(
  p_matricula text, p_periodo text, p_curso text, p_paralelo text, p_accion text,
  p_fecha_efectiva date, p_curso_destino text, p_paralelo_destino text
) returns boolean language plpgsql security definer set search_path = '' as $$
declare
  m public.matriculas%rowtype;
  v_ultima private.vigencias_asistencia_matricula%rowtype;
begin
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  if p_accion is null or p_accion not in ('confirmar','retirar','reactivar','trasladar') then
    raise exception 'Selecciona un cambio de matrícula válido.' using errcode = '22023';
  end if;
  if p_accion<>'trasladar' and (p_curso_destino is not null or p_paralelo_destino is not null) then
    raise exception 'El destino solo corresponde a un traslado.' using errcode = '22023';
  end if;
  if p_accion in ('retirar','trasladar') and p_fecha_efectiva>(statement_timestamp() at time zone 'America/Guayaquil')::date then
    raise exception 'Registra el cambio de grupo o retiro cuando la fecha sea efectiva.' using errcode = '22023';
  end if;

  -- Mismo orden de bloqueo que altas e importación. Las marcas toman FOR SHARE de esta matrícula.
  lock table public.estudiantes, public.matriculas in share row exclusive mode;
  perform 1 from public.periodos_lectivos where id_periodo=p_periodo for share;
  perform private.validar_fecha_matricula(p_periodo,p_fecha_efectiva);
  select * into m from public.matriculas where id_matricula=p_matricula
    and (periodo_id,curso_id,paralelo_id)=(p_periodo,p_curso,p_paralelo) for update;
  if not found then
    raise exception 'La matrícula cambió de grupo. Actualiza la lista.' using errcode = '40001';
  end if;
  select * into v_ultima from private.vigencias_asistencia_matricula where matricula_id=p_matricula
    order by desde desc nulls last limit 1;

  if p_accion='confirmar' and m.estado='activa' and v_ultima.desde=p_fecha_efectiva and v_ultima.hasta is null then
    return false;
  end if;
  if (p_accion='retirar' and m.estado='retirada') or (p_accion='reactivar' and m.estado='activa') then
    return false;
  end if;
  if (p_accion='reactivar' and m.estado<>'retirada')
    or (p_accion<>'reactivar' and m.estado<>'activa')
    or (p_accion='confirmar' and v_ultima.matricula_id is not null)
    or (v_ultima.hasta is not null and p_fecha_efectiva<v_ultima.hasta)
    or (v_ultima.desde is not null and v_ultima.hasta is null and p_fecha_efectiva<=v_ultima.desde) then
    raise exception 'La fecha o el estado no son compatibles con la vigencia registrada.' using errcode = '22023';
  end if;

  if p_accion='trasladar' and (
    (p_curso_destino,p_paralelo_destino) is not distinct from (p_curso,p_paralelo)
    or not exists(select 1 from public.cursos where id_curso=p_curso_destino and activo)
    or not exists(select 1 from public.paralelos where id_paralelo=p_paralelo_destino and activo)
    or not exists(select 1 from public.estudiantes where id_estudiante=m.estudiante_id and activo)
  ) then
    raise exception 'Selecciona un curso y paralelo activos distintos del grupo de origen.' using errcode = '22023';
  end if;
  if p_accion in ('retirar','trasladar') then
    if v_ultima.matricula_id is null then
      -- El final está confirmado, el inicio histórico sigue sin verificar.
      insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,hasta,registrado_por,cerrado_por,cerrado_en)
      values(p_matricula,p_curso,p_paralelo,p_fecha_efectiva,auth.uid(),auth.uid(),statement_timestamp());
    else
      update private.vigencias_asistencia_matricula
      set hasta=p_fecha_efectiva,cerrado_por=auth.uid(),cerrado_en=statement_timestamp()
      where matricula_id=p_matricula and hasta is null;
    end if;
  end if;

  if p_accion in ('retirar','reactivar') then
    perform public.cambiar_estado_matricula_grupo(p_matricula,p_periodo,p_curso,p_paralelo,
      case when p_accion='retirar' then 'retirada' else 'activa' end);
  elsif p_accion='trasladar' then
    update public.matriculas set curso_id=p_curso_destino,paralelo_id=p_paralelo_destino
    where id_matricula=p_matricula;
  end if;
  if p_accion<>'retirar' then
    insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por)
    values(p_matricula,coalesce(p_curso_destino,p_curso),coalesce(p_paralelo_destino,p_paralelo),p_fecha_efectiva,auth.uid());
  end if;
  return true;
end;
$$;

create function public.gestionar_vigencia_matricula(
  p_matricula text, p_periodo text, p_curso text, p_paralelo text, p_accion text,
  p_fecha_efectiva date, p_curso_destino text default null, p_paralelo_destino text default null
) returns boolean language sql security invoker set search_path = '' as $$
  select private.gestionar_vigencia_matricula(p_matricula,p_periodo,p_curso,p_paralelo,p_accion,
    p_fecha_efectiva,p_curso_destino,p_paralelo_destino)
$$;

create function private.aplicabilidad_asistencia(p_matricula text,p_curso text,p_paralelo text,p_fecha date)
returns text language sql stable security invoker set search_path = '' as $$
  select case
    when coalesce(bool_or(v.desde<=p_fecha and (v.hasta is null or p_fecha<v.hasta)),false) then 'vigente'
    when count(*)=0 or coalesce(bool_or(v.desde is null and p_fecha<v.hasta),false) then 'sin_verificar'
    else 'fuera'
  end
  from private.vigencias_asistencia_matricula v
  where (v.matricula_id,v.curso_id,v.paralelo_id)=(p_matricula,p_curso,p_paralelo)
$$;

create function private.listar_nomina_asistencia(p_periodo text,p_curso text,p_paralelo text,p_asignatura text)
returns table(id text,nombre text,editable boolean,vigencias jsonb)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not coalesce(private.is_academic_admin(),false) and (
    p_asignatura is null or not coalesce(private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura),false)
  ) then
    raise exception 'No tienes acceso a esta nómina de asistencia.' using errcode = '42501';
  end if;
  return query
    select m.id_matricula,e.apellidos || ', ' || e.nombres,
      m.estado='activa' and e.activo and (m.curso_id,m.paralelo_id)=(p_curso,p_paralelo),
      coalesce(v.intervalos,'[]'::jsonb)
    from public.matriculas m
    join public.estudiantes e on e.id_estudiante=m.estudiante_id
    left join lateral (
      select jsonb_agg(jsonb_build_object('desde',v0.desde,'hasta',v0.hasta) order by v0.desde nulls first) intervalos
      from private.vigencias_asistencia_matricula v0
      where (v0.matricula_id,v0.curso_id,v0.paralelo_id)=(m.id_matricula,p_curso,p_paralelo)
    ) v on true
    where m.periodo_id=p_periodo and (
      (m.curso_id,m.paralelo_id)=(p_curso,p_paralelo) or v.intervalos is not null or exists (
        select 1 from public.marcas_asistencia z join public.sesiones_asistencia s on s.id=z.sesion_id
        where z.matricula_id=m.id_matricula
          and (s.periodo_id,s.curso_id,s.paralelo_id)=(p_periodo,p_curso,p_paralelo)
          and (p_asignatura is null or s.asignatura_id=p_asignatura)
      )
    )
    order by e.apellidos,e.nombres,m.id_matricula;
end;
$$;

create function public.listar_nomina_asistencia(p_periodo text,p_curso text,p_paralelo text,p_asignatura text)
returns table(id text,nombre text,editable boolean,vigencias jsonb)
language sql stable security invoker set search_path = '' as $$
  select * from private.listar_nomina_asistencia(p_periodo,p_curso,p_paralelo,p_asignatura)
$$;

revoke all on function private.validar_fecha_matricula(text,date),
  private.aplicabilidad_asistencia(text,text,text,date)
from public, anon, authenticated;
revoke all on function private.registrar_matricula_individual(text,text,text,text,text,text,text,text,date),
  public.registrar_matricula_individual(text,text,text,text,text,text,text,text,date),
  private.matricular_estudiantes_en_grupo(text,text,text,text[],date), public.matricular_estudiantes_en_grupo(text,text,text,text[],date),
  private.importar_estudiantes_por_periodo(text,jsonb,boolean,date), public.importar_estudiantes_por_periodo(text,jsonb,boolean,date),
  private.gestionar_vigencia_matricula(text,text,text,text,text,date,text,text),
  public.gestionar_vigencia_matricula(text,text,text,text,text,date,text,text),
  private.listar_nomina_asistencia(text,text,text,text), public.listar_nomina_asistencia(text,text,text,text)
from public, anon, authenticated;
grant execute on function private.registrar_matricula_individual(text,text,text,text,text,text,text,text,date),
  public.registrar_matricula_individual(text,text,text,text,text,text,text,text,date),
  private.matricular_estudiantes_en_grupo(text,text,text,text[],date), public.matricular_estudiantes_en_grupo(text,text,text,text[],date),
  private.importar_estudiantes_por_periodo(text,jsonb,boolean,date), public.importar_estudiantes_por_periodo(text,jsonb,boolean,date),
  private.gestionar_vigencia_matricula(text,text,text,text,text,date,text,text),
  public.gestionar_vigencia_matricula(text,text,text,text,text,date,text,text),
  private.listar_nomina_asistencia(text,text,text,text), public.listar_nomina_asistencia(text,text,text,text)
to authenticated;

create or replace function private.cambiar_asistencia(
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
    if private.aplicabilidad_asistencia(v_marca.key,p_curso,p_paralelo,v_sesion.fecha)<>'vigente' then
      raise exception 'La fecha de clase está fuera de la vigencia confirmada de la matrícula.' using errcode='22023';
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

create or replace function private.gestionar_mes_asistencia(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_accion text, p_mes date, p_fechas date[], p_hora integer
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_desde date;
  v_hasta date;
  v_fin_mes date;
  v_hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  v_sesiones uuid[];
  v_cantidad integer;
begin
  if v_usuario is null or not coalesce(private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,p_asignatura),false) then
    raise exception 'No tienes acceso a esta asistencia.' using errcode = '42501';
  end if;

  select greatest(p.fecha_inicio,t.fecha_inicio), least(p.fecha_fin,t.fecha_fin)
    into v_desde,v_hasta
  from public.periodos_lectivos p
  join public.trimestres t on t.periodo_id = p.id_periodo
  where p.id_periodo = p_periodo and t.id_trimestre = p_trimestre and p.estado in ('planificado','activo')
  for share of p,t;
  if not found then
    raise exception 'El período o trimestre no admite cambios.' using errcode = 'P0001';
  end if;

  if p_mes is null or not isfinite(p_mes) or extract(day from p_mes) <> 1
    or p_accion is null or p_accion not in ('generar','completar') then
    raise exception 'Elige un mes válido.' using errcode = 'P0001';
  end if;
  v_fin_mes := (p_mes + interval '1 month - 1 day')::date;

  if p_accion = 'generar' then
    if p_hora is null or p_hora not between 1 and 7
      or coalesce(cardinality(p_fechas),0) not between 1 and 31
      or exists (
        select 1 from unnest(p_fechas) as d(fecha)
        where d.fecha is null or d.fecha < p_mes or d.fecha > v_fin_mes
          or d.fecha < v_desde or d.fecha > v_hasta or extract(isodow from d.fecha) not between 1 and 5
      ) then
      raise exception 'Selecciona fechas de lunes a viernes dentro del mes y del trimestre.' using errcode = 'P0001';
    end if;

    if not (
      exists (
        select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id and d.activo
        where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id) = (p_periodo,p_curso,p_paralelo,p_asignatura) and a.activo
      ) or exists (
        select 1 from public.listar_plantillas_calificaciones(p_periodo) a
        where (a.curso_id,a.paralelo_id,a.asignatura_id) = (p_curso,p_paralelo,p_asignatura)
      )
    ) then
      raise exception 'El grupo no está habilitado para registrar asistencia.' using errcode = 'P0001';
    end if;

    insert into public.sesiones_asistencia (id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,actualizado_por)
    select gen_random_uuid(),p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,d.fecha,p_hora,v_usuario
    from (select distinct fecha from unnest(p_fechas) as seleccion(fecha)) d
    order by d.fecha
    on conflict (periodo_id,curso_id,paralelo_id,asignatura_id,fecha,hora) do nothing;
    get diagnostics v_cantidad = row_count;
    return v_cantidad;
  end if;

  -- Bloquear primero las sesiones, en el mismo orden que usa la edición individual respecto de la matrícula.
  select array(
    select s.id from public.sesiones_asistencia s
    where (s.periodo_id,s.trimestre_id,s.curso_id,s.paralelo_id,s.asignatura_id) = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura)
      and s.fecha between p_mes and least(v_fin_mes,v_hoy)
    order by s.id
    for update
  ) into v_sesiones;

  -- Una lectura posterior al bloqueo observa cualquier traslado o retiro concurrente ya confirmado.
  perform 1 from public.matriculas m
  join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
  where (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo) and m.estado='activa'
  order by m.id_matricula for share of m,e;

  with nuevas as (
    insert into public.marcas_asistencia (sesion_id,matricula_id,estado)
    select s.id,m.id_matricula,'P'
    from public.sesiones_asistencia s
    join public.matriculas m on (m.periodo_id,m.curso_id,m.paralelo_id)=(s.periodo_id,s.curso_id,s.paralelo_id)
      and m.estado='activa'
    join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    join private.vigencias_asistencia_matricula v on (v.matricula_id,v.curso_id,v.paralelo_id)=(m.id_matricula,s.curso_id,s.paralelo_id)
      and s.fecha>=v.desde and (v.hasta is null or s.fecha<v.hasta)
    where s.id=any(v_sesiones)
    on conflict (sesion_id,matricula_id) do nothing
    returning sesion_id
  )
  update public.sesiones_asistencia s
    set revision = s.revision + 1, actualizado_por = v_usuario, actualizado_en = statement_timestamp()
  where s.id in (select n.sesion_id from nuevas n);
  get diagnostics v_cantidad = row_count;
  return v_cantidad;
end
$$;

create or replace function private.instantanea_certificado(p_matricula text, p_corte text, p_tutor text, p_rector text)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  m record;
  v_tope integer;
begin
  select ma.periodo_id, ma.curso_id, ma.paralelo_id, c.nombre curso_nombre, pa.nombre paralelo_nombre,
    e.apellidos || ', ' || e.nombres estudiante
  into m
  from public.matriculas ma
  join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
  join public.cursos c on c.id_curso=ma.curso_id
  join public.paralelos pa on pa.id_paralelo=ma.paralelo_id
  where ma.id_matricula=p_matricula and ma.estado='activa'
    and ma.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP','CUR-001','CUR-002','CUR-003',
      'CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009','CUR-000','CUR-00A','CUR-00B');
  if not found then
    raise exception 'La matrícula no está disponible para compartir certificados.' using errcode='22023';
  end if;

  if p_corte='anual' and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP') then
    v_tope:=3;
  else
    select numero into v_tope from public.trimestres where id_trimestre=p_corte and periodo_id=m.periodo_id;
  end if;
  if v_tope is null then raise exception 'El corte no corresponde a la matrícula.' using errcode='22023'; end if;

  if (p_tutor is not null and not exists(select 1 from public.docentes where id_docente=p_tutor and activo))
    or (p_rector is not null and not exists(select 1 from public.docentes where id_docente=p_rector and activo)) then
    raise exception 'Una firma seleccionada ya no está disponible.' using errcode='22023';
  end if;

  return (
    with trimestres as (
      select id_trimestre, numero, nombre, fecha_inicio, fecha_fin
      from public.trimestres where periodo_id=m.periodo_id and numero<=v_tope
    ), asignaciones as (
      select a.asignatura_id, a.docente_id, s.nombre,
        jsonb_build_object('nombres', d.nombres, 'apellidos', d.apellidos, 'titulo', d.titulo) docente
      from public.asignaciones_docente a
      join public.docentes d on d.id_docente=a.docente_id and d.activo
      join public.asignaturas s on s.id_asignatura=a.asignatura_id
      where (a.periodo_id,a.curso_id,a.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id) and a.activo
    ), materias as (
      select a.asignatura_id id, a.nombre from asignaciones a
      union
      select a.asignatura_id, a.asignatura_nombre
      from private.listar_plantillas_calificaciones_admin(m.periodo_id) a
      where (a.curso_id,a.paralelo_id)=(m.curso_id,m.paralelo_id)
    ), malla as (
      select * from materias
      union
      select 'ASIG-00C','Evaluación comportamental' where exists(select 1 from materias where id='ASIG-00A')
    ), insumos_desarrollo as (
      select c.asignatura_id,c.trimestre_id,c.insumos,
        case when c.notas ? p_matricula then jsonb_build_object('alumno', c.notas->p_matricula) else '{}'::jsonb end notas
      from public.cuadernos_por_insumos c join materias a on a.id=c.asignatura_id join trimestres t on t.id_trimestre=c.trimestre_id
      where (c.periodo_id,c.curso_id,c.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)
        and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP')
    ), cierres as (
      select a.id, (
        select (f - 'id' - 'nombre' - 'codigo')
        from jsonb_array_elements(private.gestionar_cierre_anual(m.periodo_id,m.curso_id,m.paralelo_id,a.id,
          'consultar',null,'{}'::jsonb,null)->'filas') f
        where f->>'id'=p_matricula
      ) fila
      from materias a
      join public.asignaturas_por_curso ac on ac.curso_id=m.curso_id and ac.asignatura_id=a.id
      where v_tope=3 and private.asignatura_con_proyecto(m.curso_id,a.id)
    ), proyectos as (
      select t.id_trimestre, private.resumen_proyecto_interdisciplinar(m.periodo_id,t.id_trimestre,
        m.curso_id,m.paralelo_id)->'estudiantes'->p_matricula nota
      from trimestres t
      where exists(select 1 from materias a where private.asignatura_con_proyecto(m.curso_id,a.id))
    ), puntajes as (
      select a.id,t.id_trimestre,
        case when m.curso_id in ('CUR-000','CUR-00A','CUR-00B') and a.id ~ '^ASIG-(00[1-9]|01[0-3]|EPC)$'
          then private.puntaje_certificado('ASIG-00B',c.insumos,c.notas->p_matricula,null,null,null)
          else private.puntaje_certificado(a.id,c.insumos,c.notas->p_matricula,c.mejoras->p_matricula,
          p.porcentaje_proyecto,
          case when private.asignatura_con_proyecto(m.curso_id,a.id) then (j.nota->>'nota')::integer end) end as n,
        (select v.valoracion from public.calificaciones_cualitativas v
          join public.cuadernos_cualitativos q on q.id_cuaderno=v.cuaderno_id
          where m.curso_id in ('CUR-000','CUR-00A','CUR-00B')
            and (q.periodo_id,q.curso_id,q.paralelo_id,q.asignatura_id)=(m.periodo_id,m.curso_id,m.paralelo_id,a.id)
            and (v.trimestre_id,v.matricula_id)=(t.id_trimestre,p_matricula)) oficial_directa,
        coalesce(c.notas ? p_matricula and c.notas->p_matricula <> '{}'::jsonb,false) as registrada
      from malla a cross join trimestres t cross join public.periodos_lectivos p
      left join proyectos j on j.id_trimestre=t.id_trimestre
      left join public.cuadernos_por_insumos c on (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id,c.trimestre_id)
        =(m.periodo_id,m.curso_id,m.paralelo_id,case when a.id='ASIG-00C' then 'ASIG-00A' else a.id end,t.id_trimestre)
      where p.id_periodo=m.periodo_id and m.curso_id not in ('CUR-INI1','CUR-INI2','CUR-PREP')
    ), dias as (
      select t.numero,s.fecha,coalesce(max(case z.estado when 'P' then 4 when 'AT' then 3 when 'FI' then 2 when 'FJ' then 1 end),
        case when private.aplicabilidad_asistencia(p_matricula,m.curso_id,m.paralelo_id,s.fecha)='vigente'
          and s.fecha<=(statement_timestamp() at time zone 'America/Guayaquil')::date then 4 end) as marca
      from public.sesiones_asistencia s join trimestres t on t.id_trimestre=s.trimestre_id
      join public.periodos_lectivos p on p.id_periodo=m.periodo_id
      left join public.marcas_asistencia z on z.sesion_id=s.id and z.matricula_id=p_matricula
      where (s.periodo_id,s.curso_id,s.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)
        and private.aplicabilidad_asistencia(p_matricula,m.curso_id,m.paralelo_id,s.fecha)<>'fuera'
        and (t.fecha_inicio is null or t.fecha_fin is null
          or greatest(p.fecha_inicio,t.fecha_inicio)>least(p.fecha_fin,t.fecha_fin)
          or s.fecha between greatest(p.fecha_inicio,t.fecha_inicio) and least(p.fecha_fin,t.fecha_fin))
      group by t.numero,s.fecha
    ), totales as (
      select case when grouping(numero)=1 then 'ANUAL' else 'T'||numero end as corte,
        jsonb_build_object('registro',count(marca),'justificacion',count(*) filter(where marca=1),
          'injustificado',count(*) filter(where marca=2),'total',count(*) filter(where marca>=3)) dato
      from dias group by grouping sets ((numero),()) having count(marca)>0
    )
    select jsonb_build_object(
      'esquema',1,'corte',p_corte,'fecha',to_char(statement_timestamp() at time zone 'America/Guayaquil','YYYY-MM-DD'),
      'alumno',jsonb_build_object('id','alumno','nombre',m.estudiante),
      'grupo',jsonb_build_object('curso_id',m.curso_id,'curso_nombre',m.curso_nombre,
        'paralelo_id',m.paralelo_id,'paralelo_nombre',m.paralelo_nombre),
      'periodo',(select jsonb_build_object('id_periodo',p.id_periodo,'anio_inicio',p.anio_inicio,'anio_fin',p.anio_fin,
        'estado',p.estado,'porcentaje_proyecto',p.porcentaje_proyecto,'fecha_inicio',p.fecha_inicio,'fecha_fin',p.fecha_fin)
        from public.periodos_lectivos p where p.id_periodo=m.periodo_id),
      'institucion',(select jsonb_build_object('nombre',i.nombre,'codigo_amie',i.codigo_amie,'rector',i.rector,'jornada',i.jornada)
        from public.institucion i where singleton=true),
      'trimestres',coalesce((select jsonb_agg(to_jsonb(t) order by t.numero) from trimestres t),'[]'),
      'asignaciones',coalesce((select jsonb_agg(jsonb_build_object('asignatura_id',a.asignatura_id,'nombre',a.nombre,'docente',a.docente) order by a.asignatura_id,a.docente_id) from asignaciones a),'[]'),
      'materias',coalesce((select jsonb_object_agg(id,nombre) from materias),'{}'),
      'insumosDesarrollo',coalesce((select jsonb_agg(to_jsonb(c) order by c.asignatura_id,c.trimestre_id) from insumos_desarrollo c),'[]'),
      'puntajes',coalesce((select jsonb_agg(to_jsonb(x) order by x.id,x.id_trimestre) from puntajes x),'[]'),
      'cierres',coalesce((select jsonb_object_agg(id,fila) from cierres where fila is not null),'{}'),
      'asistencia',coalesce((select jsonb_object_agg(corte,dato) from totales),'{}'),
      'tutor',(select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
        from public.docentes d where d.id_docente=coalesce(p_tutor,(select t.docente_id from public.tutores_curso t
          where (t.periodo_id,t.curso_id,t.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id))) and d.activo),
      'rector',(select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
        from public.docentes d where d.id_docente=p_rector and d.activo)
    )
  );
end;
$$;
