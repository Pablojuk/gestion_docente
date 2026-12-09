alter table private.certificados_compartidos
  alter column html drop not null,
  add column instantanea jsonb,
  add column estudiante_contexto text,
  add constraint certificados_un_formato check (
    (html is not null and instantanea is null and estudiante_contexto is null)
    or (html is null and instantanea is not null and estudiante_contexto is not null)
  );

-- La nota numérica reutiliza el cálculo académico del cierre.
-- Los perfiles restantes proyectan el mismo puntaje que resultadoDeFila.
create function private.puntaje_certificado(
  materia text, insumos jsonb, notas jsonb, mejoras jsonb, peso smallint, proyecto integer
) returns integer language sql immutable set search_path = ''
as $$
  with entradas as (
    select i->>'tipo' tipo, (notas->>(i->>'id'))::integer nota
    from jsonb_array_elements(insumos) i
    where materia <> 'ASIG-00C' or i->>'id' in (
      'conciencia_social','pensamiento_etico','empatia','relaciones_interpersonales',
      'comunicacion_efectiva_asertiva','conciencia_global','manejo_emociones_sentimientos','manejo_estres_tension')
  )
  select case
    when materia in ('ASIG-00A','ASIG-00C') then (
      select case when count(*)=case when materia='ASIG-00A' then 9 else 4 end
        and count(*) filter(where nota in (100,200,300,400))=count(*)
        then (sum(nota)/100)::integer end from entradas
    )
    when materia='ASIG-000' then (
      select case when count(*)=5 and count(*) filter(where nota in (200,300,400))=5
        then (sum(nota)/100-5)::integer end from entradas
    )
    when materia='ASIG-00B' then (
      select case when count(*)=count(nota) then
        (sum(nota) filter(where tipo='aporte')/nullif(count(*) filter(where tipo='aporte'),0))::integer
        end from entradas
    )
    else private.nota_trimestral_para_cierre(insumos,notas,mejoras,peso,proyecto)
  end
$$;

