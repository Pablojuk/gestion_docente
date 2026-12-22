begin;

insert into public.configuracion_sistema(id)
values (1)
on conflict (id) do nothing;

create function private.consultar_horario_docente(p_periodo text,p_desde date,p_hasta date,p_docente text)
returns setof jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not coalesce(private.is_academic_admin(),false) then
    raise exception 'Solo Rectorado puede consultar el horario de otro docente.' using errcode='42501';
  end if;
  if p_docente is null or p_desde is null or p_hasta is null or not isfinite(p_desde) or not isfinite(p_hasta)
    or p_hasta-p_desde not between 0 and 30 then
    raise exception 'Selecciona un docente y un intervalo de hasta 31 días.' using errcode='22023';
  end if;
  return query
    select to_jsonb(c)
    from private.clases_horario_en_scope(p_periodo,p_desde,p_hasta,true) c
    join public.horarios_docentes h on h.id=c.bloque_id
    join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id and a.docente_id=p_docente
    order by c.fecha,c.inicio,c.bloque_id;
end
$$;

create function public.consultar_horario_docente(p_periodo text,p_desde date,p_hasta date,p_docente text)
returns setof jsonb language sql stable security invoker set search_path=''
as $$ select * from private.consultar_horario_docente(p_periodo,p_desde,p_hasta,p_docente) $$;

revoke all on function private.consultar_horario_docente(text,date,date,text),
  public.consultar_horario_docente(text,date,date,text) from public,anon,authenticated;
grant execute on function private.consultar_horario_docente(text,date,date,text),
  public.consultar_horario_docente(text,date,date,text) to authenticated;

create unique index docentes_correo_contacto_unico
  on public.docentes (lower(btrim(correo_contacto))) where correo_contacto is not null;
create unique index teacher_email_requests_correo_unico
  on private.teacher_email_requests (lower(btrim(email)));

create function private.reservar_correo_docente(p_correo text,p_ficha text,p_usuario uuid)
returns void language plpgsql security definer set search_path=''
as $$
begin
  perform pg_advisory_xact_lock(hashtextextended('correo-docente:'||p_correo,0));
  if exists (select from public.docentes where correo_contacto is not null
      and lower(btrim(correo_contacto))=p_correo and id_docente is distinct from p_ficha)
    or exists (select from private.teacher_email_requests
      where lower(btrim(email))=p_correo and user_id is distinct from p_usuario) then
    raise exception 'El correo ya pertenece a otra ficha o solicitud docente.' using errcode='23505';
  end if;
end
$$;

create function private.validar_correo_ficha_docente()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if tg_op='UPDATE' and (old.correo_contacto,old.user_id) is not distinct from (new.correo_contacto,new.user_id) then
    return new;
  end if;
  new.correo_contacto := nullif(lower(btrim(new.correo_contacto)),'');
  if new.correo_contacto is null and (tg_op='INSERT' or new.user_id is null) then return new; end if;
  if new.user_id is not null and not exists (
    select from auth.users where id=new.user_id and deleted_at is null
      and lower(email)=new.correo_contacto
  ) then
    raise exception 'El correo de una cuenta vinculada se actualiza mediante la confirmación en Auth.' using errcode='23514';
  end if;
  perform private.reservar_correo_docente(new.correo_contacto,new.id_docente,new.user_id);
  return new;
end
$$;

create function private.validar_solicitud_correo_docente()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  new.email := lower(btrim(new.email));
  perform private.reservar_correo_docente(new.email,
    (select id_docente from public.docentes where user_id=new.user_id),new.user_id);
  if exists (select from auth.users where deleted_at is null and lower(email)=new.email and id<>new.user_id) then
    raise exception 'El correo ya está en uso en Auth.' using errcode='23505';
  end if;
  return new;
end
$$;

revoke all on function private.reservar_correo_docente(text,text,uuid),
  private.validar_correo_ficha_docente(),private.validar_solicitud_correo_docente() from public,anon,authenticated;

