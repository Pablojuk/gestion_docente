-- Las jornadas viven en la única institución del proyecto. Las fechas son locales y el fin es exclusivo.
create table public.jornadas_horario (
  id uuid primary key default gen_random_uuid(),
  serie uuid not null default gen_random_uuid(),
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  nombre text not null check (length(btrim(nombre)) between 1 and 80),
  desde date not null,
  hasta date check (hasta > desde),
  configuracion jsonb not null,
  estado text not null default 'borrador' check (estado in ('borrador','publicada')),
  revision integer not null default 1,
  creado_por uuid not null default auth.uid(),
  creado_en timestamptz not null default now()
);
create index jornadas_horario_vigencia on public.jornadas_horario(periodo_id,serie,desde);
alter table public.jornadas_horario enable row level security;
revoke all on public.jornadas_horario from public,anon,authenticated;
grant select on public.jornadas_horario to authenticated;
create policy jornadas_admin on public.jornadas_horario for select to authenticated using (private.is_academic_admin());

create function private.horario_entero(p_num jsonb,p_min integer,p_max integer)
returns integer language plpgsql immutable set search_path=''
as $$
begin
  if jsonb_typeof(p_num) is distinct from 'number' or p_num::text !~ '^[0-9]{1,4}$'
    or (p_num::text)::int not between p_min and p_max then
    raise exception 'Revisa los minutos y la cantidad de períodos.' using errcode='22023';
  end if;
  return (p_num::text)::int;
end;
$$;

create function private.bloques_jornada(p_plan jsonb)
returns table(tipo text,ordinal integer,nombre text,inicio integer,fin integer)
language plpgsql immutable set search_path=''
as $$
declare
  n int;
  minutos int;
  cursor_min int;
  i int;
  bloque jsonb;
  k text;
  dur int;
begin
  if jsonb_typeof(p_plan) is distinct from 'object'
    or jsonb_typeof(p_plan->'duraciones') is distinct from 'object'
    or jsonb_typeof(p_plan->'pausas') is distinct from 'array'
    or jsonb_array_length(p_plan->'pausas')>24 then
    raise exception 'Configuración de jornada incompleta.' using errcode='22023';
  end if;
  n:=private.horario_entero(p_plan->'cantidad',1,24);
  minutos:=private.horario_entero(p_plan->'minutos',1,720);
  cursor_min:=private.horario_entero(p_plan->'inicio',0,1439);
  for k in select jsonb_object_keys(p_plan->'duraciones') loop
    if k !~ '^[1-9][0-9]?$' or k::int>n then raise exception 'Período excepcional inexistente.' using errcode='22023'; end if;
    perform private.horario_entero(p_plan->'duraciones'->k,1,720);
  end loop;
  for bloque in select value from jsonb_array_elements(p_plan->'pausas') loop
    perform private.horario_entero(bloque->'despues',0,n);
    perform private.horario_entero(bloque->'minutos',1,720);
    if coalesce(bloque->>'tipo','') not in ('recreo','libre','institucional')
      or char_length(coalesce(bloque->>'nombre',''))>80 then
      raise exception 'Bloque no lectivo inválido.' using errcode='22023';
    end if;
  end loop;
  for i in 0..n loop
    if i>0 then
      dur:=coalesce((p_plan->'duraciones'->>i::text)::int,minutos);
      tipo:='clase'; ordinal:=i; nombre:='Período '||i;
      inicio:=cursor_min; cursor_min:=cursor_min+dur; fin:=cursor_min;
      return next;
    end if;
    for bloque in select value from jsonb_array_elements(p_plan->'pausas') where value->>'despues'=i::text loop
      tipo:=bloque->>'tipo'; ordinal:=null; nombre:=coalesce(nullif(btrim(bloque->>'nombre'),''),tipo);
      inicio:=cursor_min; cursor_min:=cursor_min+(bloque->>'minutos')::int; fin:=cursor_min;
      return next;
    end loop;
  end loop;
  if cursor_min>1440 then raise exception 'La jornada rebasa la medianoche.' using errcode='22023'; end if;
end;
$$;

create function private.validar_jornada(p_config jsonb)
returns void language plpgsql immutable set search_path=''
as $$
declare
  dia jsonb;
  clave text;
begin
  if pg_column_size(p_config)>65536 or jsonb_typeof(p_config->'dias') is distinct from 'array'
    or jsonb_typeof(p_config->'especiales') is distinct from 'object'
    or jsonb_array_length(p_config->'dias') not between 1 and 7 then
    raise exception 'Selecciona los días de la jornada.' using errcode='22023';
  end if;
  perform * from private.bloques_jornada(p_config->'base');
  for dia in select value from jsonb_array_elements(p_config->'dias') loop
    perform private.horario_entero(dia,1,7);
    if (select count(*) from jsonb_array_elements(p_config->'dias') where value=dia)>1 then
      raise exception 'Día duplicado.' using errcode='22023';
    end if;
  end loop;
  for clave in select jsonb_object_keys(p_config->'especiales') loop
    if not (p_config->'dias' @> jsonb_build_array(private.horario_entero(to_jsonb(clave::int),1,7))) then
      raise exception 'La jornada especial debe pertenecer a un día laborable.' using errcode='22023';
    end if;
    perform * from private.bloques_jornada(p_config->'especiales'->clave);
  end loop;
