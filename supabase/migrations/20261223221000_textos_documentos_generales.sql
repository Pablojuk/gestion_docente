begin;

create table private.textos_documento_general (
  matricula_id text not null references public.matriculas(id_matricula),
  corte text not null,
  tipo text not null check(tipo in ('certificado','trimestral')),
  observaciones text not null check(char_length(observaciones)<=1500),
  recomendaciones text not null check(char_length(recomendaciones)<=1500),
  automatico boolean not null,
  revision int not null check(revision>0),
  actualizado_por uuid not null,
  actualizado_en timestamptz not null default statement_timestamp(),
  primary key(matricula_id,corte,tipo)
);
alter table private.textos_documento_general enable row level security;
revoke all on private.textos_documento_general from public, anon, authenticated;

create function private.texto_documento_general(p_matricula text,p_corte text,p_tipo text)
returns jsonb language sql stable set search_path=''
as $$
  select jsonb_build_object('observaciones',observaciones,'recomendaciones',recomendaciones,
    'automatico',automatico,'revision',revision)
  from private.textos_documento_general where (matricula_id,corte,tipo)=(p_matricula,p_corte,p_tipo)
$$;

create function private.gestionar_texto_documento_general(
  p_matricula text,p_corte text,p_tipo text,p_accion text,p_revision int,p_observaciones text,p_recomendaciones text
)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare
  m record;
  v_texto jsonb;
begin
  if p_tipo is null or p_tipo not in ('certificado','trimestral') or p_accion is null
    or p_accion not in ('consultar','guardar','restablecer') then
    raise exception 'Tipo o acción de documento inválido.' using errcode='22023';
  end if;
  if p_accion<>'consultar' then
    perform 1 from public.matriculas where id_matricula=p_matricula for update;
  end if;
  select ma.*,p.estado estado_periodo into m from public.matriculas ma
  join public.periodos_lectivos p on p.id_periodo=ma.periodo_id
  join public.estudiantes e on e.id_estudiante=ma.estudiante_id and e.activo
  where ma.id_matricula=p_matricula and ma.estado='activa';
  if not found or not coalesce(private.puede_gestionar_informe(m.periodo_id,m.curso_id,m.paralelo_id),false) then
    raise exception 'El documento está fuera de tu ámbito.' using errcode='42501';
  end if;
  if p_corte is null or not (
    exists(select 1 from public.trimestres t where t.periodo_id=m.periodo_id and t.id_trimestre=p_corte)
    or p_tipo='certificado' and p_corte='anual' and m.curso_id in ('CUR-INI1','CUR-INI2','CUR-PREP')
  ) then raise exception 'El corte no corresponde al período lectivo.' using errcode='22023'; end if;

  v_texto := private.texto_documento_general(p_matricula,p_corte,p_tipo);
  if p_accion='consultar' then return v_texto; end if;
  if m.estado_periodo='cerrado' then raise exception 'El período está cerrado.' using errcode='55000'; end if;
  if p_revision is distinct from coalesce((v_texto->>'revision')::int,0) then
    raise exception 'Otra sesión modificó el texto. Actualiza antes de guardar.' using errcode='40001';
  end if;
  if p_accion='guardar' and (p_observaciones is null or p_recomendaciones is null
    or char_length(p_observaciones)>1500 or char_length(p_recomendaciones)>1500) then
    raise exception 'Revisa la extensión de los textos.' using errcode='22023';
  end if;

  insert into private.textos_documento_general as t
    (matricula_id,corte,tipo,observaciones,recomendaciones,automatico,revision,actualizado_por)
  values(p_matricula,p_corte,p_tipo,
    case when p_accion='restablecer' then '' else btrim(p_observaciones) end,
    case when p_accion='restablecer' then '' else btrim(p_recomendaciones) end,
    p_accion='restablecer',1,auth.uid())
  on conflict(matricula_id,corte,tipo) do update set observaciones=excluded.observaciones,
    recomendaciones=excluded.recomendaciones,automatico=excluded.automatico,revision=t.revision+1,
    actualizado_por=excluded.actualizado_por,actualizado_en=statement_timestamp();
  return private.texto_documento_general(p_matricula,p_corte,p_tipo);
