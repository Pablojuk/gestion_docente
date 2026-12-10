"""Recorrido autenticado de los contratos académicos en el stack sintético."""
import json
from uuid import UUID, uuid4


def verify_lifecycle(rpc, api, admin, sql):
    group = {"p_periodo": "qa-period", "p_curso": "CUR-001", "p_paralelo": "qa-b"}
    subject = {**group, "p_asignatura": "ASIG-001"}
    student = rpc("registrar_matricula_individual", {**group,
        "p_estudiante": None, "p_codigo": None, "p_nombres": "Recorrido",
        "p_apellidos": "Pruebas QA", "p_identificacion": "0000000900", "p_fecha_efectiva": "2024-01-08"}, admin)
    assert str(UUID(student)) == student
    enrollment = sql(f"select id_matricula from public.matriculas where estudiante_id='{student}' and periodo_id='qa-period'")
    assert enrollment
    api("/rest/v1/asignaciones_docente", admin, "POST", {
        "docente_id": "qa-doc1", "asignatura_id": "ASIG-001", "periodo_id": "qa-period",
        "curso_id": "CUR-001", "paralelo_id": "qa-b",
    }, code=201)

    columns = [{"id": key, "tipo": kind, "titulo": kind}
               for key, kind in (("a", "aporte"), ("p", "proyecto"), ("e", "evaluacion"))]
    for term, grade in (("qa-t1", 815), ("qa-t2", 824), ("qa-t3", 835)):
        revision = rpc("guardar_cuaderno_con_proyecto", {**subject, "p_trimestre": term, "p_revision": 0,
            "p_insumos": columns, "p_notas": {enrollment: dict.fromkeys(("a", "p", "e"), grade)},
            "p_mejoras": {}, "p_proyecto_individual": {}}, admin)
        assert revision == 1

    assert rpc("cambiar_asistencia", {**subject, "p_trimestre": "qa-t1", "p_id": str(uuid4()), "p_accion": "crear",
        "p_revision": 0, "p_fecha": "2024-01-05", "p_hora": 2, "p_tema": "Previo a incorporación QA",
        "p_marcas": {}}, admin) == 1

    session = str(uuid4())
    assert rpc("cambiar_asistencia", {**subject, "p_trimestre": "qa-t1", "p_id": session, "p_accion": "crear",
        "p_revision": 0, "p_fecha": "2024-01-08", "p_hora": 2, "p_tema": "Sesión QA",
        "p_marcas": {enrollment: {"estado": "P", "observacion": ""}}}, admin) == 1
    assert sql(f"select estado from public.marcas_asistencia where sesion_id='{session}'") == "P"

    def close(action, revision, reason=None):
        return rpc("gestionar_cierre_anual", {**subject, "p_accion": action, "p_revision": revision,
            "p_notas": {}, "p_motivo": reason}, admin)

    opened = close("abrir", 0)
    assert opened["revision"] == 1 and opened["filas"][0]["promedio"] == 824
    closed = close("cerrar", 1)
    assert closed["revision"] == 2 and closed["estado"] == "cerrado"

    cert = rpc("emitir_certificado_compartido", {"p_matricula": enrollment, "p_corte": "qa-t3"}, admin)
    published = rpc("consultar_certificado_compartido", {"p_token": cert["token"]}, None)["instantanea"]
    assert published["alumno"]["nombre"] == "Pruebas QA, Recorrido"
    assert published["cierres"]["ASIG-001"]["promedio"] == 824
    assert published["asistencia"]["T1"]["total"] == 1
    reopened = close("reabrir", 2, "Verificación sintética de reapertura")
    assert reopened["revision"] == 3 and reopened["estado"] == "supletorios"
    assert rpc("gestionar_vigencia_matricula", {**group, "p_matricula": enrollment, "p_accion": "trasladar",
        "p_fecha_efectiva": "2024-01-09", "p_curso_destino": "CUR-001", "p_paralelo_destino": "qa-a"}, admin) is True
    assert sql(f"select paralelo_id from public.matriculas where id_matricula='{enrollment}'") == "qa-a"
    assert sql(f"select estado from public.marcas_asistencia where sesion_id='{session}'") == "P"
    assert sql(f"select paralelo_id from public.sesiones_asistencia where id='{session}'") == "qa-b"
    assert rpc("consultar_certificado_compartido", {"p_token": cert["token"]}, None) is None
    historic = sql(f"select instantanea::text from private.certificados_compartidos where matricula_id='{enrollment}' and corte='qa-t3'")
    assert json.loads(historic) == published
    print("M24-HIST: el traslado mantiene la asistencia de origen y conserva la instantánea histórica en custodia.")
    print("E2E-01 aprobado: alta, matrícula, asignación, notas, asistencia, certificado, cierre y reapertura por API autenticada.")