end;
$$;

create function private.planificacion_hoy()
returns date language sql stable set search_path='' as $$
  select (now() at time zone 'America/Guayaquil')::date;
$$;

create function public.guardar_jornada_horario(
  p_id uuid,p_revision integer,p_periodo text,p_serie uuid,p_nombre text,p_desde date,p_hasta date,p_configuracion jsonb
) returns public.jornadas_horario language plpgsql security definer set search_path=''
as $$
declare
  resultado public.jornadas_horario;
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  perform private.validar_jornada(p_configuracion);
  if p_desde is null or p_hasta<=p_desde or not exists(
    select 1 from public.periodos_lectivos p where p.id_periodo=p_periodo and p.estado in ('planificado','activo')
      and (p.fecha_inicio is null or p_desde>=p.fecha_inicio)
      and (p.fecha_fin is null or (p_desde<=p.fecha_fin and (p_hasta is null or p_hasta<=p.fecha_fin+1)))
  ) then raise exception 'Vigencia fuera del período lectivo.' using errcode='22023'; end if;
  if p_id is null then
    insert into public.jornadas_horario(periodo_id,serie,nombre,desde,hasta,configuracion)
      values(p_periodo,coalesce(p_serie,gen_random_uuid()),btrim(p_nombre),p_desde,p_hasta,p_configuracion) returning * into resultado;
  else
    update public.jornadas_horario set nombre=btrim(p_nombre),desde=p_desde,hasta=p_hasta,
      configuracion=p_configuracion,revision=revision+1
    where id=p_id and periodo_id=p_periodo and estado='borrador' and revision=p_revision returning * into resultado;
    if not found then raise exception 'El borrador cambió. Recarga antes de guardar.' using errcode='40001'; end if;
  end if;
  return resultado;
end;
$$;

create function private.publicar_jornada_horario(p_id uuid,p_revision integer)
returns uuid language plpgsql set search_path=''
as $$
declare
  nueva public.jornadas_horario;
begin
  select * into nueva from public.jornadas_horario where id=p_id and estado='borrador' and revision=p_revision for update;
  if not found then raise exception 'El borrador cambió o ya está publicado.' using errcode='40001'; end if;
  if nueva.desde<private.planificacion_hoy() then raise exception 'No se permite publicar con efecto retroactivo.' using errcode='22023'; end if;
  if not exists(select 1 from public.periodos_lectivos where id_periodo=nueva.periodo_id and estado in ('planificado','activo')) then
    raise exception 'El período está cerrado.' using errcode='22023';
  end if;
  if exists(select 1 from public.jornadas_horario j where j.periodo_id=nueva.periodo_id and j.serie=nueva.serie
    and j.estado='publicada' and j.desde>=nueva.desde
    and daterange(j.desde,j.hasta,'[)') && daterange(nueva.desde,nueva.hasta,'[)')) then
    raise exception 'Se superpone con otra versión de la jornada.' using errcode='23P01';
  end if;
  update public.jornadas_horario j set hasta=nueva.desde,revision=revision+1
    where j.periodo_id=nueva.periodo_id and j.serie=nueva.serie and j.estado='publicada' and j.desde<nueva.desde
      and (j.hasta is null or j.hasta>nueva.desde);
  update public.jornadas_horario set estado='publicada',revision=revision+1 where id=p_id;
  return p_id;
end;
$$;

create function public.activar_jornada_horario(p_id uuid,p_revision integer)
returns uuid language plpgsql security definer set search_path=''
as $$
begin
  if not private.is_academic_admin() then raise exception 'Se requiere administración.' using errcode='42501'; end if;
  perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  return private.publicar_jornada_horario(p_id,p_revision);
end;
$$;
revoke all on function private.horario_entero(jsonb,int,int),private.bloques_jornada(jsonb),private.validar_jornada(jsonb),
  private.planificacion_hoy(),private.publicar_jornada_horario(uuid,int) from public,anon,authenticated;
revoke all on function public.guardar_jornada_horario(uuid,int,text,uuid,text,date,date,jsonb),public.activar_jornada_horario(uuid,int) from public,anon,authenticated;
grant execute on function public.guardar_jornada_horario(uuid,int,text,uuid,text,date,date,jsonb),public.activar_jornada_horario(uuid,int) to authenticated;
