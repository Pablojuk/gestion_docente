create table private.calificaciones_android_operaciones (
  usuario uuid not null,
  operacion uuid not null,
  huella text not null check (huella ~ '^[0-9a-f]{64}$'),
  resultado jsonb not null,
  primary key (usuario,operacion)
);
alter table private.calificaciones_android_operaciones enable row level security;
revoke all on private.calificaciones_android_operaciones from public,anon,authenticated;

create function private.ambito_calificaciones_android(p_asignacion text)
returns public.asignaciones_docente language plpgsql stable security definer set search_path=''
as $$
declare ambito public.asignaciones_docente;
begin
  if auth.uid() is null or not coalesce(private.has_role('docente'),false) then
    raise exception 'Acceso denegado' using errcode='42501';
  end if;
  select a.* into ambito from public.asignaciones_docente a
    join public.docentes d on d.id_docente=a.docente_id
    where a.id_asignacion=p_asignacion and a.activo and d.activo and d.user_id=auth.uid();
  if not found then raise exception 'Acceso denegado' using errcode='42501'; end if;
  return ambito;
end
$$;

create function public.contexto_calificaciones_android_v1(p_asignacion text,p_trimestre text default null)
returns jsonb language plpgsql stable security definer set search_path=''
as $$
declare
  a public.asignaciones_docente := private.ambito_calificaciones_android(p_asignacion);
  materia text := case when a.asignatura_id='ASIG-00C' then 'ASIG-00A' else a.asignatura_id end;
  periodo public.periodos_lectivos;
  meta jsonb;
  nomina jsonb;
  ids text[];
  matriz public.cuadernos_por_insumos;
  directo uuid;
  resultado jsonb;
begin
  select * into strict periodo from public.periodos_lectivos p where p.id_periodo=a.periodo_id;
  select jsonb_build_object('assignment',a.id_asignacion,'period',a.periodo_id,
    'course',a.curso_id,'parallel',a.paralelo_id,'subject',a.asignatura_id,
    'courseName',c.nombre,'parallelName',l.nombre,'subjectName',s.nombre,
    'periodName',concat(periodo.anio_inicio,'–',periodo.anio_fin),'periodState',periodo.estado,
    'projectWeight',periodo.porcentaje_proyecto,
    'terms',coalesce((select jsonb_agg(jsonb_build_object('id',t.id_trimestre,'name',t.nombre) order by t.numero)
      from public.trimestres t where t.periodo_id=a.periodo_id),'[]'::jsonb))
    into strict meta from public.cursos c,public.paralelos l,public.asignaturas s
    where (c.id_curso,l.id_paralelo,s.id_asignatura)=(a.curso_id,a.paralelo_id,a.asignatura_id);
  if p_trimestre is null then return meta; end if;
  if not exists(select 1 from public.trimestres t where (t.id_trimestre,t.periodo_id)=(p_trimestre,a.periodo_id)) then
    raise exception 'Trimestre inválido' using errcode='22023';
  end if;

  select coalesce(jsonb_agg(jsonb_build_object('id',m.id_matricula,'name',concat_ws(', ',e.apellidos,e.nombres))
     order by e.apellidos,e.nombres,e.id_estudiante),'[]'::jsonb),coalesce(array_agg(m.id_matricula),array[]::text[])
    into nomina,ids from public.matriculas m join public.estudiantes e on e.id_estudiante=m.estudiante_id and e.activo
    where (m.periodo_id,m.curso_id,m.paralelo_id)=(a.periodo_id,a.curso_id,a.paralelo_id) and m.estado='activa';
  if cardinality(ids)>500 then raise exception 'El cuaderno supera el límite del piloto' using errcode='22023'; end if;

  select g.* into matriz from public.cuadernos_por_insumos g
    where (g.periodo_id,g.trimestre_id,g.curso_id,g.paralelo_id,g.asignatura_id)
      =(a.periodo_id,p_trimestre,a.curso_id,a.paralelo_id,materia)
      and private.puede_consultar_cuaderno_cualitativo(a.periodo_id,a.curso_id,a.paralelo_id,materia);
  select g.id_cuaderno into directo from public.cuadernos_cualitativos g
    where (g.periodo_id,g.curso_id,g.paralelo_id,g.asignatura_id)=(a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id);
  resultado := meta || jsonb_build_object('term',p_trimestre,'students',nomina,'gradeSubject',materia,
    'editable',periodo.estado in ('activo','planificado'),
    'matrixAuthorized',coalesce(private.puede_consultar_cuaderno_cualitativo(a.periodo_id,a.curso_id,a.paralelo_id,materia),false),
    'matrix',jsonb_build_object('revision',coalesce(matriz.revision,0),'insumos',coalesce(matriz.insumos,'[]'::jsonb),
      'notas',coalesce((select jsonb_object_agg(n.key,n.value) from jsonb_each(matriz.notas) n where n.key=any(ids)),'{}'::jsonb),
      'mejoras',coalesce((select jsonb_object_agg(n.key,n.value) from jsonb_each(matriz.mejoras) n where n.key=any(ids)),'{}'::jsonb),
      'proyecto_individual',coalesce((select jsonb_object_agg(n.key,n.value) from jsonb_each(matriz.proyecto_individual) n where n.key=any(ids)),'{}'::jsonb)),
    'direct',directo,'ratings',coalesce((select jsonb_object_agg(r.matricula_id,
      jsonb_build_object('value',r.valoracion,'revision',r.revision)) from public.calificaciones_cualitativas r
      where r.cuaderno_id=directo and r.trimestre_id=p_trimestre and r.matricula_id=any(ids)),'{}'::jsonb),
    'project',case when private.asignatura_con_proyecto(a.curso_id,materia)
      then private.resumen_proyecto_interdisciplinar(a.periodo_id,p_trimestre,a.curso_id,a.paralelo_id) else null end);
  if octet_length(resultado::text)>245760 then
    raise exception 'El cuaderno supera el límite del piloto' using errcode='22023';
  end if;
  return resultado;
