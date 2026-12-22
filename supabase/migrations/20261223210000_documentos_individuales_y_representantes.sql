begin;

create table private.representantes_documentales (
  matricula_id text not null references public.matriculas(id_matricula),
  estudiante_id text not null references public.estudiantes(id_estudiante),
  usuario_id uuid not null,
  verificado_por uuid not null,
  verificado_en timestamptz not null default statement_timestamp(),
  revocado_en timestamptz,
  primary key (matricula_id, usuario_id)
);

create table private.informes_aprendizaje_compartidos (
  id uuid primary key default gen_random_uuid(),
  matricula_id text not null references public.matriculas(id_matricula),
  periodo_id text not null references public.periodos_lectivos(id_periodo),
  curso_id text not null,
  paralelo_id text not null,
  trimestre_id text references public.trimestres(id_trimestre),
  parcial smallint not null check (parcial in (0, 1, 2)),
  representante uuid not null,
  token_hash bytea not null unique,
  instantanea jsonb,
  creado_por uuid not null,
  creado_en timestamptz not null default statement_timestamp(),
  vence_en timestamptz not null,
  revocado_en timestamptz,
  check (trimestre_id is not null or parcial = 0),
  foreign key (matricula_id, representante) references private.representantes_documentales(matricula_id, usuario_id)
);

create index informes_compartidos_contexto on private.informes_aprendizaje_compartidos
  (matricula_id, periodo_id, trimestre_id, parcial, representante) where revocado_en is null;
alter table private.representantes_documentales enable row level security;
alter table private.informes_aprendizaje_compartidos enable row level security;
revoke all on private.representantes_documentales, private.informes_aprendizaje_compartidos from public, anon, authenticated;

alter table public.historial_documental drop constraint historial_documental_tipo_check,
  drop constraint historial_documental_check;
alter table public.historial_documental
  add constraint historial_documental_tipo_check check (tipo in ('boletin','certificado','informe')),
  add constraint historial_documental_check check (
    accion in ('pdf','excel','compartir','revocar')
    and (accion <> 'excel' or tipo = 'boletin')
    and (accion not in ('compartir','revocar') or tipo = 'informe')
  );
alter policy historial_registro on public.historial_documental with check (
  usuario_id = (select auth.uid()) and accion in ('pdf','excel') and (
    (select private.is_academic_admin())
    or (tipo in ('boletin','informe') and (select private.has_role('docente'::public.app_role)))
  )
);

create function private.puede_gestionar_informe(p_periodo text, p_curso text, p_paralelo text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select private.is_academic_admin() or (
    private.has_role('docente'::public.app_role) and exists (
      select 1 from public.tutores_curso t join public.docentes d on d.id_docente=t.docente_id and d.activo
      where (t.periodo_id,t.curso_id,t.paralelo_id)=(p_periodo,p_curso,p_paralelo) and d.user_id=auth.uid()
    )
  )
$$;

create policy tutores_lectura_propia_documentos on public.tutores_curso for select to authenticated
using (private.puede_gestionar_informe(periodo_id,curso_id,paralelo_id));

create function private.representante_autorizado(p_matricula text)
returns boolean language sql stable set search_path = ''
as $$
  select private.sesion_vigente() and not private.is_account_restricted(auth.uid()) and exists (
    select 1 from private.representantes_documentales r
    join public.matriculas m on m.id_matricula=r.matricula_id and m.estudiante_id=r.estudiante_id and m.estado='activa'
    join public.estudiantes e on e.id_estudiante=r.estudiante_id and e.activo
    join auth.users u on u.id=r.usuario_id and u.email_confirmed_at is not null and u.deleted_at is null
    where r.matricula_id=p_matricula and r.usuario_id=auth.uid() and r.revocado_en is null
  )
$$;

create function private.nomina_informes(p_periodo text,p_curso text,p_paralelo text)
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not private.puede_gestionar_informe(p_periodo,p_curso,p_paralelo) then
    raise exception 'Solo tutoría o Rectorado puede consultar estos informes.' using errcode='42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id',m.id_matricula,'nombre',e.apellidos || ', ' || e.nombres,
      'codigo',e.codigo) order by e.apellidos,e.nombres,e.id_estudiante),'[]')
    from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where (m.periodo_id,m.curso_id,m.paralelo_id)=(p_periodo,p_curso,p_paralelo) and m.estado='activa'
  );
