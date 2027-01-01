-- Requiere el rol OAuth institucional ya aprovisionado y las migraciones web anteriores.
-- Se conservan las comprobaciones de sesión y permisos de las revisiones aprobadas.
begin;

do $$
begin
  if to_regrole('android_docente') is null or to_regprocedure('private.sesion_docente_android()') is null then
    raise exception 'Faltan el rol OAuth y el contrato de sesión Android institucional.';
  end if;
end;
$$;

-- Fuente: android_costa_a4.sql
grant execute on function public.guardar_cuaderno_costa_2027(text,text,text,text,text,integer,jsonb,jsonb,jsonb,jsonb),
  public.guardar_cuaderno_socioemocional_costa(text,text,text,text,integer,jsonb,jsonb),
  public.nomina_civica_costa(text,text,text),
  public.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  private.consultar_proyecto_interdisciplinar(text,text,text,text,text),
  public.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb),
  private.guardar_cuaderno_desarrollo(text,text,text,text,text,integer,jsonb,jsonb),
  private.es_tutor_civica_costa(text,text,text)
to android_docente;

grant select (periodo_id, curso_id, paralelo_id) on public.tutores_curso to android_docente;
create policy lectura_android_civica_costa on public.tutores_curso for select to android_docente
using (private.es_tutor_civica_costa(periodo_id, curso_id, paralelo_id));

-- Fuente: android_attendance_a5.sql
-- Proyectar la agenda oficial con la identidad de la asignación y la versión de la jornada.
-- La función web decide qué filas puede ver el docente; el cliente no deduce autoría por nombre.
create function public.consultar_agenda_android(p_periodo text,p_desde date,p_hasta date)
returns setof jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not private.sesion_docente_android() or not private.has_role('docente'::public.app_role) then
    raise exception 'No tienes acceso al horario Android.' using errcode='42501';
  end if;
  return query
    select clase || jsonb_build_object(
      'asignacion_id', a.id_asignacion, 'jornada_id', j.id, 'jornada_nombre', j.nombre,
      'propia', d.user_id=auth.uid() and d.activo and a.activo,
      'tutoria', private.puede_gestionar_informe(a.periodo_id,a.curso_id,a.paralelo_id)
    )
    from public.consultar_horario(p_periodo,p_desde,p_hasta) clase
    join public.horarios_docentes h on h.id=(clase->>'bloque_id')::uuid
    join public.jornadas_horario j on j.id=h.jornada_id
    join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
    join public.docentes d on d.id_docente=a.docente_id
    order by clase->>'fecha',(clase->>'inicio')::int, h.id;
end
$$;

-- El modo offline puede enviar un borrador más tarde. Se valida el día también al enviarlo.
-- Se usa el mismo guardado transaccional de la web con los mismos IDs y revisiones.
create function public.guardar_asistencia_android(
  p_bloque uuid,p_fecha date,p_id uuid,p_accion text,p_revision integer,p_marcas jsonb
) returns integer language plpgsql security definer set search_path=''
as $$
begin
  if not private.sesion_docente_android() then
    raise exception 'No tienes acceso a la asistencia Android.' using errcode='42501';
  end if;
  if p_fecha is null or not isfinite(p_fecha) or p_fecha>private.planificacion_hoy() then
    raise exception 'Elige una fecha de clase válida.' using errcode='22023';
  end if;
  return public.guardar_asistencia_horario(p_bloque,p_fecha,p_id,p_accion,p_revision,p_marcas);
end
$$;

-- La misma regla de tutoría de la agenda también incluye Inicial, Preparatoria y años históricos.
-- La aplicación A4 sigue filtrando su nómina de Cívica con el RPC correspondiente.
create function public.tutorias_asistencia_android(p_periodo text)
returns table(curso_id text,paralelo_id text,curso_nombre text,paralelo_nombre text)
language sql stable security definer set search_path=''
as $$
  select t.curso_id,t.paralelo_id,c.nombre::text,a.nombre::text
  from public.tutores_curso t
  join public.cursos c on c.id_curso=t.curso_id
  join public.paralelos a on a.id_paralelo=t.paralelo_id
  where t.periodo_id=p_periodo and private.sesion_docente_android()
    and private.puede_gestionar_informe(t.periodo_id,t.curso_id,t.paralelo_id)
  order by t.curso_id,t.paralelo_id
$$;

revoke all on function public.consultar_agenda_android(text,date,date),
  public.guardar_asistencia_android(uuid,date,uuid,text,integer,jsonb),
  public.tutorias_asistencia_android(text) from public,anon,authenticated,service_role;