end
$$;

create function private.parche_calificaciones_android(p_actual jsonb,p_cambios jsonb,p_por_insumo boolean)
returns jsonb language plpgsql immutable set search_path=''
as $$
declare
  fila record;
  celda record;
  nuevas jsonb;
  resultado jsonb := coalesce(p_actual,'{}'::jsonb);
begin
  if jsonb_typeof(p_cambios) is distinct from 'object' then
    raise exception 'Cambios inválidos' using errcode='22023';
  end if;
  for fila in select * from jsonb_each(p_cambios)
  loop
    if not p_por_insumo then
      if fila.value='null'::jsonb then resultado := resultado-fila.key;
      else resultado := jsonb_set(resultado,array[fila.key],fila.value); end if;
      continue;
    end if;
    nuevas := coalesce(resultado->fila.key,'{}'::jsonb);
    for celda in select * from jsonb_each(fila.value)
    loop
      if celda.value='null'::jsonb then nuevas := nuevas-celda.key;
      else nuevas := jsonb_set(nuevas,array[celda.key],celda.value); end if;
    end loop;
    if nuevas='{}'::jsonb then resultado := resultado-fila.key;
    else resultado := jsonb_set(resultado,array[fila.key],nuevas); end if;
  end loop;
  return resultado;
end
$$;

