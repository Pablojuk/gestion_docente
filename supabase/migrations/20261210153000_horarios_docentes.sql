create table public.horarios_docentes (
  id uuid primary key default gen_random_uuid(),
  jornada_id uuid not null references public.jornadas_horario(id),
  asignacion_id text not null references public.asignaciones_docente(id_asignacion),
  dia integer not null check (dia between 1 and 7),
  ordinal integer not null check (ordinal between 1 and 24),
  desde date not null,
  hasta date not null check (hasta>desde),
  creado_por uuid not null default auth.uid()
);
create index horarios_docentes_jornada on public.horarios_docentes(jornada_id,dia,desde,hasta);
create index horarios_docentes_asignacion on public.horarios_docentes(asignacion_id);
create table public.excepciones_horario (
  jornada_id uuid not null references public.jornadas_horario(id),
  fecha date not null,
  motivo text not null check (length(btrim(motivo)) between 1 and 120),
  plan jsonb,
  primary key(jornada_id,fecha)
);
alter table public.horarios_docentes enable row level security;
alter table public.excepciones_horario enable row level security;
revoke all on public.horarios_docentes,public.excepciones_horario from public,anon,authenticated;
grant select on public.horarios_docentes,public.excepciones_horario to authenticated;
create policy horarios_admin on public.horarios_docentes for select to authenticated using (private.is_academic_admin());
create policy excepciones_admin on public.excepciones_horario for select to authenticated using (private.is_academic_admin());

create function private.intervalo_horario(p_jornada uuid,p_fecha date,p_ordinal int)
returns int4range language sql stable set search_path=''
as $$
  select int4range(b.inicio,b.fin,'[)')
  from public.jornadas_horario j
  left join public.excepciones_horario e on e.jornada_id=j.id and e.fecha=p_fecha
  cross join lateral private.bloques_jornada(
    case when e.plan is not null then e.plan else coalesce(
      j.configuracion->'especiales'->(extract(isodow from p_fecha)::int)::text,j.configuracion->'base')
    end
  ) b
  where j.id=p_jornada and j.configuracion->'dias' @> jsonb_build_array(extract(isodow from p_fecha)::int)
    and (e.fecha is null or e.plan is not null) and b.ordinal=p_ordinal
$$;

create function private.validar_bloque_horario(p_id uuid)
returns void language plpgsql set search_path=''
as $$
declare
  nuevo public.horarios_docentes%rowtype;
  jornada public.jornadas_horario%rowtype;
  asignacion public.asignaciones_docente%rowtype;
begin
  select * into strict nuevo from public.horarios_docentes where id=p_id;
  select * into strict jornada from public.jornadas_horario where id=nuevo.jornada_id;
  select * into strict asignacion from public.asignaciones_docente where id_asignacion=nuevo.asignacion_id;
  if not asignacion.activo or asignacion.periodo_id<>jornada.periodo_id
    or not exists(select 1 from public.docentes where id_docente=asignacion.docente_id and activo)
    or jornada.estado<>'publicada' or nuevo.desde<jornada.desde or nuevo.hasta>jornada.hasta
    or not jornada.configuracion->'dias' @> jsonb_build_array(nuevo.dia)
    or (select count(*) from private.bloques_jornada(coalesce(jornada.configuracion->'especiales'->nuevo.dia::text,jornada.configuracion->'base'))
      where ordinal=nuevo.ordinal)<>1 then
    raise exception 'El bloque requiere una asignación y un período pedagógico vigentes.' using errcode='22023';
  end if;
  if exists(select 1 from public.excepciones_horario e where e.jornada_id=nuevo.jornada_id
    and e.plan is not null and e.fecha>=nuevo.desde and e.fecha<nuevo.hasta
    and extract(isodow from e.fecha)::int=nuevo.dia
    and private.intervalo_horario(jornada.id,e.fecha,nuevo.ordinal) is null) then
    raise exception 'Una excepción deja este bloque sin período pedagógico.' using errcode='22023';
  end if;
  if exists (
    select 1 from public.horarios_docentes h
    join public.jornadas_horario j on j.id=h.jornada_id and j.estado='publicada'
    join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
    cross join lateral generate_series(0, least(h.hasta,coalesce(j.hasta,h.hasta),nuevo.hasta)-
        greatest(h.desde,nuevo.desde)-1) n(dia)
    cross join lateral (select greatest(h.desde,nuevo.desde)+n.dia as fecha) f
    cross join lateral (
      select private.intervalo_horario(j.id,f.fecha,h.ordinal) otro,
             private.intervalo_horario(jornada.id,f.fecha,nuevo.ordinal) este
    ) i
    where h.id<>nuevo.id and h.dia=nuevo.dia and extract(isodow from f.fecha)::int=nuevo.dia
      and (a.docente_id=asignacion.docente_id or (a.curso_id,a.paralelo_id)=(asignacion.curso_id,asignacion.paralelo_id))
      and i.otro && i.este
      and not (a.docente_id<>asignacion.docente_id and a.periodo_id=asignacion.periodo_id
        and a.asignatura_id=asignacion.asignatura_id and h.ordinal=nuevo.ordinal and i.otro=i.este)
  ) then raise exception 'Conflicto de horario para el docente o para el grupo.' using errcode='23P01'; end if;
