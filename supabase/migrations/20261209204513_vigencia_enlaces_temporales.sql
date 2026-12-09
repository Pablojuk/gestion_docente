-- Los enlaces son copias temporales. Cualquier traslado o baja invalida el token aunque se reabra la matrícula.
create function private.caducar_enlaces_de_matricula()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update private.certificados_compartidos set vence_en=statement_timestamp()
  where matricula_id=old.id_matricula and vence_en>statement_timestamp();
  update private.detalles_notas_compartidos set vence_en=statement_timestamp()
  where matricula_id=old.id_matricula and vence_en>statement_timestamp();
  return new;
end;
$$;
revoke all on function private.caducar_enlaces_de_matricula() from public,anon,authenticated,service_role;

create trigger matricula_caduca_enlaces
after update of periodo_id,curso_id,paralelo_id,estudiante_id,estado on public.matriculas
for each row when (
  (old.periodo_id,old.curso_id,old.paralelo_id,old.estudiante_id,old.estado)
    is distinct from (new.periodo_id,new.curso_id,new.paralelo_id,new.estudiante_id,new.estado)
)
execute function private.caducar_enlaces_de_matricula();

create function private.caducar_enlaces_de_estudiante()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  update private.certificados_compartidos c set vence_en=statement_timestamp()
  from public.matriculas m where c.matricula_id=m.id_matricula and m.estudiante_id=old.id_estudiante
    and c.vence_en>statement_timestamp();
  update private.detalles_notas_compartidos d set vence_en=statement_timestamp()
  from public.matriculas m where d.matricula_id=m.id_matricula and m.estudiante_id=old.id_estudiante
    and d.vence_en>statement_timestamp();
  return new;
end;
$$;
revoke all on function private.caducar_enlaces_de_estudiante() from public,anon,authenticated,service_role;

create trigger estudiante_caduca_enlaces
after update of activo on public.estudiantes
for each row when (old.activo and not new.activo)
execute function private.caducar_enlaces_de_estudiante();

create or replace function private.consultar_certificado_compartido(p_token text)
returns jsonb language plpgsql volatile security definer set search_path = ''
as $$
begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return (
  select jsonb_build_object('instantanea',c.instantanea,'html',c.html,'vence_en',c.vence_en)
  from private.certificados_compartidos c
  join public.matriculas m on m.id_matricula=c.matricula_id and m.estado='activa'
  join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
  where p_token~'^[0-9a-f]{64}$'
    and c.token_hash=sha256(convert_to(p_token,'UTF8')) and c.vence_en>statement_timestamp()
    and (c.instantanea is null or (c.estudiante_contexto=m.estudiante_id and
      (c.instantanea#>>'{periodo,id_periodo}',c.instantanea#>>'{grupo,curso_id}',c.instantanea#>>'{grupo,paralelo_id}')
        =(m.periodo_id,m.curso_id,m.paralelo_id)))
  );
end;
$$;

create or replace function public.leer_certificado_compartido(p_token text)
returns text language sql security invoker stable set search_path = ''
return public.consultar_certificado_compartido(p_token)->>'html';

-- Operación interna. El horario se instala por separado después de aprobar la retención.
create function private.depurar_enlaces_temporales()
returns jsonb language plpgsql security invoker set search_path = ''
as $$
declare
  certificados integer;
  detalles integer;
begin
  with lote as (
    select matricula_id,corte from private.certificados_compartidos
    where vence_en<=statement_timestamp()-interval '1 day' order by vence_en,matricula_id,corte
    limit 500 for update skip locked
  ), bajas as (
    delete from private.certificados_compartidos c using lote l
    where (c.matricula_id,c.corte)=(l.matricula_id,l.corte) returning 1
  )
  select count(*) into certificados from bajas;
  with lote as (
    select matricula_id,trimestre_id,asignatura_id from private.detalles_notas_compartidos
    where vence_en<=statement_timestamp()-interval '1 day' order by vence_en,matricula_id,trimestre_id,asignatura_id
    limit 500 for update skip locked
  ), bajas as (
    delete from private.detalles_notas_compartidos d using lote l
    where (d.matricula_id,d.trimestre_id,d.asignatura_id)=(l.matricula_id,l.trimestre_id,l.asignatura_id) returning 1
  )
  select count(*) into detalles from bajas;
  return jsonb_build_object('certificados',certificados,'detalles',detalles);
end;
$$;
revoke all on function private.depurar_enlaces_temporales() from public,anon,authenticated,service_role;