create function public.sincronizar_calificaciones_android_v1(
  p_operacion uuid,p_captura text,p_huella text,p_conciliar boolean default false
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  actor uuid := auth.uid();
  e jsonb;
  a public.asignaciones_docente;
  libro public.cuadernos_por_insumos;
  materia text;
  trimestre text;
  esperado integer;
  sesion text;
  modo text;
  cambios jsonb;
  columnas jsonb;
  notas jsonb;
  mejoras jsonb;
  proyecto jsonb;
  directas jsonb;
  directo uuid;
  revision integer;
  actual jsonb;
  previo private.calificaciones_android_operaciones;
  resultado jsonb;
begin
  if p_operacion is null or p_captura is null or p_conciliar is null
      or octet_length(p_captura)>245760
      or p_huella is distinct from encode(sha256(convert_to(p_captura,'UTF8')),'hex') then
    return jsonb_build_object('status','rejected','reason','invalid_capture');
  end if;
  begin
    e := p_captura::jsonb;
    esperado := (e->>'revision')::integer;
  exception when data_exception then
    return jsonb_build_object('status','rejected','reason','invalid_capture');
  end;
  a := private.ambito_calificaciones_android(e->>'asignacion_id');
  materia := case when a.asignatura_id='ASIG-00C' then 'ASIG-00A' else a.asignatura_id end;
  trimestre := e->>'term';
  modo := e->>'mode';
  sesion := e->>'session';
  cambios := e->'marks';
  if e->>'version' is distinct from '1' or e->>'kind' is distinct from 'grades'
      or e->>'account' is distinct from actor::text or trimestre is null
      or not exists(select 1 from public.institucion i where i.id_institucion=e->>'institution')
      or esperado is null or esperado<0 or modo is null or modo not in ('direct','matrix','development')
      or sesion is null or jsonb_typeof(cambios) is distinct from 'object' or cambios='{}'::jsonb then
    return jsonb_build_object('status','rejected','reason','invalid_context');
  end if;
  perform pg_advisory_xact_lock(hashtextextended('calificaciones.android/'||actor||'/'||p_operacion,0));
  a := private.ambito_calificaciones_android(e->>'asignacion_id');
  -- Keep the assignment and the academic period stable until the official write has committed.
  perform 1 from public.asignaciones_docente x join public.docentes d on d.id_docente=x.docente_id
    where x.id_asignacion=a.id_asignacion and x.activo and d.activo and d.user_id=actor
    for share of x,d;
  if not found then raise exception 'Acceso denegado' using errcode='42501'; end if;
  select * into previo from private.calificaciones_android_operaciones r
    where (r.usuario,r.operacion)=(actor,p_operacion);
  if found then
    if previo.huella<>p_huella then return jsonb_build_object('status','rejected','reason','uuid_reused'); end if;
    return previo.resultado;
  end if;

  if p_conciliar then
    resultado := jsonb_build_object('status','review','reason','not_applied');
  else
    begin
      perform 1 from public.trimestres t join public.periodos_lectivos p on p.id_periodo=t.periodo_id
        where (t.id_trimestre,p.id_periodo)=(trimestre,a.periodo_id) and p.estado in ('activo','planificado')
        for share of p,t;
      if not found then raise exception 'Período cerrado' using errcode='55000'; end if;
      if modo='direct' then
        if esperado<>0 or jsonb_typeof(cambios->'direct') is distinct from 'object'
            or cambios-'direct'<>'{}'::jsonb then
          raise exception 'Precondición inválida' using errcode='22023';
        end if;
        select g.id_cuaderno into strict directo from public.cuadernos_cualitativos g
          where (g.periodo_id,g.curso_id,g.paralelo_id,g.asignatura_id)=(a.periodo_id,a.curso_id,a.paralelo_id,a.asignatura_id);
        select jsonb_agg(jsonb_build_object('matricula_id',r.key,'valoracion',r.value->'value',
           'revision',r.value->'revision') order by r.key) into directas from jsonb_each(cambios->'direct') r;
        perform * from private.guardar_borrador_cualitativo(directo,trimestre,directas);
        revision := 1;
      else
        perform 1 from public.cuadernos_por_insumos g
          where (g.periodo_id,g.trimestre_id,g.curso_id,g.paralelo_id,g.asignatura_id)
            =(a.periodo_id,trimestre,a.curso_id,a.paralelo_id,materia) for update;
        select g.* into libro from public.cuadernos_por_insumos g
          where (g.periodo_id,g.trimestre_id,g.curso_id,g.paralelo_id,g.asignatura_id)
            =(a.periodo_id,trimestre,a.curso_id,a.paralelo_id,materia);
        if esperado<>coalesce(libro.revision,0) then
          raise exception 'Cuaderno actualizado' using errcode='40001';
        end if;
        if exists(select 1 from jsonb_object_keys(cambios) k where k not in ('notes','improvements','projects')) then
          raise exception 'Categoria inválida' using errcode='22023';
        end if;
        -- Every submitted student is checked, including deletions and no-op patches.
        for actual in select coalesce(cambios->field,'{}'::jsonb)
          from unnest(array['notes','improvements','projects']) field
        loop
          if exists(select 1 from jsonb_object_keys(actual) k where not exists (
            select 1 from public.matriculas m join public.estudiantes s on s.id_estudiante=m.estudiante_id and s.activo
            where (m.id_matricula,m.periodo_id,m.curso_id,m.paralelo_id)=(k,a.periodo_id,a.curso_id,a.paralelo_id)
              and m.estado='activa' for share of m,s)) then
            raise exception 'Matrícula inválida' using errcode='22023';
          end if;
        end loop;
        columnas := case when esperado=0 then coalesce(e->'columns','[]'::jsonb) else libro.insumos end;
        notas := private.parche_calificaciones_android(libro.notas,coalesce(cambios->'notes','{}'::jsonb),true);
        mejoras := private.parche_calificaciones_android(libro.mejoras,coalesce(cambios->'improvements','{}'::jsonb),true);
        proyecto := private.parche_calificaciones_android(libro.proyecto_individual,coalesce(cambios->'projects','{}'::jsonb),false);
        if modo='development' then
          if cambios ?| array['improvements','projects'] then raise exception 'Campo inválido' using errcode='22023'; end if;
          revision := private.guardar_cuaderno_desarrollo(a.periodo_id,trimestre,a.curso_id,a.paralelo_id,materia,
            esperado,columnas,notas);
        elsif private.referencias_cuaderno_desarrollo(a.curso_id,materia) is not null then
          raise exception 'Perfil inválido' using errcode='22023';
        elsif private.asignatura_con_proyecto(a.curso_id,materia) then
          revision := private.guardar_cuaderno_con_proyecto(a.periodo_id,trimestre,a.curso_id,a.paralelo_id,materia,
            esperado,columnas,notas,mejoras,proyecto);
        elsif cambios ? 'projects' then
          raise exception 'Proyecto no autorizado' using errcode='22023';
        elsif a.curso_id ~ '^CUR-00[1-9]$' and materia not in ('ASIG-00A','ASIG-00B','ASIG-000') then
          revision := private.guardar_cuaderno_y_mejoras(a.periodo_id,trimestre,a.curso_id,a.paralelo_id,materia,
            esperado,columnas,notas,mejoras);
        else
          if cambios ? 'improvements' then raise exception 'Mejora no autorizada' using errcode='22023'; end if;
          revision := private.guardar_cuaderno_por_insumos(a.periodo_id,trimestre,a.curso_id,a.paralelo_id,materia,
            esperado,columnas,notas);
        end if;
      end if;
      resultado := jsonb_build_object('status','confirmed','session',sesion,'revision',revision,'appliedAt',statement_timestamp());
    exception
      when serialization_failure or unique_violation then
        resultado := jsonb_build_object('status','conflict','reason','revision_changed');
      when object_not_in_prerequisite_state then
        resultado := jsonb_build_object('status','rejected','reason','period_closed');
      when no_data_found or invalid_parameter_value or raise_exception or check_violation or data_exception then
        resultado := jsonb_build_object('status','rejected','reason','grade_rules');
    end;
  end if;
  resultado := resultado || jsonb_build_object('operation',p_operacion,'fingerprint',p_huella,'sealed',true);
  insert into private.calificaciones_android_operaciones values(actor,p_operacion,p_huella,resultado);
  return resultado;
end
$$;

revoke all on function private.ambito_calificaciones_android(text),
  private.parche_calificaciones_android(jsonb,jsonb,boolean),
  public.contexto_calificaciones_android_v1(text,text),
  public.sincronizar_calificaciones_android_v1(uuid,text,text,boolean) from public,anon,authenticated;
grant execute on function public.contexto_calificaciones_android_v1(text,text),
  public.sincronizar_calificaciones_android_v1(uuid,text,text,boolean) to authenticated;