revoke execute on function public.guardar_asistencia_horario(uuid,date,uuid,text,integer,jsonb) from android_docente;
grant execute on function public.consultar_agenda_android(text,date,date),
  public.guardar_asistencia_android(uuid,date,uuid,text,integer,jsonb),public.tutorias_asistencia_android(text),
  public.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  private.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  public.listar_estudiantes_jornada(text,text,text),
  private.listar_estudiantes_jornada(text,text,text)
to android_docente;

-- Fuente: android_documents_a6.sql
-- Datos equivalentes a cargarReporte/cargarDesarrollo. No se amplían las políticas de tablas.
create function public.datos_boletin_android(
  p_periodo text,p_curso text,p_paralelo text,p_asignatura text,
  p_trimestre text,p_tipo text,p_matricula text default null
) returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  v_periodo public.periodos_lectivos%rowtype;
  v_materia text := case when p_asignatura='ASIG-00C' then 'ASIG-00A' else p_asignatura end;
  v_asignacion jsonb;
  v_asignaciones jsonb;
  v_trimestres jsonb;
  v_ids text[];
  v_institucion jsonb;
  v_tutor jsonb;
  v_alumnos jsonb := '[]';
  v_cuadernos jsonb := '[]';
  v_valoraciones jsonb := '[]';
  v_sesiones jsonb := '[]';
  v_proyectos jsonb;
  v_cierre jsonb;
  v_alumno jsonb;
  v_costa boolean;
  v_socio boolean;