create function private.instantanea_certificado(p_matricula text, p_corte text, p_tutor text, p_rector text)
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
      'CUR-004','CUR-005','CUR-006','CUR-007','CUR-008','CUR-009');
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
    ), asignaciones as (
      select a.asignatura_id, a.docente_id, s.nombre,
        jsonb_build_object('nombres', d.nombres, 'apellidos', d.apellidos, 'titulo', d.titulo) docente
      from public.asignaciones_docente a
      join public.docentes d on d.id_docente=a.docente_id and d.activo
      join public.asignaturas s on s.id_asignatura=a.asignatura_id
      where (a.periodo_id,a.curso_id,a.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id) and a.activo
    ), materias as (
      select a.asignatura_id id, a.nombre from asignaciones a
      union
      select a.asignatura_id, a.asignatura_nombre
      from private.listar_plantillas_calificaciones_admin(m.periodo_id) a
      where (a.curso_id,a.paralelo_id)=(m.curso_id,m.paralelo_id)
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
        from jsonb_array_elements(private.gestionar_cierre_anual(m.periodo_id,m.curso_id,m.paralelo_id,a.id,
          'consultar',null,'{}'::jsonb,null)->'filas') f
        where f->>'id'=p_matricula
      ) fila
      from materias a
      join public.asignaturas_por_curso ac on ac.curso_id=m.curso_id and ac.asignatura_id=a.id
      where v_tope=3 and private.asignatura_con_proyecto(m.curso_id,a.id)
    ), proyectos as (
      select t.id_trimestre, private.resumen_proyecto_interdisciplinar(m.periodo_id,t.id_trimestre,
        m.curso_id,m.paralelo_id)->'estudiantes'->p_matricula nota
      from trimestres t
      where exists(select 1 from materias a where private.asignatura_con_proyecto(m.curso_id,a.id))
    ), puntajes as (
      select a.id,t.id_trimestre,
        private.puntaje_certificado(a.id,c.insumos,c.notas->p_matricula,c.mejoras->p_matricula,
          p.porcentaje_proyecto,
          case when private.asignatura_con_proyecto(m.curso_id,a.id) then (j.nota->>'nota')::integer end) as n,
        coalesce(c.notas ? p_matricula and c.notas->p_matricula <> '{}'::jsonb,false) as registrada
      from malla a cross join trimestres t cross join public.periodos_lectivos p
      left join proyectos j on j.id_trimestre=t.id_trimestre
      left join public.cuadernos_por_insumos c on (c.periodo_id,c.curso_id,c.paralelo_id,c.asignatura_id,c.trimestre_id)
        =(m.periodo_id,m.curso_id,m.paralelo_id,case when a.id='ASIG-00C' then 'ASIG-00A' else a.id end,t.id_trimestre)
      where p.id_periodo=m.periodo_id and m.curso_id not in ('CUR-INI1','CUR-INI2','CUR-PREP')
    ), dias as (
      select t.numero,s.fecha,coalesce(max(case z.estado when 'P' then 4 when 'AT' then 3 when 'FI' then 2 when 'FJ' then 1 end),
        case when s.fecha<=(statement_timestamp() at time zone 'America/Guayaquil')::date then 4 end) as marca
      from public.sesiones_asistencia s join trimestres t on t.id_trimestre=s.trimestre_id
      join public.periodos_lectivos p on p.id_periodo=m.periodo_id
      left join public.marcas_asistencia z on z.sesion_id=s.id and z.matricula_id=p_matricula
      where (s.periodo_id,s.curso_id,s.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)
        and (t.fecha_inicio is null or t.fecha_fin is null
          or greatest(p.fecha_inicio,t.fecha_inicio)>least(p.fecha_fin,t.fecha_fin)
          or s.fecha between greatest(p.fecha_inicio,t.fecha_inicio) and least(p.fecha_fin,t.fecha_fin))
      group by t.numero,s.fecha
    ), totales as (
      select case when grouping(numero)=1 then 'ANUAL' else 'T'||numero end as corte,
        jsonb_build_object('registro',count(marca),'justificacion',count(*) filter(where marca=1),
          'injustificado',count(*) filter(where marca=2),'total',count(*) filter(where marca>=3)) dato
      from dias group by grouping sets ((numero),()) having count(marca)>0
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

create function private.emitir_certificado_compartido(p_matricula text,p_corte text,p_tutor text,p_rector text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  datos jsonb;
  estudiante text;
  token text;
  vence timestamptz:=now()+interval '7 days';
begin
  if auth.uid() is null or private.is_academic_admin() is not true then
    raise exception 'Solo Rectorado puede compartir certificados.' using errcode='42501';
  end if;
  select m.estudiante_id into estudiante
    from public.matriculas m where m.id_matricula=p_matricula for share;
  datos:=private.instantanea_certificado(p_matricula,p_corte,p_tutor,p_rector);
  if datos->>'institucion' is null or datos->'trimestres'='[]'::jsonb then
    raise exception 'El certificado no tiene información institucional o cortes configurados.' using errcode='22023';
  end if;
  datos:=datos || jsonb_build_object('revision',encode(sha256(convert_to(datos::text,'UTF8')),'hex'));
  token:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
  insert into private.certificados_compartidos (matricula_id,corte,token_hash,instantanea,estudiante_contexto,vence_en,creado_por)
  values (p_matricula,p_corte,sha256(convert_to(token,'UTF8')),datos,estudiante,vence,auth.uid())
  on conflict (matricula_id,corte) do update
    set token_hash=excluded.token_hash,instantanea=excluded.instantanea,estudiante_contexto=excluded.estudiante_contexto,html=null,
      vence_en=excluded.vence_en,creado_por=excluded.creado_por;
  return jsonb_build_object('token',token,'vence_en',vence);
end;
$$;

create function public.emitir_certificado_compartido(p_matricula text,p_corte text,p_tutor text default null,p_rector text default null)
returns jsonb language sql security invoker set search_path = ''
return private.emitir_certificado_compartido(p_matricula,p_corte,p_tutor,p_rector);

create function private.consultar_certificado_compartido(p_token text)
returns jsonb language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object('instantanea',c.instantanea,'html',c.html,'vence_en',c.vence_en)
  from private.certificados_compartidos c
  join public.matriculas m on m.id_matricula=c.matricula_id and m.estado='activa'
  join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
  where p_token~'^[0-9a-f]{64}$'
    and c.token_hash=sha256(convert_to(p_token,'UTF8')) and c.vence_en>now()
    and (c.instantanea is null or (c.estudiante_contexto=m.estudiante_id and
      (c.instantanea#>>'{periodo,id_periodo}',c.instantanea#>>'{grupo,curso_id}',c.instantanea#>>'{grupo,paralelo_id}')
        =(m.periodo_id,m.curso_id,m.paralelo_id)))
$$;

create function public.consultar_certificado_compartido(p_token text)
returns jsonb language sql stable security invoker set search_path = ''
return private.consultar_certificado_compartido(p_token);

revoke execute on function public.crear_enlace_certificado(text,text,text) from public, anon, authenticated;
revoke all on function private.puntaje_certificado(text,jsonb,jsonb,jsonb,smallint,integer),
  private.instantanea_certificado(text,text,text,text),
  private.emitir_certificado_compartido(text,text,text,text), public.emitir_certificado_compartido(text,text,text,text),
  private.consultar_certificado_compartido(text), public.consultar_certificado_compartido(text) from public,anon,authenticated;
grant execute on function private.emitir_certificado_compartido(text,text,text,text),public.emitir_certificado_compartido(text,text,text,text)
  to authenticated;
grant execute on function private.consultar_certificado_compartido(text),public.consultar_certificado_compartido(text)
  to anon,authenticated;
