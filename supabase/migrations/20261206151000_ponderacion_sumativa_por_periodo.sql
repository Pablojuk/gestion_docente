-- Los períodos existentes conservan su promedio por insumo hasta configurar los pesos.
alter table public.periodos_lectivos
  add column porcentaje_proyecto smallint
    check (porcentaje_proyecto between 1 and 29);

alter table public.periodos_lectivos
  alter column porcentaje_proyecto set default 15;

create function public.guardar_ponderacion_sumativa(
  p_periodo text, p_porcentaje_proyecto integer, p_anterior integer
) returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_porcentaje integer;
begin
  if auth.uid() is null or not private.is_academic_admin() then
    raise exception 'La ponderación del período corresponde a la administración académica.' using errcode = '42501';
  end if;

  if p_porcentaje_proyecto is null or p_porcentaje_proyecto not between 1 and 29 then
    raise exception 'El proyecto y la evaluación deben sumar 30 puntos porcentuales, con al menos un punto para cada componente.'
      using errcode = '22023';
  end if;

  update public.periodos_lectivos
  set porcentaje_proyecto = p_porcentaje_proyecto
  where id_periodo = p_periodo
    and estado in ('planificado', 'activo')
    and porcentaje_proyecto is not distinct from p_anterior
  returning porcentaje_proyecto into v_porcentaje;

  if not found then
    raise exception 'El período se cerró o su configuración cambió. Vuelve a cargar los períodos antes de editar.'
      using errcode = '40001';
  end if;

  return v_porcentaje;
end;
$$;

revoke all on function public.guardar_ponderacion_sumativa(text, integer, integer) from public, anon, authenticated;
grant execute on function public.guardar_ponderacion_sumativa(text, integer, integer) to authenticated;
