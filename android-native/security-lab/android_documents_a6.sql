-- Aplicar al Supabase desechable después de las capas Android A2, A4 y A5.
begin;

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
  public.gestionar_reporte_asignatura(text,text,text,smallint,text,uuid,text,text,text),
  private.gestionar_certificado_publico(text,text,text,text,text),public.gestionar_certificado_publico(text,text,text,text,text),
  private.gestionar_enlace_informe_qa(text,text,text,smallint,text,text,text,text),
  public.gestionar_enlace_informe_qa(text,text,text,smallint,text,text,text,text),
  private.gestionar_enlace_reporte(text,text,text,smallint,text,text),public.gestionar_enlace_reporte(text,text,text,smallint,text,text)
to android_docente;
commit;
