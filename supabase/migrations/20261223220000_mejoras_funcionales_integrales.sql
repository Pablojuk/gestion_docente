begin;

-- La gestión directa y la resolución de solicitudes existentes siguen en Rectorado.
revoke execute on function public.solicitar_asignacion_docente(text,text,text,text,text),
  private.solicitar_asignacion_docente(text,text,text,text,text) from public, anon, authenticated;

create function public.importar_fichas_docentes(p_filas jsonb)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  fila record;
  creada int := 0;
  actualizada int := 0;
begin
  if auth.uid() is null or not coalesce(private.is_academic_admin(),false) then
    raise exception 'Solo Rectorado puede importar fichas docentes.' using errcode='42501';
  end if;
  if jsonb_typeof(p_filas) is distinct from 'array' or pg_column_size(p_filas)>500000
    or jsonb_array_length(p_filas) not between 1 and 500 then
    raise exception 'Envía entre 1 y 500 fichas.' using errcode='22023';
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_filas) r group by btrim(r->>'identificacion') having count(*)>1
  ) then
    raise exception 'El archivo contiene identificaciones duplicadas.' using errcode='22023';
  end if;

  for fila in
    select r.fila, btrim(r.identificacion) identificacion, btrim(r.nombres) nombres,
      btrim(r.apellidos) apellidos, nullif(btrim(r.titulo),'') titulo, r.activo, r.id_esperado, r.version_esperada
    from jsonb_to_recordset(p_filas) r(fila int, identificacion text, nombres text, apellidos text, titulo text,
      activo boolean, id_esperado text, version_esperada timestamptz)
    order by r.identificacion
  loop
    if not coalesce(char_length(fila.identificacion) between 1 and 60 and char_length(fila.nombres) between 1 and 100
      and char_length(fila.apellidos) between 1 and 100 and coalesce(char_length(fila.titulo),0)<=180,false) then
      raise exception 'Revisa los datos de la fila %.',fila.fila using errcode='22023';
    end if;
    if fila.id_esperado is null then
      insert into public.docentes(identificacion,nombres,apellidos,titulo,activo)
        values(fila.identificacion,fila.nombres,fila.apellidos,fila.titulo,coalesce(fila.activo,true))
        on conflict(identificacion) do nothing;
      if not found then
        raise exception 'La ficha de la fila % cambió después de la vista previa.',fila.fila using errcode='40001';
      end if;
      creada := creada+1;
    else
      update public.docentes d set nombres=fila.nombres,apellidos=fila.apellidos,
        titulo=coalesce(fila.titulo,d.titulo),activo=coalesce(fila.activo,d.activo),updated_at=statement_timestamp()
      where d.id_docente=fila.id_esperado and d.identificacion=fila.identificacion and d.updated_at=fila.version_esperada;
      if not found then
        raise exception 'La ficha de la fila % cambió después de la vista previa.',fila.fila using errcode='40001';
      end if;
      actualizada := actualizada+1;
    end if;
  end loop;
  return jsonb_build_object('creadas',creada,'actualizadas',actualizada);
end
$$;

revoke all on function public.importar_fichas_docentes(jsonb) from public, anon, authenticated;
grant execute on function public.importar_fichas_docentes(jsonb) to authenticated;

alter table private.informes_aprendizaje_compartidos add column asignatura_id text
  references public.asignaturas(id_asignatura);
create index informe_asignatura_activo on private.informes_aprendizaje_compartidos
  (matricula_id,asignatura_id,trimestre_id,parcial,representante) where revocado_en is null and asignatura_id is not null;

create function private.puede_consultar_asignatura(p_periodo text,p_curso text,p_paralelo text,p_asignatura text)
returns boolean language sql stable security definer set search_path = ''
return auth.uid() is not null and (
  private.is_academic_admin() or (private.has_role('docente'::public.app_role) and exists(
    select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id and d.activo
    where a.activo and d.user_id=auth.uid() and (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)
      =(p_periodo,p_curso,p_paralelo,p_asignatura)
  ))
);

create table private.textos_reporte_asignatura (
  matricula_id text not null references public.matriculas(id_matricula),
  asignatura_id text not null references public.asignaturas(id_asignatura),
  trimestre_id text not null references public.trimestres(id_trimestre),
  parcial smallint not null check(parcial in (1,2)),
  observacion text not null check(char_length(observacion)<=1500),
  recomendacion text not null check(char_length(recomendacion)<=1500),
  revision int not null,
  actualizado_por uuid not null,
  actualizado_en timestamptz not null default statement_timestamp(),
  primary key(matricula_id,asignatura_id,trimestre_id,parcial)
);
alter table private.textos_reporte_asignatura enable row level security;
revoke all on private.textos_reporte_asignatura from public, anon, authenticated;

create function private.gestionar_reporte_asignatura(
  p_matricula text,p_asignatura text,p_trimestre text,p_parcial smallint,p_accion text,
  p_representante uuid,p_revision text,p_observacion text,p_recomendacion text
)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  m record;
  resultado jsonb;
  v_textos jsonb;
  v_revision text;
  v_token text;
  v_vence timestamptz := statement_timestamp()+interval '7 days';
  v_rotulo text;
