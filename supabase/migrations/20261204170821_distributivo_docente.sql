-- Catálogo inicial de Pablojuk/UEEH (a1422a0), completado con el padrón y el distributivo por subnivel.
insert into public.cursos (id_curso, nombre, nivel) values
  ('CUR-INI1', 'Inicial 1', 'Inicial'),
  ('CUR-INI2', 'Inicial 2', 'Inicial'),
  ('CUR-PREP', '1ro de EGB', 'EGB'),
  ('CUR-000', '2do de EGB', 'EGB'),
  ('CUR-00A', '3ro de EGB', 'EGB'),
  ('CUR-00B', '4to de EGB', 'EGB'),
  ('CUR-001', '5to EGB', 'EGB'),
  ('CUR-002', '6to EGB', 'EGB'),
  ('CUR-003', '7mo EGB', 'EGB'),
  ('CUR-004', '8vo EGB', 'EGB'),
  ('CUR-005', '9no EGB', 'EGB'),
  ('CUR-006', '10mo EGB', 'EGB'),
  ('CUR-007', '1ro BGU', 'BGU'),
  ('CUR-008', '2do BGU', 'BGU'),
  ('CUR-009', '3ro BGU', 'BGU')
on conflict do nothing;

insert into public.paralelos (id_paralelo, nombre) values
  ('PAR-001', 'A'),
  ('PAR-002', 'B'),
  ('PAR-003', 'C'),
  ('PAR-004', 'D'),
  ('PAR-005', 'E'),
  ('PAR-006', 'F'),
  ('PAR-007', 'G'),
  ('PAR-008', 'H')
on conflict do nothing;

insert into public.asignaturas (id_asignatura, nombre, codigo) values
  ('ASIG-000', 'Orientación vocacional y profesional', 'OVP'),
  ('ASIG-00A', 'Acompañamiento integral en el aula', 'AIA'),
  ('ASIG-00C', 'Comportamiento', 'COM'),
  ('ASIG-00B', 'Animación a la Lectura', 'AL'),
  ('ASIG-001', 'Matemática', 'MAT'),
  ('ASIG-002', 'Lengua y Literatura', 'LYL'),
  ('ASIG-003', 'Ciencias Naturales', 'CN'),
  ('ASIG-004', 'Estudios Sociales', 'ES'),
  ('ASIG-005', 'Inglés', 'ING'),
  ('ASIG-006', 'Educación Cultural y Artística', 'ECA'),
  ('ASIG-007', 'Educación Física', 'EF'),
  ('ASIG-008', 'Emprendimiento y Gestión', 'EYG'),
  ('ASIG-009', 'Filosofía', 'FIL'),
  ('ASIG-010', 'Historia', 'HIS'),
  ('ASIG-011', 'Biología', 'BIO'),
  ('ASIG-012', 'Física', 'FIS'),
  ('ASIG-013', 'Química', 'QUI'),
  ('ASIG-CIA', 'Currículo Integrado por ámbitos de aprendizaje', 'CIA'),
  ('ASIG-EPC', 'Educación para la Ciudadanía', 'EPC'),
  ('ASIG-MATS', 'Matemática Superior', 'MATS'),
  ('ASIG-PSI', 'Psicología', 'PSI'),
  ('ASIG-RC', 'Redacción Creativa', 'RC'),
  ('ASIG-QUIS', 'Química Superior', 'QUIS'),
  ('ASIG-CYT', 'Ciencia y Tecnología', 'CYT')
on conflict do nothing;

create table public.asignaturas_por_curso (
  curso_id text not null references public.cursos(id_curso),
  asignatura_id text not null references public.asignaturas(id_asignatura),
  permite_alta_docente boolean not null default false,
  primary key (curso_id, asignatura_id)
);

