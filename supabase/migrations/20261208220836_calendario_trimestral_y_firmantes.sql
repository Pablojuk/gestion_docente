create function private.guardar_calendario_trimestre(p_periodo text, p_trimestre text, p_inicio date, p_fin date)
returns void language plpgsql security definer set search_path = ''
as $$
declare
  v_periodo public.periodos_lectivos%rowtype;
  v_numero integer;
begin
  if auth.uid() is null or not coalesce(private.is_academic_admin(), false) then
    raise exception 'Solo la administración puede configurar el calendario del trimestre.' using errcode = '42501';
  end if;

  select * into v_periodo from public.periodos_lectivos p
    where p.id_periodo = p_periodo for update;
  if not found or v_periodo.estado not in ('activo', 'planificado') then
    raise exception 'Este período lectivo no admite cambios de calendario.' using errcode = 'P0001';
  end if;

  select t.numero into v_numero from public.trimestres t
    where t.id_trimestre = p_trimestre and t.periodo_id = p_periodo;
  if not found then
    raise exception 'El trimestre no pertenece al período seleccionado.' using errcode = 'P0001';
  end if;

  if p_inicio is null or p_fin is null or not isfinite(p_inicio) or not isfinite(p_fin)
    or p_inicio > p_fin or p_fin > p_inicio + 366
    or p_inicio < v_periodo.fecha_inicio or p_fin > v_periodo.fecha_fin then
    raise exception 'Elige un rango válido dentro del período lectivo.' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from public.trimestres t where t.periodo_id = p_periodo and t.id_trimestre <> p_trimestre
      and ((t.numero < v_numero and t.fecha_fin >= p_inicio) or (t.numero > v_numero and t.fecha_inicio <= p_fin))
  ) then
    raise exception 'El rango debe respetar el orden y las fechas de los demás trimestres.' using errcode = 'P0001';
  end if;

  update public.trimestres set fecha_inicio = p_inicio, fecha_fin = p_fin
    where id_trimestre = p_trimestre and periodo_id = p_periodo;
end;
$$;

create function public.guardar_calendario_trimestre(p_periodo text, p_trimestre text, p_inicio date, p_fin date)
returns void language sql security invoker set search_path = ''
as $$
  select private.guardar_calendario_trimestre(p_periodo, p_trimestre, p_inicio, p_fin)
$$;

create function private.listar_firmantes_documentos()
returns table(id text, nombres text, apellidos text, titulo text)
language sql stable security definer set search_path = ''
as $$
  select d.id_docente, d.nombres, d.apellidos, d.titulo
  from public.docentes d
  where auth.uid() is not null and d.activo
    and (private.is_academic_admin() or private.has_role('docente'::public.app_role))
  order by d.apellidos, d.nombres, d.id_docente
$$;

create function public.listar_firmantes_documentos()
returns table(id text, nombres text, apellidos text, titulo text)
language sql stable security invoker set search_path = ''
as $$
  select * from private.listar_firmantes_documentos()
$$;

revoke all on function private.guardar_calendario_trimestre(text,text,date,date),
  public.guardar_calendario_trimestre(text,text,date,date), private.listar_firmantes_documentos(),
  public.listar_firmantes_documentos() from public, anon, authenticated;
grant execute on function private.guardar_calendario_trimestre(text,text,date,date),
  public.guardar_calendario_trimestre(text,text,date,date), private.listar_firmantes_documentos(),
  public.listar_firmantes_documentos() to authenticated;