end;
$$;

create function private.horario_con_asistencia(p_bloque uuid,p_desde date)
returns boolean language sql stable set search_path=''
as $$
  select exists(
    select 1 from public.horarios_docentes h
    join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
    join public.sesiones_asistencia s on (s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id,s.hora)=
      (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id,h.ordinal)
    where h.id=p_bloque and s.fecha>=greatest(p_desde,h.desde) and s.fecha<h.hasta
      and extract(isodow from s.fecha)::int=h.dia
  )
$$;

create function public.guardar_bloques_horario(
  p_jornada uuid,p_asignacion text,p_dia int,p_primero int,p_ultimo int,p_desde date,p_hasta date,p_reemplaza uuid default null
) returns uuid[] language plpgsql security definer set search_path=''
as $$
declare
  j public.jornadas_horario%rowtype;
  fin date;
  i int;
  id_nuevo uuid;
  resultado uuid[] := '{}';
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  select * into j from public.jornadas_horario where id=p_jornada and estado='publicada';
  if not found then raise exception 'Selecciona una jornada publicada.' using errcode='22023'; end if;
  select least(p_hasta,j.hasta,p.fecha_fin+1, p_desde+400) into fin
    from public.periodos_lectivos p where p.id_periodo=j.periodo_id and p.estado in ('planificado','activo');
  if not found or p_desde is null or p_desde<greatest(private.planificacion_hoy(),j.desde)
    or fin<=p_desde or (p_hasta is not null and p_hasta is distinct from fin) or p_dia not between 1 and 7
    or p_primero is null or p_ultimo is null or p_primero<1 or p_ultimo>24 or p_primero>p_ultimo then
    raise exception 'Revisa vigencias, día y períodos del bloque.' using errcode='22023';
  end if;
  if p_reemplaza is not null then
    if private.horario_con_asistencia(p_reemplaza,p_desde) then
      raise exception 'Existe asistencia oficial en las fechas afectadas.' using errcode='23514';
    end if;
    update public.horarios_docentes set hasta=p_desde where id=p_reemplaza and desde<p_desde and hasta>p_desde;
    if not found then
      delete from public.horarios_docentes where id=p_reemplaza and desde>=p_desde and desde>=private.planificacion_hoy();
      if not found then raise exception 'El bloque cambió antes de confirmar.' using errcode='40001'; end if;
    end if;
  end if;
  for i in p_primero..p_ultimo loop
    insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta)
      values(p_jornada,p_asignacion,p_dia,i,p_desde,fin) returning id into id_nuevo;
    perform private.validar_bloque_horario(id_nuevo);
    resultado:=array_append(resultado,id_nuevo);
  end loop;
  return resultado;
end;
$$;

create function public.finalizar_bloque_horario(p_id uuid,p_fecha date)
returns boolean language plpgsql security definer set search_path=''
as $$
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  if p_fecha is null or p_fecha<private.planificacion_hoy() or private.horario_con_asistencia(p_id,p_fecha) then
    raise exception 'La vigencia afectaría el historial o las sesiones oficiales.' using errcode='23514';
  end if;
  update public.horarios_docentes set hasta=p_fecha where id=p_id and desde<p_fecha and hasta>p_fecha;
  if found then return true; end if;
  delete from public.horarios_docentes where id=p_id and desde>=p_fecha;
  return found;
