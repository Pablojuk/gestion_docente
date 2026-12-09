
begin;

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;
grant usage on schema public to authenticated;

create type public.app_role as enum (
  'admin_general', 'admin_institucional', 'docente', 'personal', 'consulta'
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table private.user_roles (
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.app_role not null,
  is_active boolean not null default true,
  assigned_by uuid references auth.users(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.institucion (
  id_institucion text primary key default 'principal',
  singleton boolean not null default true unique check (singleton is true),
  nombre text not null,
  jornada text,
  provincia text,
  ciudad text,
  parroquia text,
  direccion text,
  codigo_amie text,
  rector text,
  vicerrector text,
  inspector text,
  logo_ministerio_path text,
  logo_path text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.configuracion_sistema (
  id smallint primary key default 1 check (id = 1),
  primer_uso_completado boolean not null default false,
  escala_maxima numeric(4,2) not null default 10.00,
  escala_minima numeric(4,2) not null default 0.00,
  correo_recuperacion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint configuracion_escala_valida check (
    escala_minima >= 0 and escala_maxima > escala_minima
  )
);

-- Catálogos y entidades principales del esquema UEEH.
create table public.docentes (
  id_docente text primary key default gen_random_uuid()::text,
  nombres text not null,
  apellidos text not null,
  identificacion text not null unique,
  titulo text,
  activo boolean not null default true,
  user_id uuid unique references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.cursos (
  id_curso text primary key default gen_random_uuid()::text,
  nombre text not null unique,
  nivel text not null,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.paralelos (
  id_paralelo text primary key default gen_random_uuid()::text,
  nombre text not null unique,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.asignaturas (
  id_asignatura text primary key default gen_random_uuid()::text,
  nombre text not null,
  codigo text unique,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.periodos_lectivos (
  id_periodo text primary key default gen_random_uuid()::text,
  anio_inicio integer not null,
  anio_fin integer not null,
  fecha_inicio date,
  fecha_fin date,
  estado text not null default 'planificado'
    check (estado in ('planificado', 'activo', 'cerrado')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint periodo_anios_validos check (anio_fin >= anio_inicio),
  constraint periodo_fechas_validas check (
    fecha_inicio is null or fecha_fin is null or fecha_inicio <= fecha_fin
  )
);

create table public.estudiantes (
  id_estudiante text primary key default gen_random_uuid()::text,
  codigo text not null unique,
  apellidos text not null,
  nombres text not null,
  identificacion text,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.matriculas (
  id_matricula text primary key default gen_random_uuid()::text,
  estudiante_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  curso_id text not null references public.cursos(id_curso) on delete restrict,
  paralelo_id text not null references public.paralelos(id_paralelo) on delete restrict,
  periodo_id text not null references public.periodos_lectivos(id_periodo) on delete restrict,
  numero_lista integer check (numero_lista is null or numero_lista > 0),
  estado text not null default 'activa'
    check (estado in ('activa', 'retirada', 'trasladada', 'finalizada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint matricula_unica_por_periodo unique (estudiante_id, periodo_id)
);

create table public.asignaciones_docente (
  id_asignacion text primary key default gen_random_uuid()::text,
  docente_id text not null references public.docentes(id_docente) on delete restrict,
  asignatura_id text not null references public.asignaturas(id_asignatura) on delete restrict,
  curso_id text not null references public.cursos(id_curso) on delete restrict,
  paralelo_id text not null references public.paralelos(id_paralelo) on delete restrict,
  periodo_id text not null references public.periodos_lectivos(id_periodo) on delete restrict,
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint asignacion_unica unique (
    docente_id, asignatura_id, curso_id, paralelo_id, periodo_id
  )
);

create table public.trimestres (
  id_trimestre text primary key default gen_random_uuid()::text,
  numero smallint not null check (numero in (1, 2, 3)),
  nombre text not null,
  periodo_id text not null references public.periodos_lectivos(id_periodo) on delete cascade,
  fecha_inicio date,
  fecha_fin date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trimestre_unico_por_periodo unique (periodo_id, numero),
  constraint trimestre_fechas_validas check (
    fecha_inicio is null or fecha_fin is null or fecha_inicio <= fecha_fin
  )
);

create table public.grade_activity_config (
  id_config text primary key default gen_random_uuid()::text,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  trimestre_num smallint not null check (trimestre_num in (1, 2, 3)),
  numero_actividades smallint not null check (numero_actividades between 1 and 20),
  metadata_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint grade_activity_config_unica unique (asignacion_id, trimestre_num)
);

create table public.grade_records (
  id_registro text primary key default gen_random_uuid()::text,
  estudiante_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  trimestre_num smallint not null check (trimestre_num in (1, 2, 3)),
  actividad_1 numeric(5,2), mejora_1 numeric(5,2),
  actividad_2 numeric(5,2), mejora_2 numeric(5,2),
  actividad_3 numeric(5,2), mejora_3 numeric(5,2),
  proyecto numeric(5,2), evaluacion numeric(5,2),
  refuerzo numeric(5,2), mejora_sumativa numeric(5,2),
  promedio_evaluacion_sumativa numeric(5,2),
  promedio_con_mejora_sumativa numeric(5,2),
  promedio_formativo numeric(5,2),
  promedio_formativo_70 numeric(5,2),
  promedio_sumativo_30 numeric(5,2),
  promedio_sumativo numeric(5,2),
  nota_trimestral numeric(5,2),
  cualitativo text,
  cualitativo_adicional text,
  actividades_json jsonb not null default '[]'::jsonb,
  mejoras_json jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint grade_record_unico unique (estudiante_id, asignacion_id, trimestre_num),
  constraint grade_record_notas_0_10 check (
    (actividad_1 is null or actividad_1 between 0 and 10) and
    (mejora_1 is null or mejora_1 between 0 and 10) and
    (actividad_2 is null or actividad_2 between 0 and 10) and
    (mejora_2 is null or mejora_2 between 0 and 10) and
    (actividad_3 is null or actividad_3 between 0 and 10) and
    (mejora_3 is null or mejora_3 between 0 and 10) and
    (proyecto is null or proyecto between 0 and 10) and
    (evaluacion is null or evaluacion between 0 and 10) and
    (refuerzo is null or refuerzo between 0 and 10) and
    (mejora_sumativa is null or mejora_sumativa between 0 and 10)
  )
);

create table public.final_supplementary (
  id_supletorio text primary key default gen_random_uuid()::text,
  estudiante_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  nota_supletorio numeric(5,2) check (nota_supletorio is null or nota_supletorio between 0 and 10),
  nota_final_previa numeric(5,2) check (nota_final_previa is null or nota_final_previa between 0 and 10),
  nota_final_definitiva numeric(5,2) check (nota_final_definitiva is null or nota_final_definitiva between 0 and 10),
  aprobado boolean,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint final_supplementary_unico unique (estudiante_id, asignacion_id)
);

create table public.acompanamiento_evaluaciones (
  id_evaluacion text primary key default gen_random_uuid()::text,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  trimestre_num smallint not null check (trimestre_num in (1, 2, 3)),
  estudiante_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  habilidad_clave text not null,
  valor text not null check (valor in ('Siempre', 'Frecuentemente', 'Ocasionalmente', 'Nunca')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint acompanamiento_eval_unica unique (
    asignacion_id, trimestre_num, estudiante_id, habilidad_clave
  )
);

create table public.acompanamiento_habilidades_config (
  id_config text primary key default gen_random_uuid()::text,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  trimestre_num smallint not null check (trimestre_num in (1, 2, 3)),
  habilidad_clave text not null,
  visible boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint acompanamiento_habilidades_unica unique (
    asignacion_id, trimestre_num, habilidad_clave
  )
);

create table public.animacion_lectura_evaluaciones (
  id_evaluacion text primary key default gen_random_uuid()::text,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  trimestre_num smallint not null check (trimestre_num in (1, 2, 3)),
  nivel text not null,
  estudiante_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  notas_indicadores_json jsonb,
  valor_promedio numeric(5,2) check (valor_promedio is null or valor_promedio between 0 and 10),
  cualitativo text,
  cualitativo_1 text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint animacion_lectura_unica unique (asignacion_id, trimestre_num, estudiante_id)
);

create table public.orientacion_vocacional_evaluaciones (
  id_evaluacion text primary key default gen_random_uuid()::text,
  asignacion_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  trimestre_num smallint not null check (trimestre_num in (1, 2, 3)),
  curso_clave text not null check (curso_clave in ('8', '9', '10')),
  estudiante_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  respuestas_json jsonb not null,
  puntaje_total integer,
  calificacion text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orientacion_vocacional_unica unique (asignacion_id, trimestre_num, estudiante_id)
);

create table public.attendance_records (
  id text primary key default gen_random_uuid()::text,
  assignment_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  student_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  date date not null,
  status text not null check (status in ('P', 'A', 'F', 'J')),
  observation text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint attendance_record_unico unique (assignment_id, student_id, date)
);

create table public.attendance_justifications (
  id text primary key default gen_random_uuid()::text,
  assignment_id text not null references public.asignaciones_docente(id_asignacion) on delete cascade,
  student_id text not null references public.estudiantes(id_estudiante) on delete restrict,
  date date not null,
  reason text not null,
  observation text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- CERTI_UEEH: metadatos de importación y documentos; archivos binarios irán a Storage privado.
create table public.document_import_batches (
  id uuid primary key default gen_random_uuid(),
  import_type text not null check (import_type in ('estudiantes', 'calificaciones', 'asistencia', 'otros')),
  original_file_name text not null,
  storage_path text,
  period_id text references public.periodos_lectivos(id_periodo) on delete set null,
  status text not null default 'pending'
    check (status in ('pending', 'processing', 'completed', 'partial', 'failed')),
  total_rows integer not null default 0 check (total_rows >= 0),
  valid_rows integer not null default 0 check (valid_rows >= 0),
  imported_rows integer not null default 0 check (imported_rows >= 0),
  skipped_rows integer not null default 0 check (skipped_rows >= 0),
  error_details jsonb not null default '[]'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.document_templates (
  id uuid primary key default gen_random_uuid(),
  template_code text not null unique,
  name text not null,
  document_type text not null check (document_type in ('boletin', 'certificado', 'asistencia', 'reporte', 'otro')),
  education_level text,
  storage_path text not null,
  version integer not null default 1 check (version > 0),
  is_active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.generated_documents (
  id uuid primary key default gen_random_uuid(),
  document_type text not null check (document_type in ('boletin', 'certificado', 'asistencia', 'reporte', 'otro')),
  student_id text references public.estudiantes(id_estudiante) on delete set null,
  period_id text references public.periodos_lectivos(id_periodo) on delete set null,
  trimestre_num smallint check (trimestre_num is null or trimestre_num in (1, 2, 3)),
  assignment_id text references public.asignaciones_docente(id_asignacion) on delete set null,
  template_id uuid references public.document_templates(id) on delete set null,
  file_name text not null,
  storage_path text not null,
  status text not null default 'generated' check (status in ('generated', 'failed', 'archived')),
  metadata jsonb not null default '{}'::jsonb,
  generated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- Funciones de autorización: SECURITY DEFINER solo en esquema privado, search_path fijo y auth.uid obligatorio.
create or replace function private.has_role(_role public.app_role)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1 from private.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = (select auth.uid())
        and ur.role = _role and ur.is_active and p.is_active
    );
$$;

create or replace function private.has_any_role(_roles public.app_role[])
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and exists (
      select 1 from private.user_roles ur
      join public.profiles p on p.id = ur.user_id
      where ur.user_id = (select auth.uid())
        and ur.role = any(_roles) and ur.is_active and p.is_active
    );
$$;

create or replace function private.is_academic_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.has_any_role(array[
    'admin_general', 'admin_institucional'
  ]::public.app_role[]);
$$;

create or replace function private.is_teacher_for_assignment(_assignment_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and private.has_role('docente'::public.app_role)
    and exists (
      select 1 from public.asignaciones_docente a
      join public.docentes d on d.id_docente = a.docente_id
      where a.id_asignacion = _assignment_id
        and a.activo and d.activo and d.user_id = (select auth.uid())
    );
$$;

create or replace function private.is_teacher_for_student(_student_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and private.has_role('docente'::public.app_role)
    and exists (
      select 1
      from public.matriculas m
      join public.asignaciones_docente a
        on a.curso_id = m.curso_id
       and a.paralelo_id = m.paralelo_id
       and a.periodo_id = m.periodo_id
      join public.docentes d on d.id_docente = a.docente_id
      where m.estudiante_id = _student_id and m.estado = 'activa'
        and a.activo and d.activo and d.user_id = (select auth.uid())
    );
$$;

create or replace function private.student_belongs_to_assignment(_student_id text, _assignment_id text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select (select auth.uid()) is not null
    and private.is_teacher_for_assignment(_assignment_id)
    and exists (
      select 1
      from public.asignaciones_docente a
      join public.matriculas m
        on m.curso_id = a.curso_id
       and m.paralelo_id = a.paralelo_id
       and m.periodo_id = a.periodo_id
      where a.id_asignacion = _assignment_id
        and m.estudiante_id = _student_id and m.estado = 'activa'
    );
$$;

create or replace function private.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute function private.handle_new_user();

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.assign_user_role(
  _user_id uuid, _role public.app_role, _is_active boolean default true
)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_active_general_admins integer;
  v_target_is_active boolean;
begin
  if (select auth.uid()) is null then
    raise exception using errcode = '42501', message = 'Se requiere una sesión autenticada.';
  end if;

  if not private.has_role('admin_general'::public.app_role) then
    if not private.has_role('admin_institucional'::public.app_role)
       or _role not in (
         'docente'::public.app_role, 'personal'::public.app_role, 'consulta'::public.app_role
       ) then
      raise exception using errcode = '42501', message = 'No tienes permisos para asignar este rol.';
    end if;
  end if;

  if not exists (select 1 from auth.users u where u.id = _user_id) then
    raise exception using errcode = '22023', message = 'El usuario indicado no existe en Auth.';
  end if;

  if _role = 'admin_general'::public.app_role and not _is_active then
    select count(*) into v_active_general_admins
    from private.user_roles
    where role = 'admin_general'::public.app_role and is_active;

    select coalesce(bool_or(is_active), false) into v_target_is_active
    from private.user_roles
    where user_id = _user_id and role = 'admin_general'::public.app_role;

    if v_target_is_active and v_active_general_admins <= 1 then
      raise exception using errcode = '23514',
        message = 'No se puede desactivar al último administrador general.';
    end if;
  end if;

  insert into private.user_roles (user_id, role, is_active, assigned_by, assigned_at)
  values (_user_id, _role, _is_active, (select auth.uid()), now())
  on conflict (user_id, role) do update
    set is_active = excluded.is_active,
        assigned_by = excluded.assigned_by,
        assigned_at = now();
end;
$$;

create or replace function public.assign_user_role(
  _user_id uuid, _role public.app_role, _is_active boolean default true
)
returns void language sql security invoker set search_path = ''
as $$ select private.assign_user_role(_user_id, _role, _is_active); $$;

create view public.my_roles with (security_invoker = true) as
select user_id, role, is_active, assigned_by, assigned_at
from private.user_roles;

-- Índices.
create index idx_matriculas_estudiante on public.matriculas(estudiante_id);
create index idx_matriculas_periodo on public.matriculas(periodo_id);
create index idx_matriculas_contexto_lista on public.matriculas(curso_id, paralelo_id, periodo_id, numero_lista);
create index idx_asignaciones_docente_docente on public.asignaciones_docente(docente_id);
create index idx_asignaciones_docente_periodo on public.asignaciones_docente(periodo_id);
create index idx_trimestres_periodo on public.trimestres(periodo_id);
create index idx_grade_records_assignment_trimestre on public.grade_records(asignacion_id, trimestre_num);
create index idx_final_supp_assignment on public.final_supplementary(asignacion_id);
create index idx_grade_activity_config_assignment on public.grade_activity_config(asignacion_id, trimestre_num);
create index idx_acompanamiento_eval_asig_trim on public.acompanamiento_evaluaciones(asignacion_id, trimestre_num);
create index idx_acompanamiento_eval_estudiante on public.acompanamiento_evaluaciones(estudiante_id);
create index idx_acompanamiento_cfg_asig_trim on public.acompanamiento_habilidades_config(asignacion_id, trimestre_num);
create index idx_animacion_eval_asig_trim on public.animacion_lectura_evaluaciones(asignacion_id, trimestre_num);
create index idx_orientacion_eval_asig_trim on public.orientacion_vocacional_evaluaciones(asignacion_id, trimestre_num);
create index idx_attendance_assignment_date_student on public.attendance_records(assignment_id, date, student_id);
create index idx_attendance_assignment_student_status_date on public.attendance_records(assignment_id, student_id, status, date);
create index idx_attendance_justifications_assignment_student_date on public.attendance_justifications(assignment_id, student_id, date);
create index idx_generated_documents_student_period on public.generated_documents(student_id, period_id);
create index idx_document_import_batches_period on public.document_import_batches(period_id);

-- updated_at para las tablas que lo contienen.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','institucion','configuracion_sistema','docentes','cursos','paralelos',
    'asignaturas','periodos_lectivos','estudiantes','matriculas','asignaciones_docente',
    'trimestres','grade_activity_config','grade_records','final_supplementary',
    'acompanamiento_evaluaciones','acompanamiento_habilidades_config',
    'animacion_lectura_evaluaciones','orientacion_vocacional_evaluaciones',
    'attendance_records','document_import_batches','document_templates'
  ] loop
    execute format(
      'create trigger %I before update on public.%I for each row execute function private.touch_updated_at()',
      'trg_' || t || '_updated_at', t
    );
  end loop;
end;
$$;

-- RLS en todas las tablas de datos públicas y en la tabla privada de roles.
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','institucion','configuracion_sistema','docentes','cursos','paralelos',
    'asignaturas','periodos_lectivos','estudiantes','matriculas','asignaciones_docente',
    'trimestres','grade_activity_config','grade_records','final_supplementary',
    'acompanamiento_evaluaciones','acompanamiento_habilidades_config',
    'animacion_lectura_evaluaciones','orientacion_vocacional_evaluaciones',
    'attendance_records','attendance_justifications','document_import_batches',
    'document_templates','generated_documents'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;
alter table private.user_roles enable row level security;

-- Grants: ninguna tabla académica queda accesible a anon/PUBLIC.
revoke all on all tables in schema public from anon, public;
revoke all on all tables in schema private from anon, public;
revoke execute on all functions in schema private from public, anon;

grant select on private.user_roles to authenticated;
grant select, update (full_name, phone) on public.profiles to authenticated;
grant select, insert, update, delete on
  public.institucion, public.configuracion_sistema, public.docentes, public.cursos,
  public.paralelos, public.asignaturas, public.periodos_lectivos, public.estudiantes,
  public.matriculas, public.asignaciones_docente, public.trimestres,
  public.grade_activity_config, public.grade_records, public.final_supplementary,
  public.acompanamiento_evaluaciones, public.acompanamiento_habilidades_config,
  public.animacion_lectura_evaluaciones, public.orientacion_vocacional_evaluaciones,
  public.attendance_records, public.attendance_justifications,
  public.document_import_batches, public.document_templates, public.generated_documents
to authenticated;
grant select on public.my_roles to authenticated;

grant execute on function private.has_role(public.app_role) to authenticated;
grant execute on function private.has_any_role(public.app_role[]) to authenticated;
grant execute on function private.is_academic_admin() to authenticated;
grant execute on function private.is_teacher_for_assignment(text) to authenticated;
grant execute on function private.is_teacher_for_student(text) to authenticated;
grant execute on function private.student_belongs_to_assignment(text, text) to authenticated;
grant execute on function private.assign_user_role(uuid, public.app_role, boolean) to authenticated;
revoke all on function public.assign_user_role(uuid, public.app_role, boolean) from public, anon;
grant execute on function public.assign_user_role(uuid, public.app_role, boolean) to authenticated;

-- La tabla privada de roles solo permite lectura propia o de administradores.
create policy user_roles_select_self_or_admin on private.user_roles
for select to authenticated
using (
  user_id = (select auth.uid()) or private.is_academic_admin()
);

-- Perfiles: lectura propia o administrativa; el usuario solo puede editar nombre y teléfono.
create policy profiles_select_self_or_admin on public.profiles
for select to authenticated
using (id = (select auth.uid()) or private.is_academic_admin());

create policy profiles_update_self_or_admin on public.profiles
for update to authenticated
using (id = (select auth.uid()) or private.is_academic_admin())
with check (id = (select auth.uid()) or private.is_academic_admin());

-- Institución y configuración.
create policy institucion_select_authorized on public.institucion
for select to authenticated
using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy institucion_insert_admin on public.institucion
for insert to authenticated with check (private.is_academic_admin());
create policy institucion_update_admin on public.institucion
for update to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy configuracion_select_authorized on public.configuracion_sistema
for select to authenticated
using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy configuracion_insert_admin on public.configuracion_sistema
for insert to authenticated with check (private.is_academic_admin());
create policy configuracion_update_admin on public.configuracion_sistema
for update to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

-- Docentes: el administrador gestiona; el docente solo consulta su propia ficha.
create policy docentes_select_admin_or_self on public.docentes
for select to authenticated
using (private.is_academic_admin() or user_id = (select auth.uid()));
create policy docentes_insert_admin on public.docentes
for insert to authenticated with check (private.is_academic_admin());
create policy docentes_update_admin on public.docentes
for update to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());
create policy docentes_delete_admin on public.docentes
for delete to authenticated using (private.is_academic_admin());

-- Catálogos de lectura general autenticada; modificación solo administrativa.
create policy cursos_select_authorized on public.cursos
for select to authenticated using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy cursos_manage_admin on public.cursos
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy paralelos_select_authorized on public.paralelos
for select to authenticated using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy paralelos_manage_admin on public.paralelos
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy asignaturas_select_authorized on public.asignaturas
for select to authenticated using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy asignaturas_manage_admin on public.asignaturas
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy periodos_select_authorized on public.periodos_lectivos
for select to authenticated using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy periodos_manage_admin on public.periodos_lectivos
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy trimestres_select_authorized on public.trimestres
for select to authenticated using (private.has_any_role(array[
  'admin_general','admin_institucional','docente','personal','consulta'
]::public.app_role[]));
create policy trimestres_manage_admin on public.trimestres
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

-- Estudiantes y matrículas.
create policy estudiantes_select_authorized on public.estudiantes
for select to authenticated using (
  private.is_academic_admin()
  or private.has_any_role(array['personal','consulta']::public.app_role[])
  or private.is_teacher_for_student(id_estudiante)
);
create policy estudiantes_manage_admin on public.estudiantes
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy matriculas_select_authorized on public.matriculas
for select to authenticated using (
  private.is_academic_admin()
  or private.has_any_role(array['personal','consulta']::public.app_role[])
  or private.is_teacher_for_student(estudiante_id)
);
create policy matriculas_manage_admin on public.matriculas
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

-- Asignaciones de los docentes.
create policy asignaciones_select_admin_or_teacher on public.asignaciones_docente
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(id_asignacion)
);
create policy asignaciones_manage_admin on public.asignaciones_docente
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

-- Calificaciones y supletorios: docente solo opera sobre alumnos matriculados en su asignación.
create policy grade_records_select on public.grade_records
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy grade_records_insert on public.grade_records
for insert to authenticated with check (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);
create policy grade_records_update on public.grade_records
for update to authenticated
using (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id))
with check (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id));
create policy grade_records_delete_admin on public.grade_records
for delete to authenticated using (private.is_academic_admin());

create policy final_supplementary_select on public.final_supplementary
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy final_supplementary_insert on public.final_supplementary
for insert to authenticated with check (
  private.is_academic_admin()
  or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);
create policy final_supplementary_update on public.final_supplementary
for update to authenticated
using (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id))
with check (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id));
create policy final_supplementary_delete_admin on public.final_supplementary
for delete to authenticated using (private.is_academic_admin());

create policy grade_activity_config_select on public.grade_activity_config
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy grade_activity_config_manage on public.grade_activity_config
for all to authenticated
using (private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id))
with check (private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id));

-- Acompañamiento integral, animación a la lectura y orientación vocacional.
create policy acompanamiento_eval_select on public.acompanamiento_evaluaciones
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy acompanamiento_eval_insert on public.acompanamiento_evaluaciones
for insert to authenticated with check (
  private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);
create policy acompanamiento_eval_update on public.acompanamiento_evaluaciones
for update to authenticated
using (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id))
with check (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id));
create policy acompanamiento_eval_delete_admin on public.acompanamiento_evaluaciones
for delete to authenticated using (private.is_academic_admin());

create policy acompanamiento_cfg_select on public.acompanamiento_habilidades_config
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy acompanamiento_cfg_manage on public.acompanamiento_habilidades_config
for all to authenticated
using (private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id))
with check (private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id));

create policy animacion_lectura_select on public.animacion_lectura_evaluaciones
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy animacion_lectura_insert on public.animacion_lectura_evaluaciones
for insert to authenticated with check (
  private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);
create policy animacion_lectura_update on public.animacion_lectura_evaluaciones
for update to authenticated
using (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id))
with check (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id));
create policy animacion_lectura_delete_admin on public.animacion_lectura_evaluaciones
for delete to authenticated using (private.is_academic_admin());

create policy orientacion_vocacional_select on public.orientacion_vocacional_evaluaciones
for select to authenticated using (
  private.is_academic_admin() or private.is_teacher_for_assignment(asignacion_id)
);
create policy orientacion_vocacional_insert on public.orientacion_vocacional_evaluaciones
for insert to authenticated with check (
  private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id)
);
create policy orientacion_vocacional_update on public.orientacion_vocacional_evaluaciones
for update to authenticated
using (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id))
with check (private.is_academic_admin() or private.student_belongs_to_assignment(estudiante_id, asignacion_id));
create policy orientacion_vocacional_delete_admin on public.orientacion_vocacional_evaluaciones
for delete to authenticated using (private.is_academic_admin());

-- Asistencia y justificaciones.
create policy attendance_records_select on public.attendance_records
for select to authenticated using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.is_teacher_for_assignment(assignment_id)
);
create policy attendance_records_insert on public.attendance_records
for insert to authenticated with check (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);
create policy attendance_records_update on public.attendance_records
for update to authenticated
using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
)
with check (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);
create policy attendance_records_delete_admin_or_staff on public.attendance_records
for delete to authenticated using (
  private.is_academic_admin() or private.has_role('personal'::public.app_role)
);

