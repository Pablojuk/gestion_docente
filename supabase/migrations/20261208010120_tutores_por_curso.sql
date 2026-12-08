create table public.tutores_curso (
  periodo_id text not null references public.periodos_lectivos (id_periodo),
  curso_id text not null references public.cursos (id_curso),
  paralelo_id text not null references public.paralelos (id_paralelo),
  docente_id text not null references public.docentes (id_docente),
  primary key (periodo_id, curso_id, paralelo_id)
);

alter table public.tutores_curso enable row level security;
revoke all on table public.tutores_curso from public, anon, authenticated;
grant select, insert, update, delete on table public.tutores_curso to authenticated;

create policy tutores_lectura_rectorado on public.tutores_curso
  for select to authenticated
  using ((select private.is_academic_admin()));

create policy tutores_gestion_rectorado on public.tutores_curso
  for all to authenticated
  using (
    (select private.is_academic_admin())
    and exists (
      select 1 from public.periodos_lectivos p
      where p.id_periodo = tutores_curso.periodo_id and p.estado in ('planificado', 'activo')
    )
  )
  with check (
    (select private.is_academic_admin())
    and exists (
      select 1 from public.periodos_lectivos p
      where p.id_periodo = tutores_curso.periodo_id and p.estado in ('planificado', 'activo')
    )
    and exists (select 1 from public.cursos c where c.id_curso = tutores_curso.curso_id and c.activo)
    and exists (select 1 from public.paralelos p where p.id_paralelo = tutores_curso.paralelo_id and p.activo)
    and exists (select 1 from public.docentes d where d.id_docente = tutores_curso.docente_id and d.activo)
  );
