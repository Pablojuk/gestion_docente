lock table public.estudiantes in share row exclusive mode;

create function private.formatear_codigo_estudiante(p_numero bigint)
returns text language sql immutable set search_path = ''
as $$
  select 'EST-' || lpad(p_numero::text, greatest(3, length(p_numero::text)), '0');
$$;

create table private.contador_codigo_estudiante (
  singleton boolean primary key default true check (singleton),
  ultimo bigint not null check (ultimo >= 0)
);
revoke all on private.contador_codigo_estudiante from public, anon, authenticated;

-- Conserva los códigos que se asignaron manualmente y sustituye los códigos automáticos anteriores.
insert into private.contador_codigo_estudiante (ultimo)
select coalesce(max(substring(codigo from 5)::bigint), 0)
from public.estudiantes
where codigo ~ '^EST-[0-9]{1,18}$'
  and codigo <> 'EST-' || upper(left(replace(id_estudiante, '-', ''), 16));

with numerados as (
  select id_estudiante, row_number() over (order by apellidos, nombres, id_estudiante) as posicion
  from public.estudiantes
  where codigo = 'EST-' || upper(left(replace(id_estudiante, '-', ''), 16))
)
update public.estudiantes e
set codigo = private.formatear_codigo_estudiante(contador.ultimo + n.posicion)
from numerados n, private.contador_codigo_estudiante contador
where e.id_estudiante = n.id_estudiante;

update private.contador_codigo_estudiante
set ultimo = coalesce((
  select max(substring(codigo from 5)::bigint)
  from public.estudiantes where codigo ~ '^EST-[0-9]{1,18}$'
), 0);

create function private.asignar_codigo_estudiante()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_numero bigint;
begin
  if tg_op = 'INSERT' and (
    nullif(btrim(new.codigo), '') is null
    or new.codigo = 'EST-' || upper(left(replace(new.id_estudiante, '-', ''), 16))
  ) then
    update private.contador_codigo_estudiante set ultimo = ultimo + 1
    returning ultimo into v_numero;
    new.codigo := private.formatear_codigo_estudiante(v_numero);
  elsif new.codigo ~ '^EST-[0-9]{1,18}$' then
    v_numero := substring(new.codigo from 5)::bigint;
    update private.contador_codigo_estudiante set ultimo = v_numero where ultimo < v_numero;
  end if;
  return new;
end;
$$;

create trigger asignar_codigo_estudiante
before insert or update of codigo on public.estudiantes
for each row execute function private.asignar_codigo_estudiante();

create function private.proximo_codigo_estudiante()
returns text language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede consultar el próximo código.' using errcode = '42501';
  end if;
  return (select private.formatear_codigo_estudiante(ultimo + 1) from private.contador_codigo_estudiante);
end;
$$;

create function public.proximo_codigo_estudiante()
returns text language sql stable security invoker set search_path = ''
as $$
  select private.proximo_codigo_estudiante();
$$;

revoke all on function private.formatear_codigo_estudiante(bigint), private.asignar_codigo_estudiante(),
  private.proximo_codigo_estudiante(), public.proximo_codigo_estudiante() from public, anon, authenticated;
grant execute on function private.proximo_codigo_estudiante(), public.proximo_codigo_estudiante() to authenticated;

create or replace function public.registrar_matricula_individual(
  p_estudiante text, p_periodo text, p_curso text, p_paralelo text,
  p_codigo text, p_nombres text, p_apellidos text, p_identificacion text
) returns text language plpgsql security invoker set search_path = ''
as $$
declare
  v_estudiante text := p_estudiante;
  v_codigo text := nullif(btrim(p_codigo), '');
  v_nombres text := btrim(p_nombres);
  v_apellidos text := btrim(p_apellidos);
  v_identificacion text := nullif(btrim(p_identificacion), '');
  v_documento text := regexp_replace(v_identificacion, '[[:space:]-]', '', 'g');
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede registrar matrículas.' using errcode = '42501';
  end if;
  if coalesce(char_length(v_nombres), 0) not between 1 and 100
    or coalesce(char_length(v_apellidos), 0) not between 1 and 100 then
    raise exception 'Completa los nombres y apellidos del estudiante.';
  end if;
  if v_identificacion is not null and (char_length(v_identificacion) > 20 or v_documento = '') then
    raise exception 'Verifica la identificación del estudiante.';
  end if;
  if char_length(v_codigo) > 30 or (p_estudiante is not null and v_codigo is null) then
    raise exception 'Verifica el código institucional del estudiante.';
  end if;

  -- El mismo orden de bloqueo de la importación por Excel evita altas simultáneas duplicadas.
  lock table public.estudiantes, public.matriculas in share row exclusive mode;

  perform 1 from public.periodos_lectivos
    where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  if not exists (select 1 from public.cursos where id_curso = p_curso and activo)
    or not exists (select 1 from public.paralelos where id_paralelo = p_paralelo and activo) then
    raise exception 'Selecciona un curso y un paralelo activos.';
  end if;

  if v_documento is not null and exists (
    select 1 from public.estudiantes e
    where e.id_estudiante is distinct from p_estudiante
      and regexp_replace(e.identificacion, '[[:space:]-]', '', 'g') = v_documento
  ) then
    raise exception 'Ya existe una ficha con esa identificación. Busca al estudiante en el directorio y abre su ficha.';
  end if;

  if v_estudiante is null then
    v_estudiante := gen_random_uuid()::text;
    insert into public.estudiantes (id_estudiante, codigo, nombres, apellidos, identificacion)
    values (
      v_estudiante, v_codigo,
      v_nombres, v_apellidos, v_identificacion
    );
  else
    if exists (
      select 1 from public.matriculas where estudiante_id = v_estudiante and periodo_id = p_periodo
    ) then
      raise exception 'El estudiante ya tiene una matrícula en este período. Actualiza el directorio para verla.';
    end if;

    update public.estudiantes
    set codigo = v_codigo, nombres = v_nombres, apellidos = v_apellidos,
      identificacion = v_identificacion, activo = true
    where id_estudiante = v_estudiante;
    if not found then
      raise exception 'No se encontró la ficha del estudiante.';
    end if;
  end if;

  insert into public.matriculas (estudiante_id, periodo_id, curso_id, paralelo_id)
  values (v_estudiante, p_periodo, p_curso, p_paralelo);
  return v_estudiante;
