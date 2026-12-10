"""Adaptador del APK sintético a los contratos académicos vigentes."""
from datetime import date, datetime, timedelta
import json
import re
from uuid import UUID
from zoneinfo import ZoneInfo

from pilot_permits import Rejected


def iso(value):
    if not isinstance(value, str) or not re.fullmatch(r"\d{4}-\d{2}-\d{2}", value):
        raise Rejected(400)
    return date.fromisoformat(value).isoformat()


def uuid(value):
    if not isinstance(value, str):
        raise Rejected(400)
    return str(UUID(value))


def dispatch(api, catalog, route, profile, payload):
    def rpc(method, body):
        return api("/rest/v1/rpc/" + method, data=body)

    scope = profile["assignments"]
    periods = sorted({item["period"] for item in scope})
    day = iso(payload["fecha"])
    if route == "/academic/agenda":
        if set(payload) != {"fecha"}:
            raise Rejected(400)
        result = []
        # La agenda del APK es diaria. El límite conservador se valida por período.
        for period in periods:
            rows = rpc("consultar_horario", {"p_periodo": period, "p_desde": day, "p_hasta": day})
            if len(rows) >= 500:
                raise Rejected(502)
            result.extend({**row, "periodo": period} for row in rows)
        return {"clases": sorted(result, key=lambda row: (row["inicio"], row["bloque_id"]))}

    period, block = payload["periodo"], uuid(payload["bloque"])
    if period not in periods:
        raise Rejected(403)
    rows = rpc("consultar_horario", {"p_periodo": period, "p_desde": day, "p_hasta": day})
    clase = next((row for row in rows if row["bloque_id"] == block), None)
    if clase is None or not clase["habilitada"]:
        raise Rejected(403)
    matches = [
        item for item in scope if (item["period"], item["course"], item["parallel"], item["subject"])
        == (period, clase["curso_id"], clase["paralelo_id"], clase["asignatura_id"])
    ]
    if len(matches) != 1:
        raise Rejected(403)
    assignment = matches[0]["id"]
    if route == "/academic/submit":
        if set(payload) != {"periodo", "bloque", "fecha", "asignacion", "id", "accion", "revision", "marcas"}:
            raise Rejected(400)
        if payload["asignacion"] != assignment or payload["accion"] not in {"crear", "marcar"}:
            raise Rejected(403)
        if type(payload["revision"]) is not int or not isinstance(payload["marcas"], dict) or not payload["marcas"]:
            raise Rejected(400)
        session = uuid(payload["id"])
        revision = rpc("guardar_asistencia_horario", {
            "p_bloque": block, "p_fecha": day, "p_id": session, "p_accion": payload["accion"],
            "p_revision": payload["revision"], "p_marcas": payload["marcas"],
        })
        return {"sesion": session, "revision": revision}

    if route != "/academic/clase" or set(payload) != {"periodo", "bloque", "fecha"}:
        raise Rejected(400)
    roster = rpc("listar_nomina_asistencia", {
        "p_periodo": period, "p_curso": clase["curso_id"], "p_paralelo": clase["paralelo_id"],
        "p_asignatura": clase["asignatura_id"],
    })
    if len(roster) >= 500:
        raise Rejected(502)
    official = None
    if clase["sesion_id"]:
        sessions = catalog("sesiones_asistencia", id="eq." + clase["sesion_id"],
            select="id,fecha,hora,tema,revision,marcas_asistencia(matricula_id,estado,observacion)", limit=2)
        if len(sessions) != 1:
            raise Rejected(403)
        official = sessions[0]
    return {"clase": {**clase, "periodo": period}, "asignacion": assignment, "alumnos": roster, "oficial": official}


def seed(sql, creator):
    if not re.fullmatch(r"[0-9a-f-]{36}", creator):
        raise ValueError("Fixture inválido")
    today = datetime.now(ZoneInfo("America/Guayaquil")).date()
    monday = today + timedelta(days=7 - today.weekday())
    plans = {"dias": [1, 2, 3, 4, 5],
             "base": {"inicio": 420, "cantidad": 7, "minutos": 45, "duraciones": {},
                      "pausas": [{"tipo": "recreo", "despues": 2, "minutos": 30, "nombre": "Recreo QA"}]},
             "especiales": {}}
    for weekday, duration in (("2", 40), ("3", 50)):
        plans["especiales"][weekday] = {**plans["base"], "minutos": duration}
    config = json.dumps(plans)
    sql(f"""
      update public.periodos_lectivos set fecha_inicio='{monday}'::date-15,fecha_fin='{monday}'::date+60
        where id_periodo='mobile-period';
      insert into public.trimestres(id_trimestre,numero,nombre,periodo_id,fecha_inicio,fecha_fin)
        values ('mobile-term',1,'Corte sintético','mobile-period','{monday}'::date-15,'{monday}'::date+60);
      insert into public.estudiantes(id_estudiante,codigo,apellidos,nombres) values
        ('mobile-pupil','M24-AL-1','Prueba','Estudiante'),
        ('mobile-pupil-future','M24-AL-2','Prueba','Futura');
      insert into public.matriculas(id_matricula,estudiante_id,curso_id,paralelo_id,periodo_id) values
        ('mobile-enrollment','mobile-pupil','mobile-course','mobile-a','mobile-period'),
        ('mobile-future','mobile-pupil-future','mobile-course','mobile-a','mobile-period');
      insert into private.vigencias_asistencia_matricula(matricula_id,curso_id,paralelo_id,desde,registrado_por) values
        ('mobile-enrollment','mobile-course','mobile-a','{monday}'::date-10,'{creator}'),
        ('mobile-future','mobile-course','mobile-a','{monday}'::date+7,'{creator}');
      insert into public.jornadas_horario(id,periodo_id,nombre,desde,hasta,configuracion,estado,creado_por)
        values ('55b6ae28-9414-4c43-90c8-38abcb517381','mobile-period','Jornada sintética M2.4',
          '{monday}'::date,'{monday}'::date+14,'{config}','publicada','{creator}');
      insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
        select '55b6ae28-9414-4c43-90c8-38abcb517381',
          case when period=3 then 'mobile-assignment-two' else 'mobile-assignment-academic' end,
          day,period,'{monday}'::date,'{monday}'::date+14,'{creator}'
        from generate_series(1,4) day cross join generate_series(1,3) period;
      insert into public.excepciones_horario(jornada_id,fecha,motivo)
        values ('55b6ae28-9414-4c43-90c8-38abcb517381','{monday}'::date+3,'Suspensión QA');
      update public.jornadas_horario set hasta='{monday}'::date+7
        where id='55b6ae28-9414-4c43-90c8-38abcb517381';
      insert into public.jornadas_horario(id,serie,periodo_id,nombre,desde,hasta,configuracion,estado,creado_por)
        select '55b6ae28-9414-4c43-90c8-38abcb517382',serie,periodo_id,'Jornada sintética versión 2',
          '{monday}'::date+7,'{monday}'::date+14,jsonb_set(configuracion,'{{base,minutos}}','50'::jsonb),estado,creado_por
        from public.jornadas_horario where id='55b6ae28-9414-4c43-90c8-38abcb517381';
      insert into public.horarios_docentes(jornada_id,asignacion_id,dia,ordinal,desde,hasta,creado_por)
        select '55b6ae28-9414-4c43-90c8-38abcb517382',asignacion_id,dia,ordinal,'{monday}'::date+7,hasta,creado_por
        from public.horarios_docentes where jornada_id='55b6ae28-9414-4c43-90c8-38abcb517381';

    """)
    return monday.isoformat()
