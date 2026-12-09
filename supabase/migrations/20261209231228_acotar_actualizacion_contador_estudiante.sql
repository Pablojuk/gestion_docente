-- El contador tiene una sola fila. La condición conserva el guardado con safeupdate activo.
create or replace function private.asignar_codigo_estudiante()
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
    where singleton
    returning ultimo into v_numero;
    new.codigo := private.formatear_codigo_estudiante(v_numero);
  elsif new.codigo ~ '^EST-[0-9]{1,18}$' then
    v_numero := substring(new.codigo from 5)::bigint;
    update private.contador_codigo_estudiante set ultimo = v_numero where ultimo < v_numero;
  end if;
  return new;
end;
$$;
