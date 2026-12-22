-- La activación es explícita. Las filas existentes conservan su modelo y sus insumos.
alter table public.periodos_lectivos
  add column modelo_evaluacion text not null default 'vigente'
  check (modelo_evaluacion = 'vigente'
    or (modelo_evaluacion = 'costa_2027' and anio_inicio = 2027 and anio_fin = 2028));

alter table public.cuadernos_por_insumos
  add column parciales_formativos jsonb not null default '{}'::jsonb
  check (jsonb_typeof(parciales_formativos) = 'object');

create function private.admite_parciales_costa(p_curso text, p_asignatura text)
returns boolean language sql immutable strict set search_path = ''
as $$
  select case
    when p_curso in ('CUR-007','CUR-008','CUR-009') then private.es_asignatura_regular_bgu(p_asignatura)
    when p_curso ~ '^CUR-00[0-6AB]$' then p_asignatura ~ '^ASIG-(00[1-9]|01[0-3]|EPC)$'
    else false
  end
$$;

create function private.proteger_modelo_evaluacion()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' and new.modelo_evaluacion = 'vigente')
    or (tg_op = 'UPDATE' and new.modelo_evaluacion = old.modelo_evaluacion) then
    return new;
  end if;
  if current_user in ('anon', 'authenticated', 'service_role', 'authenticator') then
    raise exception 'La versión de evaluación se configura mediante una operación de base de datos autorizada.'
      using errcode = '42501';
  end if;
  if new.estado = 'cerrado' or (tg_op = 'UPDATE' and old.estado = 'cerrado')
    or exists (
      select 1 from public.cuadernos_por_insumos c
      where c.periodo_id = new.id_periodo and private.admite_parciales_costa(c.curso_id, c.asignatura_id)
    ) then
    raise exception 'La versión de evaluación no puede cambiar con cuadernos ordinarios existentes o con el período cerrado.'
      using errcode = '55000';
  end if;
  return new;
end
$$;

create trigger proteger_modelo_evaluacion
before insert or update of modelo_evaluacion on public.periodos_lectivos
for each row execute function private.proteger_modelo_evaluacion();

-- El bloqueo del período serializa el guardado con cualquier cambio de versión.
create function private.exigir_modelo_de_cuaderno(
  p_periodo text, p_curso text, p_asignatura text, p_costa boolean
) returns void language plpgsql set search_path = ''
as $$
declare
  v_modelo text;
begin
  if auth.uid() is null then
    raise exception 'La sesión debe estar activa.' using errcode = '42501';
  end if;
  if not coalesce(private.admite_parciales_costa(p_curso, p_asignatura), false) and not p_costa then
    return;
  end if;
  select modelo_evaluacion into v_modelo from public.periodos_lectivos
  where id_periodo = p_periodo for share;
  if p_costa and (v_modelo is distinct from 'costa_2027'
      or not coalesce(private.admite_parciales_costa(p_curso, p_asignatura), false)) then
    raise exception 'Este cuaderno no usa el modelo Costa 2027–2028.' using errcode = '22023';
  end if;
  if not p_costa and v_modelo = 'costa_2027' then
    raise exception 'Abre el cuaderno con un cliente compatible con los parciales de Costa 2027–2028.'
      using errcode = '55000';
  end if;
end
$$;

