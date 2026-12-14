"""GitHub Actions fixture gateway. This server is only for the isolated debug APK."""

import base64
from concurrent.futures import ThreadPoolExecutor
import hashlib
import uuid
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import secrets
import subprocess
import sys
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from pilot_permits import PilotPermits, Rejected
from pilot_document_queries import document_read

GATEWAY = "http://127.0.0.1:54321"
DEBUG_PORT = 54329
CONTAINER = "supabase_db_gd-mobile-auth-test"
MAX_ASSIGNMENTS = 200


class RejectRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def database_api(key, path, *, token=None, data=None):
    headers = {"apikey": key, "Authorization": "Bearer " + (token or key)}
    payload = None
    if data is not None:
        payload = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    try:
        request = Request(GATEWAY + path, data=payload, headers=headers)
        with build_opener(RejectRedirects()).open(request, timeout=5) as response:
            body = response.read(1024 * 1024 + 1)
            if len(body) > 1024 * 1024:
                raise Rejected(502)
            return json.loads(body) if body else None
    except HTTPError as error:
        denied = Rejected(error.code if error.code in {400, 401, 403, 429, 503} else 502)
        denied.retry_after = error.headers.get("Retry-After", "")
        raise denied from None
    except URLError as error:
        raise Rejected(503 if isinstance(error.reason, ConnectionRefusedError) else 502) from None
    except (TimeoutError, ValueError):
        raise Rejected(502) from None


def catalog(key, token, table, **query):
    return database_api(key, f"/rest/v1/{table}?" + urlencode(query), token=token)


def identity(key, token):
    user = database_api(key, "/auth/v1/user", token=token)
    roles = database_api(key, "/rest/v1/rpc/roles_de_sesion", token=token, data={})
    if not any(role["role"] == "docente" for role in roles):
        raise Rejected(403)
    institutions = catalog(key, token, "institucion", select="id_institucion,nombre", limit=2)
    teachers = catalog(key, token, "docentes", select="id_docente,nombres,apellidos",
                       user_id="eq." + user["id"], activo="eq.true", limit=2)
    if len(institutions) != 1 or len(teachers) != 1:
        raise Rejected(403)
    institution, teacher = institutions[0], teachers[0]
    if institution["nombre"] != "Institución sintética M2.3" or not teacher["id_docente"].startswith("mobile-qa-"):
        raise Rejected(403)
    assignments = catalog(key, token, "asignaciones_docente",
                          select="id_asignacion,periodo_id,curso_id,paralelo_id,asignatura_id",
                          docente_id="eq." + teacher["id_docente"], activo="eq.true", order="id_asignacion",
                          limit=MAX_ASSIGNMENTS + 1)
    if len(assignments) > MAX_ASSIGNMENTS:
        raise Rejected(502)
    return {
        "userId": user["id"],
        "institution": {"id": institution["id_institucion"], "name": institution["nombre"]},
        "teacher": {"id": teacher["id_docente"], "name": teacher["nombres"] + " " + teacher["apellidos"]},
        "role": "docente",
        "assignments": [
            {"id": row["id_asignacion"], "period": row["periodo_id"], "course": row["curso_id"],
             "parallel": row["paralelo_id"], "subject": row["asignatura_id"]}
            for row in assignments
        ],
    }


def session_result(key, auth):
    try:
        token = auth["access_token"]
        profile = identity(key, token)
        # Auth and the RLS RPC validated the token and its session before we read the ID.
        encoded = token.split(".")[1]
        claims = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
        return {"accessToken": token, "refreshToken": auth["refresh_token"], "expiresIn": auth["expires_in"],
                "sessionId": claims["session_id"], "identity": profile}
    except (ValueError, KeyError, TypeError, IndexError):
        raise Rejected(502) from None


def refreshed(key, payload):
    refresh = payload.get("refreshToken")
    if set(payload) != {"refreshToken"} or not isinstance(refresh, str) or not re.fullmatch(r"[A-Za-z0-9._~-]{8,4096}", refresh):
        raise Rejected(400)
    return database_api(key, "/auth/v1/token?grant_type=refresh_token", data={"refresh_token": refresh})


