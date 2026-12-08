create table private.certificados_compartidos (
  matricula_id text not null references public.matriculas (id_matricula) on delete cascade,
  corte text not null,
  token_hash bytea not null unique,
  html text not null check (octet_length(html) between 100 and 300000),
  vence_en timestamptz not null,
  creado_por uuid not null,
  primary key (matricula_id, corte)
);

alter table private.certificados_compartidos enable row level security;
revoke all on table private.certificados_compartidos from public, anon, authenticated;
create index certificados_compartidos_vence_en on private.certificados_compartidos (vence_en);

create function public.crear_enlace_certificado(p_matricula text, p_corte text, p_html text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_token text;
  v_vence timestamptz := pg_catalog.now() + interval '7 days';
begin
  if v_usuario is null or private.is_academic_admin() is not true then
    raise exception 'Solo Rectorado puede compartir certificados.' using errcode = '42501';
  end if;

  if p_html is null or pg_catalog.octet_length(p_html) not between 100 and 300000 then
    raise exception 'El documento supera el tamaño admitido o está vacío.' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.matriculas m
    join public.estudiantes e on e.id_estudiante = m.estudiante_id
    where m.id_matricula = p_matricula and m.estado = 'activa' and e.activo
      and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP','CUR-001','CUR-002','CUR-003','CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009')
      and (
        (p_corte = 'anual' and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP'))
        or exists (
          select 1 from public.trimestres t
          where t.id_trimestre = p_corte and t.periodo_id = m.periodo_id
        )
      )
  ) then
    raise exception 'La matrícula o el corte del certificado ya no está disponible.' using errcode = '22023';
  end if;

  v_token := pg_catalog.replace(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', '');
  delete from private.certificados_compartidos where vence_en <= pg_catalog.now();

  insert into private.certificados_compartidos (matricula_id, corte, token_hash, html, vence_en, creado_por)
  values (p_matricula, p_corte, pg_catalog.sha256(pg_catalog.convert_to(v_token, 'UTF8')), p_html, v_vence, v_usuario)
  on conflict (matricula_id, corte) do update
    set token_hash = excluded.token_hash, html = excluded.html, vence_en = excluded.vence_en, creado_por = excluded.creado_por;

  return pg_catalog.jsonb_build_object('token', v_token, 'vence_en', v_vence);
end;
$$;

create function public.revocar_enlace_certificado(p_matricula text, p_corte text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null or private.is_academic_admin() is not true then
    raise exception 'Solo Rectorado puede desactivar enlaces de certificados.' using errcode = '42501';
  end if;

  delete from private.certificados_compartidos
  where matricula_id = p_matricula and corte = p_corte;
  return found;
end;
$$;

create function public.leer_certificado_compartido(p_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select c.html
  from private.certificados_compartidos c
  join public.matriculas m on m.id_matricula = c.matricula_id
  join public.estudiantes e on e.id_estudiante = m.estudiante_id
  where pg_catalog.length(p_token) = 64 and p_token ~ '^[0-9a-f]+$'
    and c.token_hash = pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8'))
    and c.vence_en > pg_catalog.now() and m.estado = 'activa' and e.activo;
$$;

revoke all on function public.crear_enlace_certificado(text, text, text) from public, anon, authenticated;
revoke all on function public.revocar_enlace_certificado(text, text) from public, anon, authenticated;
revoke all on function public.leer_certificado_compartido(text) from public, anon, authenticated;
grant execute on function public.crear_enlace_certificado(text, text, text) to authenticated;
grant execute on function public.revocar_enlace_certificado(text, text) to authenticated;
grant execute on function public.leer_certificado_compartido(text) to anon, authenticated;