end;
$$;

create function public.configurar_excepcion_horario(p_jornada uuid,p_fecha date,p_motivo text,p_plan jsonb,p_retirar boolean default false)
returns void language plpgsql security definer set search_path=''
as $$
declare
  fila record;
  j public.jornadas_horario%rowtype;
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  select * into j from public.jornadas_horario where id=p_jornada and estado='publicada';
  if not found or p_fecha is null or p_fecha<greatest(j.desde,private.planificacion_hoy()) or p_fecha>=j.hasta
    or not j.configuracion->'dias' @> jsonb_build_array(extract(isodow from p_fecha)::int) then
    raise exception 'La fecha no pertenece a la vigencia de la jornada.' using errcode='22023';
  end if;
  if exists (
    select 1 from public.horarios_docentes h join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
    join public.sesiones_asistencia s on (s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id,s.hora)=
      (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id,h.ordinal)
    where h.jornada_id=p_jornada and p_fecha>=h.desde and p_fecha<h.hasta and s.fecha=p_fecha
      and h.dia=extract(isodow from p_fecha)::int
  ) then raise exception 'La fecha ya tiene asistencia oficial.' using errcode='23514'; end if;
  if p_retirar then
    delete from public.excepciones_horario where jornada_id=p_jornada and fecha=p_fecha;
  else
    if p_plan is not null then perform * from private.bloques_jornada(p_plan); end if;
    insert into public.excepciones_horario(jornada_id,fecha,motivo,plan) values(p_jornada,p_fecha,btrim(p_motivo),p_plan)
    on conflict(jornada_id,fecha) do update set motivo=excluded.motivo,plan=excluded.plan;
  end if;
  if p_retirar or p_plan is not null then
    for fila in select h.id,h.ordinal from public.horarios_docentes h
      where h.jornada_id=p_jornada and p_fecha>=h.desde and p_fecha<h.hasta and h.dia=extract(isodow from p_fecha)::int
    loop
      if private.intervalo_horario(p_jornada,p_fecha,fila.ordinal) is null then
        raise exception 'La excepción deja un bloque docente sin período pedagógico.' using errcode='22023';
      end if;
      perform private.validar_bloque_horario(fila.id);
    end loop;
  end if;
end;
$$;

create function public.prever_activacion_jornada(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  nueva public.jornadas_horario%rowtype;
  resultado jsonb;
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  select * into nueva from public.jornadas_horario where id=p_id and estado='borrador';
  if not found then raise exception 'El borrador no está disponible.' using errcode='22023'; end if;
  select jsonb_build_object('afectados',count(*),'incompatibles',count(*) filter(where
      not nueva.configuracion->'dias' @> jsonb_build_array(h.dia)
      or not exists(select 1 from private.bloques_jornada(
        coalesce(nueva.configuracion->'especiales'->h.dia::text,nueva.configuracion->'base')) b where b.ordinal=h.ordinal)),
      'con_asistencia',count(*) filter(where private.horario_con_asistencia(h.id,nueva.desde)))
  into resultado from public.horarios_docentes h join public.jornadas_horario j on j.id=h.jornada_id
  where j.periodo_id=nueva.periodo_id and j.serie=nueva.serie and j.estado='publicada' and j.desde<nueva.desde
    and (j.hasta is null or j.hasta>nueva.desde) and h.hasta>nueva.desde;
  return resultado;
end;
$$;

create or replace function public.activar_jornada_horario(p_id uuid,p_revision int)
returns uuid language plpgsql security definer set search_path=''
as $$
declare
  nueva public.jornadas_horario%rowtype;
  previa uuid;
  impacto jsonb;
  fila record;
  limites date;
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  impacto:=public.prever_activacion_jornada(p_id);
  if (impacto->>'incompatibles')::int>0 or (impacto->>'con_asistencia')::int>0 then
    raise exception 'Revisa los bloques sin correspondencia o con asistencia oficial antes de activar.' using errcode='23514';
  end if;
  select * into strict nueva from public.jornadas_horario where id=p_id;
  select id into previa from public.jornadas_horario where periodo_id=nueva.periodo_id and serie=nueva.serie
    and estado='publicada' and desde<nueva.desde and (hasta is null or hasta>nueva.desde);
  if previa is not null and nueva.hasta is not null and (
    exists(select 1 from public.horarios_docentes where jornada_id=previa and hasta>nueva.hasta)
    or exists(select 1 from public.excepciones_horario where jornada_id=previa and fecha>=nueva.hasta)
  ) then raise exception 'Amplía la vigencia o resuelve primero los bloques futuros.' using errcode='23514'; end if;
  limites:=nueva.hasta;
  perform private.publicar_jornada_horario(p_id,p_revision);
  if previa is not null then
    insert into public.excepciones_horario(jornada_id,fecha,motivo,plan)
      select p_id,fecha,motivo,plan from public.excepciones_horario
      where jornada_id=previa and fecha>=nueva.desde and (limites is null or fecha<limites);
    for fila in
      insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta)
      select p_id,asignacion_id,dia,ordinal,greatest(desde,nueva.desde),least(hasta,limites)
      from public.horarios_docentes where jornada_id=previa and hasta>nueva.desde
        and greatest(desde,nueva.desde)<least(hasta,limites)
      returning id
    loop
      perform private.validar_bloque_horario(fila.id);
    end loop;
  end if;
  return p_id;