end
$$;

create function public.gestionar_texto_documento_general(
  p_matricula text,p_corte text,p_tipo text,p_accion text,p_revision int default null,
  p_observaciones text default null,p_recomendaciones text default null
)
returns jsonb language sql security invoker set search_path=''
return private.gestionar_texto_documento_general(p_matricula,p_corte,p_tipo,p_accion,p_revision,p_observaciones,p_recomendaciones);

revoke all on function private.texto_documento_general(text,text,text),
  private.gestionar_texto_documento_general(text,text,text,text,int,text,text),
  public.gestionar_texto_documento_general(text,text,text,text,int,text,text) from public, anon, authenticated;
grant execute on function private.gestionar_texto_documento_general(text,text,text,text,int,text,text),
  public.gestionar_texto_documento_general(text,text,text,text,int,text,text) to authenticated;

create or replace function private.instantanea_certificado(p_matricula text,p_corte text,p_tutor text,p_rector text)
returns jsonb language sql stable set search_path=''
return private.instantanea_academica(p_matricula,p_corte,p_tutor,p_rector,null)
  || jsonb_build_object('texto_general',private.texto_documento_general(p_matricula,p_corte,'certificado'));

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
    if s->>'clase'='trimestral' then
      s := s || jsonb_build_object('texto_general',private.texto_documento_general(p_matricula,p_trimestre,'trimestral'));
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



alter table private.recomendaciones_informe_parcial add column automatico boolean not null default false;

create function private.personalizar_texto_parcial()
returns trigger language plpgsql set search_path=''
as $$
begin
  new.automatico := false;
  return new;
end
$$;
revoke all on function private.personalizar_texto_parcial() from public, anon, authenticated;
create trigger texto_parcial_personalizado before update of observaciones,recomendaciones on private.recomendaciones_informe_parcial
for each row execute function private.personalizar_texto_parcial();

create function private.restablecer_recomendaciones_parcial_costa(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_matricula text,p_parcial smallint,p_revision int
)
returns void language plpgsql security definer set search_path=''
as $$
begin
  perform private.guardar_recomendaciones_parcial_costa(
    p_periodo,p_trimestre,p_curso,p_paralelo,p_matricula,p_parcial,p_revision,'','');
  update private.recomendaciones_informe_parcial set automatico=true
  where (trimestre_id,matricula_id,parcial)=(p_trimestre,p_matricula,p_parcial);
end
$$;

create function public.restablecer_recomendaciones_parcial_costa(
  p_periodo text,p_trimestre text,p_curso text,p_paralelo text,p_matricula text,p_parcial smallint,p_revision int
)
returns void language sql security invoker set search_path=''
as $$ select private.restablecer_recomendaciones_parcial_costa(
  p_periodo,p_trimestre,p_curso,p_paralelo,p_matricula,p_parcial,p_revision) $$;

revoke all on function private.restablecer_recomendaciones_parcial_costa(text,text,text,text,text,smallint,int),
  public.restablecer_recomendaciones_parcial_costa(text,text,text,text,text,smallint,int) from public, anon, authenticated;
grant execute on function private.restablecer_recomendaciones_parcial_costa(text,text,text,text,text,smallint,int),
  public.restablecer_recomendaciones_parcial_costa(text,text,text,text,text,smallint,int) to authenticated;
create or replace function private.consultar_informe_parcial_costa(
  p_periodo text, p_trimestre text, p_curso text, p_paralelo text, p_matricula text, p_parcial smallint
) returns jsonb language plpgsql stable security definer set search_path = ''
as $$
declare
  v_materias jsonb;
  v_civica jsonb;
  v_texto jsonb;
