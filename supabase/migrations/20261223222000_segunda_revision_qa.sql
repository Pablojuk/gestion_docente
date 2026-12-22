begin;

create extension if not exists pgcrypto with schema extensions;

create function private.proteger_administracion_sesiones()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  -- Las tareas de mantenimiento sin sesión de usuario siguen sujetas a los grants.
  if (auth.uid() is not null or current_setting('role',true) in ('anon','authenticated'))
    and not coalesce(private.is_academic_admin(),false) then
    raise exception 'Solo Rectorado puede preparar, crear o eliminar sesiones de asistencia.' using errcode='42501';
  end if;
  if tg_op='DELETE' then return old; end if;
  return new;
end
$$;
revoke all on function private.proteger_administracion_sesiones() from public,anon,authenticated;
create trigger proteger_administracion_sesiones before insert or delete on public.sesiones_asistencia
for each row execute function private.proteger_administracion_sesiones();

-- La habilitación se hace expresamente por período sintético y fuera de la migración.
create table private.periodos_enlace_reporte_qa (
  periodo_id text primary key references public.periodos_lectivos(id_periodo)
);
create table private.enlaces_reporte_asignatura (
  token_hash bytea primary key check (octet_length(token_hash)=32),
  matricula_id text not null references public.matriculas(id_matricula),
  asignatura_id text not null references public.asignaturas(id_asignatura),
  trimestre_id text not null references public.trimestres(id_trimestre),
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  parcial smallint not null check (parcial in (1,2)),
  instantanea jsonb not null,
  creado_por uuid not null,
  emitido_en timestamptz not null,
  vence_en timestamptz not null,
  revocado_en timestamptz,
  revocado_por uuid,
  check (vence_en=emitido_en+interval '168 hours')
);
create unique index enlaces_reporte_uno_por_corte on private.enlaces_reporte_asignatura
  (matricula_id,asignatura_id,trimestre_id,parcial) where revocado_en is null;

-- Una fila por franja, sin conservar IP, token ni historial de intentos.
create table private.limite_lectura_reporte (
  franja integer primary key check(franja between 0 and 15),
  minuto timestamptz not null,
  intentos integer not null check(intentos between 1 and 60)
);
alter table private.periodos_enlace_reporte_qa enable row level security;
alter table private.enlaces_reporte_asignatura enable row level security;
alter table private.limite_lectura_reporte enable row level security;
revoke all on private.periodos_enlace_reporte_qa,private.enlaces_reporte_asignatura,private.limite_lectura_reporte
  from public,anon,authenticated;

create function private.gestionar_enlace_reporte(
  p_matricula text,p_asignatura text,p_trimestre text,p_parcial smallint,p_accion text,p_revision text
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_periodo text;
  v_vista jsonb;
  v_informe jsonb;
  v_instantanea jsonb;
  v_ahora timestamptz := statement_timestamp();
  v_vence timestamptz := v_ahora + interval '168 hours';
  v_token text;
  v_actor uuid := auth.uid();
  v_rotulo text;
begin
  if v_actor is null or p_accion is null or p_accion not in ('estado','crear','revocar') then
    raise exception 'Operación de enlace no autorizada.' using errcode='42501';
  end if;
  if p_accion<>'estado' then
    perform 1 from public.matriculas where id_matricula=p_matricula for update;
  end if;
  -- Reutiliza la autorización por distributivo y la revisión del reporte mostrado.
  v_vista := private.gestionar_reporte_asignatura(p_matricula,p_asignatura,p_trimestre,p_parcial,'vista',null,null,null,null);
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);
  select m.periodo_id into v_periodo from public.matriculas m
    join private.periodos_enlace_reporte_qa h using (periodo_id)
    where m.id_matricula=p_matricula;
  if not found then raise exception 'La compartición está habilitada únicamente en períodos sintéticos de QA.' using errcode='42501'; end if;
  if p_accion='estado' then
    return (select jsonb_build_object('vence_en',e.vence_en) from private.enlaces_reporte_asignatura e
      where (e.matricula_id,e.asignatura_id,e.trimestre_id,e.parcial)=(p_matricula,p_asignatura,p_trimestre,p_parcial)
        and e.revocado_en is null and e.vence_en>v_ahora);
  end if;

  v_rotulo := left(concat_ws(' · ','Reporte de notas',p_matricula,v_periodo,p_asignatura,p_trimestre,'Parcial '||p_parcial),500);
  if p_accion='revocar' then
    update private.enlaces_reporte_asignatura e set revocado_en=v_ahora,revocado_por=v_actor
      where (e.matricula_id,e.asignatura_id,e.trimestre_id,e.parcial)=(p_matricula,p_asignatura,p_trimestre,p_parcial)
        and e.revocado_en is null and e.vence_en>v_ahora;
    if not found then return 'false'::jsonb; end if;
    insert into public.historial_documental(tipo,accion,documento) values('informe','revocar',v_rotulo);
    return 'true'::jsonb;
  end if;
  if p_revision is distinct from v_vista->>'revision' then
    raise exception 'El reporte cambió. Actualiza la vista antes de compartir.' using errcode='PT409';
  end if;
  if exists (select from private.enlaces_reporte_asignatura e
    where (e.matricula_id,e.asignatura_id,e.trimestre_id,e.parcial)=(p_matricula,p_asignatura,p_trimestre,p_parcial)
      and e.revocado_en is null and e.vence_en>v_ahora) then
    raise exception 'Ya hay un enlace vigente. Revócalo antes de emitir otro.' using errcode='PT409';
  end if;
  -- Libera la restricción del corte sin cambiar el estado público de los enlaces vencidos.
  update private.enlaces_reporte_asignatura e set revocado_en=v_ahora,revocado_por=v_actor
    where (e.matricula_id,e.asignatura_id,e.trimestre_id,e.parcial)=(p_matricula,p_asignatura,p_trimestre,p_parcial)
      and e.revocado_en is null and e.vence_en<=v_ahora;

  v_informe := v_vista->'informe';
  select jsonb_object_agg(k,v) into v_instantanea from jsonb_each(v_informe) j(k,v)
  where k in ('clase','alumno','curso','paralelo','asignatura','docentes','institucion','anio_inicio','anio_fin',
    'trimestre','parcial','elemental','cualitativa','notas','mejoras','textos');
  v_instantanea := v_instantanea || jsonb_build_object('emitido_en',v_ahora,'editable',false,'insumos',(
    select coalesce(jsonb_agg(jsonb_build_object('id',j.i->'id','tipo',j.i->'tipo','titulo',j.i->'titulo',
      'parcial',j.i->'parcial') order by j.orden),'[]') from jsonb_array_elements(v_informe->'insumos') with ordinality j(i,orden)
  ));
  -- La credencial se devuelve en la emisión y solo se persiste su huella.
  v_token := encode(extensions.gen_random_bytes(32),'hex');
  insert into private.enlaces_reporte_asignatura
    (token_hash,matricula_id,asignatura_id,trimestre_id,periodo_id,parcial,instantanea,creado_por,emitido_en,vence_en)
  values (sha256(convert_to(v_token,'UTF8')),p_matricula,p_asignatura,p_trimestre,v_periodo,p_parcial,v_instantanea,v_actor,v_ahora,v_vence);
  insert into public.historial_documental(tipo,accion,documento) values('informe','compartir',v_rotulo);
  return jsonb_build_object('token',v_token,'vence_en',v_vence);