end;
$$;

revoke all on function private.intervalo_horario(uuid,date,int),private.validar_bloque_horario(uuid),private.horario_con_asistencia(uuid,date) from public,anon,authenticated;
revoke all on function public.guardar_bloques_horario(uuid,text,int,int,int,date,date,uuid),
  public.finalizar_bloque_horario(uuid,date),public.configurar_excepcion_horario(uuid,date,text,jsonb,boolean),
  public.prever_activacion_jornada(uuid) from public,anon,authenticated;
grant execute on function public.guardar_bloques_horario(uuid,text,int,int,int,date,date,uuid),
  public.finalizar_bloque_horario(uuid,date),public.configurar_excepcion_horario(uuid,date,text,jsonb,boolean),
  public.prever_activacion_jornada(uuid) to authenticated;

create function private.conservar_contexto_asignacion_horario()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if (old.periodo_id,old.docente_id,old.curso_id,old.paralelo_id,old.asignatura_id) is distinct from
     (new.periodo_id,new.docente_id,new.curso_id,new.paralelo_id,new.asignatura_id)
     and exists(select 1 from public.horarios_docentes where asignacion_id=old.id_asignacion) then
    raise exception 'La asignación tiene horarios. Crea otra para conservar su contexto.' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function private.conservar_contexto_asignacion_horario() from public,anon,authenticated;
create trigger contexto_asignacion_horario before update of periodo_id,docente_id,curso_id,paralelo_id,asignatura_id
  on public.asignaciones_docente for each row execute function private.conservar_contexto_asignacion_horario();

create function public.copiar_semana_horario(p_origen uuid,p_destino uuid,p_desde date,p_hasta date)
returns int language plpgsql security definer set search_path=''
as $$
declare
  periodo text;
  fila record;
  total int := 0;
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  select periodo_id into periodo from public.jornadas_horario where id=p_destino and estado='publicada';
  if p_origen=p_destino or not exists(select 1 from public.jornadas_horario where id=p_origen and periodo_id=periodo and estado='publicada') then
    raise exception 'Selecciona jornadas distintas del mismo período lectivo.' using errcode='22023';
  end if;
  for fila in select distinct asignacion_id,dia,ordinal from public.horarios_docentes
    where jornada_id=p_origen and desde<=p_desde and hasta>p_desde
  loop
    perform public.guardar_bloques_horario(p_destino,fila.asignacion_id,fila.dia,fila.ordinal,fila.ordinal,p_desde,p_hasta);
    total:=total+1;
  end loop;
  return total;
end;
$$;
revoke all on function public.copiar_semana_horario(uuid,uuid,date,date) from public,anon,authenticated;
grant execute on function public.copiar_semana_horario(uuid,uuid,date,date) to authenticated;