begin
  if p_accion is null or p_accion not in ('vista','guardar_textos','restablecer_textos','representantes','crear','revocar')
    or p_parcial is null or p_parcial not in (1,2) then
    raise exception 'Elige una acción y un parcial válidos.' using errcode='22023';
  end if;
  if p_accion not in ('vista','representantes') then
    perform 1 from public.matriculas where id_matricula=p_matricula for update;
  end if;
  select ma.*,e.apellidos||', '||e.nombres alumno,c.nombre curso,pa.nombre paralelo,
    a.nombre asignatura,p.anio_inicio,p.anio_fin,p.estado estado_periodo,t.nombre trimestre,t.numero
  into m
  from public.matriculas ma
  join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
  join public.cursos c on c.id_curso=ma.curso_id
  join public.paralelos pa on pa.id_paralelo=ma.paralelo_id
  join public.asignaturas a on a.id_asignatura=p_asignatura
  join public.periodos_lectivos p on p.id_periodo=ma.periodo_id and p.modelo_evaluacion='costa_2027'
  join public.trimestres t on t.periodo_id=p.id_periodo and t.id_trimestre=p_trimestre and t.numero in (1,2,3)
  where ma.id_matricula=p_matricula and ma.estado='activa';

  if not found or not coalesce(private.puede_consultar_asignatura(m.periodo_id,m.curso_id,m.paralelo_id,p_asignatura),false)
    or not private.admite_parciales_costa(m.curso_id,p_asignatura) then
    raise exception 'Esta matrícula o asignatura está fuera del alcance del reporte.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);

  if p_accion='representantes' then
    return (
      select coalesce(jsonb_agg(jsonb_build_object('id',r.usuario_id,'correo',u.email) order by u.email),'[]')
      from private.representantes_documentales r
      join auth.users u on u.id=r.usuario_id and u.email_confirmed_at is not null and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=statement_timestamp())
      where r.matricula_id=p_matricula and r.estudiante_id=m.estudiante_id and r.revocado_en is null
    );
  end if;

  select jsonb_build_object('observacion',o.observacion,'recomendacion',o.recomendacion,'revision',o.revision)
    into v_textos from private.textos_reporte_asignatura o
  where (o.matricula_id,o.asignatura_id,o.trimestre_id,o.parcial)=(p_matricula,p_asignatura,p_trimestre,p_parcial);

  if p_accion in ('guardar_textos','restablecer_textos') then
    if m.estado_periodo='cerrado' then
      raise exception 'El período está cerrado.' using errcode='55000';
    end if;
    if p_revision is distinct from coalesce(v_textos->>'revision','0') then
      raise exception 'Los textos cambiaron. Actualiza la vista.' using errcode='40001';
    end if;
    if p_accion='restablecer_textos' then
      delete from private.textos_reporte_asignatura o
        where (o.matricula_id,o.asignatura_id,o.trimestre_id,o.parcial)=(p_matricula,p_asignatura,p_trimestre,p_parcial);
      return 'true';
    end if;
    if p_observacion is null or p_recomendacion is null or char_length(p_observacion)>1500 or char_length(p_recomendacion)>1500 then
      raise exception 'Revisa la extensión de los textos.' using errcode='22023';
    end if;
    insert into private.textos_reporte_asignatura as o
      (matricula_id,asignatura_id,trimestre_id,parcial,observacion,recomendacion,revision,actualizado_por)
    values(p_matricula,p_asignatura,p_trimestre,p_parcial,btrim(p_observacion),btrim(p_recomendacion),1,auth.uid())
    on conflict(matricula_id,asignatura_id,trimestre_id,parcial) do update set
      observacion=excluded.observacion,recomendacion=excluded.recomendacion,revision=o.revision+1,
      actualizado_por=excluded.actualizado_por,actualizado_en=statement_timestamp();
    return 'true';
  end if;

  if p_accion<>'revocar' then
    select jsonb_build_object(
      'clase','asignatura','alumno',m.alumno,'curso',m.curso,'paralelo',m.paralelo,'asignatura',m.asignatura,
      'anio_inicio',m.anio_inicio,'anio_fin',m.anio_fin,'trimestre',m.trimestre,'parcial',p_parcial,
      'elemental',m.curso_id in ('CUR-000','CUR-00A','CUR-00B'),
      'cualitativa',m.curso_id in ('CUR-000','CUR-00A','CUR-00B') or p_asignatura in ('ASIG-CYT','ASIG-RC','ASIG-PSI','ASIG-QUIS','ASIG-MATS'),
      'editable',m.estado_periodo<>'cerrado',
      'institucion',(select nombre from public.institucion where singleton),
      'docentes',(select string_agg(concat_ws(' ',d.nombres,d.apellidos),', ' order by d.apellidos,d.nombres)
        from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id and d.activo
        where a.activo and (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)
          =(m.periodo_id,m.curso_id,m.paralelo_id,p_asignatura)
          and (private.is_academic_admin() or d.user_id=auth.uid())),
      'insumos',coalesce(h.insumos,'[]'),'notas',coalesce(h.notas,'{}'),'mejoras',coalesce(h.mejoras,'{}'),
      'textos',v_textos
    ) into resultado
    from (select 1) base
    left join public.cuadernos_por_insumos c on
      (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id,c.trimestre_id)
      =(m.periodo_id,m.curso_id,m.paralelo_id,p_asignatura,p_trimestre)
    left join lateral (
      select jsonb_agg(i.insumo||jsonb_build_object('parcial',p_parcial) order by i.orden) insumos,
        jsonb_object_agg(i.insumo->>'id',c.notas->p_matricula->(i.insumo->>'id'))
          filter(where c.notas->p_matricula ? (i.insumo->>'id')) notas,
        jsonb_object_agg(i.insumo->>'id',c.mejoras->p_matricula->(i.insumo->>'id'))
          filter(where c.mejoras->p_matricula ? (i.insumo->>'id')) mejoras
      from jsonb_array_elements(c.insumos) with ordinality i(insumo,orden)
      where i.insumo->>'tipo'='aporte' and c.parciales_formativos->>(i.insumo->>'id')=p_parcial::text
    ) h on true;
    v_revision := encode(sha256(convert_to(resultado::text,'UTF8')),'hex');
    if p_accion='vista' then return jsonb_build_object('informe',resultado,'revision',v_revision); end if;
    if p_revision is distinct from v_revision then
      raise exception 'El reporte cambió. Actualiza la vista antes de compartir.' using errcode='PT409';
    end if;
    if not exists (
      select 1 from private.representantes_documentales r
      join auth.users u on u.id=r.usuario_id and u.email_confirmed_at is not null and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=statement_timestamp())
      where (r.matricula_id,r.usuario_id,r.estudiante_id)=(p_matricula,p_representante,m.estudiante_id)
        and r.revocado_en is null
    ) then raise exception 'Selecciona un representante verificado para esta matrícula.' using errcode='42501'; end if;
  end if;

  v_rotulo := left(concat_ws(' · ','Reporte de notas',p_matricula,m.periodo_id,p_asignatura,p_trimestre,'Parcial '||p_parcial),500);
  update private.informes_aprendizaje_compartidos set revocado_en=statement_timestamp(),instantanea=null
  where (matricula_id,asignatura_id,trimestre_id,parcial,representante)
    =(p_matricula,p_asignatura,p_trimestre,p_parcial,p_representante) and revocado_en is null;
  if p_accion='revocar' then
    if not found then return 'false'; end if;
    insert into public.historial_documental(tipo,accion,documento) values('informe','revocar',v_rotulo);
    return 'true';
  end if;

  v_token := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into private.informes_aprendizaje_compartidos
    (matricula_id,periodo_id,curso_id,paralelo_id,asignatura_id,trimestre_id,parcial,representante,token_hash,instantanea,creado_por,vence_en)
  values (p_matricula,m.periodo_id,m.curso_id,m.paralelo_id,p_asignatura,p_trimestre,p_parcial,p_representante,
    sha256(convert_to(v_token,'UTF8')),resultado,auth.uid(),v_vence);
  insert into public.historial_documental(tipo,accion,documento) values('informe','compartir',v_rotulo);
  return jsonb_build_object('token',v_token,'vence_en',v_vence);
end
$$;

create function public.gestionar_reporte_asignatura(
  p_matricula text,p_asignatura text,p_trimestre text,p_parcial smallint,p_accion text,
  p_representante uuid default null,p_revision text default null,p_observacion text default null,p_recomendacion text default null
)
returns jsonb language sql security invoker set search_path = ''
return private.gestionar_reporte_asignatura(
  p_matricula,p_asignatura,p_trimestre,p_parcial,p_accion,p_representante,p_revision,p_observacion,p_recomendacion);