-- Las materias BGU que no figuran en los tres bloques requieren revisión de rectorado.
-- «Cívica y Acompañamiento integral en el aula» reutiliza el código AIA existente.
with niveles (curso, subnivel) as (
  values
  ('Inicial 1', 'Educación_Inicial'),
  ('Inicial 2', 'Educación_Inicial'),
  ('1ro de EGB', 'EGB_Preparatoria'),
  ('2do de EGB', 'EGB_Elemental'),
  ('3ro de EGB', 'EGB_Elemental'),
  ('4to de EGB', 'EGB_Elemental'),
  ('5to EGB', 'EGB_Media'),
  ('6to EGB', 'EGB_Media'),
  ('7mo EGB', 'EGB_Media'),
  ('8vo EGB', 'EGB_Superior'),
  ('9no EGB', 'EGB_Superior'),
  ('10mo EGB', 'EGB_Superior'),
  ('1ro BGU', 'BGU'),
  ('2do BGU', 'BGU'),
  ('3ro BGU', 'BGU')
), malla (subnivel, codigo_asignatura, alta_directa) as (
  values
  ('Educación_Inicial', 'CIA', true),
  ('EGB_Preparatoria', 'CIA', true),
  ('EGB_Preparatoria', 'ECA', true),
  ('EGB_Preparatoria', 'EF', true),
  ('EGB_Elemental', 'AIA', true),
  ('EGB_Elemental', 'AL', true),
  ('EGB_Elemental', 'CN', true),
  ('EGB_Elemental', 'ECA', true),
  ('EGB_Elemental', 'EF', true),
  ('EGB_Elemental', 'ES', true),
  ('EGB_Elemental', 'ING', true),
  ('EGB_Elemental', 'LYL', true),
  ('EGB_Elemental', 'MAT', true),
  ('EGB_Media', 'AIA', true),
  ('EGB_Media', 'AL', true),
  ('EGB_Media', 'CN', true),
  ('EGB_Media', 'ECA', true),
  ('EGB_Media', 'EF', true),
  ('EGB_Media', 'ES', true),
  ('EGB_Media', 'ING', true),
  ('EGB_Media', 'LYL', true),
  ('EGB_Media', 'MAT', true),
  ('EGB_Superior', 'AIA', true),
  ('EGB_Superior', 'AL', true),
  ('EGB_Superior', 'CN', true),
  ('EGB_Superior', 'ECA', true),
  ('EGB_Superior', 'EF', true),
  ('EGB_Superior', 'ES', true),
  ('EGB_Superior', 'ING', true),
  ('EGB_Superior', 'LYL', true),
  ('EGB_Superior', 'MAT', true),
  ('EGB_Superior', 'OVP', true),
  ('BGU', 'AIA', true),
  ('BGU', 'BIO', true),
  ('BGU', 'CYT', false),
  ('BGU', 'ECA', false),
  ('BGU', 'EF', true),
  ('BGU', 'EPC', false),
  ('BGU', 'EYG', true),
  ('BGU', 'FIL', false),
  ('BGU', 'FIS', true),
  ('BGU', 'HIS', true),
  ('BGU', 'ING', true),
  ('BGU', 'LYL', true),
  ('BGU', 'MAT', true),
  ('BGU', 'MATS', false),
  ('BGU', 'PSI', false),
  ('BGU', 'QUI', true),
  ('BGU', 'QUIS', false),
  ('BGU', 'RC', false)
)
insert into public.asignaturas_por_curso (curso_id, asignatura_id, permite_alta_docente)
select c.id_curso, a.id_asignatura, m.alta_directa
from niveles n
join public.cursos c on c.nombre = n.curso
join malla m on m.subnivel = n.subnivel
join public.asignaturas a on a.codigo = m.codigo_asignatura;

alter table public.asignaturas_por_curso enable row level security;
revoke all on public.asignaturas_por_curso from public, anon, authenticated;
grant select on public.asignaturas_por_curso to authenticated;
create policy asignaturas_por_curso_lectura on public.asignaturas_por_curso
  for select to authenticated
  using ((select private.is_academic_admin()) or (select private.has_role('docente'::public.app_role)));

create table public.solicitudes_distributivo (
  id_solicitud uuid primary key default gen_random_uuid(),
  docente_id text not null references public.docentes(id_docente),
  asignatura_id text not null references public.asignaturas(id_asignatura),
  curso_id text not null references public.cursos(id_curso),
  paralelo_id text not null references public.paralelos(id_paralelo),
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  motivo text not null check (char_length(btrim(motivo)) between 1 and 500),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'aprobada', 'rechazada')),
  solicitada_por uuid not null,
  solicitada_en timestamptz not null default now(),
  resuelta_por uuid,
  resuelta_en timestamptz,
  aplicacion_automatica boolean not null default false
);