create trigger validar_correo_ficha_docente before insert or update of correo_contacto,user_id on public.docentes
for each row execute function private.validar_correo_ficha_docente();
create trigger validar_solicitud_correo_docente before insert or update of email on private.teacher_email_requests
for each row execute function private.validar_solicitud_correo_docente();

-- Valida la reserva antes de que Supabase Auth cree una cuenta.
create or replace function private.habilitar_acceso_docente(
  p_actor uuid, p_sesion uuid, p_docente text, p_correo text, p_confirmar boolean
) returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  v_docente public.docentes%rowtype;
  v_usuario auth.users%rowtype;
  v_correo text := pg_catalog.lower(pg_catalog.btrim(p_correo));
  v_enlace boolean;
  v_vinculado boolean;
  v_nuevo_rol boolean;
begin
  perform 1 from auth.sessions s
  join private.user_roles r on r.user_id = s.user_id
  where s.id = p_sesion and s.user_id = p_actor and r.is_active
    and r.role in ('admin_general','admin_institucional')
  for share of s,r;
  if not found then
    raise exception using errcode = '42501', message = 'Solo Rectorado puede habilitar cuentas docentes.';
  end if;
  if p_confirmar is null or coalesce(char_length(v_correo),0) not between 3 and 254
    or v_correo !~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$' then
    raise exception using errcode = 'P0001', message = 'Ingresa un correo electrónico válido.';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('alta-docente:' || v_correo,0));
  select * into v_docente from public.docentes d where d.id_docente = p_docente for update;
  if not found or not v_docente.activo then
    raise exception using errcode = 'P0001', message = 'Debes seleccionar una ficha docente activa.';
  end if;

  begin
    perform private.reservar_correo_docente(v_correo,p_docente,v_docente.user_id);
  exception when unique_violation then
    raise exception 'El correo ya pertenece a otra ficha o solicitud docente.' using errcode='P0001';
  end;

  select * into v_usuario from auth.users u
  where pg_catalog.lower(u.email) = v_correo and not coalesce(u.is_sso_user,false) and u.deleted_at is null
  for share;
  if not found then
    if v_docente.user_id is not null then
      raise exception using errcode = 'P0001', message = 'La ficha ya tiene una cuenta vinculada con otro correo.';
    end if;
    if p_confirmar then
      raise exception using errcode = 'P0001', message = 'No se pudo confirmar la cuenta. Revisa el correo e inténtalo nuevamente.';
    end if;
    return jsonb_build_object('crear',true);
  end if;
  v_vinculado := v_docente.user_id is not null;

  if (v_vinculado and v_docente.user_id <> v_usuario.id)
    or exists (select 1 from public.docentes d where d.user_id = v_usuario.id and d.id_docente <> p_docente)
    or (v_usuario.raw_app_meta_data ? 'ueeh_docente_alta' and
      (v_usuario.raw_app_meta_data->>'ueeh_docente_alta') is distinct from p_docente) then
    raise exception using errcode = 'P0001', message = 'El correo está asociado a otra ficha o la ficha ya tiene una cuenta distinta.';
  end if;
  if v_usuario.id = p_actor or exists (
    select 1 from private.user_roles r where r.user_id = v_usuario.id and r.is_active and r.role <> 'docente'
  ) then
    raise exception using errcode = 'P0001', message = 'Ese correo pertenece a una cuenta con otro rol institucional. Usa el correo del docente.';
  end if;
  if v_usuario.email_confirmed_at is null or v_usuario.banned_until > now() or exists (
    select 1 from public.account_security_state s where s.user_id = v_usuario.id and (s.is_suspended or s.must_change_password)
  ) or exists (
    select 1 from private.user_roles r where r.user_id = v_usuario.id and r.role = 'docente' and not r.is_active
  ) then
    raise exception using errcode = 'P0001', message = 'Esa cuenta ya existe y requiere revisar su confirmación o su estado de acceso.';
  end if;

  if p_confirmar then
    insert into private.user_roles (user_id, role, is_active, assigned_by)
    values (v_usuario.id,'docente',true,p_actor)
    on conflict (user_id,role) do nothing;
    v_nuevo_rol := found;
    if not exists (
      select 1 from private.user_roles r where r.user_id = v_usuario.id and r.role = 'docente' and r.is_active
    ) then
      raise exception using errcode = 'P0001', message = 'El rol docente está deshabilitado para esta cuenta.';
    end if;

    if not v_vinculado then
      update public.docentes set user_id = v_usuario.id, correo_contacto = v_correo, updated_at = now()
        where id_docente = p_docente;
    end if;
    if not v_vinculado or v_nuevo_rol then
      insert into public.account_security_audit (actor_user_id,target_user_id,action,reason,details)
      values (p_actor,v_usuario.id,'teacher_access_enabled','Alta de acceso desde el directorio docente.',
        jsonb_build_object('docente_id',p_docente));
    end if;
  end if;

  -- Solo se emiten enlaces para cuentas creadas aquí que aún no han iniciado sesión.
  v_enlace := (v_usuario.raw_app_meta_data->>'ueeh_docente_alta') = p_docente
    and v_usuario.last_sign_in_at is null;
  return jsonb_build_object('crear',false,'habilitada',p_confirmar or v_vinculado,'primer_ingreso',coalesce(v_enlace,false));