end
$$;

create function public.gestionar_enlace_reporte(
  p_matricula text,p_asignatura text,p_trimestre text,p_parcial smallint,p_accion text,p_revision text default null
) returns jsonb language sql security invoker set search_path=''
return private.gestionar_enlace_reporte(p_matricula,p_asignatura,p_trimestre,p_parcial,p_accion,p_revision);

create function private.leer_enlace_reporte(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_ahora timestamptz := statement_timestamp();
  v_minuto timestamptz := date_trunc('minute',v_ahora);
  v_hash bytea := sha256(convert_to(left(coalesce(p_token,''),64),'UTF8'));
  v_franja int := mod(get_byte(v_hash,0),16);
  v_enlace private.enlaces_reporte_asignatura%rowtype;
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);
  insert into private.limite_lectura_reporte as l(franja,minuto,intentos)
  values(v_franja,v_minuto,1)
  on conflict(franja) do update set minuto=excluded.minuto,
    intentos=case when l.minuto<excluded.minuto then 1 else l.intentos+1 end
  where l.minuto<excluded.minuto or (l.minuto=excluded.minuto and l.intentos<60);
  if not found then return jsonb_build_object('estado','limitado'); end if;
  if p_token is null or length(p_token)<>64 or p_token !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('estado','invalido');
  end if;
  select e.* into v_enlace from private.enlaces_reporte_asignatura e
  join private.periodos_enlace_reporte_qa h using (periodo_id) where e.token_hash=v_hash;
  if not found then return jsonb_build_object('estado','invalido'); end if;
  if v_enlace.revocado_en is not null and v_enlace.revocado_en<v_enlace.vence_en then
    return jsonb_build_object('estado','revocado');
  end if;
  if v_enlace.vence_en<=v_ahora then return jsonb_build_object('estado','vencido'); end if;
  return jsonb_build_object('estado','vigente','informe',v_enlace.instantanea,'vence_en',v_enlace.vence_en);
end
$$;

create function public.leer_enlace_reporte(p_token text)
returns jsonb language sql security invoker set search_path=''
return private.leer_enlace_reporte(p_token);

revoke all on function public.gestionar_enlace_reporte(text,text,text,smallint,text,text),
  private.gestionar_enlace_reporte(text,text,text,smallint,text,text),
  public.leer_enlace_reporte(text),private.leer_enlace_reporte(text) from public,anon,authenticated;
grant execute on function public.gestionar_enlace_reporte(text,text,text,smallint,text,text),
  private.gestionar_enlace_reporte(text,text,text,smallint,text,text) to authenticated;
grant execute on function public.leer_enlace_reporte(text),private.leer_enlace_reporte(text) to anon,authenticated;
commit;