begin
  if not private.sesion_docente_android() or not private.has_role('docente'::public.app_role) then
    raise exception 'No tienes acceso al boletín.' using errcode='42501';
  end if;
  if p_tipo is null or p_tipo not in ('notas','asistencia','desarrollo') then
    raise exception 'Tipo de boletín inválido.' using errcode='22023';
  end if;
  select p.* into v_periodo from public.periodos_lectivos p where p.id_periodo=p_periodo;
  if not found then raise exception 'Período no disponible.' using errcode='22023'; end if;
  v_costa := v_periodo.modelo_evaluacion='costa_2027';
  v_socio := v_costa and p_asignatura in ('ASIG-00A','ASIG-00C');

  select jsonb_build_object('docente_id',d.id_docente,'curso_id',p_curso,'paralelo_id',p_paralelo,
      'asignatura_id',p_asignatura,'curso',jsonb_build_object('nombre',c.nombre),
      'paralelo',jsonb_build_object('nombre',l.nombre),'asignatura',jsonb_build_object('nombre',asig.nombre),
      'docente',jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo))
    into v_asignacion
    from public.asignaciones_docente a
    join public.docentes d on d.id_docente=a.docente_id and d.activo and d.user_id=auth.uid()
    join public.cursos c on c.id_curso=a.curso_id
    join public.paralelos l on l.id_paralelo=a.paralelo_id
    join public.asignaturas asig on asig.id_asignatura=a.asignatura_id
    where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura) and a.activo
    order by a.id_asignacion limit 1;
  if v_asignacion is null and p_tipo='notas' and v_socio
    and private.puede_consultar_cuaderno_cualitativo(p_periodo,p_curso,p_paralelo,'ASIG-00A') then
    select jsonb_build_object('docente_id','sin-docente','curso_id',p_curso,'paralelo_id',p_paralelo,
      'asignatura_id',p_asignatura,'curso',jsonb_build_object('nombre',c.nombre),
      'paralelo',jsonb_build_object('nombre',l.nombre),'asignatura',jsonb_build_object('nombre',a.nombre),
      'docente',jsonb_build_object('nombres','','apellidos',''))
    into v_asignacion from public.cursos c, public.paralelos l, public.asignaturas a
    where (c.id_curso,l.id_paralelo,a.id_asignatura)=(p_curso,p_paralelo,p_asignatura);
  end if;
  if v_asignacion is null then raise exception 'El boletín está fuera de tu ámbito.' using errcode='42501'; end if;

  select jsonb_agg(to_jsonb(t)-'periodo_id' order by numero),array_agg(t.id_trimestre order by numero)
    into v_trimestres,v_ids from public.trimestres t
    where t.periodo_id=p_periodo and t.numero in (1,2,3) and (p_trimestre is null or t.id_trimestre=p_trimestre);
  if coalesce(cardinality(v_ids),0)<>(case when p_trimestre is null then 3 else 1 end) then
    raise exception 'El corte no corresponde al período lectivo.' using errcode='22023';
  end if;
  select jsonb_build_object('nombre',i.nombre,'codigo_amie',i.codigo_amie,'rector',i.rector,'jornada',i.jornada)
    into v_institucion from public.institucion i where singleton;
  select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
    into v_tutor from public.tutores_curso t join public.docentes d on t.docente_id=d.id_docente and d.activo
    where (t.periodo_id,t.curso_id,t.paralelo_id)=(p_periodo,p_curso,p_paralelo);

  if p_tipo='asistencia' then
    select coalesce(jsonb_agg(to_jsonb(n) order by n.nombre,n.id),'[]') into v_alumnos
      from private.listar_nomina_asistencia(p_periodo,p_curso,p_paralelo,p_asignatura) n
      where n.editable or jsonb_array_length(n.vigencias)>0 or exists (
        select 1 from public.sesiones_asistencia s join public.marcas_asistencia m on m.sesion_id=s.id
        where (s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura)
          and s.trimestre_id=any(v_ids) and m.matricula_id=n.id);
    select coalesce(jsonb_agg(jsonb_build_object('fecha',s.fecha,'trimestre_id',s.trimestre_id,
        'marcas_asistencia',(select coalesce(jsonb_agg(jsonb_build_object('matricula_id',m.matricula_id,'estado',m.estado)
          order by m.matricula_id),'[]') from public.marcas_asistencia m where m.sesion_id=s.id))
      order by s.fecha,s.id),'[]') into v_sesiones
      from public.sesiones_asistencia s
      where (s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura)
        and s.trimestre_id=any(v_ids);
  else
    select coalesce(jsonb_agg(jsonb_build_object('id',m.id_matricula,'nombre',e.apellidos||', '||e.nombres,
      'identificacion',case when p_tipo='desarrollo' then e.identificacion end)
      order by e.apellidos,e.nombres,e.id_estudiante),'[]')
      into v_alumnos from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
      where (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo) and m.estado='activa'
        and (p_tipo<>'desarrollo' or m.id_matricula=p_matricula);
    select coalesce(jsonb_agg(jsonb_build_object('trimestre_id',h.trimestre_id,'asignatura_id',h.asignatura_id,
        'insumos',h.insumos,'notas',case when p_tipo='desarrollo' then
          jsonb_build_object(p_matricula,coalesce(h.notas->p_matricula,'{}')) else h.notas end,
        'mejoras',h.mejoras,'observaciones_parciales',case when v_socio then h.observaciones_parciales else '{}' end)
      order by h.trimestre_id),'[]') into v_cuadernos
      from public.cuadernos_por_insumos h
      where (h.periodo_id,h.curso_id,h.paralelo_id,h.asignatura_id)=(p_periodo,p_curso,p_paralelo,v_materia)
        and h.trimestre_id=any(v_ids);
  end if;

  if p_tipo='desarrollo' then
    if p_curso not in ('CUR-INI1','CUR-INI2','CUR-PREP') or
        p_asignatura not in ('ASIG-CIA','ASIG-006','ASIG-007') or p_matricula is null or jsonb_array_length(v_alumnos)<>1 then
      raise exception 'El ámbito o la matrícula de desarrollo no está disponible.' using errcode='42501';
    end if;
    v_alumno := v_alumnos->0;
    v_asignaciones := jsonb_build_array(v_asignacion);
  elsif p_tipo='notas' then
    if p_curso in ('CUR-000','CUR-00A','CUR-00B') then
      select coalesce(jsonb_agg(jsonb_build_object('trimestre_id',v.trimestre_id,'matricula_id',v.matricula_id,
        'valoracion',v.valoracion) order by v.trimestre_id,v.matricula_id),'[]') into v_valoraciones
        from public.cuadernos_cualitativos c join public.calificaciones_cualitativas v on c.id_cuaderno=v.cuaderno_id
        where (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id)=(p_periodo,p_curso,p_paralelo,v_materia)
          and v.trimestre_id=any(v_ids) and exists (
            select from jsonb_array_elements(v_alumnos) alum where alum->>'id'=v.matricula_id);
    end if;
    if private.asignatura_con_proyecto(p_curso,v_materia) then
      select jsonb_object_agg(id,private.consultar_proyecto_interdisciplinar(p_periodo,id,p_curso,p_paralelo,v_materia))
        into v_proyectos from unnest(v_ids) id;
      if p_trimestre is null then
        v_cierre := private.gestionar_cierre_anual(p_periodo,p_curso,p_paralelo,p_asignatura,'consultar',null,null,null);
      end if;
    end if;
  end if;

  perform set_config('response.headers','[{"Cache-Control":"private, no-store, max-age=0"}]',true);
  return jsonb_build_object('periodo',to_jsonb(v_periodo),'institucion',v_institucion,
    'asignacion',v_asignacion,'asignaciones',v_asignaciones,'tutor',v_tutor,'trimestres',v_trimestres,
    'anual',p_trimestre is null,'compacto',false,'tipo',p_tipo,'alumno',v_alumno,
    'datos',jsonb_build_object('alumnos',v_alumnos,'cuadernos',v_cuadernos,'valoraciones',v_valoraciones,
      'sesiones',v_sesiones,'cierre',v_cierre,'proyectos',v_proyectos));