revoke all on function private.puede_consultar_asignatura(text,text,text,text),
  private.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text),
  public.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text) from public, anon, authenticated;
grant execute on function private.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text),
  public.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text) to authenticated;

create or replace function private.gestionar_informe_aprendizaje(
  p_matricula text,p_periodo text,p_trimestre text,p_parcial smallint,p_accion text,
  p_representante uuid,p_revision text,p_tutor text,p_rector text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  m public.matriculas%rowtype;
  s jsonb;
  v_revision text;
  v_token text;
  v_vence timestamptz := statement_timestamp()+interval '7 days';
  v_nombre text;
begin
  if p_accion is null or p_accion not in ('vista','crear','revocar') then
    raise exception 'Acción de informe inválida.' using errcode='22023';
  end if;
  if p_accion<>'vista' then
    -- Serializar generación, sustitución y revocación con los cambios de matrícula y representante.
    perform 1 from public.matriculas where id_matricula=p_matricula for update;
  end if;
  select * into m from public.matriculas where id_matricula=p_matricula and periodo_id=p_periodo and estado='activa';
  if not found or not private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id) then
    raise exception 'El informe no está disponible para este período o matrícula.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);

  if p_accion<>'revocar' then
    s := private.instantanea_informe_aprendizaje(p_matricula,p_trimestre,p_parcial,p_tutor,p_rector);
    if s->>'institucion' is null then
      raise exception 'Configura los datos de la institución antes de emitir el informe.' using errcode='22023';
    end if;
    v_revision := encode(sha256(convert_to(s::text,'UTF8')),'hex');
    if p_accion='vista' then return jsonb_build_object('informe',s,'revision',v_revision); end if;
    if s->>'definitivo' is distinct from 'true' then
      raise exception 'El informe es provisional. Revisa los registros y el cierre del corte.' using errcode='55000';
    end if;
    if p_revision is distinct from v_revision then
      raise exception 'El informe cambió. Actualiza la vista antes de compartir.' using errcode='PT409';
    end if;
    if not exists (
      select 1 from private.representantes_documentales r
      join auth.users u on u.id=r.usuario_id and u.email_confirmed_at is not null and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=statement_timestamp())
      where (r.matricula_id,r.usuario_id,r.estudiante_id)=(p_matricula,p_representante,m.estudiante_id)
        and r.revocado_en is null
    ) then raise exception 'Selecciona un representante verificado para esta matrícula.' using errcode='42501'; end if;
  end if;

  v_nombre := concat_ws(' · ','Informe de aprendizaje',p_matricula,p_periodo,coalesce(p_trimestre,'Anual'),
    case when p_parcial in (1,2) then 'Parcial '||p_parcial end);
  update private.informes_aprendizaje_compartidos set revocado_en=statement_timestamp(),instantanea=null
  where matricula_id=p_matricula and periodo_id=p_periodo and trimestre_id is not distinct from p_trimestre
    and parcial=p_parcial and asignatura_id is null and (representante=p_representante or (p_accion='revocar' and p_representante is null))
    and revocado_en is null;
  if p_accion='revocar' then
    if not found then return 'false'::jsonb; end if;
    insert into public.historial_documental(tipo,accion,documento) values('informe','revocar',left(v_nombre,500));
    return 'true'::jsonb;
  end if;

  update private.informes_aprendizaje_compartidos set instantanea=null
  where matricula_id=p_matricula and vence_en<=statement_timestamp() and instantanea is not null;
  v_token := replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into private.informes_aprendizaje_compartidos
    (matricula_id,periodo_id,curso_id,paralelo_id,trimestre_id,parcial,representante,token_hash,instantanea,creado_por,vence_en)
  values (p_matricula,p_periodo,m.curso_id,m.paralelo_id,p_trimestre,p_parcial,p_representante,
    sha256(convert_to(v_token,'UTF8')),s,auth.uid(),v_vence);
  insert into public.historial_documental(tipo,accion,documento) values('informe','compartir',left(v_nombre,500));
  return jsonb_build_object('token',v_token,'vence_en',v_vence);
end
$$;