-- Los puntos de entrada anteriores conservan su contrato en los cuadernos compatibles.
create or replace function public.guardar_cuaderno_por_insumos(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
begin
  perform private.exigir_modelo_de_cuaderno(p_periodo, p_curso, p_asignatura, false);
  return private.guardar_cuaderno_y_mejoras(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_insumos, p_notas, null
  );
end
$$;

create or replace function public.guardar_cuaderno_con_mejoras(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb, p_mejoras jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
begin
  perform private.exigir_modelo_de_cuaderno(p_periodo, p_curso, p_asignatura, false);
  return private.guardar_cuaderno_y_mejoras(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, p_insumos, p_notas, p_mejoras
  );
end
$$;

create or replace function public.guardar_cuaderno_con_proyecto(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb, p_mejoras jsonb, p_proyecto_individual jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
begin
  perform private.exigir_modelo_de_cuaderno(p_periodo, p_curso, p_asignatura, false);
  return private.guardar_cuaderno_con_proyecto(
    p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision,
    p_insumos, p_notas, p_mejoras, p_proyecto_individual
  );
end
$$;

create function public.guardar_cuaderno_costa_2027(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_revision integer, p_insumos jsonb, p_notas jsonb, p_mejoras jsonb, p_proyecto_individual jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_insumos jsonb;
  v_parciales jsonb;
  v_anteriores jsonb;
  v_revision integer;
begin
  perform private.exigir_modelo_de_cuaderno(p_periodo, p_curso, p_asignatura, true);
  if jsonb_typeof(p_insumos) is distinct from 'array' or pg_column_size(p_insumos) > 20000 then
    raise exception 'El listado de insumos no es válido.' using errcode = '22023';
  end if;
  if jsonb_array_length(p_insumos) > 40 or exists (
    select 1 from jsonb_array_elements(p_insumos) i
    where jsonb_typeof(i) <> 'object'
      or case when i->>'tipo' = 'aporte'
        then i->'parcial' is distinct from '1'::jsonb and i->'parcial' is distinct from '2'::jsonb
        else i ? 'parcial'
      end
  ) then
    raise exception 'Cada aporte formativo debe pertenecer a un parcial entre 1 y 2.' using errcode = '22023';
  end if;

  select coalesce(jsonb_agg(i - 'parcial' order by n), '[]'::jsonb)
  into v_insumos from jsonb_array_elements(p_insumos) with ordinality as e(i,n);

  if private.asignatura_con_proyecto(p_curso, p_asignatura) then
    v_revision := private.guardar_cuaderno_con_proyecto(
      p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision,
      v_insumos, p_notas, p_mejoras, p_proyecto_individual
    );
  else
    if p_proyecto_individual is distinct from '{}'::jsonb then
      raise exception 'Este cuaderno no admite proyecto individual.' using errcode = '22023';
    end if;
    v_revision := private.guardar_cuaderno_y_mejoras(
      p_periodo, p_trimestre, p_curso, p_paralelo, p_asignatura, p_revision, v_insumos, p_notas, p_mejoras
    );
  end if;

  -- El guardado anterior ya verificó la autorización, las matrículas, la revisión y los IDs.
  -- Su bloqueo de fila permanece hasta el fin de toda la operación.
  select coalesce(jsonb_object_agg(i->>'id', i->'parcial'), '{}'::jsonb) into v_parciales
  from jsonb_array_elements(p_insumos) i where i->>'tipo' = 'aporte';
  select c.parciales_formativos into strict v_anteriores from public.cuadernos_por_insumos c
  where (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
    = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura);
  if exists (
    select 1 from jsonb_each(v_parciales) i
    where v_anteriores ? i.key and v_anteriores->i.key is distinct from i.value
  ) then
    raise exception 'Una actividad guardada debe conservar su parcial.' using errcode = '22023';
  end if;
  update public.cuadernos_por_insumos c set parciales_formativos = v_parciales
  where (c.periodo_id,c.trimestre_id,c.curso_id,c.paralelo_id,c.asignatura_id)
    = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura);
  return v_revision;
exception when serialization_failure then
  -- Una revisión desactualizada requiere recargar. PostgREST reintenta 40001.
  raise exception 'Se guardó otra versión del cuaderno.' using errcode = 'PT409';
end
$$;

revoke all on function private.admite_parciales_costa(text,text),
  private.proteger_modelo_evaluacion(), private.exigir_modelo_de_cuaderno(text,text,text,boolean),
  private.guardar_cuaderno_y_mejoras(text,text,text,text,text,integer,jsonb,jsonb,jsonb),
  private.guardar_cuaderno_con_proyecto(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb),
  public.guardar_cuaderno_costa_2027(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb)
  from public, anon, authenticated;
grant execute on function public.guardar_cuaderno_costa_2027(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb)
  to authenticated;

-- El contrato móvil v1 vive en la línea M5/M6. Si está instalado, bloquear sus
-- RPC en el servidor incluso si la captura quedó en cola antes de la activación.
do $android$
begin
  if to_regprocedure('public.contexto_calificaciones_android_v1(text,text)') is null
    and to_regprocedure('public.sincronizar_calificaciones_android_v1(uuid,text,text,boolean)') is null then
    return;
  end if;

  alter function private.ambito_calificaciones_android(text) rename to ambito_calificaciones_android_base;
  create function private.ambito_calificaciones_android(p_asignacion text)
  returns public.asignaciones_docente language plpgsql stable security definer set search_path = ''
  as $func$
  declare
    a public.asignaciones_docente := private.ambito_calificaciones_android_base(p_asignacion);
  begin
    if private.admite_parciales_costa(a.curso_id,a.asignatura_id) and exists (
      select 1 from public.periodos_lectivos p
      where p.id_periodo = a.periodo_id and p.modelo_evaluacion = 'costa_2027'
    ) then
      raise exception 'Este cuaderno requiere un cliente compatible con Costa 2027–2028.' using errcode = '55000';
    end if;
    return a;
  end
  $func$;
  revoke all on function private.ambito_calificaciones_android(text) from public, anon, authenticated;

  alter function public.sincronizar_calificaciones_android_v1(uuid,text,text,boolean) set schema private;
  revoke all on function private.sincronizar_calificaciones_android_v1(uuid,text,text,boolean) from public, anon, authenticated;

  create function public.sincronizar_calificaciones_android_v1(
    p_operacion uuid, p_captura text, p_huella text, p_conciliar boolean default false
  ) returns jsonb language plpgsql security definer set search_path = ''
  as $func$
  declare
    v_captura jsonb;
    a public.asignaciones_docente;
  begin
    if p_operacion is not null and p_conciliar is not null and octet_length(p_captura) <= 245760
      and p_huella = encode(sha256(convert_to(p_captura,'UTF8')),'hex') then
      begin
        v_captura := p_captura::jsonb;
        perform (v_captura->>'revision')::integer;
      exception when data_exception then
        v_captura := null;
      end;
      if v_captura is not null then
        a := private.ambito_calificaciones_android(v_captura->>'asignacion_id');
        perform private.exigir_modelo_de_cuaderno(a.periodo_id,a.curso_id,a.asignatura_id,false);
      end if;
    end if;
    return private.sincronizar_calificaciones_android_v1(p_operacion,p_captura,p_huella,p_conciliar);
  end
  $func$;
  revoke all on function public.sincronizar_calificaciones_android_v1(uuid,text,text,boolean) from public, anon, authenticated;
  grant execute on function public.sincronizar_calificaciones_android_v1(uuid,text,text,boolean) to authenticated;
end
$android$;
