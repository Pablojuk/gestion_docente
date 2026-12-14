"""Validate the real gateway with two synthetic teachers in the isolated stack."""
import json
from pathlib import Path
import sys
from time import perf_counter
from urllib.parse import urlencode
from urllib.request import Request, build_opener

from pilot_auth_server import RejectRedirects, validate_runtime


def send(route, body, token=None):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    request = Request("http://127.0.0.1:54329" + route, json.dumps(body).encode(), headers)
    with build_opener(RejectRedirects()).open(request, timeout=10) as answer:
        return json.load(answer)


def main():
    status, accounts_file = map(Path, sys.argv[1:])
    validate_runtime("ci", "verify", status, accounts_file)
    accounts = json.loads(accounts_file.read_text(encoding="utf-8"))
    tokens = {name: send("/login", {k: accounts[name][k] for k in ("email", "password")})["accessToken"]
              for name in ("one", "two")}
    query = urlencode({"select": "trimestre_id,insumos,notas,mejoras", "trimestre_id": "eq.m42-trim",
                       "curso_id": "eq.CUR-001", "paralelo_id": "eq.m6-notas", "asignatura_id": "eq.ASIG-001",
                       "periodo_id": "eq.mobile-period"})
    args = {"path": "cuadernos_por_insumos", "method": "GET", "query": query}
    start = perf_counter()
    rows = send("/documents/read", args, tokens["two"])
    duration = (perf_counter() - start) * 1000
    assert rows["status"] == "ready" and len(rows["data"]) == 1
    assert rows["data"][0]["notas"]["m6-student-2"]["aporte-1"] == 910
    assert send("/documents/read", args, tokens["one"]) == {"status": "ready", "data": []}
    args = {"path": "rpc/gestionar_detalle_notas", "method": "POST", "query": "",
            "body": {"p_matricula": "m6-student-2", "p_trimestre": "m42-trim", "p_asignatura": "ASIG-001", "p_accion": "vista"}}
    view = send("/documents/read", args, tokens["two"])
    assert view["status"] == "ready" and view["data"]["informe"]["notas"]["aporte-1"] == 910
    assert send("/documents/read", args, tokens["one"])["status"] == "denied"
    args["body"]["p_accion"] = "crear"
    assert send("/documents/read", args, tokens["two"]) == {"status": "denied"}
    print(f"M7 gateway: nota 9,10 verificada; alcance y escritura comprobados; {len(json.dumps(rows).encode())} bytes en {duration:.0f} ms.")


if __name__ == "__main__":
    main()