def serve(key, signing_key, short_grant_marker, sync_faults=False):
    permits = PilotPermits(signing_key)

    def consume(name):
        try:
            short_grant_marker.with_name(name).unlink()
            return True
        except FileNotFoundError:
            return False

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            result = None
            retry_after = ""
            try:
                if self.path == "/login":
                    credentials = self.read_payload()
                    email, password = credentials["email"], credentials["password"]
                    if not re.fullmatch(r"mobile-qa-(one|two|no-role|revoked|inactive)@example\.test", email, re.I):
                        raise Rejected(400)
                    auth = database_api(key, "/auth/v1/token?grant_type=password",
                                        data={"email": email, "password": password})
                    result = session_result(key, auth)
                elif self.path == "/refresh":
                    auth = refreshed(key, self.read_payload())
                    try:
                        result = session_result(key, auth)
                    except Rejected as error:
                        # Rotation may already have committed even if identity lookup cannot connect.
                        if error.status == 503:
                            raise Rejected(502) from None
                        raise
                elif self.path == "/logout-refresh":
                    auth = refreshed(key, self.read_payload())
                    database_api(key, "/auth/v1/logout?scope=local", token=auth["access_token"], data={})
                elif self.path in {"/validate", "/logout", "/permit/challenge", "/permit/issue", "/academic/context", "/academic/sync", "/grades/context", "/grades/sync", "/documents/read"}:
                    authorization = self.headers.get("Authorization", "")
                    if not authorization.startswith("Bearer ") or not 8 < len(authorization) <= 8192:
                        raise Rejected(401)
                    token = authorization[len("Bearer "):]
                    if self.path == "/logout":
                        database_api(key, "/auth/v1/logout?scope=local", token=token, data={})
                    else:
                        profile = identity(key, token)
                        if self.path == "/validate":
                            result = profile
                        elif self.path == "/academic/context":
                            payload = self.read_payload()
                            scope = payload.get("assignments")
                            if set(payload) != {"assignments"} or not isinstance(scope, list) or not all(
                                isinstance(item, str) for item in scope
                            ) or not 1 <= len(scope) <= MAX_ASSIGNMENTS:
                                raise Rejected(400)
                            allowed = {item["id"] for item in profile["assignments"]}
                            if not set(scope) <= allowed:
                                raise Rejected(403)
                            result = database_api(key, "/rest/v1/rpc/contexto_asistencia_android",
                                                  token=token, data={"p_asignaciones": scope})
                        elif self.path == "/grades/context":
                            payload = self.read_payload()
                            allowed = {item["id"] for item in profile["assignments"]}
                            if set(payload) != {"p_asignacion", "p_trimestre"} or payload["p_asignacion"] not in allowed:
                                raise Rejected(403)
                            result = database_api(key, "/rest/v1/rpc/contexto_calificaciones_android_v1",
                                                  token=token, data=payload)
                        elif self.path == "/documents/read":
                            try:
                                path, data = document_read(self.read_payload(32 * 1024))
                                document = database_api(key, path, token=token, data=data)
                                result = {"status": "ready", "data": document}
                                if len(json.dumps(result, ensure_ascii=False).encode("utf-8")) > 1024 * 1024:
                                    result = {"status": "unavailable"}
                            except Rejected as error:
                                result = {"status": "denied" if error.status in {400, 403} else "unavailable"}
                        elif self.path in {"/academic/sync", "/grades/sync"}:
                            payload = self.read_payload(768 * 1024)
                            if set(payload) not in ({"p_operacion", "p_captura", "p_huella"},
                                                    {"p_operacion", "p_captura", "p_huella", "p_conciliar"}) or not all(
                                isinstance(payload[field], str) for field in ("p_operacion", "p_captura", "p_huella")
                            ) or not isinstance(payload.get("p_conciliar", False), bool):
                                raise Rejected(400)
                            fault = "grade-sync" if self.path == "/grades/sync" else "sync"
                            if sync_faults and consume(fault + "-before-commit"):
                                raise Rejected(503)
                            if self.path == "/grades/sync":
                                rpc = "sincronizar_calificaciones_android_v1"
                            else:
                                rpc = "sincronizar_asistencia_android_v2" if "p_conciliar" in payload else "sincronizar_asistencia_android_v1"
                            result = database_api(key, "/rest/v1/rpc/" + rpc, token=token, data=payload)
                            if sync_faults and consume(fault + "-after-commit"):
                                self.close_connection = True
                                return
                        elif self.path.endswith("/challenge"):
                            result = permits.challenge(token, profile, self.read_payload())
                        else:
                            payload = self.read_payload()
                            if short_grant_marker.is_file():
                                result = permits.issue(token, profile, payload, lifetime=22)
                            else:
                                result = permits.issue(token, profile, payload)
                else:
                    raise Rejected(404)
                status = 204 if result is None else 200
            except Rejected as error:
                status = error.status
                retry_after = getattr(error, "retry_after", "")
            except (ValueError, KeyError, TypeError):
                status = 400
            self.send_response(status)
            self.send_header("Cache-Control", "no-store")
            if status in {429, 503} and re.fullmatch(r"[0-9]{1,8}", retry_after):
                self.send_header("Retry-After", retry_after)
            if result is not None:
                data = json.dumps(result, ensure_ascii=False).encode("utf-8")
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            if result is not None:
                self.wfile.write(data)

        def read_payload(self, limit=8192):
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= limit:
                raise Rejected(400)
            result = json.loads(self.rfile.read(length))
            if not isinstance(result, dict):
                raise Rejected(400)
            return result

        def log_message(self, *args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", DEBUG_PORT), Handler) as server:
        server.serve_forever()


def sql(statement):
    subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-Xq", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
        input=statement, text=True, check=True, capture_output=True,
    )