end;
$$;

-- El tutor puede usar un cierre publicado para su certificado individual sin recibir
-- el acceso colectivo al cuaderno o al cierre de una asignatura ajena.
create or replace function private.instantanea_academica(p_matricula text, p_corte text, p_tutor text, p_rector text, p_tipo_informe text)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  m record;
  v_tope integer;
begin
  select ma.periodo_id, ma.curso_id, ma.paralelo_id, c.nombre curso_nombre, pa.nombre paralelo_nombre,
    e.apellidos || ', ' || e.nombres estudiante
  into m
  from public.matriculas ma
  join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
  join public.cursos c on c.id_curso=ma.curso_id
  join public.paralelos pa on pa.id_paralelo=ma.paralelo_id
  where ma.id_matricula=p_matricula and ma.estado='activa'
    and ma.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP','CUR-001','CUR-002','CUR-003',
      'CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009','CUR-000','CUR-00A','CUR-00B');
  if not found then
    raise exception 'La matrícula no está disponible para compartir certificados.' using errcode='22023';
  end if;

  if p_corte='anual' and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP') then
    v_tope:=3;
  else
    select numero into v_tope from public.trimestres where id_trimestre=p_corte and periodo_id=m.periodo_id;
  end if;
  if v_tope is null then raise exception 'El corte no corresponde a la matrícula.' using errcode='22023'; end if;

  if (p_tutor is not null and not exists(select 1 from public.docentes where id_docente=p_tutor and activo))
    or (p_rector is not null and not exists(select 1 from public.docentes where id_docente=p_rector and activo)) then
    raise exception 'Una firma seleccionada ya no está disponible.' using errcode='22023';
  end if;

  return (
    with trimestres as (
      select id_trimestre, numero, nombre, fecha_inicio, fecha_fin
      from public.trimestres where periodo_id=m.periodo_id and numero<=v_tope
      and (p_tipo_informe is distinct from 'trimestral' or id_trimestre=p_corte)
    ), asignaciones as (
      select a.asignatura_id, a.docente_id, s.nombre,
        jsonb_build_object('nombres', d.nombres, 'apellidos', d.apellidos, 'titulo', d.titulo) docente
      from public.asignaciones_docente a
      join public.docentes d on d.id_docente=a.docente_id and d.activo
      join public.asignaturas s on s.id_asignatura=a.asignatura_id
      where (a.periodo_id,a.curso_id,a.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id) and a.activo
        and (p_tipo_informe is null or s.activo)
    ), materias as (
      select a.asignatura_id id, a.nombre from asignaciones a
      union
      select a.asignatura_id, a.asignatura_nombre
      from private.listar_plantillas_calificaciones_admin(m.periodo_id) a
      where (a.curso_id,a.paralelo_id)=(m.curso_id,m.paralelo_id)
        and (p_tipo_informe is null or exists (
          select 1 from public.asignaturas sa where sa.id_asignatura=a.asignatura_id and sa.activo
        ))
    ), malla as (
      select * from materias
      union
      select 'ASIG-00C','Evaluación comportamental' where exists(select 1 from materias where id='ASIG-00A')
    ), insumos_desarrollo as (
      select c.asignatura_id,c.trimestre_id,c.insumos,
        case when c.notas ? p_matricula then jsonb_build_object('alumno', c.notas->p_matricula) else '{}'::jsonb end notas
      from public.cuadernos_por_insumos c join materias a on a.id=c.asignatura_id join trimestres t on t.id_trimestre=c.trimestre_id
      where (c.periodo_id,c.curso_id,c.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)
        and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP')
    ), cierres as (
      select a.id, (
        select (f - 'id' - 'nombre' - 'codigo')
        from jsonb_array_elements(
          case when p_tipo_informe is null
            and private.puede_consultar_cuaderno_cualitativo(m.periodo_id,m.curso_id,m.paralelo_id,a.id)
            then private.gestionar_cierre_anual(
            m.periodo_id,m.curso_id,m.paralelo_id,a.id,'consultar',null,'{}'::jsonb,null)->'filas'
          else (select ca.filas from private.cierres_anuales_materia ca
            where (ca.periodo_id,ca.curso_id,ca.paralelo_id,ca.asignatura_id)=(m.periodo_id,m.curso_id,m.paralelo_id,a.id)
              and ca.estado='cerrado') end
        ) f where f->>'id'=p_matricula
      ) fila
      from materias a
      join public.asignaturas_por_curso ac on ac.curso_id=m.curso_id and ac.asignatura_id=a.id
      where v_tope=3 and p_tipo_informe is distinct from 'trimestral' and private.asignatura_con_proyecto(m.curso_id,a.id)
    ), proyectos as (
      select t.id_trimestre, private.resumen_proyecto_interdisciplinar(m.periodo_id,t.id_trimestre,
        m.curso_id,m.paralelo_id)->'estudiantes'->p_matricula nota
      from trimestres t
      where exists(select 1 from materias a where private.asignatura_con_proyecto(m.curso_id,a.id))
    ), puntajes as (
      select a.id,t.id_trimestre,
        case when m.curso_id in ('CUR-000','CUR-00A','CUR-00B') and a.id ~ '^ASIG-(00[1-9]|01[0-3]|EPC)$'
          then private.puntaje_certificado('ASIG-00B',c.insumos,c.notas->p_matricula,null,null,null)
          else private.puntaje_certificado(a.id,c.insumos,c.notas->p_matricula,c.mejoras->p_matricula,
          p.porcentaje_proyecto,
          case when private.asignatura_con_proyecto(m.curso_id,a.id) then (j.nota->>'nota')::integer end) end as n,
        (select v.valoracion from public.calificaciones_cualitativas v
          join public.cuadernos_cualitativos q on q.id_cuaderno=v.cuaderno_id
          where m.curso_id in ('CUR-000','CUR-00A','CUR-00B')
            and (q.periodo_id,q.curso_id,q.paralelo_id,q.asignatura_id)=(m.periodo_id,m.curso_id,m.paralelo_id,a.id)
            and (v.trimestre_id,v.matricula_id)=(t.id_trimestre,p_matricula)) oficial_directa,
        coalesce(c.notas ? p_matricula and c.notas->p_matricula <> '{}'::jsonb,false) as registrada
      from malla a cross join trimestres t cross join public.periodos_lectivos p
      left join proyectos j on j.id_trimestre=t.id_trimestre
      left join public.cuadernos_por_insumos c on (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id,c.trimestre_id)
        =(m.periodo_id,m.curso_id,m.paralelo_id,case when a.id='ASIG-00C' then 'ASIG-00A' else a.id end,t.id_trimestre)
      where p.id_periodo=m.periodo_id and m.curso_id not in ('CUR-INI1','CUR-INI2','CUR-PREP')
        and (p_tipo_informe is null
          or a.id in ('ASIG-00A','ASIG-00C')
          or private.admite_parciales_costa(m.curso_id,a.id)
          or (a.id='ASIG-00B' and m.curso_id not in ('CUR-007','CUR-008','CUR-009'))
          or (a.id='ASIG-000' and m.curso_id in ('CUR-004','CUR-005','CUR-006')))
    ), dias as (
      select t.numero,s.fecha,coalesce(max(case z.estado when 'P' then 4 when 'AT' then 3 when 'FI' then 2 when 'FJ' then 1 end),
        case when private.aplicabilidad_asistencia(p_matricula,m.curso_id,m.paralelo_id,s.fecha)='vigente'
          and s.fecha<=(statement_timestamp() at time zone 'America/Guayaquil')::date then 4 end) as marca
      from public.sesiones_asistencia s join trimestres t on t.id_trimestre=s.trimestre_id
      join public.periodos_lectivos p on p.id_periodo=m.periodo_id
      left join public.marcas_asistencia z on z.sesion_id=s.id and z.matricula_id=p_matricula
      where (s.periodo_id,s.curso_id,s.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)
        and private.aplicabilidad_asistencia(p_matricula,m.curso_id,m.paralelo_id,s.fecha)<>'fuera'
        and (t.fecha_inicio is null or t.fecha_fin is null
          or greatest(p.fecha_inicio,t.fecha_inicio)>least(p.fecha_fin,t.fecha_fin)
          or s.fecha between greatest(p.fecha_inicio,t.fecha_inicio) and least(p.fecha_fin,t.fecha_fin))
      group by t.numero,s.fecha
    ), totales as (
      select case when grouping(numero)=1 then 'ANUAL' else 'T'||numero end as corte,
        jsonb_build_object('registro',count(marca),'justificacion',count(*) filter(where marca=1),
          'injustificado',count(*) filter(where marca=2),'total',count(*) filter(where marca>=3)) dato
      from dias group by grouping sets ((numero),()) having count(marca)>0 and (p_tipo_informe is distinct from 'trimestral' or grouping(numero)=0)
    )
    select jsonb_build_object(
      'esquema',1,'corte',p_corte,'fecha',to_char(statement_timestamp() at time zone 'America/Guayaquil','YYYY-MM-DD'),
      'alumno',jsonb_build_object('id','alumno','nombre',m.estudiante),
      'grupo',jsonb_build_object('curso_id',m.curso_id,'curso_nombre',m.curso_nombre,
        'paralelo_id',m.paralelo_id,'paralelo_nombre',m.paralelo_nombre),
      'periodo',(select jsonb_build_object('id_periodo',p.id_periodo,'anio_inicio',p.anio_inicio,'anio_fin',p.anio_fin,
        'estado',p.estado,'porcentaje_proyecto',p.porcentaje_proyecto,'fecha_inicio',p.fecha_inicio,'fecha_fin',p.fecha_fin)
        from public.periodos_lectivos p where p.id_periodo=m.periodo_id),
      'institucion',(select jsonb_build_object('nombre',i.nombre,'codigo_amie',i.codigo_amie,'rector',i.rector,'jornada',i.jornada)
        from public.institucion i where singleton=true),
      'trimestres',coalesce((select jsonb_agg(to_jsonb(t) order by t.numero) from trimestres t),'[]'),
      'asignaciones',coalesce((select jsonb_agg(jsonb_build_object('asignatura_id',a.asignatura_id,'nombre',a.nombre,'docente',a.docente) order by a.asignatura_id,a.docente_id) from asignaciones a),'[]'),
      'materias',coalesce((select jsonb_object_agg(id,nombre) from materias),'{}'),
      'insumosDesarrollo',coalesce((select jsonb_agg(to_jsonb(c) order by c.asignatura_id,c.trimestre_id) from insumos_desarrollo c),'[]'),
      'puntajes',coalesce((select jsonb_agg(to_jsonb(x) order by x.id,x.id_trimestre) from puntajes x),'[]'),
      'cierres',coalesce((select jsonb_object_agg(id,fila) from cierres where fila is not null),'{}'),
      'asistencia',coalesce((select jsonb_object_agg(corte,dato) from totales),'{}'),
      'tutor',(select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
        from public.docentes d where d.id_docente=coalesce(p_tutor,(select t.docente_id from public.tutores_curso t
          where (t.periodo_id,t.curso_id,t.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id))) and d.activo),
      'rector',(select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
        from public.docentes d where d.id_docente=p_rector and d.activo)
    )
  );
