begin;

-- Nuevos enlaces por posesión. Los enlaces históricos de acceso verificado conservan su lector.
create table private.enlaces_notas_publicos_qa (
  huella bytea primary key check (octet_length(huella)=32),
  matricula_id text not null references public.matriculas(id_matricula) on delete cascade,
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  estudiante_id text not null,
  curso_id text not null,
  paralelo_id text not null,
  asignatura_id text not null references public.asignaturas(id_asignatura),
  trimestre_id text references public.trimestres(id_trimestre),
  tipo text not null check (tipo in ('detalle','reporte')),
  documento jsonb,
  creado_por uuid not null,
  creado_en timestamptz not null,
  vence_en timestamptz not null check (vence_en=creado_en+interval '168 hours'),
  revocado_en timestamptz,
  check (tipo<>'detalle' or trimestre_id is not null),
  check (revocado_en is not null or documento is not null)
);
create unique index enlaces_notas_publicos_corte
  on private.enlaces_notas_publicos_qa (matricula_id,asignatura_id,tipo,coalesce(trimestre_id,''))
  where revocado_en is null;
alter table private.enlaces_notas_publicos_qa enable row level security;
revoke all on private.enlaces_notas_publicos_qa from public,anon,authenticated;

create function private.gestionar_enlace_notas_qa(
  p_matricula text,p_asignatura text,p_trimestre text,p_tipo text,p_accion text,p_revisiones jsonb
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  m public.matriculas%rowtype;
  cortes text[];
  numeros int[];
  corte text;
  vista jsonb;
  informes jsonb := '[]';
  revisiones jsonb := '[]';
  actor uuid := auth.uid();
  ahora timestamptz := statement_timestamp();
  vence timestamptz := ahora+interval '168 hours';
  token text;
begin
  if actor is null or p_accion is null or p_accion not in ('estado','crear','revocar')
    or p_tipo is null or p_tipo not in ('detalle','reporte')
    or (p_tipo='detalle' and p_trimestre is null) then
    raise exception 'Operación de enlace no autorizada.' using errcode='42501';
  end if;
  select ma.* into m from public.matriculas ma
    join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
    where ma.id_matricula=p_matricula and ma.estado='activa';
  if not found then
    raise exception 'La matrícula no está disponible para compartir.' using errcode='42501';
  end if;
  select array_agg(t.id_trimestre order by t.numero),array_agg(t.numero::int order by t.numero)
    into cortes,numeros from public.trimestres t where t.periodo_id=m.periodo_id and t.numero in (1,2,3)
      and (p_trimestre is null or t.id_trimestre=p_trimestre);
  if (p_trimestre is null and numeros is distinct from array[1,2,3])
    or (p_trimestre is not null and coalesce(cardinality(cortes),0)<>1) then
    raise exception 'El corte no pertenece al período o faltan trimestres para el consolidado.' using errcode='22023';
  end if;
  -- El RPC de vista conserva la autorización institucional por asignación.
  perform private.gestionar_detalle_notas(p_matricula,cortes[1],p_asignatura,'vista',null);
  if not exists(select from private.periodos_enlace_reporte_qa q where q.periodo_id=m.periodo_id) then
    raise exception 'Los enlaces públicos de notas aún no están habilitados en este período de QA.' using errcode='PT412';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);

  if p_accion='estado' then
    return (select jsonb_build_object('vence_en',l.vence_en) from private.enlaces_notas_publicos_qa l
      where (l.matricula_id,l.asignatura_id,l.tipo)=(p_matricula,p_asignatura,p_tipo)
        and l.trimestre_id is not distinct from p_trimestre and l.revocado_en is null and l.vence_en>ahora);
  end if;

  perform 1 from public.matriculas ma where ma.id_matricula=m.id_matricula and ma.estado='activa'
    and (ma.periodo_id,ma.estudiante_id,ma.curso_id,ma.paralelo_id)=(m.periodo_id,m.estudiante_id,m.curso_id,m.paralelo_id)
    for update;
  if not found then raise exception 'La matrícula cambió. Actualiza el documento.' using errcode='PT409'; end if;

  if p_accion='crear' then
    foreach corte in array cortes loop
      vista := private.gestionar_detalle_notas(p_matricula,corte,p_asignatura,'vista',null);
      revisiones := revisiones || jsonb_build_array(vista->>'version');
      informes := informes || jsonb_build_array(vista->'informe');
    end loop;
    if revisiones is distinct from p_revisiones then
      raise exception 'Las calificaciones cambiaron. Actualiza la vista antes de compartir.' using errcode='PT409';
    end if;
  end if;

  update private.enlaces_notas_publicos_qa l set revocado_en=ahora,documento=null
    where (l.matricula_id,l.asignatura_id,l.tipo)=(p_matricula,p_asignatura,p_tipo)
      and l.trimestre_id is not distinct from p_trimestre and l.revocado_en is null
      and (p_accion='crear' or l.vence_en>ahora);
  if p_accion='revocar' then return to_jsonb(found); end if;

  token := encode(extensions.gen_random_bytes(32),'hex');
  insert into private.enlaces_notas_publicos_qa(huella,matricula_id,periodo_id,estudiante_id,curso_id,paralelo_id,
    asignatura_id,trimestre_id,tipo,documento,creado_por,creado_en,vence_en)
  values (sha256(convert_to(token,'UTF8')),p_matricula,m.periodo_id,m.estudiante_id,m.curso_id,m.paralelo_id,
    p_asignatura,p_trimestre,p_tipo,jsonb_build_object('informes',informes,'anual',p_trimestre is null),actor,ahora,vence);
  return jsonb_build_object('token',token,'vence_en',vence);
