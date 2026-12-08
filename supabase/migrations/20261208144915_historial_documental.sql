create table public.historial_documental (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  creado_en timestamptz not null default now(),
  tipo text not null check (tipo in ('boletin', 'certificado')),
  accion text not null check (accion in ('pdf', 'excel') and (accion <> 'excel' or tipo = 'boletin')),
  documento text not null check (char_length(btrim(documento)) between 1 and 500)
);

alter table public.historial_documental enable row level security;
revoke all on table public.historial_documental from public, anon, authenticated;
grant select on table public.historial_documental to authenticated;
grant insert (tipo, accion, documento) on table public.historial_documental to authenticated;

create index historial_documental_por_fecha on public.historial_documental (creado_en desc, id desc);
create index historial_documental_por_usuario on public.historial_documental (usuario_id, creado_en desc, id desc);

create policy historial_lectura on public.historial_documental
for select to authenticated using (
  (select private.is_academic_admin())
  or (usuario_id = (select auth.uid()) and (select private.has_role('docente'::public.app_role)))
);

create policy historial_registro on public.historial_documental
for insert to authenticated with check (
  usuario_id = (select auth.uid()) and (
    (select private.is_academic_admin())
    or (tipo = 'boletin' and (select private.has_role('docente'::public.app_role)))
  )
);
