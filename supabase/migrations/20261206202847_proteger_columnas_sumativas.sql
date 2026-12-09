create function private.proteger_columnas_sumativas()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if exists (
    select 1 from jsonb_array_elements(old.insumos) as columna(insumo)
    where insumo->>'tipo' in ('proyecto', 'evaluacion')
      and not (new.insumos @> jsonb_build_array(jsonb_build_object('id', insumo->>'id')))
  ) then
    raise exception 'Las columnas de proyecto interdisciplinar y evaluación sumativa no se pueden quitar.'
      using errcode = 'P0001';
  end if;

  return new;
end;
$$;

revoke all on function private.proteger_columnas_sumativas() from public, anon, authenticated;

create trigger proteger_columnas_sumativas
before update of insumos on public.cuadernos_por_insumos
for each row when (old.insumos is distinct from new.insumos)
execute function private.proteger_columnas_sumativas();