def verify_academic(key, accounts):
    """Exercise SQL authorization directly under each teacher's JWT."""
    sql(Path(__file__).with_name("m4-academic-fixture.sql").read_text(encoding="utf-8"))
    path = "/rest/v1/rpc/contexto_asistencia_android"
    for name, other, duration, group in (("one", "two", 40, "mobile-a"), ("two", "one", 55, "m42-b")):
        credentials = {field: accounts[name][field] for field in ("email", "password")}
        token = database_api(key, "/auth/v1/token?grant_type=password", data=credentials)["access_token"]
        scope = {"p_asignaciones": ["mobile-assignment-" + name]}
        context = database_api(key, path, token=token, data=scope)
        today = context["hoy"]
        rows = context["clases"]
        current = next(row for row in rows if row["fecha"] == today)
        assert all(row["paralelo_id"] == group for row in rows)
        assert current["fin"] - current["inicio"] == duration and current["pausas"][0]["tipo"] == "recreo"
        assert any(row["suspendida"] for row in rows) and any(row["fecha"] > today for row in rows)
        assert all(row["marcas"] is None for row in rows if row["fecha"] > today)
        students = {r["id"]: r for r in context["asignaciones"][0]["nomina"]}
        if name == "two":
            assert current["revision"] == 7 and current["marcas"]["m42-b"]["estado"] == "AT"
            assert set(students) == {"m42-b", "m42-no", "m42-ret"}
            assert students["m42-no"]["vigencias"] == [] and not students["m42-ret"]["editable"]
        else:
            assert current["sesion_id"] is None and set(students) == {"m42-a"}
        try:
            database_api(key, path, token=token, data={"p_asignaciones": ["mobile-assignment-" + other]})
        except Rejected as error:
            assert error.status == 403
        else:
            raise RuntimeError("El contexto aceptó una asignación ajena")
        filtered = catalog(key, token, "sesiones_asistencia", select="revision", id="eq.4a420000-0000-4000-8000-000000000002")
        assert filtered == ([] if name == "one" else [{"revision": 7}])
        if name == "two":
            sql("update public.periodos_lectivos set estado='cerrado' where id_periodo='mobile-period';")
            closed = database_api(key, path, token=token, data=scope)
            assert closed["clases"] and all(not row["habilitada"] for row in closed["clases"])
            sql("update public.periodos_lectivos set estado='activo' where id_periodo='mobile-period';")
        database_api(key, "/auth/v1/logout?scope=local", token=token, data={})
        try:
            database_api(key, path, token=token, data=scope)
        except Rejected as error:
            assert error.status in {401, 403}
        else:
            raise RuntimeError("El contexto aceptó una sesión revocada")
    sql("""
      do $$ begin
        if (select count(*) from public.sesiones_asistencia where periodo_id='mobile-period') <> 1
          or (select count(*) from public.marcas_asistencia
              where sesion_id='4a420000-0000-4000-8000-000000000002' and estado='AT') <> 1 then
          raise exception 'Las lecturas modificaron la asistencia oficial';
        end if;
      end $$;
    """)
    print("M4.2: ámbito docente, RLS, horario, nómina y revisión verificados.")