-- El acceso a una instantánea se registra sin incluir el token ni el documento.
create table private.accesos_informe_compartido (
  id bigint generated always as identity primary key,
  informe_id uuid not null references private.informes_aprendizaje_compartidos(id),
  representante uuid not null,
  consultado_en timestamptz not null default statement_timestamp()
);
alter table private.accesos_informe_compartido enable row level security;
revoke all on private.accesos_informe_compartido from public, anon, authenticated;
create or replace function private.leer_informe_aprendizaje(p_token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  resultado jsonb;
  documento uuid;
begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  select jsonb_build_object('informe',i.instantanea,'vence_en',i.vence_en), i.id into resultado, documento
    from private.informes_aprendizaje_compartidos i
    join public.matriculas m on (m.id_matricula,m.periodo_id,m.curso_id,m.paralelo_id)=
      (i.matricula_id,i.periodo_id,i.curso_id,i.paralelo_id)
    where p_token ~ '^[0-9a-f]{64}$' and i.token_hash=sha256(convert_to(p_token,'UTF8'))
      and i.representante=auth.uid() and i.vence_en>statement_timestamp() and i.revocado_en is null
      and i.instantanea is not null and private.representante_autorizado(i.matricula_id);
  if documento is not null then
    insert into private.accesos_informe_compartido(informe_id,representante) values(documento,auth.uid());
  end if;
  return resultado;
end
$$;

create function private.clases_horario_en_scope(p_periodo text,p_desde date,p_hasta date,p_tutoria boolean)
returns table (
  bloque_id uuid,fecha date,ordinal int,inicio int,fin int,motivo text,suspendida boolean,habilitada boolean,
  curso_id text,curso_nombre text,paralelo_id text,paralelo_nombre text,
  asignatura_id text,asignatura_nombre text,docente_nombre text,trimestre_id text,
  trimestre_nombre text,trimestre_inicio date,trimestre_fin date,
  sesion_id uuid,estado_asistencia text,pausas jsonb
)
language sql stable set search_path=''
as $$
  select h.id,f.fecha,h.ordinal,b.inicio,b.fin,e.motivo,(e.fecha is not null and e.plan is null),
    (e.fecha is null or e.plan is not null) and h.ordinal between 1 and 7 and t.id is not null
      and a.activo and d.activo and p.estado in ('activo','planificado'),
    a.curso_id,c.nombre,a.paralelo_id,l.nombre,a.asignatura_id,m.nombre,
    concat_ws(' ',d.nombres,d.apellidos),t.id,t.nombre,t.desde,t.hasta,
    s.id,case when s.id is null then 'sin_sesion'
      when exists(select 1 from public.marcas_asistencia x where x.sesion_id=s.id) then 'con_marcas'
      else 'sesion_creada' end,v.pausas
  from public.horarios_docentes h
  join public.jornadas_horario j on j.id=h.jornada_id and j.estado='publicada' and j.periodo_id=p_periodo
  join public.asignaciones_docente a on a.id_asignacion=h.asignacion_id
  join public.docentes d on d.id_docente=a.docente_id
  join public.periodos_lectivos p on p.id_periodo=j.periodo_id
  join public.cursos c on c.id_curso=a.curso_id
  join public.paralelos l on l.id_paralelo=a.paralelo_id
  join public.asignaturas m on m.id_asignatura=a.asignatura_id
  cross join lateral generate_series(0,least(h.hasta-1,coalesce(j.hasta-1,p_hasta),p_hasta,p.fecha_fin)
    -greatest(h.desde,j.desde,p_desde,p.fecha_inicio)) n(i)
  cross join lateral (select greatest(h.desde,j.desde,p_desde,p.fecha_inicio)+n.i fecha) f
  left join public.excepciones_horario e on e.jornada_id=j.id and e.fecha=f.fecha
  cross join lateral (select coalesce(e.plan,j.configuracion->'especiales'->h.dia::text,j.configuracion->'base') plan) q
  cross join lateral private.bloques_jornada(q.plan) b
  cross join lateral (
    select coalesce(jsonb_agg(jsonb_build_object('tipo',r.tipo,'nombre',r.nombre,'inicio',r.inicio,'fin',r.fin)
      order by r.inicio),'[]'::jsonb) pausas
    from private.bloques_jornada(q.plan) r
    where r.ordinal is null and (e.fecha is null or e.plan is not null)
  ) v
  left join lateral (
    select min(t.id_trimestre) id,min(t.nombre) nombre,min(t.fecha_inicio) desde,min(t.fecha_fin) hasta
    from public.trimestres t where t.periodo_id=p_periodo and f.fecha between t.fecha_inicio and t.fecha_fin
    having count(*)=1
  ) t on true
  left join public.sesiones_asistencia s on (s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id,s.fecha,s.hora)=
    (p_periodo,a.curso_id,a.paralelo_id,a.asignatura_id,f.fecha,h.ordinal)
  where extract(isodow from f.fecha)::int=h.dia and b.ordinal=h.ordinal
    and (private.is_academic_admin() or (private.has_role('docente') and d.user_id=auth.uid()
      and d.activo and a.activo)
      or (p_tutoria and private.puede_gestionar_informe(p_periodo,a.curso_id,a.paralelo_id)))
$$;

create or replace function private.clases_horario(p_periodo text,p_desde date,p_hasta date)
returns table (
  bloque_id uuid,fecha date,ordinal int,inicio int,fin int,motivo text,suspendida boolean,habilitada boolean,
  curso_id text,curso_nombre text,paralelo_id text,paralelo_nombre text,
  asignatura_id text,asignatura_nombre text,docente_nombre text,trimestre_id text,
  trimestre_nombre text,trimestre_inicio date,trimestre_fin date,
  sesion_id uuid,estado_asistencia text,pausas jsonb
)
language sql stable set search_path=''
as $$
  select * from private.clases_horario_en_scope(p_periodo,p_desde,p_hasta,false)
$$;

create or replace function public.consultar_horario(p_periodo text,p_desde date,p_hasta date)
returns setof jsonb language plpgsql stable security definer set search_path=''
as $$
begin
  if not (private.is_academic_admin() or private.has_role('docente')) then
    raise exception 'No tienes acceso al horario.' using errcode='42501';
  end if;
  if p_desde is null or p_hasta is null or not isfinite(p_desde) or not isfinite(p_hasta)
    or p_hasta-p_desde not between 0 and 30 then
    raise exception 'Consulta un intervalo de hasta 31 días.' using errcode='22023';
  end if;
  return query select to_jsonb(h) from private.clases_horario_en_scope(p_periodo,p_desde,p_hasta,true) h
    order by h.fecha,h.inicio,h.bloque_id;
end
$$;

revoke all on function private.clases_horario_en_scope(text,date,date,boolean) from public, anon, authenticated;

create table private.rectificaciones_asistencia (
  id uuid primary key default gen_random_uuid(),
  matricula_id text not null references public.matriculas(id_matricula),
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  curso_id text not null,
  paralelo_id text not null,
  fecha date not null,
  actor_id uuid not null,
  rol text not null,
  motivo text not null,
  cambios jsonb not null,
  registrada_en timestamptz not null default statement_timestamp(),
  revertida_en timestamptz,
  revertida_por uuid
);
create index rectificaciones_asistencia_matricula on private.rectificaciones_asistencia(matricula_id,fecha,registrada_en desc);
alter table private.rectificaciones_asistencia enable row level security;
revoke all on private.rectificaciones_asistencia from public, anon, authenticated;

create function private.ausencia_jornada(
  p_matricula text,p_fecha date,p_accion text,p_estado text,p_observacion text,p_revision text,p_confirmar boolean,p_rectificacion uuid
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  m public.matriculas%rowtype;
  a private.rectificaciones_asistencia%rowtype;
  autor uuid := auth.uid();
  v_rol text;
  v_previa jsonb;
  v_cambios jsonb := '[]';
  v_fila record;
  v_nueva jsonb;
  v_huella text;
begin
  if autor is null or not (private.is_academic_admin() or private.has_role('docente'::public.app_role)) then
    raise exception 'No tienes acceso a la asistencia.' using errcode='42501';
  end if;
  if p_accion is null or p_accion not in ('prever','registrar','historial','revertir') or p_fecha is null
    or not isfinite(p_fecha) or p_fecha>private.planificacion_hoy() then
    raise exception 'Elige una fecha de clase válida.' using errcode='22023';
  end if;
  if p_accion in ('registrar','revertir') then
    perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
  end if;
  select ma.* into m from public.matriculas ma
  join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
  join public.periodos_lectivos p on p.id_periodo=ma.periodo_id and p.estado in ('activo','planificado')
  where ma.id_matricula=p_matricula and ma.estado='activa' and p_fecha between p.fecha_inicio and p.fecha_fin
  for share of p;
  if not found then raise exception 'La matrícula o el período no admite cambios en esta fecha.' using errcode='42501'; end if;
  v_rol := case when private.is_academic_admin() then 'Rectorado'
    when private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id) then 'Tutoría'
    when exists (
      select 1 from public.asignaciones_docente x join public.docentes d on d.id_docente=x.docente_id
      where (x.periodo_id,x.curso_id,x.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)
        and x.activo and d.activo and d.user_id=autor
    ) then 'Docente' end;
  if v_rol is null then raise exception 'La matrícula está fuera de tu ámbito.' using errcode='42501'; end if;
  if private.aplicabilidad_asistencia(m.id_matricula,m.curso_id,m.paralelo_id,p_fecha) is distinct from 'vigente' then
    raise exception 'La matrícula no tiene vigencia confirmada para esa fecha.' using errcode='22023';
  end if;

  if p_accion='historial' then
    return (
      select coalesce(jsonb_agg(to_jsonb(h) order by h.registrada_en desc),'[]') from (
        select id,rol,registrada_en,revertida_en,jsonb_array_length(cambios) sesiones
        from private.rectificaciones_asistencia
        where (matricula_id,fecha,periodo_id,curso_id,paralelo_id)=(p_matricula,p_fecha,m.periodo_id,m.curso_id,m.paralelo_id)
          and (v_rol in ('Rectorado','Tutoría') or actor_id=autor)
        order by registrada_en desc limit 20
      ) h
    );
  end if;

  if p_accion='revertir' then
    select * into a from private.rectificaciones_asistencia
    where id=p_rectificacion and (matricula_id,fecha,periodo_id,curso_id,paralelo_id)
      =(p_matricula,p_fecha,m.periodo_id,m.curso_id,m.paralelo_id) for update;
    if not found or (v_rol not in ('Rectorado','Tutoría') and a.actor_id<>autor) then
      raise exception 'La rectificación está fuera de tu ámbito.' using errcode='42501';
    end if;
    if a.revertida_en is not null then return jsonb_build_object('cantidad',0); end if;
    perform set_config('gestion_docente.en_jornada','true',true);
    for v_fila in
      select r.* from jsonb_to_recordset(a.cambios) r(sesion uuid, revision integer, anterior jsonb, nueva jsonb) order by sesion
    loop
      perform 1 from public.sesiones_asistencia x
      where x.id=v_fila.sesion and x.revision=v_fila.revision
        and (x.periodo_id,x.curso_id,x.paralelo_id,x.fecha)=(m.periodo_id,m.curso_id,m.paralelo_id,p_fecha)
        and (v_rol in ('Rectorado','Tutoría') or
          private.puede_consultar_asignatura(x.periodo_id,x.curso_id,x.paralelo_id,x.asignatura_id)) for update;
      if not found then
        raise exception 'Una sesión cambió después del registro. Revisa la corrección individualmente.' using errcode='40001';
      end if;
      if v_fila.anterior is null then
        delete from public.marcas_asistencia where sesion_id=v_fila.sesion and matricula_id=p_matricula;
      else
        update public.marcas_asistencia set estado=v_fila.anterior->>'estado',observacion=v_fila.anterior->>'observacion'
        where sesion_id=v_fila.sesion and matricula_id=p_matricula;
      end if;
      update public.sesiones_asistencia set revision=revision+1,actualizado_por=autor,actualizado_en=statement_timestamp()
      where id=v_fila.sesion;
    end loop;
    perform set_config('gestion_docente.en_jornada','false',true);
    update private.rectificaciones_asistencia set revertida_en=statement_timestamp(),revertida_por=autor where id=a.id;
    return jsonb_build_object('cantidad',jsonb_array_length(a.cambios));
  end if;

  -- Solo las sesiones existentes que corresponden a clases habilitadas de ese día.
  if p_accion='registrar' then
    perform 1 from public.sesiones_asistencia s
    where (s.periodo_id,s.curso_id,s.paralelo_id,s.fecha)=(m.periodo_id,m.curso_id,m.paralelo_id,p_fecha)
      and (v_rol in ('Rectorado','Tutoría') or
        private.puede_consultar_asignatura(s.periodo_id,s.curso_id,s.paralelo_id,s.asignatura_id)) order by s.id for update;
    perform 1 from public.matriculas ma where ma.id_matricula=p_matricula and ma.estado='activa'
      and (ma.periodo_id,ma.curso_id,ma.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id) for share;
    if not found or private.aplicabilidad_asistencia(m.id_matricula,m.curso_id,m.paralelo_id,p_fecha)<>'vigente' then
      raise exception 'La matrícula cambió. Consulta nuevamente.' using errcode='40001';
    end if;
  end if;

  with clases as (
    select distinct on (h.sesion_id) h.sesion_id,h.ordinal,h.asignatura_nombre,h.inicio
    from private.clases_horario_en_scope(m.periodo_id,p_fecha,p_fecha,true) h
    join public.sesiones_asistencia s on s.id=h.sesion_id and s.trimestre_id=h.trimestre_id
    where (h.curso_id,h.paralelo_id)=(m.curso_id,m.paralelo_id) and h.habilitada
    order by h.sesion_id,h.inicio
  )
  select coalesce(jsonb_agg(jsonb_build_object('sesion',s.id,'revision',s.revision,'hora',c.ordinal,'asignatura',c.asignatura_nombre,
    'anterior',case when marca.estado is not null then jsonb_build_object('estado',marca.estado,'observacion',marca.observacion) end)
    order by c.inicio,c.asignatura_nombre,s.id),'[]') into v_previa
  from clases c join public.sesiones_asistencia s on s.id=c.sesion_id
  left join public.marcas_asistencia marca on marca.sesion_id=s.id and marca.matricula_id=p_matricula;

  v_huella := encode(sha256(convert_to(v_previa::text,'UTF8')),'hex');
  if p_accion='prever' then return jsonb_build_object('sesiones',v_previa,'revision',v_huella,'alcance',v_rol); end if;
  if p_revision is distinct from v_huella then
    raise exception 'Las sesiones cambiaron. Actualiza la vista previa.' using errcode='40001';
  end if;
  if p_estado is null or p_estado not in ('FI','FJ') or char_length(coalesce(p_observacion,''))>160 then
    raise exception 'Revisa el estado de ausencia y la observación.' using errcode='22023';
  end if;
  v_nueva := jsonb_build_object('estado',p_estado,'observacion',btrim(coalesce(p_observacion,'')));
  if exists(select 1 from jsonb_array_elements(v_previa) r where r->'anterior'<>'null'::jsonb and r->'anterior'<>v_nueva)
    and not coalesce(p_confirmar,false) then
    raise exception 'Confirma la sustitución de las marcas existentes.' using errcode='22023';
  end if;

  perform set_config('gestion_docente.en_jornada','true',true);
  for v_fila in
    select r.* from jsonb_to_recordset(v_previa) r(sesion uuid,revision int,anterior jsonb)
    where r.anterior is distinct from v_nueva order by sesion
  loop
    insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
    values(v_fila.sesion,p_matricula,p_estado,v_nueva->>'observacion')
    on conflict(sesion_id,matricula_id) do update set estado=excluded.estado,observacion=excluded.observacion;
    update public.sesiones_asistencia set revision=revision+1,actualizado_por=autor,actualizado_en=statement_timestamp() where id=v_fila.sesion;
    v_cambios := v_cambios || jsonb_build_array(jsonb_build_object('sesion',v_fila.sesion,'revision',v_fila.revision+1,
      'anterior',v_fila.anterior,'nueva',v_nueva));
  end loop;
  perform set_config('gestion_docente.en_jornada','false',true);
  if v_cambios<>'[]' then
    insert into private.rectificaciones_asistencia(matricula_id,periodo_id,curso_id,paralelo_id,fecha,actor_id,rol,motivo,cambios)
      values(p_matricula,m.periodo_id,m.curso_id,m.paralelo_id,p_fecha,autor,v_rol,v_nueva->>'observacion',v_cambios);
  end if;
  return jsonb_build_object('cantidad',jsonb_array_length(v_cambios));
end
$$;

create function public.ausencia_jornada(p_matricula text,p_fecha date,p_accion text,p_estado text default null,
  p_observacion text default null,p_revision text default null,p_confirmar boolean default false,p_rectificacion uuid default null)
returns jsonb language sql security invoker set search_path = ''
return private.ausencia_jornada(p_matricula,p_fecha,p_accion,p_estado,p_observacion,p_revision,p_confirmar,p_rectificacion);

revoke all on function private.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  public.ausencia_jornada(text,date,text,text,text,text,boolean,uuid) from public, anon, authenticated;
grant execute on function private.ausencia_jornada(text,date,text,text,text,text,boolean,uuid),
  public.ausencia_jornada(text,date,text,text,text,text,boolean,uuid) to authenticated;


alter table public.asignaciones_docente add column horas_semanales smallint
  check(horas_semanales between 1 and 40);

-- Rectorado primero finaliza los bloques futuros afectados. Se preservan los bloques históricos.
create or replace function private.conservar_contexto_asignacion_horario()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
  if (old.periodo_id,old.docente_id,old.curso_id,old.paralelo_id,old.asignatura_id) is distinct from
     (new.periodo_id,new.docente_id,new.curso_id,new.paralelo_id,new.asignatura_id)
     and exists(select 1 from public.horarios_docentes where asignacion_id=old.id_asignacion) then
    raise exception 'La asignación tiene horarios. Crea otra para conservar su contexto.' using errcode='23514';
  end if;
  if old.activo and not new.activo then
    perform pg_advisory_xact_lock(hashtextextended('planificacion-institucional',0));
    if exists (
      select 1 from public.horarios_docentes h
      join public.jornadas_horario j on j.id=h.jornada_id and j.estado='publicada'
      where h.asignacion_id=old.id_asignacion
        and least(h.hasta,coalesce(j.hasta,h.hasta))>private.planificacion_hoy()
    ) then
      raise exception 'La asignación tiene bloques publicados vigentes. Finalízalos en Horario antes de desactivarla.'
        using errcode='23514';
    end if;
  end if;
  return new;
end;
$$;
drop trigger contexto_asignacion_horario on public.asignaciones_docente;
create trigger contexto_asignacion_horario before update of activo,periodo_id,docente_id,curso_id,paralelo_id,asignatura_id
  on public.asignaciones_docente for each row execute function private.conservar_contexto_asignacion_horario();


create table private.historial_rectificaciones_academicas (
  id bigint generated always as identity primary key,
  actor_id uuid not null,
  rol text not null,
  registrado_en timestamptz not null default statement_timestamp(),
  ambito text not null,
  contexto jsonb not null,
  anterior jsonb,
  nuevo jsonb,
  motivo text not null check(char_length(motivo) between 1 and 500)
);
alter table private.historial_rectificaciones_academicas enable row level security;
revoke all on private.historial_rectificaciones_academicas from public, anon, authenticated;

create function private.motivo_rectificacion()
returns text language plpgsql stable set search_path=''
as $$
declare
  v_codificado text := nullif(current_setting('request.headers',true),'')::jsonb->>'x-gestion-motivo';
  v_motivo text;
begin
  if v_codificado is not null and char_length(v_codificado)<=3000 then
    begin
      v_motivo := btrim(convert_from(decode(v_codificado,'base64'),'UTF8'));
    exception when character_not_in_repertoire or invalid_parameter_value then
      v_motivo := null;
    end;
  end if;
  if not coalesce(char_length(v_motivo) between 1 and 500,false) then
    raise exception 'Indica el motivo de la rectificación administrativa.' using errcode='22023';
  end if;
  return v_motivo;
end
$$;

create function private.registrar_rectificacion_cuaderno()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_anterior jsonb := to_jsonb(old);
  v_nuevo jsonb := to_jsonb(new);
  v_contexto jsonb;
  v_cuaderno public.cuadernos_cualitativos%rowtype;
  v_edicion record;
  v_motivo text;
begin
  if v_actor is null or not private.is_academic_admin() then return new; end if;
  if tg_table_name='calificaciones_cualitativas' then
    if old.valoracion is not distinct from new.valoracion then return new; end if;
    select * into strict v_cuaderno from public.cuadernos_cualitativos where id_cuaderno=old.cuaderno_id;
    v_contexto := jsonb_build_object('periodo',v_cuaderno.periodo_id,'curso',v_cuaderno.curso_id,
      'paralelo',v_cuaderno.paralelo_id,'asignatura',v_cuaderno.asignatura_id,'trimestre',old.trimestre_id,'matricula',old.matricula_id);
    insert into private.historial_rectificaciones_academicas(actor_id,rol,ambito,contexto,anterior,nuevo,motivo)
    values(v_actor,'Rectorado','calificaciones',v_contexto,v_anterior->'valoracion',v_nuevo->'valoracion',private.motivo_rectificacion());
    return new;
  end if;

  v_contexto := jsonb_build_object('periodo',old.periodo_id,'curso',old.curso_id,'paralelo',old.paralelo_id,
    'asignatura',old.asignatura_id,'trimestre',old.trimestre_id);
  for v_edicion in
    with canales as (
      select canal,coalesce(v_anterior->canal,'{}') anterior,coalesce(v_nuevo->canal,'{}') nuevo
      from unnest(array['notas','mejoras','proyecto_individual']) canal
      union all
      select 'observaciones_parciales.'||p,coalesce(v_anterior->'observaciones_parciales'->p,'{}'),
        coalesce(v_nuevo->'observaciones_parciales'->p,'{}') from unnest(array['1','2']) p
    )
    select c.canal,x.key matricula,x.value anterior,c.nuevo->x.key nuevo
    from canales c cross join lateral jsonb_each(c.anterior) x
    where x.value is distinct from c.nuevo->x.key
  loop
    v_motivo := coalesce(v_motivo,private.motivo_rectificacion());
    insert into private.historial_rectificaciones_academicas(actor_id,rol,ambito,contexto,anterior,nuevo,motivo)
    values (v_actor,'Rectorado','calificaciones',v_contexto||jsonb_build_object('matricula',v_edicion.matricula,'registro',v_edicion.canal,
      'parciales',v_anterior->'parciales_formativos'),v_edicion.anterior,v_edicion.nuevo,v_motivo);
  end loop;
  return new;
end
$$;

create trigger auditoria_rectificacion_cuaderno before update on public.cuadernos_por_insumos
for each row execute function private.registrar_rectificacion_cuaderno();
create trigger auditoria_rectificacion_cualitativa before update on public.calificaciones_cualitativas
for each row execute function private.registrar_rectificacion_cuaderno();

create function private.registrar_rectificacion_asistencia()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := auth.uid();
  v_sesion public.sesiones_asistencia%rowtype;
  v_anterior jsonb;
  v_nuevo jsonb;
begin
  if v_actor is null or not private.is_academic_admin()
    or current_setting('gestion_docente.en_jornada',true)='true' then
    return new;
  end if;
  if tg_op='UPDATE' then
    if (old.estado,old.observacion) is not distinct from (new.estado,new.observacion) then return new; end if;
    v_anterior := jsonb_build_object('estado',old.estado,'observacion',old.observacion);
  end if;
  v_nuevo := jsonb_build_object('estado',new.estado,'observacion',new.observacion);
  select * into v_sesion from public.sesiones_asistencia where id=new.sesion_id;
  if v_sesion.revision>0 then
    insert into private.historial_rectificaciones_academicas(actor_id,rol,ambito,contexto,anterior,nuevo,motivo)
    values(v_actor,'Rectorado','asistencia',jsonb_build_object('matricula',new.matricula_id,'sesion',v_sesion.id,
      'periodo',v_sesion.periodo_id,'curso',v_sesion.curso_id,'paralelo',v_sesion.paralelo_id,'asignatura',v_sesion.asignatura_id,
      'trimestre',v_sesion.trimestre_id,'fecha',v_sesion.fecha),v_anterior,v_nuevo,private.motivo_rectificacion());
  end if;
  return new;
end
$$;
create trigger auditoria_rectificacion_asistencia after insert or update on public.marcas_asistencia
for each row execute function private.registrar_rectificacion_asistencia();

revoke all on function private.motivo_rectificacion(),private.registrar_rectificacion_cuaderno(),
  private.registrar_rectificacion_asistencia() from public, anon, authenticated;


create function private.consultar_certificado_tutoria(p_matricula text,p_corte text)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  m public.matriculas%rowtype;
begin
  select * into m from public.matriculas where id_matricula=p_matricula and estado='activa';
  if not found or not coalesce(private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id),false) then
    raise exception 'Solo Tutoría o Rectorado puede consultar este certificado.' using errcode='42501';
  end if;
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return private.instantanea_certificado(p_matricula,p_corte,null,null);
end
$$;