create unique index solicitudes_distributivo_pendientes
  on public.solicitudes_distributivo (docente_id, asignatura_id, curso_id, paralelo_id, periodo_id)
  where estado = 'pendiente';
create index solicitudes_distributivo_periodo
  on public.solicitudes_distributivo (periodo_id, solicitada_en desc, id_solicitud);

alter table public.solicitudes_distributivo enable row level security;
revoke all on public.solicitudes_distributivo from public, anon, authenticated;
grant select on public.solicitudes_distributivo to authenticated;
create policy solicitudes_distributivo_lectura on public.solicitudes_distributivo
  for select to authenticated
  using (
    (select private.is_academic_admin()) or (
      (select private.has_role('docente'::public.app_role)) and exists (
        select 1 from public.docentes d
        where d.id_docente = solicitudes_distributivo.docente_id
          and d.user_id = (select auth.uid()) and d.activo
      )
    )
  );

create function private.solicitar_asignacion_docente(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_motivo text
) returns text
language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_docente text;
  v_automatica boolean;
begin
  if v_user is null or not private.has_role('docente'::public.app_role) then
    raise exception 'Solo un docente con acceso institucional puede solicitar asignaciones.';
  end if;

  select id_docente into v_docente from public.docentes where user_id = v_user and activo for share;
  if not found then
    raise exception 'Tu cuenta debe estar vinculada a una ficha docente activa.';
  end if;
  if coalesce(char_length(btrim(p_motivo)), 0) not between 1 and 500 then
    raise exception 'Escribe un motivo de 1 a 500 caracteres.';
  end if;

  perform 1 from public.periodos_lectivos where id_periodo = p_periodo and estado <> 'cerrado' for share;
  if not found then
    raise exception 'Selecciona un período lectivo abierto.';
  end if;
  if not exists (select 1 from public.cursos where id_curso = p_curso and activo)
    or not exists (select 1 from public.paralelos where id_paralelo = p_paralelo and activo)
    or not exists (select 1 from public.asignaturas where id_asignatura = p_asignatura and activo) then
    raise exception 'El curso, el paralelo y la asignatura deben estar activos.';
  end if;

  -- Serializa la comprobación de cupos con las altas y bajas de rectorado.
  lock table public.asignaciones_docente in share row exclusive mode;
  if exists (
    select 1 from public.asignaciones_docente a
    where a.docente_id = v_docente and a.periodo_id = p_periodo and a.curso_id = p_curso
      and a.paralelo_id = p_paralelo and a.asignatura_id = p_asignatura and a.activo
  ) then
    return 'existente';
  end if;
  if exists (
    select 1 from public.solicitudes_distributivo s
    where s.docente_id = v_docente and s.periodo_id = p_periodo and s.curso_id = p_curso
      and s.paralelo_id = p_paralelo and s.asignatura_id = p_asignatura and s.estado = 'pendiente'
  ) then
    return 'pendiente';
  end if;

  v_automatica := exists (
    select 1 from public.asignaciones_docente a
    where a.docente_id = v_docente and a.periodo_id = p_periodo and a.curso_id = p_curso
      and a.paralelo_id = p_paralelo and a.activo
  ) and exists (
    select 1 from public.asignaturas_por_curso
    where curso_id = p_curso and asignatura_id = p_asignatura and permite_alta_docente
  ) and not exists (
    select 1 from public.asignaciones_docente a
    where a.periodo_id = p_periodo and a.curso_id = p_curso and a.paralelo_id = p_paralelo
      and a.asignatura_id = p_asignatura and (a.activo or a.docente_id = v_docente)
  );

  if v_automatica then
    insert into public.asignaciones_docente (docente_id, asignatura_id, curso_id, paralelo_id, periodo_id)
    values (v_docente, p_asignatura, p_curso, p_paralelo, p_periodo);
  end if;

  insert into public.solicitudes_distributivo (
    docente_id, asignatura_id, curso_id, paralelo_id, periodo_id, motivo, estado, solicitada_por,
    resuelta_por, resuelta_en, aplicacion_automatica
  ) values (
    v_docente, p_asignatura, p_curso, p_paralelo, p_periodo, btrim(p_motivo),
    case when v_automatica then 'aprobada' else 'pendiente' end, v_user,
    case when v_automatica then v_user end, case when v_automatica then now() end, v_automatica
  );

  return case when v_automatica then 'aprobada' else 'pendiente' end;