def verify_capacity(key, accounts):
    # A short-lived transaction stages only independent synthetic rows. Roll them back
    # in the same psql session after measuring with the actual teacher claims.
    credentials = {field: accounts["one"][field] for field in ("email", "password")}
    token = database_api(key, "/auth/v1/token?grant_type=password", data=credentials)["access_token"]
    encoded = token.split(".")[1]
    claims = json.loads(base64.urlsafe_b64decode(encoded + "=" * (-len(encoded) % 4)))
    assert re.fullmatch(r"[0-9a-f-]{36}", claims["sub"]) and re.fullmatch(r"[0-9a-f-]{36}", claims["session_id"])
    fixture = Path(__file__).with_name("m4-capacity.sql").read_text(encoding="utf-8")
    query = rf"""
      select set_config('request.jwt.claims','{{"sub":"{claims['sub']}","session_id":"{claims['session_id']}",
                       "role":"authenticated"}}',true) as claims \gset
      set local role authenticated;
      with context as (select public.contexto_asistencia_android(
        array['m4-cap-1','m4-cap-2','m4-cap-3','m4-cap-4','m4-cap-5']) as data)
      select octet_length(data::text) || ',' || (select sum(jsonb_array_length(a->'nomina'))
        from jsonb_array_elements(data->'asignaciones') a) || ',' || jsonb_array_length(data->'asignaciones')
      from context;
      rollback;
    """
    result = subprocess.run(
        ["docker", "exec", "-i", CONTAINER, "psql", "-XAtq", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
        input=fixture + query, text=True, check=True, capture_output=True,
    ).stdout.strip()
    size, students, assignments = map(int, result.split(","))
    assert 0 < size <= 245760 and students == 200 and assignments == 5
    print(f"M4 capacidad: {size} bytes, {students} matrículas, {assignments} asignaciones.")


def verify_sync(key, accounts):
    """Drive the actual isolated PostgREST contracts with synthetic teacher JWTs."""
    def token(name):
        data = {field: accounts[name][field] for field in ("email", "password")}
        return database_api(key, "/auth/v1/token?grant_type=password", data=data)["access_token"]

    context_path = "/rest/v1/rpc/contexto_asistencia_android"
    path = "/rest/v1/rpc/sincronizar_asistencia_android_v1"
    one, two = token("one"), token("two")
    scope = {"p_asignaciones": ["mobile-assignment-two"]}
    view = database_api(key, context_path, token=two, data=scope)
    lesson = next(row for row in view["clases"] if row["fecha"] == view["hoy"])
    future = next(row for row in view["clases"] if row["fecha"] > view["hoy"] and not row["suspendida"])
    prior = next(row for row in reversed(view["clases"]) if row["fecha"] < view["hoy"] and row["habilitada"])

    def capture(row, marks, **changes):
        body = {field: row[field] for field in ("asignacion_id", "periodo_id", "curso_id", "paralelo_id",
                                                "asignatura_id", "trimestre_id", "bloque_id", "fecha")}
        return {**body, "version": 1, "account": accounts["two"]["userId"], "institution": "principal",
                "session": row["sesion_id"] or str(uuid.uuid4()), "official": row["sesion_id"],
                "revision": row["revision"] or 0, "action": "marcar" if row["sesion_id"] else "crear",
                "marks": marks, **changes}

    def wire(body, operation=None):
        data = json.dumps(body, ensure_ascii=False, separators=(",", ":"))
        return {"p_operacion": operation or str(uuid.uuid4()), "p_captura": data,
                "p_huella": hashlib.sha256(data.encode()).hexdigest()}

    def send(data, bearer=two):
        return database_api(key, path, token=bearer, data=data)

    good = {"m42-b": {"estado": "FJ", "observacion": "Canario sintético de recepción ✓"}}
    invalid = {**good, "m42-no": {"estado": "FI", "observacion": ""}}
    assert send(wire(capture(lesson, invalid)))["status"] == "rejected"
    assert send(wire(capture(future, good)))["status"] == "rejected"
    unchanged = database_api(key, context_path, token=two, data=scope)
    current = next(row for row in unchanged["clases"] if row["fecha"] == view["hoy"])
    assert current["revision"] == 7 and current["marcas"]["m42-b"]["estado"] == "AT"

    request = wire(capture(lesson, good))
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, replay = pool.map(send, (request, request))
    assert first == replay and first["status"] == "confirmed" and first["revision"] == 8
    assert first["operation"] == request["p_operacion"] and first["fingerprint"] == request["p_huella"]
    assert send(wire(capture(lesson, invalid), request["p_operacion"]))["reason"] == "uuid_reused"
    assert send(wire(capture(lesson, good)))["status"] == "conflict"

    # The web creates the occurrence via the existing contract before the Android attempt.
    rival = capture(prior, good)
    web = {"p_bloque": prior["bloque_id"], "p_fecha": prior["fecha"], "p_id": str(uuid.uuid4()),
           "p_accion": "crear", "p_revision": 0, "p_marcas": good}
    assert database_api(key, "/rest/v1/rpc/guardar_asistencia_horario", token=two, data=web) == 1
    assert send(wire(rival))["status"] == "conflict"
    try:
        send(wire(capture(lesson, good, account=accounts["one"]["userId"]), request["p_operacion"]), one)
    except Rejected as error:
        assert error.status == 403
    else:
        raise RuntimeError("Un docente ajeno recuperó una operación protegida")
    database_api(key, "/auth/v1/logout?scope=local", token=two, data={})
    try:
        send(request)
    except Rejected as error:
        assert error.status in {401, 403}
    else:
        raise RuntimeError("La sesión revocada obtuvo el comprobante")

    sql("""
      do $$ begin
        if (select count(*) from private.asistencia_android_operaciones) <> 1
          or (select revision from public.sesiones_asistencia
              where id='4a420000-0000-4000-8000-000000000002') <> 8
          or (select count(*) from public.marcas_asistencia
              where sesion_id='4a420000-0000-4000-8000-000000000002' and estado='FJ') <> 1 then
          raise exception 'Escritura oficial o comprobante duplicados';
        end if;
      end $$;
      delete from private.asistencia_android_operaciones;
      delete from public.sesiones_asistencia where periodo_id='mobile-period'
        and id<>'4a420000-0000-4000-8000-000000000002';
      update public.sesiones_asistencia set revision=7 where id='4a420000-0000-4000-8000-000000000002';
      update public.marcas_asistencia set estado='AT',observacion='Observación sintética M4'
        where sesion_id='4a420000-0000-4000-8000-000000000002';
    """)
    print("M4 integral: transacción, idempotencia, revisiones, vigencias y revocación verificadas.")


def verify_m56(key, accounts):
    def token(name):
        data = {field: accounts[name][field] for field in ("email", "password")}
        return database_api(key, "/auth/v1/token?grant_type=password", data=data)["access_token"]

    def call(name, bearer, data):
        return database_api(key, "/rest/v1/rpc/" + name, token=bearer, data=data)

    def packet(capture, prior=None, check=False):
        body = json.dumps(capture, ensure_ascii=False, separators=(",", ":"))
        return {"p_operacion": prior or str(uuid.uuid4()), "p_captura": body,
                "p_huella": hashlib.sha256(body.encode()).hexdigest(), "p_conciliar": check}

    one, two = token("one"), token("two")
    school = call("contexto_asistencia_android", two, {"p_asignaciones": ["mobile-assignment-two"]})
    current = next(row for row in school["clases"] if row["fecha"] == school["hoy"])
    fields = ("asignacion_id", "periodo_id", "curso_id", "paralelo_id", "asignatura_id",
              "trimestre_id", "bloque_id", "fecha")
    capture = {**{field: current[field] for field in fields}, "version": 1, "account": accounts["two"]["userId"],
               "institution": "principal", "session": current["sesion_id"], "official": current["sesion_id"],
               "revision": 7, "action": "marcar", "marks": {"m42-b": {"estado": "FI", "observacion": ""}}}
    old = packet(capture, check=True)
    sealed = call("sincronizar_asistencia_android_v2", two, old)
    assert sealed["status"] == "review" and sealed["sealed"] is True
    assert call("sincronizar_asistencia_android_v2", two, {**old, "p_conciliar": False}) == sealed
    assert call("sincronizar_asistencia_android_v1", two, {k: v for k, v in old.items() if k != "p_conciliar"}) == sealed

    sql(Path(__file__).with_name("m6-grade-fixture.sql").read_text(encoding="utf-8"))
    context_api = "contexto_calificaciones_android_v1"
    sync_api = "sincronizar_calificaciones_android_v1"
    scope = {"p_asignacion": "m6-assignment", "p_trimestre": "m42-trim"}
    context = call(context_api,two,scope)
    assert len(context["students"]) == 199 and context["matrix"]["revision"] == 0
    try:
        call(context_api,one,scope)
    except Rejected as err:
        assert err.status == 403
    else:
        raise RuntimeError("El docente ajeno obtuvo el cuaderno")
    size = len(json.dumps(context, ensure_ascii=False).encode())
    assert size < 245760
    base_grade = {"version": 1, "kind": "grades", "account": accounts["two"]["userId"], "institution": "principal",
                  "asignacion_id": "m6-assignment", "term": "m42-trim", "mode": "matrix", "revision": 0,
                  "session": "grade/m6-assignment/m42-trim/matrix",
                  "columns": [{"id": "aporte-1", "titulo": "Aporte 1", "tipo": "aporte"},
                              {"id": "evaluacion-1", "titulo": "Evaluación 1", "tipo": "evaluacion"}]}
    body = {**base_grade, "marks": {"notes": {"m6-student-1": {"aporte-1": 650, "evaluacion-1": 975}},
                                    "improvements": {"m6-student-1": {"aporte-1": 820}},
                                    "projects": {"m6-student-1": 915}}}
    for invalid in (0, 1001, 600.5):
        faulty = {**base_grade, "marks": {"notes": {"m6-student-1": {"aporte-1": invalid}}}}
        assert call(sync_api,two,packet(faulty))["status"] == "rejected"
    foreign = {**base_grade, "marks": {"notes": {"m6-student-200": {"aporte-1": 650}}}}
    assert call(sync_api,two,packet(foreign))["status"] == "rejected"

    req = packet(body)
    with ThreadPoolExecutor(max_workers=2) as pool:
        first, second = pool.map(lambda data: call(sync_api,two,data), [req,req])
    assert first == second and first["status"] == "confirmed" and first["revision"] == 1
    assert call(sync_api,two,packet({**body, "marks": {"notes": {"m6-student-1": {"aporte-1": 675}}}},req["p_operacion"]))["reason"] == "uuid_reused"
    remote = call(context_api,two,scope)
    assert remote["matrix"]["notas"]["m6-student-1"]["aporte-1"] == 650
    assert remote["matrix"]["mejoras"]["m6-student-1"]["aporte-1"] == 820
    assert remote["project"]["estudiantes"]["m6-student-1"]["nota"] == 915
    # The existing web contract uses the revision generated by Android.
    web = {"p_periodo":"mobile-period","p_trimestre":"m42-trim","p_curso":"CUR-001","p_paralelo":"m6-notas",
           "p_asignatura":"ASIG-001","p_revision":1,"p_insumos":base_grade["columns"],
           "p_notas":{"m6-student-1":{"aporte-1":675}},"p_mejoras":{},"p_proyecto_individual":{}}
    assert call("guardar_cuaderno_con_proyecto",two,web) == 2
    stuck = packet({**base_grade,"revision":1,"marks":{"notes":{"m6-student-1":{"aporte-1":700}}}})
    assert call(sync_api,two,stuck)["status"] == "conflict"
    assert call(sync_api,two,{**stuck,"p_conciliar":True})["sealed"] is True
    assert call(sync_api,two,packet({**base_grade,"revision":2,"marks":{"notes":{"m6-student-1":{"aporte-1":None}}}}))["revision"] == 3
    assert "m6-student-1" not in call(context_api,two,scope)["matrix"]["notas"]

    rating = {**base_grade,"mode":"direct","session":"grade/m6-assignment/m42-trim/direct",
              "marks":{"direct":{"m6-student-1":{"value":"B+","revision":0}}}}
    assert call(sync_api,two,packet(rating))["status"] == "confirmed"
    assert call(sync_api,two,packet(rating))["status"] == "conflict"
    assert call(context_api,two,scope)["ratings"]["m6-student-1"] == {"revision":1,"value":"B+"}
    development = {**base_grade,"account":accounts["one"]["userId"],"asignacion_id":"m6-development",
                   "mode":"development","session":"grade/m6-development/m42-trim/development","columns":[],
                   "marks":{"notes":{"m6-student-200":{"prep-identidad:d1":"EP"}}}}
    assert call(sync_api,one,packet(development))["status"] == "confirmed"
    print(f"M5 y M6: conciliación, calificaciones, precedencia web y capacidad verificadas ({size} bytes).")


def provision(config, fixture, integral=False, physical=False):
    accounts = {}
    for name in ("one", "two", "no-role", "revoked", "inactive"):
        account = {"email": f"mobile-qa-{name}@example.test", "password": secrets.token_urlsafe(32)}
        user = database_api(config["SERVICE_ROLE_KEY"], "/auth/v1/admin/users",
                            data={**account, "email_confirm": True})
        user_id = user["id"]
        if not re.fullmatch(r"[0-9a-f-]{36}", user_id):
            raise RuntimeError("Identificador de fixture inválido")
        accounts[name] = {**account, "userId": user_id}

    sql("""
        insert into public.institucion(id_institucion,nombre)
            values ('principal','Institución sintética M2.3')
            on conflict (id_institucion) do update set nombre=excluded.nombre;
        insert into public.cursos(id_curso,nombre,nivel) values ('mobile-course','Curso sintético','EGB');
        insert into public.paralelos(id_paralelo,nombre) values ('mobile-a','Piloto M2.3');
        insert into public.asignaturas(id_asignatura,nombre,codigo) values
          ('mobile-math','Matemática sintética','M23-M'), ('mobile-lang','Lengua sintética','M23-L');
        insert into public.periodos_lectivos(id_periodo,anio_inicio,anio_fin,estado)
          values ('mobile-period',2098,2099,'activo');
    """)
    for name, subject in (("one", "math"), ("two", "lang"), ("revoked", "math")):
        user_id = accounts[name]["userId"]
        sql(f"""
            insert into private.user_roles(user_id,role) values ('{user_id}','docente');
            insert into public.docentes(id_docente,nombres,apellidos,identificacion,user_id)
                values ('mobile-qa-{name}','Docente','{name}','M23-{name}','{user_id}');
            insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
                values ('mobile-assignment-{name}','mobile-qa-{name}','mobile-{subject}','mobile-course','mobile-a','mobile-period');
        """)
    sql(f"update public.profiles set is_active=false where id='{accounts['inactive']['userId']}'")
    sql(f"insert into private.user_roles(user_id,role) values ('{accounts['inactive']['userId']}','docente')")
    public = config["ANON_KEY"]
    verify_academic(public, accounts)
    if integral:
        verify_sync(public, accounts)
        verify_capacity(public, accounts)
    if os.environ.get("GITHUB_REF") in M56_CI_REFS:
        verify_m56(public,accounts)
        sql("update public.asignaciones_docente set activo=false where id_asignacion in ('m6-assignment','m6-development')")
    elif physical and Path(__file__).with_name("m6-grade-fixture.sql").is_file():
        sql(Path(__file__).with_name("m6-grade-fixture.sql").read_text(encoding="utf-8"))
    revoked = accounts.pop("revoked")
    credentials = {field: revoked[field] for field in ("email", "password")}
    real_session = database_api(public, "/auth/v1/token?grant_type=password", data=credentials)
    token = real_session["access_token"]
    if identity(public, token)["userId"] != revoked["userId"]:
        raise RuntimeError("La sesión real no devolvió el docente esperado")
    # Revoca con Auth real y conserva el JWT anterior para comprobar el RPC institucional.
    database_api(public, "/auth/v1/logout?scope=local", token=token, data={})
    try:
        identity(public, token)
    except Rejected as error:
        if error.status not in {401, 403}:
            raise
    else:
        raise RuntimeError("El servidor aceptó una sesión revocada")
    fixture.write_text(json.dumps(accounts), encoding="utf-8")
    print("Supabase Auth y RPC: sesión real validada y revocación rechazada.")


M56_CI_REFS = {
    "refs/heads/feature/m5-m6-integracion-academica",
    "refs/heads/fix/m56-conflictos-calificaciones-offline",
    "refs/heads/feature/m7-m8-preproduccion-integral",
    "refs/heads/feature/android-redisenio-ui-ux",
}
ALLOWED_CI_REFS = {
    "refs/heads/feature/mobile-offline-first",
    "refs/heads/feature/m3-android-diseno",
    "refs/heads/qa/m3-cierre-integrado",
    "refs/heads/feature/m4-sincronizacion-asistencia",
    "refs/heads/feature/m4-sincronizacion-integral",
} | M56_CI_REFS
ISOLATED_PROJECT_ID = "gd-mobile-auth-test"
REPO_ROOT = Path(__file__).resolve().parents[2]


def is_within(path, root):
    try:
        path.resolve().relative_to(root.resolve())
        return True
    except ValueError:
        return False


def validate_runtime(mode, action, config_file, target_file):
    if os.environ.get("SUPABASE_ACCESS_TOKEN"):
        raise SystemExit("No se admite SUPABASE_ACCESS_TOKEN en el entorno aislado.")
    if (REPO_ROOT / "supabase" / ".temp" / "project-ref").exists():
        raise SystemExit("El checkout contiene una referencia remota de Supabase.")

    if mode == "ci":
        runner_temp = os.environ.get("RUNNER_TEMP", "")
        if (os.environ.get("GITHUB_ACTIONS") != "true"
                or os.environ.get("GITHUB_REF") not in ALLOWED_CI_REFS
                or not runner_temp or not Path(runner_temp).is_dir()):
            raise SystemExit("El modo ci requiere un runner aislado de GitHub Actions en una rama permitida.")
    elif mode == "physical":
        if os.environ.get("GITHUB_ACTIONS") == "true" or os.environ.get("PILOT_PHYSICAL_LAB") != "1":
            raise SystemExit("El modo physical solo se ejecuta desde el laboratorio local físico.")
    else:
        raise SystemExit("Modo de ejecución no permitido.")

    scratch = config_file.resolve().parent
    if is_within(scratch, REPO_ROOT) or is_within(target_file, REPO_ROOT):
        raise SystemExit("Los archivos temporales, credenciales y claves deben permanecer fuera del repositorio Git.")
    if os.name == "posix" and (scratch.stat().st_mode & 0o077):
        raise SystemExit("El directorio de trabajo aislado debe tener permisos privados (0700).")

    stack_config = scratch / "stack" / "supabase" / "config.toml"
    if not stack_config.is_file():
        raise SystemExit("Falta la configuración aislada de Supabase del ensayo.")
    config_lines = {line.strip() for line in stack_config.read_text(encoding="utf-8").splitlines()}
    if f'project_id = "{ISOLATED_PROJECT_ID}"' not in config_lines:
        raise SystemExit("La configuración de Supabase no corresponde al proyecto desechable.")

    config = json.loads(config_file.read_text(encoding="utf-8"))
    reported = urlsplit(config.get("API_URL", config.get("REST_URL", "")))
    if reported.scheme != "http" or reported.hostname not in {"127.0.0.1", "localhost"} or reported.port != 54321:
        raise SystemExit("La API del ensayo debe estar en loopback (127.0.0.1:54321).")
    if action == "serve" and not target_file.is_file():
        raise SystemExit("Falta la clave privada efímera de firma.")
    return config


if __name__ == "__main__":
    raw_args = sys.argv[1:]
    if len(raw_args) < 4 or raw_args[0] != "--mode" or raw_args[1] not in {"ci", "physical"}:
        raise SystemExit("Se requiere --mode ci o --mode physical.")
    mode = raw_args[1]
    action, config_path, *args = raw_args[2:]
    if action not in {"provision", "serve"} or len(args) != 1:
        raise SystemExit("Uso: --mode <ci|physical> <provision|serve> <status.json> <ruta>")
    config_file = Path(config_path)
    target_file = Path(args[0])
    config = validate_runtime(mode, action, config_file, target_file)
    integral = mode == "ci" and os.environ.get("GITHUB_REF") in {
        "refs/heads/feature/m4-sincronizacion-integral",
    } | M56_CI_REFS
    if action == "provision":
        provision(config, target_file, integral=integral, physical=mode == "physical")
    else:
        serve(config["ANON_KEY"], target_file, config_file.with_name("ui-short-grant"), sync_faults=integral)