create function public.consultar_certificado_tutoria(p_matricula text,p_corte text)
returns jsonb language sql security invoker set search_path=''
return private.consultar_certificado_tutoria(p_matricula,p_corte);

revoke all on function private.consultar_certificado_tutoria(text,text),public.consultar_certificado_tutoria(text,text) from public, anon, authenticated;
grant execute on function private.consultar_certificado_tutoria(text,text),public.consultar_certificado_tutoria(text,text) to authenticated;
alter policy historial_registro on public.historial_documental with check (
  usuario_id=(select auth.uid()) and accion in ('pdf','excel') and (
    (select private.is_academic_admin()) or
    (select private.has_role('docente'::public.app_role)) and (
      tipo in ('boletin','informe') or tipo='certificado' and accion='pdf' and exists(select 1 from public.tutores_curso)
    )
  )
);


create function private.listar_estudiantes_jornada(p_periodo text,p_curso text,p_paralelo text)
returns table(id text,nombre text) language sql stable security definer set search_path=''
as $$
  select m.id_matricula,e.apellidos||', '||e.nombres
  from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
  where (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo) and m.estado='activa'
    and private.puede_gestionar_informe(p_periodo,p_curso,p_paralelo)
  order by e.apellidos,e.nombres,m.id_matricula
$$;