end
$$;

-- Lectura de destinatarios. La gestión de vínculos se conserva en la web.
create function public.representantes_informe_android(p_matricula text)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
  if not private.sesion_docente_android() then
    raise exception 'No tienes acceso al directorio de destinatarios.' using errcode='42501';
  end if;
  return private.gestionar_representante_documental(p_matricula,'listar',null,null);
end
$$;

revoke all on function public.datos_boletin_android(text,text,text,text,text,text,text),
  public.representantes_informe_android(text) from public,anon,authenticated,service_role;
grant execute on function public.datos_boletin_android(text,text,text,text,text,text,text),
  public.representantes_informe_android(text),
  private.nomina_informes(text,text,text),public.nomina_informes(text,text,text),
  private.consultar_certificado_tutoria(text,text),public.consultar_certificado_tutoria(text,text),
  private.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  public.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  private.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text),
  public.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text)
to android_docente;

-- Fuente: 20261230175514_android_cierre_y_firmantes_qa.sql
-- Contratos de la aplicación Android institucional. Los RPC web, RLS y la administración del cierre se conservan.
create function private.guardar_supletorios_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_revision integer, p_notas jsonb
) returns jsonb language plpgsql security definer set search_path=''
as $$
begin
  if not coalesce(private.sesion_docente_android(),false) or not exists (
    select from public.asignaciones_docente a
    where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura)
      and a.activo and private.is_teacher_for_assignment(a.id_asignacion)
  ) then
    raise exception 'No tienes permiso para registrar este supletorio.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"private, no-store"}]',true);
  return private.gestionar_cierre_anual(p_periodo,p_curso,p_paralelo,p_asignatura,'guardar',p_revision,p_notas,null);
end
$$;

create function public.guardar_supletorios_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_revision integer, p_notas jsonb
) returns jsonb language sql security invoker set search_path=''
return private.guardar_supletorios_android(p_periodo,p_curso,p_paralelo,p_asignatura,p_revision,p_notas);

create function private.firmantes_documento_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_certificado boolean
) returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  docente jsonb;
  tutor jsonb;
  rector text;
  directorio jsonb := '[]'::jsonb;
begin
  if p_certificado is null or not coalesce(private.sesion_docente_android(),false) then
    raise exception 'No tienes permiso para consultar las firmas.' using errcode='42501';
  end if;
  if p_certificado then
    if not coalesce(private.puede_gestionar_informe(p_periodo,p_curso,p_paralelo),false) then
      raise exception 'Solo la tutoría autorizada puede consultar las firmas del certificado.' using errcode='42501';
    end if;
  else
    select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo) into docente
    from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id and d.activo
    where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura)
      and a.activo and private.is_teacher_for_assignment(a.id_asignacion);
    if not found then
      raise exception 'No tienes permiso para consultar las firmas de este boletín.' using errcode='42501';
    end if;
    select coalesce(jsonb_agg(to_jsonb(f) order by f.apellidos,f.nombres,f.id),'[]') into directorio
    from private.listar_firmantes_documentos() f;
  end if;
  select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo) into tutor
  from public.tutores_curso t join public.docentes d on d.id_docente=t.docente_id and d.activo
  where (t.periodo_id,t.curso_id,t.paralelo_id)=(p_periodo,p_curso,p_paralelo);
  select i.rector into rector from public.institucion i where i.singleton;
  return jsonb_build_object('docente',docente,'tutor',tutor,'rector',rector,'opciones',directorio);
end
$$;

create function public.firmantes_documento_android(
  p_periodo text, p_curso text, p_paralelo text, p_asignatura text, p_certificado boolean
) returns jsonb language sql stable security invoker set search_path=''
return private.firmantes_documento_android(p_periodo,p_curso,p_paralelo,p_asignatura,p_certificado);

revoke all on function private.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  public.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  private.firmantes_documento_android(text,text,text,text,boolean),public.firmantes_documento_android(text,text,text,text,boolean)
  from public,anon,authenticated,service_role;
grant execute on function private.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  public.guardar_supletorios_android(text,text,text,text,integer,jsonb),
  private.firmantes_documento_android(text,text,text,text,boolean),public.firmantes_documento_android(text,text,text,text,boolean)
  to android_docente;

-- Fuente: 20261231014847_android_firmantes_certificados_qa.sql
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

commit;
