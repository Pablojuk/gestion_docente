-- Sesiones sintéticas para invocar funciones con las mismas claims que suministra Auth.
create function pg_temp.asumir_sesion(p_usuario text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub',p_usuario,true);
  perform set_config('request.jwt.claims',
    case when p_usuario='' then '{}' else jsonb_build_object('sub',p_usuario,'session_id',p_usuario)::text end,true);
end;
$$;