end;
$$;

-- La habilitación se registra por período sintético después de aplicar la migración.
create table private.periodos_certificado_publico_qa (
  periodo_id text primary key references public.periodos_lectivos(id_periodo)
);
create table private.certificados_publicos (
  token_hash bytea primary key check(octet_length(token_hash)=32),
  matricula_id text not null references public.matriculas(id_matricula) on delete cascade,
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  estudiante_id text not null,
  curso_id text not null,
  paralelo_id text not null,
  corte text not null,
  instantanea jsonb not null,
  creado_por uuid not null,
  emitido_en timestamptz not null,
  vence_en timestamptz not null,
  revocado_en timestamptz,
  revocado_por uuid,
  check(vence_en=emitido_en+interval '168 hours')
);
create unique index certificados_publicos_uno_por_corte
  on private.certificados_publicos(matricula_id,corte) where revocado_en is null;
create table private.limite_lectura_certificado (like private.limite_lectura_reporte including all);

alter table private.periodos_certificado_publico_qa enable row level security;
alter table private.certificados_publicos enable row level security;
alter table private.limite_lectura_certificado enable row level security;
revoke all on private.periodos_certificado_publico_qa,private.certificados_publicos,private.limite_lectura_certificado
  from public,anon,authenticated;

create function private.gestionar_certificado_publico(
  p_matricula text,p_corte text,p_accion text,p_tutor text,p_rector text
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  m public.matriculas%rowtype;
  v_actor uuid := auth.uid();
  v_ahora timestamptz := statement_timestamp();
  v_vence timestamptz := v_ahora+interval '168 hours';
  v_token text;
  v_certificado jsonb;
begin
  if v_actor is null or p_accion is null or p_accion not in ('crear','revocar') then
    raise exception 'Operación de certificado no autorizada.' using errcode='42501';
  end if;
  select ma.* into m from public.matriculas ma
    join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
    join private.periodos_certificado_publico_qa q on q.periodo_id=ma.periodo_id
    where ma.id_matricula=p_matricula and ma.estado='activa' for update of ma;
  if not found or not coalesce(private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id),false) then
    raise exception 'El certificado no está disponible para tu cuenta o para este período de QA.' using errcode='42501';
  end if;
  if (p_tutor is not null or p_rector is not null) and not coalesce(private.is_academic_admin(),false) then
    raise exception 'Solo Rectorado puede seleccionar firmantes.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);

  if p_accion='crear' then
    v_certificado := private.instantanea_academica(p_matricula,p_corte,p_tutor,p_rector,null);
    -- El renderizador de certificados usa solamente las valoraciones del ámbito.
    v_certificado := jsonb_set(v_certificado,'{insumosDesarrollo}',(
      select coalesce(jsonb_agg(jsonb_set(h.hoja,'{notas}',jsonb_build_object('alumno',
        (select coalesce(jsonb_object_agg(n.clave,n.valor),'{}')
         from jsonb_each(h.hoja#>'{notas,alumno}') n(clave,valor)
         where right(n.clave,12)<>':observacion')
      )) order by h.orden),'[]')
      from jsonb_array_elements(v_certificado->'insumosDesarrollo') with ordinality h(hoja,orden)
    ));
  end if;

  update private.certificados_publicos c set revocado_en=v_ahora,revocado_por=v_actor
    where (c.matricula_id,c.corte)=(p_matricula,p_corte) and c.revocado_en is null
      and (p_accion='crear' or c.vence_en>v_ahora);
  if p_accion='revocar' then return to_jsonb(found); end if;

  v_token := encode(extensions.gen_random_bytes(32),'hex');
  insert into private.certificados_publicos
    (token_hash,matricula_id,periodo_id,estudiante_id,curso_id,paralelo_id,corte,instantanea,creado_por,emitido_en,vence_en)
    values (sha256(convert_to(v_token,'UTF8')),p_matricula,m.periodo_id,m.estudiante_id,m.curso_id,m.paralelo_id,
      p_corte,v_certificado,v_actor,v_ahora,v_vence);
  return jsonb_build_object('token',v_token,'vence_en',v_vence);
end
$$;

create function public.gestionar_certificado_publico(
  p_matricula text,p_corte text,p_accion text,p_tutor text default null,p_rector text default null
) returns jsonb language sql security invoker set search_path=''
return private.gestionar_certificado_publico(p_matricula,p_corte,p_accion,p_tutor,p_rector);

create function private.leer_certificado_publico(p_token text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  v_ahora timestamptz := statement_timestamp();
  v_huella bytea := sha256(convert_to(left(coalesce(p_token,''),64),'UTF8'));
  v_enlace private.certificados_publicos%rowtype;
begin
  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"},{"Referrer-Policy":"no-referrer"},{"X-Robots-Tag":"noindex, nofollow, noarchive"}]',true);
  insert into private.limite_lectura_certificado as l (franja,minuto,intentos)
    values(mod(get_byte(v_huella,0),16),date_trunc('minute',v_ahora),1)
    on conflict(franja) do update set minuto=excluded.minuto,
      intentos=case when l.minuto<excluded.minuto then 1 else l.intentos+1 end
    where l.minuto<excluded.minuto or (l.minuto=excluded.minuto and l.intentos<60);
  if not found then return jsonb_build_object('estado','limitado'); end if;
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then return jsonb_build_object('estado','invalido'); end if;
  select c.* into v_enlace from private.certificados_publicos c
    join private.periodos_certificado_publico_qa q on q.periodo_id=c.periodo_id
    where c.token_hash=v_huella;
  if not found then return jsonb_build_object('estado','invalido'); end if;
  if v_enlace.revocado_en<v_enlace.vence_en or not exists (
    select from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where m.id_matricula=v_enlace.matricula_id and m.estado='activa'
      and (m.periodo_id,m.estudiante_id,m.curso_id,m.paralelo_id)
        =(v_enlace.periodo_id,v_enlace.estudiante_id,v_enlace.curso_id,v_enlace.paralelo_id)
  ) then return jsonb_build_object('estado','revocado'); end if;
  if v_enlace.vence_en<=v_ahora then return jsonb_build_object('estado','vencido'); end if;
  return jsonb_build_object('estado','vigente','instantanea',v_enlace.instantanea,'vence_en',v_enlace.vence_en);
end
$$;

create function public.leer_certificado_publico(p_token text)
returns jsonb language sql security invoker set search_path=''
return private.leer_certificado_publico(p_token);

revoke all on function private.gestionar_certificado_publico(text,text,text,text,text),
  public.gestionar_certificado_publico(text,text,text,text,text),private.leer_certificado_publico(text),
  public.leer_certificado_publico(text) from public,anon,authenticated;
grant execute on function private.gestionar_certificado_publico(text,text,text,text,text),
  public.gestionar_certificado_publico(text,text,text,text,text) to authenticated;
grant execute on function private.leer_certificado_publico(text),public.leer_certificado_publico(text) to anon,authenticated;

commit;