end;
$$;


create function private.eliminar_lista_estudiantes(
  p_periodo text, p_version text, p_confirmacion text
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_borrar boolean := p_confirmacion is not null or p_version is not null;
  v_fichas text[];
  v_total integer;
  v_protegidas integer;
  v_version text;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'Solo la administración institucional puede eliminar una lista.' using errcode = '42501';
  end if;

  if v_borrar then
    if p_confirmacion is distinct from 'ELIMINAR' or p_version is null then
      raise exception 'Confirma la eliminación de la lista del período.';
    end if;
    lock table public.estudiantes, public.matriculas in share row exclusive mode;
    perform 1 from public.periodos_lectivos
      where id_periodo = p_periodo and estado in ('planificado', 'activo') for share;
  else
    perform 1 from public.periodos_lectivos
      where id_periodo = p_periodo and estado in ('planificado', 'activo');
  end if;
  if not found then
    raise exception 'Selecciona un período lectivo planificado o activo.';
  end if;

  if v_borrar then
    lock table public.asignaciones_docente, public.grade_records, public.final_supplementary,
      public.acompanamiento_evaluaciones, public.animacion_lectura_evaluaciones,
      public.orientacion_vocacional_evaluaciones, public.attendance_records,
      public.attendance_justifications, public.generated_documents in share mode;
  end if;

  with lista as (
    select m.id_matricula, m.estudiante_id, m.curso_id, m.paralelo_id, m.estado
    from public.matriculas m where m.periodo_id = p_periodo
  ), anotaciones as (
    select estudiante_id, asignacion_id from public.grade_records
    union all select estudiante_id, asignacion_id from public.final_supplementary
    union all select estudiante_id, asignacion_id from public.acompanamiento_evaluaciones
    union all select estudiante_id, asignacion_id from public.animacion_lectura_evaluaciones
    union all select estudiante_id, asignacion_id from public.orientacion_vocacional_evaluaciones
    union all select student_id, assignment_id from public.attendance_records
    union all select student_id, assignment_id from public.attendance_justifications
  ), historial as (
    select n.estudiante_id, a.periodo_id
    from anotaciones n left join public.asignaciones_docente a on a.id_asignacion = n.asignacion_id
    where n.estudiante_id in (select estudiante_id from lista)
    union all
    select d.student_id, case
      when d.period_id is not null and a.periodo_id is not null and d.period_id <> a.periodo_id then null
      else coalesce(d.period_id, a.periodo_id)
    end
    from public.generated_documents d
    left join public.asignaciones_docente a on a.id_asignacion = d.assignment_id
    where d.student_id in (select estudiante_id from lista)
  ), comprobadas as (
    select l.*,
      not exists (
        select 1 from public.matriculas m where m.estudiante_id = l.estudiante_id and m.periodo_id <> p_periodo
      ) and not exists (
        select 1 from historial h where h.estudiante_id = l.estudiante_id
      ) as eliminar_ficha,
      exists (
        select 1 from historial h where h.estudiante_id = l.estudiante_id
          and (h.periodo_id = p_periodo or h.periodo_id is null)
      ) as protegida
    from lista l
  )
  select coalesce(array_agg(estudiante_id) filter (where eliminar_ficha), '{}'::text[]),
    count(*), count(*) filter (where protegida),
    md5(coalesce(string_agg(
      concat_ws('|', id_matricula, estudiante_id, curso_id, paralelo_id, estado, eliminar_ficha, protegida),
      E'\n' order by id_matricula
    ), ''))
  into v_fichas, v_total, v_protegidas, v_version
  from comprobadas;

  if v_borrar then
    if p_version is distinct from v_version then
      raise exception 'La lista cambió después de la revisión. Consulta nuevamente antes de eliminar.';
    end if;
    if v_protegidas > 0 then
      raise exception 'La lista tiene calificaciones, asistencia u otros registros académicos del período.';
    end if;
    if v_total = 0 then
      raise exception 'El período ya está vacío.';
    end if;

    delete from public.matriculas where periodo_id = p_periodo;
    delete from public.estudiantes where id_estudiante = any(v_fichas);
  end if;

  return jsonb_build_object(
    'matriculas', v_total,
    'fichas_eliminables', cardinality(v_fichas),
    'fichas_conservadas', v_total - cardinality(v_fichas),
    'protegidas', v_protegidas,
    'version', v_version,
    'eliminada', v_borrar
  );
end;
$$;

create function public.eliminar_lista_estudiantes(
  p_periodo text, p_version text default null, p_confirmacion text default null
) returns jsonb language sql security invoker set search_path = ''
as $$
  select private.eliminar_lista_estudiantes(p_periodo, p_version, p_confirmacion);
$$;

revoke all on function private.eliminar_lista_estudiantes(text, text, text),
  public.eliminar_lista_estudiantes(text, text, text) from public, anon, authenticated;
grant execute on function private.eliminar_lista_estudiantes(text, text, text),
  public.eliminar_lista_estudiantes(text, text, text) to authenticated;
