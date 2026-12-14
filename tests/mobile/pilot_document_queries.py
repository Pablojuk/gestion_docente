"""Read-only PostgREST contracts for the isolated Android documents gateway."""
import re
from urllib.parse import parse_qsl, urlencode

from pilot_permits import Rejected

GROUP = {"periodo_id", "curso_id", "paralelo_id"}
MATRIX = GROUP | {"asignatura_id", "trimestre_id"}
TABLES = {
    "periodos_lectivos": (
        {"id_periodo,anio_inicio,anio_fin,estado,porcentaje_proyecto,fecha_inicio,fecha_fin"},
        {"anio_inicio"}, set()),
    "institucion": ({"rector,jornada"}, {"singleton"}, {"singleton"}),
    "asignaciones_docente": ({
        "docente_id,curso_id,paralelo_id,asignatura_id,curso:cursos!inner(nombre),"
        "paralelo:paralelos!inner(nombre),asignatura:asignaturas!inner(nombre),docente:docentes!inner(nombres,apellidos,titulo,activo)"
    }, {"periodo_id", "activo", "docente.activo", "docente_id"}, {"periodo_id", "activo"}),
    "trimestres": ({"id_trimestre,numero,nombre,fecha_inicio,fecha_fin"}, {"periodo_id", "numero"}, {"periodo_id"}),
    "estudiantes": ({"apellidos,nombres,matriculas!inner(id_matricula)"},
                    {"activo", "matriculas.estado", "matriculas.periodo_id", "matriculas.curso_id", "matriculas.paralelo_id",
                     "apellidos", "nombres", "id_estudiante"}, {"matriculas.periodo_id", "matriculas.curso_id", "matriculas.paralelo_id"}),
    "cuadernos_por_insumos": ({
        "trimestre_id,asignatura_id,insumos,notas", "trimestre_id,insumos,notas,mejoras",
        "asignatura_id,trimestre_id,insumos,notas,mejoras"
    }, MATRIX, MATRIX),
    "tutores_curso": ({"docente:docentes(nombres,apellidos,titulo)"}, GROUP, GROUP),
    "cuadernos_cualitativos": ({"id_cuaderno", "id_cuaderno,asignatura_id"}, GROUP | {"asignatura_id"}, GROUP | {"asignatura_id"}),
    "calificaciones_cualitativas": ({"trimestre_id,matricula_id,valoracion", "cuaderno_id,trimestre_id,matricula_id,valoracion"},
                                     {"cuaderno_id", "trimestre_id", "matricula_id"}, {"cuaderno_id", "trimestre_id"}),
    "sesiones_asistencia": ({"trimestre_id,fecha,marcas_asistencia(matricula_id,estado)"}, MATRIX | {"fecha", "id"}, MATRIX),
    "asignaturas_por_curso": ({"asignatura_id"}, {"curso_id", "asignatura_id"}, {"curso_id", "asignatura_id"}),
}

SCOPE = {"p_periodo", "p_curso", "p_paralelo", "p_asignatura"}
RPCS = {
    "gestionar_cierre_anual": (SCOPE | {"p_accion"}, "consultar"),
    "consultar_proyecto_interdisciplinar": (SCOPE | {"p_trimestre"}, None),
    "listar_nomina_asistencia": (SCOPE, None),
    "gestionar_detalle_notas": ({"p_matricula", "p_trimestre", "p_asignatura", "p_accion"}, "vista"),
}
ID = r"[A-Za-z0-9_-]{1,128}"
VALUE_FILTER = re.compile(rf"(?:eq\.{ID}|in\.\({ID}(?:,{ID}){{0,499}}\))")


def parameters(raw, allowed, limit):
    try:
        pairs = parse_qsl(raw, strict_parsing=True, encoding="utf-8", errors="strict", max_num_fields=22)
    except ValueError:
        raise Rejected(400) from None
    result = dict(pairs)
    if len(result) != len(pairs):
        raise Rejected(400)
    for key, value in result.items():
        if key == "select":
            continue
        if key == "order":
            if len(value) > 160 or any(
                re.fullmatch(r"[a-z_]+\.(?:asc|desc)", part) is None or part.split(".")[0] not in allowed
                for part in value.split(",")
            ):
                raise Rejected(400)
        elif key in {"limit", "offset"}:
            minimum, maximum = (1, limit) if key == "limit" else (0, 10_000)
            if not re.fullmatch(r"[0-9]{1,5}", value) or not minimum <= int(value) <= maximum:
                raise Rejected(400)
        elif key not in allowed or VALUE_FILTER.fullmatch(value) is None:
            raise Rejected(400)
    return result


def document_read(payload):
    if not isinstance(payload, dict) or not {"path", "method", "query"} <= payload.keys() <= {"path", "method", "query", "body"}:
        raise Rejected(400)
    path, method, query = (payload[key] for key in ("path", "method", "query"))
    if not isinstance(path, str) or not isinstance(query, str) or len(query) > 24_000:
        raise Rejected(400)
    if method == "GET" and path in TABLES and "body" not in payload:
        projections, columns, required = TABLES[path]
        params = parameters(query, columns, 40 if path == "sesiones_asistencia" else 1000)
        if not required <= params.keys() or params.get("select") not in projections:
            raise Rejected(403)
        if path == "sesiones_asistencia" and "limit" not in params:
            raise Rejected(400)
        if path == "asignaciones_docente" and params["activo"] != "eq.true":
            raise Rejected(403)
        return "/rest/v1/" + path + "?" + urlencode(params), None
    if method != "POST" or not path.startswith("rpc/") or path[4:] not in RPCS:
        raise Rejected(403)
    rpc = path[4:]
    keys, action = RPCS[rpc]
    body = payload.get("body")
    if not isinstance(body, dict) or set(body) != keys or body.get("p_accion") != action:
        raise Rejected(403)
    if any(not isinstance(value, str) or re.fullmatch(ID, value) is None for value in body.values()):
        raise Rejected(400)
    if query and rpc != "listar_nomina_asistencia":
        raise Rejected(400)
    params = parameters(query, {"nombre", "id"}, 500) if query else {}
    if params.keys() - {"order", "limit", "offset"}:
        raise Rejected(400)
    return "/rest/v1/" + path + ("?" + urlencode(params) if params else ""), body
