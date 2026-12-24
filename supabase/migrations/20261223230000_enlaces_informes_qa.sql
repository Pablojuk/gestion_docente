begin;

create table private.enlaces_informe_qa (
  huella bytea primary key check (octet_length(huella)=32),
  matricula_id text not null references public.matriculas(id_matricula) on delete cascade,
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  estudiante_id text not null,
  curso_id text not null,
  paralelo_id text not null,
  trimestre_id text references public.trimestres(id_trimestre),
  parcial smallint not null check (parcial in (0,1,2)),
  instantanea jsonb,
  vence_en timestamptz not null,
  revocado_en timestamptz
);
create unique index enlaces_informe_qa_corte on private.enlaces_informe_qa
  (matricula_id,coalesce(trimestre_id,''),parcial) where revocado_en is null;
alter table private.enlaces_informe_qa enable row level security;
revoke all on private.enlaces_informe_qa from public,anon,authenticated;

create function private.gestionar_enlace_informe_qa(
  p_matricula text,p_periodo text,p_trimestre text,p_parcial smallint,p_accion text,
  p_revision text,p_tutor text,p_rector text
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  m public.matriculas%rowtype;
  vista jsonb;
  informe jsonb;
  ahora timestamptz := statement_timestamp();
  vence timestamptz := ahora+interval '168 hours';
  token text;
  rotulo text;
begin
  if auth.uid() is null or p_accion is null or p_accion not in ('estado','crear','revocar')
    or p_parcial is null or p_parcial not in (0,1,2) or (p_trimestre is null and p_parcial<>0) then
    raise exception 'Operación de enlace no autorizada.' using errcode='42501';
  end if;
  if p_accion<>'estado' then
    perform 1 from public.matriculas where id_matricula=p_matricula for update;
  end if;
  select ma.* into m from public.matriculas ma
    join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
    join private.periodos_certificado_publico_qa q on q.periodo_id=ma.periodo_id
    where ma.id_matricula=p_matricula and ma.periodo_id=p_periodo and ma.estado='activa';
  if not found or not coalesce(private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id),false) then
    raise exception 'El informe no está disponible para tu cuenta o para este período de QA.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);

  if p_accion='estado' then
    return (select jsonb_build_object('vence_en',e.vence_en) from private.enlaces_informe_qa e
      where e.matricula_id=p_matricula and e.trimestre_id is not distinct from p_trimestre and e.parcial=p_parcial
        and e.revocado_en is null and e.vence_en>ahora);
  end if;

  rotulo := left(concat_ws(' · ','Informe de aprendizaje',p_matricula,p_periodo,coalesce(p_trimestre,'Anual'),
    case when p_parcial<>0 then 'Parcial '||p_parcial end),500);
  if p_accion='revocar' then
    update private.enlaces_informe_qa e set revocado_en=ahora,instantanea=null
      where e.matricula_id=p_matricula and e.trimestre_id is not distinct from p_trimestre and e.parcial=p_parcial
        and e.vence_en>ahora and e.revocado_en is null;
    if not found then return 'false'::jsonb; end if;
    insert into public.historial_documental(tipo,accion,documento) values('informe','revocar',rotulo);
    return 'true'::jsonb;
  end if;

  vista := private.gestionar_informe_aprendizaje(p_matricula,p_periodo,p_trimestre,p_parcial,'vista',null,null,p_tutor,p_rector);
  informe := vista->'informe';
  if informe->>'definitivo' is distinct from 'true' then
    raise exception 'El informe es provisional. Revisa los registros y el cierre del corte.' using errcode='55000';
  end if;
  if p_revision is distinct from vista->>'revision' then
    raise exception 'El informe cambió. Actualiza la vista antes de compartir.' using errcode='PT409';
  end if;
  if exists (select from private.enlaces_informe_qa e where e.matricula_id=p_matricula
    and e.trimestre_id is not distinct from p_trimestre and e.parcial=p_parcial
    and e.revocado_en is null and e.vence_en>ahora) then
    raise exception 'Ya hay un enlace vigente. Revócalo antes de emitir otro.' using errcode='PT409';
  end if;
  update private.enlaces_informe_qa set revocado_en=coalesce(revocado_en,ahora),instantanea=null
    where matricula_id=p_matricula and vence_en<=ahora and revocado_en is null;

  informe := informe #- '{alumno,identificacion}' #- '{alumno,codigo}';
  token := encode(extensions.gen_random_bytes(32),'hex');
  insert into private.enlaces_informe_qa
    (huella,matricula_id,periodo_id,estudiante_id,curso_id,paralelo_id,trimestre_id,parcial,instantanea,vence_en)
  values (sha256(convert_to(token,'UTF8')),p_matricula,p_periodo,m.estudiante_id,m.curso_id,m.paralelo_id,p_trimestre,p_parcial,informe,vence);
  insert into public.historial_documental(tipo,accion,documento) values('informe','compartir',rotulo);
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);
  return jsonb_build_object('token',token,'vence_en',vence);