create function public.listar_estudiantes_jornada(p_periodo text,p_curso text,p_paralelo text)
returns table(id text,nombre text) language sql stable security invoker set search_path=''
as $$ select * from private.listar_estudiantes_jornada(p_periodo,p_curso,p_paralelo) $$;
revoke all on function private.listar_estudiantes_jornada(text,text,text),public.listar_estudiantes_jornada(text,text,text) from public, anon, authenticated;
grant execute on function private.listar_estudiantes_jornada(text,text,text),public.listar_estudiantes_jornada(text,text,text) to authenticated;


-- La excepción académica de Cívica para tutoría no concede escrituras ordinarias de asistencia.
grant execute on function private.puede_consultar_asignatura(text,text,text,text) to authenticated;
alter policy sesiones_asistencia_lectura on public.sesiones_asistencia using (
  private.puede_consultar_asignatura(periodo_id,curso_id,paralelo_id,asignatura_id)
);
create or replace function private.cambiar_asistencia(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_asignatura text,
  p_id uuid,p_accion text,p_revision integer,p_fecha date,p_hora integer,p_tema text,p_marcas jsonb
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_sesion public.sesiones_asistencia%rowtype;
  v_desde date;
  v_hasta date;
  v_marca record;
begin
  if v_usuario is null or not coalesce(private.puede_consultar_asignatura(p_periodo,p_curso,p_paralelo,p_asignatura),false) then
    raise exception 'No tienes acceso a esta asistencia.' using errcode='42501';
  end if;

  select greatest(p.fecha_inicio,t.fecha_inicio),least(p.fecha_fin,t.fecha_fin) into v_desde,v_hasta
  from public.periodos_lectivos p join public.trimestres t on t.periodo_id=p.id_periodo
  where p.id_periodo=p_periodo and t.id_trimestre=p_trimestre and p.estado in ('planificado','activo')
  for share of p,t;
  if not found then
    raise exception 'El período o trimestre no admite cambios.' using errcode='P0001';
  end if;

  if p_accion is null or p_accion not in ('crear','marcar','eliminar') or p_id is null or p_revision is null
    or p_revision<0 or jsonb_typeof(p_marcas) is distinct from 'object' or pg_column_size(p_marcas)>1000000 then
    raise exception 'Registro de asistencia inválido.' using errcode='22023';
  end if;

  if p_accion='crear' then
    if not (
      exists (
        select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente=a.docente_id and d.activo
        where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id)=(p_periodo,p_curso,p_paralelo,p_asignatura) and a.activo
      ) or exists (
        select 1 from public.listar_plantillas_calificaciones(p_periodo) a
        where (a.curso_id,a.paralelo_id,a.asignatura_id)=(p_curso,p_paralelo,p_asignatura)
      )
    ) then
      raise exception 'El grupo no está habilitado para registrar asistencia.' using errcode='P0001';
    end if;
    if p_fecha is null or p_hora is null or p_hora not between 1 and 7 or char_length(coalesce(p_tema,''))>40
      or p_fecha<v_desde or p_fecha>v_hasta then
      raise exception 'Revisa la hora y elige una fecha dentro del trimestre seleccionado.' using errcode='P0001';
    end if;
    insert into public.sesiones_asistencia
      (id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,tema,actualizado_por)
    values (p_id,p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,p_fecha,p_hora,coalesce(p_tema,''),v_usuario)
    on conflict do nothing;
    if not found then
      raise exception 'Ya existe una sesión para esta fecha y hora en la materia.' using errcode='P0001';
    end if;
  end if;

  select * into v_sesion from public.sesiones_asistencia s where s.id=p_id
    and (s.periodo_id,s.trimestre_id,s.curso_id,s.paralelo_id,s.asignatura_id)=(p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura)
  for update;
  if not found or v_sesion.revision<>p_revision then
    raise exception 'La sesión cambió. Recarga la asistencia.' using errcode='40001';
  end if;

  if p_accion='eliminar' then
    delete from public.sesiones_asistencia where id=p_id;
    return p_revision+1;
  end if;

  for v_marca in select * from jsonb_each(p_marcas) order by key
  loop
    if jsonb_typeof(v_marca.value) is distinct from 'object'
      or coalesce(v_marca.value->>'estado','') not in ('P','FI','AT','FJ')
      or jsonb_typeof(v_marca.value->'observacion') is distinct from 'string'
      or char_length(v_marca.value->>'observacion')>160 then
      raise exception 'Revisa el estado y la observación de asistencia.' using errcode='P0001';
    end if;
    perform 1 from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where m.id_matricula=v_marca.key and m.estado='activa'
      and (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo)
    for share of m,e;
    if not found then
      raise exception 'La matrícula cambió. Recarga la asistencia antes de guardar.' using errcode='P0001';
    end if;
    if private.aplicabilidad_asistencia(v_marca.key,p_curso,p_paralelo,v_sesion.fecha)<>'vigente' then
      raise exception 'La fecha de clase está fuera de la vigencia confirmada de la matrícula.' using errcode='22023';
    end if;
    insert into public.marcas_asistencia(sesion_id,matricula_id,estado,observacion)
    values (p_id,v_marca.key,v_marca.value->>'estado',v_marca.value->>'observacion')
    on conflict (sesion_id,matricula_id) do update set estado=excluded.estado,observacion=excluded.observacion;
  end loop;
  update public.sesiones_asistencia set revision=revision+1,actualizado_por=v_usuario,
    actualizado_en=statement_timestamp() where id=p_id;
  return p_revision+1;