end
$$;

create function public.gestionar_enlace_notas_qa(
  p_matricula text,p_asignatura text,p_trimestre text,p_tipo text,p_accion text,p_revisiones jsonb default null
) returns jsonb language sql security invoker set search_path=''
return private.gestionar_enlace_notas_qa(p_matricula,p_asignatura,p_trimestre,p_tipo,p_accion,p_revisiones);

create function private.leer_enlace_notas_qa(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  ahora timestamptz := statement_timestamp();
  huella_token bytea := sha256(convert_to(left(coalesce(p_token,''),64),'UTF8'));
  enlace private.enlaces_notas_publicos_qa%rowtype;
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);
  insert into private.limite_lectura_reporte as l(franja,minuto,intentos)
    values(mod(get_byte(huella_token,0),16),date_trunc('minute',ahora),1)
    on conflict(franja) do update set minuto=excluded.minuto,
      intentos=case when l.minuto<excluded.minuto then 1 else l.intentos+1 end
    where l.minuto<excluded.minuto or (l.minuto=excluded.minuto and l.intentos<60);
  if not found then return jsonb_build_object('estado','limitado'); end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('estado','invalido'); end if;

  select l.* into enlace from private.enlaces_notas_publicos_qa l
    join private.periodos_enlace_reporte_qa q using(periodo_id) where l.huella=huella_token;
  if not found then return jsonb_build_object('estado','invalido'); end if;
  if enlace.vence_en<=ahora then return jsonb_build_object('estado','vencido'); end if;
  if enlace.revocado_en is not null or not exists (
    select from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where m.id_matricula=enlace.matricula_id and m.estado='activa'
      and (m.periodo_id,m.estudiante_id,m.curso_id,m.paralelo_id)
        =(enlace.periodo_id,enlace.estudiante_id,enlace.curso_id,enlace.paralelo_id)
  ) then return jsonb_build_object('estado','revocado'); end if;
  return jsonb_build_object('estado','vigente','tipo',enlace.tipo,'documento',enlace.documento,
    'creado_en',enlace.creado_en,'vence_en',enlace.vence_en);
end
$$;

create function public.leer_enlace_notas_qa(p_token text)
returns jsonb language sql security invoker set search_path=''
return private.leer_enlace_notas_qa(p_token);

revoke all on function private.gestionar_enlace_notas_qa(text,text,text,text,text,jsonb),
  public.gestionar_enlace_notas_qa(text,text,text,text,text,jsonb),
  private.leer_enlace_notas_qa(text),public.leer_enlace_notas_qa(text) from public,anon,authenticated;
grant execute on function private.gestionar_enlace_notas_qa(text,text,text,text,text,jsonb),
  public.gestionar_enlace_notas_qa(text,text,text,text,text,jsonb) to authenticated;
grant execute on function private.leer_enlace_notas_qa(text),public.leer_enlace_notas_qa(text) to anon,authenticated;

do $$
begin
  if exists(select from pg_roles where rolname='android_docente') then
    grant execute on function private.gestionar_enlace_notas_qa(text,text,text,text,text,jsonb),
      public.gestionar_enlace_notas_qa(text,text,text,text,text,jsonb) to android_docente;
  end if;
end
$$;

commit;