end
$$;

create function private.gestionar_representante_documental(p_matricula text,p_accion text,p_correo text,p_usuario uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare
  m public.matriculas%rowtype;
  v_usuario uuid;
  v_cuentas uuid[];
begin
  select * into m from public.matriculas where id_matricula=p_matricula and estado='activa' for update;
  if not found or not private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id) then
    raise exception 'Matrícula fuera de tu ámbito.' using errcode='42501';
  end if;
  if p_accion is distinct from 'listar' then
    if not private.is_academic_admin() then
      raise exception 'Solo Rectorado puede verificar representantes.' using errcode='42501';
    end if;
    if p_accion='vincular' then
      select array_agg(u.id) into v_cuentas from auth.users u
      where lower(u.email)=lower(trim(p_correo)) and u.email_confirmed_at is not null and u.deleted_at is null
        and (u.banned_until is null or u.banned_until<=statement_timestamp())
        and not u.is_anonymous;
      if coalesce(cardinality(v_cuentas),0)<>1 then
        raise exception 'El correo debe identificar una sola cuenta activa y confirmada.' using errcode='22023';
      end if;
      v_usuario := v_cuentas[1];
      insert into private.representantes_documentales as r (matricula_id,estudiante_id,usuario_id,verificado_por)
      values (p_matricula,m.estudiante_id,v_usuario,auth.uid())
      on conflict (matricula_id,usuario_id) do update set estudiante_id=excluded.estudiante_id,
        revocado_en=null,verificado_por=auth.uid(),verificado_en=statement_timestamp()
      where r.revocado_en is not null or r.estudiante_id<>excluded.estudiante_id;
    elsif p_accion='revocar' then
      update private.representantes_documentales set revocado_en=statement_timestamp()
      where matricula_id=p_matricula and usuario_id=p_usuario and revocado_en is null;
      update private.informes_aprendizaje_compartidos set revocado_en=statement_timestamp(),instantanea=null
      where matricula_id=p_matricula and representante=p_usuario and revocado_en is null;
      update private.certificados_compartidos set vence_en=statement_timestamp()
      where matricula_id=p_matricula and vence_en>statement_timestamp();
      update private.detalles_notas_compartidos set vence_en=statement_timestamp()
      where matricula_id=p_matricula and vence_en>statement_timestamp();
    else
      raise exception 'Acción de representante inválida.' using errcode='22023';
    end if;
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object('id',u.id,'correo',u.email) order by u.email),'[]')
    from private.representantes_documentales r join auth.users u on u.id=r.usuario_id
    where r.matricula_id=p_matricula and r.estudiante_id=m.estudiante_id and r.revocado_en is null
      and u.email_confirmed_at is not null and u.deleted_at is null and (u.banned_until is null or u.banned_until<=statement_timestamp())
  );
end
$$;