end
$$;

create or replace function private.gestionar_mes_asistencia(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_asignatura text,
  p_accion text, p_mes date, p_fechas date[], p_hora integer
) returns integer language plpgsql security definer set search_path = ''
as $$
declare
  v_usuario uuid := auth.uid();
  v_desde date;
  v_hasta date;
  v_fin_mes date;
  v_hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
  v_sesiones uuid[];
  v_cantidad integer;
begin
  if v_usuario is null or not coalesce(private.puede_consultar_asignatura(p_periodo,p_curso,p_paralelo,p_asignatura),false) then
    raise exception 'No tienes acceso a esta asistencia.' using errcode = '42501';
  end if;

  select greatest(p.fecha_inicio,t.fecha_inicio), least(p.fecha_fin,t.fecha_fin)
    into v_desde,v_hasta
  from public.periodos_lectivos p
  join public.trimestres t on t.periodo_id = p.id_periodo
  where p.id_periodo = p_periodo and t.id_trimestre = p_trimestre and p.estado in ('planificado','activo')
  for share of p,t;
  if not found then
    raise exception 'El período o trimestre no admite cambios.' using errcode = 'P0001';
  end if;

  if p_mes is null or not isfinite(p_mes) or extract(day from p_mes) <> 1
    or p_accion is null or p_accion not in ('generar','completar') then
    raise exception 'Elige un mes válido.' using errcode = 'P0001';
  end if;
  v_fin_mes := (p_mes + interval '1 month - 1 day')::date;

  if p_accion = 'generar' then
    if p_hora is null or p_hora not between 1 and 7
      or coalesce(cardinality(p_fechas),0) not between 1 and 31
      or exists (
        select 1 from unnest(p_fechas) as d(fecha)
        where d.fecha is null or d.fecha < p_mes or d.fecha > v_fin_mes
          or d.fecha < v_desde or d.fecha > v_hasta or extract(isodow from d.fecha) not between 1 and 5
      ) then
      raise exception 'Selecciona fechas de lunes a viernes dentro del mes y del trimestre.' using errcode = 'P0001';
    end if;

    if not (
      exists (
        select 1 from public.asignaciones_docente a join public.docentes d on d.id_docente = a.docente_id and d.activo
        where (a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id) = (p_periodo,p_curso,p_paralelo,p_asignatura) and a.activo
      ) or exists (
        select 1 from public.listar_plantillas_calificaciones(p_periodo) a
        where (a.curso_id,a.paralelo_id,a.asignatura_id) = (p_curso,p_paralelo,p_asignatura)
      )
    ) then
      raise exception 'El grupo no está habilitado para registrar asistencia.' using errcode = 'P0001';
    end if;

    insert into public.sesiones_asistencia (id,periodo_id,trimestre_id,curso_id,paralelo_id,asignatura_id,fecha,hora,actualizado_por)
    select gen_random_uuid(),p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura,d.fecha,p_hora,v_usuario
    from (select distinct fecha from unnest(p_fechas) as seleccion(fecha)) d
    order by d.fecha
    on conflict (periodo_id,curso_id,paralelo_id,asignatura_id,fecha,hora) do nothing;
    get diagnostics v_cantidad = row_count;
    return v_cantidad;
  end if;

  -- Bloquear primero las sesiones, en el mismo orden que usa la edición individual respecto de la matrícula.
  select array(
    select s.id from public.sesiones_asistencia s
    where (s.periodo_id,s.trimestre_id,s.curso_id,s.paralelo_id,s.asignatura_id) = (p_periodo,p_trimestre,p_curso,p_paralelo,p_asignatura)
      and s.fecha between p_mes and least(v_fin_mes,v_hoy)
    order by s.id
    for update
  ) into v_sesiones;

  -- Una lectura posterior al bloqueo observa cualquier traslado o retiro concurrente ya confirmado.
  perform 1 from public.matriculas m
  join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
  where (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo) and m.estado='activa'
  order by m.id_matricula for share of m,e;

  with nuevas as (
    insert into public.marcas_asistencia (sesion_id,matricula_id,estado)
    select s.id,m.id_matricula,'P'
    from public.sesiones_asistencia s
    join public.matriculas m on (m.periodo_id,m.curso_id,m.paralelo_id)=(s.periodo_id,s.curso_id,s.paralelo_id)
      and m.estado='activa'
    join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    join private.vigencias_asistencia_matricula v on (v.matricula_id,v.curso_id,v.paralelo_id)=(m.id_matricula,s.curso_id,s.paralelo_id)
      and s.fecha>=v.desde and (v.hasta is null or s.fecha<v.hasta)
    where s.id=any(v_sesiones)
    on conflict (sesion_id,matricula_id) do nothing
    returning sesion_id
  )
  update public.sesiones_asistencia s
    set revision = s.revision + 1, actualizado_por = v_usuario, actualizado_en = statement_timestamp()
  where s.id in (select n.sesion_id from nuevas n);
  get diagnostics v_cantidad = row_count;
  return v_cantidad;
end
$$;

commit;
