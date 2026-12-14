"""Write and verify grades through the existing web RPC in the isolated lab."""
import json
from pathlib import Path
import sys

from pilot_auth_server import database_api, validate_runtime


def main():
    mode, status, fixture, action, expected, student, value = sys.argv[1:]
    config = validate_runtime(mode, "verify", Path(status), Path(fixture))
    key = config["ANON_KEY"]
    account = json.loads(Path(fixture).read_text(encoding="utf-8"))["two"]
    if account["email"] != "mobile-qa-two@example.test" or student not in {"m6-student-2", "m6-student-3"}:
        raise SystemExit("Se requiere la cuenta y la matrícula sintéticas de M6.")
    credentials = {field: account[field] for field in ("email", "password")}
    token = database_api(key, "/auth/v1/token?grant_type=password", data=credentials)["access_token"]

    def rpc(name, data):
        return database_api(key, "/rest/v1/rpc/" + name, token=token, data=data)

    scope = {"p_asignacion": "m6-assignment", "p_trimestre": "m42-trim"}
    context = rpc("contexto_calificaciones_android_v1", scope)
    matrix = context["matrix"]
    if matrix["revision"] != int(expected):
        raise SystemExit(f"Revisión esperada {expected}, encontrada {matrix['revision']}")
    if action == "write":
        matrix["notas"].setdefault(student, {})["aporte-1"] = int(value)
        columns = matrix["insumos"] or [
            {"id": "aporte-1", "titulo": "Aporte 1", "tipo": "aporte"},
            {"id": "evaluacion-1", "titulo": "Evaluación 1", "tipo": "evaluacion"},
        ]
        result = rpc("guardar_cuaderno_con_proyecto", {
            "p_periodo": context["period"], "p_trimestre": context["term"], "p_curso": context["course"],
            "p_paralelo": context["parallel"], "p_asignatura": context["gradeSubject"], "p_revision": int(expected),
            "p_insumos": columns, "p_notas": matrix["notas"], "p_mejoras": matrix["mejoras"],
            "p_proyecto_individual": matrix["proyecto_individual"],
        })
        expected = str(int(expected) + 1)
        if result != int(expected):
            raise SystemExit("El contrato web devolvió una revisión inesperada.")
        matrix = rpc("contexto_calificaciones_android_v1", scope)["matrix"]
    elif action != "check":
        raise SystemExit("Acción de laboratorio desconocida.")
    observed = matrix["notas"].get(student, {}).get("aporte-1")
    if matrix["revision"] != int(expected) or observed != (None if value == "null" else int(value)):
        raise SystemExit(f"Valor/revisión inesperados para {student}: {observed}, R{matrix['revision']}")
    print(f"M6 web {student}: R{expected}, aporte-1={observed}")


if __name__ == "__main__":
    main()