begin
  perform private.validar_informe_parcial_costa(p_periodo, p_trimestre, p_curso, p_paralelo, p_matricula, p_parcial);

  with hojas as (
    select c.asignatura_id, c.parciales_formativos, c.insumos,
      c.notas->p_matricula as notas, c.mejoras->p_matricula as mejoras
    from public.cuadernos_por_insumos c
    where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id) = (p_periodo, p_trimestre, p_curso, p_paralelo)
      and private.admite_parciales_costa(p_curso, c.asignatura_id)
  ), materias as (
    select asignatura_id from hojas
    union
    select d.asignatura_id
    from public.asignaciones_docente d join public.docentes t on t.id_docente = d.docente_id and t.activo
    where (d.periodo_id, d.curso_id, d.paralelo_id) = (p_periodo, p_curso, p_paralelo)
      and d.activo and private.admite_parciales_costa(p_curso, d.asignatura_id)
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', a.id_asignatura, 'nombre', a.nombre, 'insumos', coalesce(marcas.insumos, '[]'),
    'notas', coalesce(marcas.notas, '{}'), 'mejoras', coalesce(marcas.mejoras, '{}')
  ) order by a.nombre, a.id_asignatura), '[]') into v_materias
  from materias m
  join public.asignaturas a on a.id_asignatura = m.asignatura_id and a.activo
  left join hojas h on h.asignatura_id = a.id_asignatura
  left join lateral (
    select jsonb_agg(i.insumo || jsonb_build_object('parcial', p_parcial) order by i.pos) as insumos,
      jsonb_object_agg(i.insumo->>'id', h.notas->(i.insumo->>'id'))
        filter (where h.notas ? (i.insumo->>'id')) as notas,
      jsonb_object_agg(i.insumo->>'id', h.mejoras->(i.insumo->>'id'))
        filter (where h.mejoras ? (i.insumo->>'id')) as mejoras
    from jsonb_array_elements(h.insumos) with ordinality i(insumo, pos)
    where i.insumo->>'tipo' = 'aporte' and h.parciales_formativos->>(i.insumo->>'id') = p_parcial::text
  ) marcas on true;

  select jsonb_build_object('insumos', c.insumos,
    'notas', coalesce(c.observaciones_parciales->p_parcial::text->p_matricula, '{}'))
  into v_civica
  from public.cuadernos_por_insumos c
  where (c.periodo_id, c.trimestre_id, c.curso_id, c.paralelo_id, c.asignatura_id)
    = (p_periodo, p_trimestre, p_curso, p_paralelo, 'ASIG-00A');

  select jsonb_build_object('observaciones', o.observaciones, 'recomendaciones', o.recomendaciones, 'revision', o.revision, 'automatico', o.automatico)
  into v_texto from private.recomendaciones_informe_parcial o
  where (o.trimestre_id, o.matricula_id, o.parcial) = (p_trimestre, p_matricula, p_parcial);

  return jsonb_build_object('materias', v_materias, 'civica', v_civica, 'texto',
    coalesce(v_texto, '{"observaciones":"","recomendaciones":"","revision":0}'::jsonb));
end;
$$;


create function private.registrar_retiro_sesion()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  motivo text;
begin
  if auth.uid() is null or not private.is_academic_admin() then return old; end if;
  if exists(select 1 from public.marcas_asistencia where sesion_id=old.id) then
    motivo := private.motivo_rectificacion();
    insert into private.historial_rectificaciones_academicas(actor_id,rol,ambito,contexto,anterior,nuevo,motivo)
    select auth.uid(),'Rectorado','asistencia',jsonb_build_object('matricula',m.matricula_id,'sesion',old.id,
      'periodo',old.periodo_id,'curso',old.curso_id,'paralelo',old.paralelo_id,'asignatura',old.asignatura_id,
      'trimestre',old.trimestre_id,'fecha',old.fecha),jsonb_build_object('estado',m.estado,'observacion',m.observacion),null,motivo
    from public.marcas_asistencia m where m.sesion_id=old.id;
  end if;
  return old;
end
$$;
revoke all on function private.registrar_retiro_sesion() from public, anon, authenticated;
create trigger auditoria_retiro_sesion before delete on public.sesiones_asistencia
for each row execute function private.registrar_retiro_sesion();

commit;