end
$$;

create function public.gestionar_enlace_informe_qa(
  p_matricula text,p_periodo text,p_trimestre text,p_parcial smallint,p_accion text,
  p_revision text default null,p_tutor text default null,p_rector text default null
) returns jsonb language sql security invoker set search_path=''
return private.gestionar_enlace_informe_qa(p_matricula,p_periodo,p_trimestre,p_parcial,p_accion,p_revision,p_tutor,p_rector);

create function private.leer_enlace_informe_qa(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  ahora timestamptz := statement_timestamp();
  v_huella bytea := sha256(convert_to(left(coalesce(p_token,''),64),'UTF8'));
  enlace private.enlaces_informe_qa%rowtype;
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);
  insert into private.limite_lectura_certificado as l (franja,minuto,intentos)
    values(mod(get_byte(v_huella,0),16),date_trunc('minute',ahora),1)
    on conflict(franja) do update set minuto=excluded.minuto,
      intentos=case when l.minuto<excluded.minuto then 1 else l.intentos+1 end
    where l.minuto<excluded.minuto or (l.minuto=excluded.minuto and l.intentos<60);
  if not found then return jsonb_build_object('estado','limitado'); end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('estado','invalido'); end if;
  select e.* into enlace from private.enlaces_informe_qa e
    join private.periodos_certificado_publico_qa q using (periodo_id) where e.huella=v_huella;
  if not found then return jsonb_build_object('estado','invalido'); end if;
  if enlace.revocado_en<enlace.vence_en or not exists (
    select from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where m.id_matricula=enlace.matricula_id and m.estado='activa'
      and (m.periodo_id,m.estudiante_id,m.curso_id,m.paralelo_id)
        =(enlace.periodo_id,enlace.estudiante_id,enlace.curso_id,enlace.paralelo_id)
  ) then return jsonb_build_object('estado','revocado'); end if;
  if enlace.vence_en<=ahora then return jsonb_build_object('estado','vencido'); end if;
  return jsonb_build_object('estado','vigente','informe',enlace.instantanea,'vence_en',enlace.vence_en);
end
$$;

create function public.leer_enlace_informe_qa(p_token text)
returns jsonb language sql security invoker set search_path=''
return private.leer_enlace_informe_qa(p_token);

revoke all on function private.gestionar_enlace_informe_qa(text,text,text,smallint,text,text,text,text),
  public.gestionar_enlace_informe_qa(text,text,text,smallint,text,text,text,text),
  private.leer_enlace_informe_qa(text),public.leer_enlace_informe_qa(text) from public,anon,authenticated;
grant execute on function private.gestionar_enlace_informe_qa(text,text,text,smallint,text,text,text,text),
  public.gestionar_enlace_informe_qa(text,text,text,smallint,text,text,text,text) to authenticated;
grant execute on function private.leer_enlace_informe_qa(text),public.leer_enlace_informe_qa(text) to anon,authenticated;

commit;