create function private.instantanea_academica(p_matricula text, p_corte text, p_tutor text, p_rector text, p_tipo_informe text)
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
          case when p_tipo_informe is null then private.gestionar_cierre_anual(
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

create or replace function private.instantanea_certificado(p_matricula text,p_corte text,p_tutor text,p_rector text)
returns jsonb language sql stable set search_path = ''
return private.instantanea_academica(p_matricula,p_corte,p_tutor,p_rector,null);

revoke all on function private.instantanea_academica(text,text,text,text,text) from public, anon, authenticated;

create function private.puntaje_socioemocional_informe(p_materia text,p_insumos jsonb,p_notas jsonb)
returns integer language sql immutable set search_path = ''
as $$
  with frecuencias as (
    select (p_notas->>(i->>'id'))::integer n from jsonb_array_elements(p_insumos) i
    where p_materia='ASIG-00A' or i->>'id' in ('trabajo_equipo','conciencia_social','pensamiento_etico',
      'empatia','relaciones_interpersonales','comunicacion_efectiva_asertiva','conciencia_global',
      'manejo_emociones_sentimientos','manejo_estres_tension')
  )
  select case when count(*)=case when p_materia='ASIG-00A' then 9 else 4 end
    and count(*) filter (where n in (100,200,300,400))=count(*) then (sum(n)/100)::integer end from frecuencias
$$;
revoke all on function private.puntaje_socioemocional_informe(text,jsonb,jsonb) from public, anon, authenticated;

create function private.instantanea_informe_aprendizaje(p_matricula text,p_trimestre text,p_parcial smallint,
  p_tutor text,p_rector text)
returns jsonb language plpgsql stable set search_path = ''
as $$
declare
  m record;
  t public.trimestres%rowtype;
  s jsonb;
  v_datos jsonb;
  v_completo boolean;
  v_anual boolean := p_trimestre is null;
  v_desarrollo boolean;
  v_corte text := p_trimestre;
  v_hoy date := (statement_timestamp() at time zone 'America/Guayaquil')::date;
begin
  select ma.*,p.estado estado_periodo,p.modelo_evaluacion,p.porcentaje_proyecto,e.codigo,e.apellidos||', '||e.nombres nombre,
    c.nombre curso_nombre,pa.nombre paralelo_nombre into m
  from public.matriculas ma
  join public.periodos_lectivos p on p.id_periodo=ma.periodo_id
  join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
  join public.cursos c on c.id_curso=ma.curso_id
  join public.paralelos pa on pa.id_paralelo=ma.paralelo_id
  where ma.id_matricula=p_matricula and ma.estado='activa';

  if not found or not private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id) then
    raise exception 'Matrícula fuera de tu ámbito.' using errcode='42501';
  end if;
  if p_parcial is null or p_parcial not in (0,1,2) or (v_anual and p_parcial<>0) then
    raise exception 'Corte inválido para el informe.' using errcode='22023';
  end if;
  v_desarrollo := m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP');
  select * into t from public.trimestres where periodo_id=m.periodo_id and numero in (1,2,3)
    and (id_trimestre=p_trimestre or (v_anual and numero=3));
  if not found then raise exception 'El corte no corresponde al período lectivo.' using errcode='22023'; end if;

  if p_parcial<>0 then
    if m.modelo_evaluacion<>'costa_2027' then
      raise exception 'Este período lectivo no utiliza informes por parcial.' using errcode='22023';
    end if;
    v_datos := private.consultar_informe_parcial_costa(m.periodo_id,t.id_trimestre,m.curso_id,m.paralelo_id,p_matricula,p_parcial);
    v_completo := jsonb_array_length(v_datos->'materias')>0
      and not exists (
        select 1 from jsonb_array_elements(v_datos->'materias') a
        where a->'insumos'='[]'::jsonb
          or exists (select 1 from jsonb_array_elements(a->'insumos') i where not (a->'notas' ? (i->>'id')))
      )
      and private.puntaje_socioemocional_informe('ASIG-00A',v_datos#>'{civica,insumos}',v_datos#>'{civica,notas}') is not null
      and private.puntaje_socioemocional_informe('ASIG-00C',v_datos#>'{civica,insumos}',v_datos#>'{civica,notas}') is not null
      and m.estado_periodo in ('activo','cerrado')
      and (t.fecha_inicio is null or t.fecha_inicio<=v_hoy);
    return jsonb_build_object('clase','parcial','definitivo',v_completo,'parcial',p_parcial,'trimestre',to_jsonb(t)-'periodo_id',
      'fecha',to_char(v_hoy,'YYYY-MM-DD'),
      'periodo',(select jsonb_build_object('id_periodo',p.id_periodo,'anio_inicio',p.anio_inicio,'anio_fin',p.anio_fin,
        'estado',p.estado,'modelo_evaluacion',p.modelo_evaluacion,'porcentaje_proyecto',p.porcentaje_proyecto,
        'fecha_inicio',p.fecha_inicio,'fecha_fin',p.fecha_fin)
        from public.periodos_lectivos p where p.id_periodo=m.periodo_id),
      'alumno',jsonb_build_object('id','alumno','nombre',m.nombre,'codigo',m.codigo),
      'grupo',jsonb_build_object('curso_id',m.curso_id,'curso_nombre',m.curso_nombre,'paralelo_id',m.paralelo_id,'paralelo_nombre',m.paralelo_nombre),
      'institucion',(select jsonb_build_object('nombre',i.nombre,'codigo_amie',i.codigo_amie,'rector',i.rector,'jornada',i.jornada)
        from public.institucion i where singleton),
      'tutor',(select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
        from public.docentes d where d.activo and d.id_docente=coalesce(p_tutor,
          (select x.docente_id from public.tutores_curso x where (x.periodo_id,x.curso_id,x.paralelo_id)=(m.periodo_id,m.curso_id,m.paralelo_id)))),
      'rector',(select jsonb_build_object('nombres',d.nombres,'apellidos',d.apellidos,'titulo',d.titulo)
        from public.docentes d where d.activo and d.id_docente=p_rector),
      'datos',v_datos);
  end if;

  if v_anual then v_corte := case when v_desarrollo then 'anual' else t.id_trimestre end; end if;
  s := private.instantanea_academica(p_matricula,v_corte,p_tutor,p_rector,case when v_anual then 'anual' else 'trimestral' end);
  s := jsonb_set(s,'{periodo,modelo_evaluacion}',to_jsonb(m.modelo_evaluacion));
  if not v_anual then
    s := s || jsonb_build_object('textos',(
      select coalesce(jsonb_agg(jsonb_build_object('parcial',o.parcial,'observaciones',o.observaciones,
        'recomendaciones',o.recomendaciones) order by o.parcial),'[]')
      from private.recomendaciones_informe_parcial o where (o.trimestre_id,o.matricula_id)=(p_trimestre,p_matricula)
        and (o.observaciones<>'' or o.recomendaciones<>'')
    ));
  end if;

  if m.modelo_evaluacion='costa_2027' and not v_desarrollo then
    -- El certificado histórico usa las frecuencias anteriores. Costa consolida las dos capturas.
    s := jsonb_set(s,'{puntajes}',(
      select coalesce(jsonb_agg(
        case when j->>'id' in ('ASIG-00A','ASIG-00C') then j || jsonb_build_object(
          'n',(private.puntaje_socioemocional_informe(j->>'id',c.insumos,c.observaciones_parciales->'1'->p_matricula)
            +private.puntaje_socioemocional_informe(j->>'id',c.insumos,c.observaciones_parciales->'2'->p_matricula))/2.0,
          'registrada',c.observaciones_parciales->'1' ? p_matricula or c.observaciones_parciales->'2' ? p_matricula)
        when private.admite_parciales_costa(m.curso_id,j->>'id') and not (
          select count(distinct c.parciales_formativos->>(i->>'id'))=2
          from jsonb_array_elements(c.insumos) i
          where i->>'tipo'='aporte' and c.notas->p_matricula ? (i->>'id')
        ) and j->>'oficial_directa' is null then j || '{"n":null}'::jsonb
        else j end order by j->>'id',j->>'id_trimestre'),'[]')
      from jsonb_array_elements(s->'puntajes') j
      left join public.cuadernos_por_insumos c on
        (c.periodo_id,c.curso_id,c.paralelo_id,c.trimestre_id,c.asignatura_id)=
        (m.periodo_id,m.curso_id,m.paralelo_id,j->>'id_trimestre',case when j->>'id'='ASIG-00C' then 'ASIG-00A' else j->>'id' end)
    ));
  end if;

  if v_desarrollo then
    v_completo := exists (select 1 from jsonb_array_elements(s->'insumosDesarrollo') h
      cross join lateral jsonb_each(coalesce(h#>'{notas,alumno}','{}')) n where n.key not like '%:observacion')
      and not exists (
      select 1 from jsonb_object_keys(s->'materias') a(id)
      cross join jsonb_array_elements(s->'trimestres') q
      where (a.id='ASIG-CIA' or (m.curso_id='CUR-PREP' and a.id in ('ASIG-006','ASIG-007')))
        and not exists (
          select 1 from jsonb_array_elements(s->'insumosDesarrollo') h
          cross join lateral jsonb_each(coalesce(h#>'{notas,alumno}','{}')) n
          where h->>'asignatura_id'=a.id and h->>'trimestre_id'=q->>'id_trimestre' and n.key not like '%:observacion'
        )
    );
  else
    v_completo := s->'puntajes'<>'[]'::jsonb and not exists (
      select 1 from jsonb_array_elements(s->'puntajes') j
      where j->>'n' is null and j->>'oficial_directa' is null
        and (j->>'id' not in ('ASIG-CYT','ASIG-RC','ASIG-PSI','ASIG-QUIS','ASIG-MATS')
          or exists (select 1 from jsonb_array_elements(s->'asignaciones') a where a->>'asignatura_id'=j->>'id'))
    ) and (m.modelo_evaluacion<>'costa_2027' or exists (
      select 1 from jsonb_array_elements(s->'puntajes') j where j->>'id'='ASIG-00C'
    ));
  end if;

  if v_anual then
    v_completo := v_completo and m.estado_periodo='cerrado' and jsonb_array_length(s->'trimestres')=3
      and not exists (
        select 1 from jsonb_object_keys(s->'materias') a(id)
        join public.asignaturas_por_curso ac on ac.curso_id=m.curso_id and ac.asignatura_id=a.id
        where private.asignatura_con_proyecto(m.curso_id,a.id)
          and not exists (
            select 1 from private.cierres_anuales_materia ca
            where (ca.periodo_id,ca.curso_id,ca.paralelo_id,ca.asignatura_id)=(m.periodo_id,m.curso_id,m.paralelo_id,a.id)
              and ca.estado='cerrado' and s#>>array['cierres',a.id,'definitiva'] is not null
          )
      );
  else
    v_completo := v_completo and (m.estado_periodo='cerrado' or
      (m.estado_periodo='activo' and t.fecha_fin is not null and t.fecha_fin<v_hoy));
  end if;

  return s || jsonb_build_object('clase',case when v_anual then 'anual' else 'trimestral' end,'definitivo',v_completo);
end
$$;

create function private.gestionar_informe_aprendizaje(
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
    and parcial=p_parcial and (representante=p_representante or (p_accion='revocar' and p_representante is null))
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

create function private.leer_informe_aprendizaje(p_token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return (
    select jsonb_build_object('informe',i.instantanea,'vence_en',i.vence_en)
    from private.informes_aprendizaje_compartidos i
    join public.matriculas m on (m.id_matricula,m.periodo_id,m.curso_id,m.paralelo_id)=
      (i.matricula_id,i.periodo_id,i.curso_id,i.paralelo_id)
    where p_token ~ '^[0-9a-f]{64}$' and i.token_hash=sha256(convert_to(p_token,'UTF8'))
      and i.representante=auth.uid() and i.vence_en>statement_timestamp() and i.revocado_en is null
      and private.representante_autorizado(i.matricula_id)
  );
end
$$;

create function public.nomina_informes(p_periodo text,p_curso text,p_paralelo text)
returns jsonb language sql stable security invoker set search_path = ''
return private.nomina_informes(p_periodo,p_curso,p_paralelo);

create function public.gestionar_representante_documental(p_matricula text,p_accion text,p_correo text default null,p_usuario uuid default null)
returns jsonb language sql security invoker set search_path = ''
return private.gestionar_representante_documental(p_matricula,p_accion,p_correo,p_usuario);

create function public.gestionar_informe_aprendizaje(
  p_matricula text,p_periodo text,p_trimestre text,p_parcial smallint,p_accion text,
  p_representante uuid default null,p_revision text default null,p_tutor text default null,p_rector text default null)
returns jsonb language sql security invoker set search_path = ''
return private.gestionar_informe_aprendizaje(p_matricula,p_periodo,p_trimestre,p_parcial,p_accion,p_representante,p_revision,p_tutor,p_rector);

create function public.leer_informe_aprendizaje(p_token text)
returns jsonb language sql security invoker set search_path = ''
return private.leer_informe_aprendizaje(p_token);

revoke all on function private.representante_autorizado(text),private.instantanea_informe_aprendizaje(text,text,smallint,text,text)
  from public, anon, authenticated;
revoke all on function private.puede_gestionar_informe(text,text,text),
  private.nomina_informes(text,text,text),public.nomina_informes(text,text,text),
  private.gestionar_representante_documental(text,text,text,uuid),public.gestionar_representante_documental(text,text,text,uuid),
  private.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  public.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  private.leer_informe_aprendizaje(text),public.leer_informe_aprendizaje(text)
  from public, anon, authenticated;
grant execute on function private.puede_gestionar_informe(text,text,text),
  private.nomina_informes(text,text,text),public.nomina_informes(text,text,text),
  private.gestionar_representante_documental(text,text,text,uuid),public.gestionar_representante_documental(text,text,text,uuid),
  private.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  public.gestionar_informe_aprendizaje(text,text,text,smallint,text,uuid,text,text,text),
  private.leer_informe_aprendizaje(text),public.leer_informe_aprendizaje(text)
  to authenticated;

-- Mantener las dos rutas históricas y añadir autorización en el servidor.
create function private.leer_detalle_notas_autorizado(p_token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return (
    select jsonb_build_object('informe',d.informe,'creado_en',d.creado_en,'vence_en',d.vence_en)
    from private.detalles_notas_compartidos d
    join public.matriculas m on (m.id_matricula,m.curso_id,m.paralelo_id)=(d.matricula_id,d.curso_id,d.paralelo_id)
    join public.trimestres t on t.id_trimestre=d.trimestre_id and t.periodo_id=m.periodo_id
    where p_token ~ '^[0-9a-f]{64}$' and d.token_hash=sha256(convert_to(p_token,'UTF8'))
      and d.vence_en>statement_timestamp() and private.representante_autorizado(d.matricula_id)
  );
end
$$;

create or replace function public.leer_detalle_notas(p_token text)
returns jsonb language plpgsql security invoker set search_path = ''
as $$
begin
  return private.leer_detalle_notas_autorizado(p_token);
end
$$;

create or replace function private.consultar_certificado_compartido(p_token text)
returns jsonb language plpgsql security definer set search_path = ''
as $$
begin
  perform set_config('response.headers','[{"Cache-Control":"no-store"}]',true);
  return (
    select jsonb_build_object('instantanea',c.instantanea,'html',c.html,'vence_en',c.vence_en)
    from private.certificados_compartidos c join public.matriculas m on m.id_matricula=c.matricula_id
    where p_token ~ '^[0-9a-f]{64}$' and c.token_hash=sha256(convert_to(p_token,'UTF8'))
      and c.vence_en>statement_timestamp() and private.representante_autorizado(c.matricula_id)
      and (c.instantanea is null or (c.estudiante_contexto=m.estudiante_id
        and (c.instantanea#>>'{periodo,id_periodo}',c.instantanea#>>'{grupo,curso_id}',c.instantanea#>>'{grupo,paralelo_id}')
          =(m.periodo_id,m.curso_id,m.paralelo_id)))
  );
end
$$;

revoke all on function private.leer_detalle_notas_autorizado(text) from public, anon, authenticated;
revoke execute on function public.leer_detalle_notas(text),
  private.consultar_certificado_compartido(text),public.consultar_certificado_compartido(text),
  public.leer_certificado_compartido(text) from public, anon;
grant execute on function private.leer_detalle_notas_autorizado(text),public.leer_detalle_notas(text),
  private.consultar_certificado_compartido(text),public.consultar_certificado_compartido(text),
  public.leer_certificado_compartido(text) to authenticated;

create function private.caducar_informes_documentales()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name='matriculas' then
    update private.informes_aprendizaje_compartidos set revocado_en=statement_timestamp(),instantanea=null
    where matricula_id=old.id_matricula and revocado_en is null;
    if old.estudiante_id is distinct from new.estudiante_id then
      update private.representantes_documentales set revocado_en=statement_timestamp()
      where matricula_id=old.id_matricula and revocado_en is null;
    end if;
  else
    update private.informes_aprendizaje_compartidos i set revocado_en=statement_timestamp(),instantanea=null
    from public.matriculas m where m.id_matricula=i.matricula_id and m.estudiante_id=old.id_estudiante
      and i.revocado_en is null;
  end if;
  return new;
end
$$;
revoke all on function private.caducar_informes_documentales() from public, anon, authenticated;
create trigger matricula_caduca_informes_documentales
after update of periodo_id,curso_id,paralelo_id,estudiante_id,estado on public.matriculas
for each row when (
  (old.periodo_id,old.curso_id,old.paralelo_id,old.estudiante_id,old.estado)
    is distinct from (new.periodo_id,new.curso_id,new.paralelo_id,new.estudiante_id,new.estado)
) execute function private.caducar_informes_documentales();
create trigger estudiante_caduca_informes_documentales
after update of activo on public.estudiantes for each row when (old.activo and not new.activo)
execute function private.caducar_informes_documentales();

commit;
