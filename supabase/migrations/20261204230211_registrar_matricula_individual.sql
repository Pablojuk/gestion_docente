create function public.registrar_matricula_individual(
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
  if p_estudiante is null and v_codigo is null and v_identificacion is null then
    raise exception 'Ingresa la identificación o un código institucional para registrar la matrícula.';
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
      v_estudiante, coalesce(v_codigo, 'EST-' || upper(left(replace(v_estudiante, '-', ''), 16))),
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

revoke all on function public.registrar_matricula_individual(text, text, text, text, text, text, text, text)
  from public, anon, authenticated;
grant execute on function public.registrar_matricula_individual(text, text, text, text, text, text, text, text)
  to authenticated;