end;
$$;

create function private.resolver_solicitud_distributivo(p_solicitud uuid, p_aprobar boolean)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_solicitud public.solicitudes_distributivo%rowtype;
begin
  if v_user is null or not private.is_academic_admin() then
    raise exception 'Solo rectorado puede resolver solicitudes del distributivo.';
  end if;
  if p_aprobar is null then
    raise exception 'Selecciona si deseas aprobar o rechazar la solicitud.';
  end if;

  select * into v_solicitud from public.solicitudes_distributivo
  where id_solicitud = p_solicitud;
  if not found then
    raise exception 'No se encontró la solicitud.';
  end if;
  if p_aprobar then
    perform 1 from public.docentes where id_docente = v_solicitud.docente_id
      and activo and user_id = v_solicitud.solicitada_por for share;
    if not found then
      raise exception 'La cuenta solicitante ya no está vinculada a una ficha docente activa.';
    end if;
    perform 1 from public.periodos_lectivos
      where id_periodo = v_solicitud.periodo_id and estado <> 'cerrado' for share;
    if not found then
      raise exception 'El período lectivo está cerrado.';
    end if;
    if not exists (select 1 from public.cursos where id_curso = v_solicitud.curso_id and activo)
      or not exists (select 1 from public.paralelos where id_paralelo = v_solicitud.paralelo_id and activo)
      or not exists (select 1 from public.asignaturas where id_asignatura = v_solicitud.asignatura_id and activo) then
      raise exception 'El curso, el paralelo y la asignatura deben estar activos.';
    end if;
  end if;

  lock table public.asignaciones_docente in share row exclusive mode;
  update public.solicitudes_distributivo
  set estado = case when p_aprobar then 'aprobada' else 'rechazada' end,
      resuelta_por = v_user, resuelta_en = now()
  where id_solicitud = p_solicitud and estado = 'pendiente'
  returning * into v_solicitud;
  if not found then
    raise exception 'Esta solicitud ya fue resuelta.';
  end if;

  if p_aprobar then
    insert into public.asignaciones_docente (docente_id, asignatura_id, curso_id, paralelo_id, periodo_id)
    values (v_solicitud.docente_id, v_solicitud.asignatura_id, v_solicitud.curso_id,
            v_solicitud.paralelo_id, v_solicitud.periodo_id)
    on conflict (docente_id, asignatura_id, curso_id, paralelo_id, periodo_id)
    do update set activo = true;
  end if;
  return v_solicitud.estado;
end;
$$;

create function public.solicitar_asignacion_docente(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_motivo text
) returns text language sql security invoker set search_path = ''
as $$
  select private.solicitar_asignacion_docente(p_periodo, p_curso, p_paralelo, p_asignatura, p_motivo);
$$;

create function public.resolver_solicitud_distributivo(p_solicitud uuid, p_aprobar boolean)
returns text language sql security invoker set search_path = ''
as $$
  select private.resolver_solicitud_distributivo(p_solicitud, p_aprobar);
$$;

revoke all on function private.solicitar_asignacion_docente(text, text, text, text, text),
  public.solicitar_asignacion_docente(text, text, text, text, text),
  private.resolver_solicitud_distributivo(uuid, boolean),
  public.resolver_solicitud_distributivo(uuid, boolean) from public, anon, authenticated;
grant execute on function private.solicitar_asignacion_docente(text, text, text, text, text),
  public.solicitar_asignacion_docente(text, text, text, text, text),
  private.resolver_solicitud_distributivo(uuid, boolean),
  public.resolver_solicitud_distributivo(uuid, boolean) to authenticated;
