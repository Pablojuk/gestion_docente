-- El selector documental reutiliza la autorización de tutoría y el directorio activo.
-- El RPC original conserva su contrato para las versiones anteriores de Android.
create function private.firmantes_certificado_android(p_periodo text,p_curso text,p_paralelo text)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  contexto jsonb;
begin
  contexto := private.firmantes_documento_android(p_periodo,p_curso,p_paralelo,null,true);
  return contexto || jsonb_build_object('opciones',(
    select coalesce(jsonb_agg(to_jsonb(f) order by f.apellidos,f.nombres,f.id),'[]'::jsonb)
    from private.listar_firmantes_documentos() f
  ));
end
$$;

create function public.firmantes_certificado_android(p_periodo text,p_curso text,p_paralelo text)
returns jsonb language sql stable security invoker set search_path=''
return private.firmantes_certificado_android(p_periodo,p_curso,p_paralelo);

revoke all on function private.firmantes_certificado_android(text,text,text),
  public.firmantes_certificado_android(text,text,text) from public,anon,authenticated,service_role;
grant execute on function private.firmantes_certificado_android(text,text,text),
  public.firmantes_certificado_android(text,text,text) to android_docente;