create policy attendance_justifications_select on public.attendance_justifications
for select to authenticated using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.is_teacher_for_assignment(assignment_id)
);
create policy attendance_justifications_insert on public.attendance_justifications
for insert to authenticated with check (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or private.student_belongs_to_assignment(student_id, assignment_id)
);
create policy attendance_justifications_update on public.attendance_justifications
for update to authenticated
using (private.is_academic_admin() or private.has_role('personal'::public.app_role))
with check (private.is_academic_admin() or private.has_role('personal'::public.app_role));
create policy attendance_justifications_delete_admin_or_staff on public.attendance_justifications
for delete to authenticated using (
  private.is_academic_admin() or private.has_role('personal'::public.app_role)
);

-- CERTI_UEEH: importaciones, plantillas y documentos generados.
create policy document_import_batches_select_admin on public.document_import_batches
for select to authenticated using (private.is_academic_admin());
create policy document_import_batches_insert_admin on public.document_import_batches
for insert to authenticated with check (private.is_academic_admin());
create policy document_import_batches_update_admin on public.document_import_batches
for update to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());
create policy document_import_batches_delete_admin on public.document_import_batches
for delete to authenticated using (private.is_academic_admin());

create policy document_templates_select_authorized on public.document_templates
for select to authenticated using (
  private.has_any_role(array[
    'admin_general','admin_institucional','docente','personal','consulta'
  ]::public.app_role[])
  and (is_active or private.is_academic_admin())
);
create policy document_templates_manage_admin on public.document_templates
for all to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());

create policy generated_documents_select on public.generated_documents
for select to authenticated using (
  private.is_academic_admin()
  or private.has_role('personal'::public.app_role)
  or (assignment_id is not null and private.is_teacher_for_assignment(assignment_id))
);
create policy generated_documents_insert on public.generated_documents
for insert to authenticated with check (
  private.is_academic_admin()
  or (
    assignment_id is not null
    and private.is_teacher_for_assignment(assignment_id)
    and (student_id is null or private.student_belongs_to_assignment(student_id, assignment_id))
  )
);
create policy generated_documents_update_admin on public.generated_documents
for update to authenticated using (private.is_academic_admin())
with check (private.is_academic_admin());
create policy generated_documents_delete_admin on public.generated_documents
for delete to authenticated using (private.is_academic_admin());

-- No se concede acceso anónimo a tablas ni funciones privadas.
commit;
