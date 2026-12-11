"""GitHub Actions fixture gateway. This server is only for the isolated debug APK."""

import base64
import json
from html import unescape
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
from datetime import datetime
from zoneinfo import ZoneInfo
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener, urlopen

from pilot_permits import PilotPermits, Rejected
import pilot_academic

GATEWAY = "http://127.0.0.1:54321"
DEBUG_PORT = 54329
CONTAINER = "supabase_db_gd-mobile-auth-test"
MAX_ASSIGNMENTS = 200


class RejectRedirects(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def database_api(key, path, *, token=None, data=None, method=None):
    headers = {"apikey": key, "Authorization": "Bearer " + (token or key)}
    payload = None
    if data is not None:
        payload = json.dumps(data).encode()
        headers["Content-Type"] = "application/json"
    try:
        request = Request(GATEWAY + path, data=payload, headers=headers, method=method)
        with build_opener(RejectRedirects()).open(request, timeout=5) as response:
            body = response.read(1024 * 1024 + 1)
            if len(body) > 1024 * 1024:
                raise Rejected(502)
            return json.loads(body) if body else None
    except HTTPError as error:
        if path == "/rest/v1/rpc/guardar_asistencia_horario":
            detail = json.loads(error.read(8192))
            if detail.get("code") in {"40001", "23505"}:
                raise Rejected(409) from None
        raise Rejected(error.code if error.code in {400, 401, 403} else 502) from None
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


def serve(key, signing_key, short_grant_marker):
    permits = PilotPermits(signing_key)

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            result = None
            try:
                if self.path == "/login":
                    credentials = self.read_payload()
                    email, password = credentials["email"], credentials["password"]
                    if not re.fullmatch(r"mobile-qa-(one|two|academic-peer-updated|academic-peer|academic|no-role|revoked|inactive)@example\.test", email, re.I):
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
                elif self.path in {"/validate", "/logout", "/permit/challenge", "/permit/issue",
                                   "/academic/agenda", "/academic/clase", "/academic/submit"}:
                    authorization = self.headers.get("Authorization", "")
                    if not authorization.startswith("Bearer ") or not 8 < len(authorization) <= 8192:
                        raise Rejected(401)
                    token = authorization[len("Bearer "):]
                    if self.path == "/logout":
                        database_api(key, "/auth/v1/logout?scope=local", token=token, data={})
                    else:
                        profile = identity(key, token)
                        if self.path.startswith("/academic/"):
                            result = pilot_academic.dispatch(
                                lambda path, **args: database_api(key, path, token=token, **args),
                                lambda table, **args: catalog(key, token, table, **args),
                                self.path, profile, self.read_payload())
                        elif self.path == "/validate":
                            result = profile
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
            except (ValueError, KeyError, TypeError):
                status = 400
            self.send_response(status)
            self.send_header("Cache-Control", "no-store")
            if result is not None:
                data = json.dumps(result).encode()
                self.send_header("Content-Type", "application/json")
                self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            if result is not None:
                self.wfile.write(data)

        def read_payload(self):
            length = int(self.headers.get("Content-Length", "0"))
            if not 0 < length <= 8192:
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


def provision(config, fixture):
    accounts = {}
    integration = os.environ.get("GITHUB_REF") == "refs/heads/feature/mobile-m24-integration"
    names = ["one", "two", "no-role", "revoked", "inactive"]
    if integration:
        names.extend(("academic", "academic-peer"))
    lab_password = os.environ.pop("M243_TEACHER_PASSWORD", None)
    if lab_password is not None and (not integration or not 20 <= len(lab_password) <= 96):
        raise RuntimeError("El laboratorio necesita una contraseña docente sintética de 20 a 96 caracteres")
    for name in names:
        password = lab_password if lab_password is not None and name == "academic" else secrets.token_urlsafe(32)
        account = {"email": f"mobile-qa-{name}@example.test", "password": password}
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
    assignments = [("one", "math"), ("two", "lang"), ("revoked", "math")]
    if integration:
        assignments.extend((("academic", "math"), ("academic-peer", "lang")))
    for name, subject in assignments:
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
    if integration:
        accounts["academicDate"] = pilot_academic.seed(sql, accounts["academic"]["userId"])
    public = config["ANON_KEY"]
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


def verify_academic(config, fixture):
    accounts = json.loads(fixture.read_text())
    day = accounts["academicDate"]
    key = config["ANON_KEY"]
    first = accounts["academic"]
    def sign_in(account):
        return database_api(key, "/auth/v1/token?grant_type=password",
            data={field: account[field] for field in ("email", "password")})["access_token"]
    one, two = sign_in(first), sign_in(accounts["two"])

    def call(token, operation, payload):
        profile = identity(key, token)
        return pilot_academic.dispatch(
            lambda path, **args: database_api(key, path, token=token, **args),
            lambda table, **args: catalog(key, token, table, **args),
            "/academic/" + operation, profile, payload)

    def denied(status, token, operation, body):
        try:
            call(token, operation, body)
        except Rejected as failure:
            assert failure.status == status
        else:
            raise AssertionError("La operación negativa debía rechazarse")

    calendar = pilot_academic.date.fromisoformat(day)
    for offset, minutes in ((0, 45), (1, 40), (2, 50)):
        at = (calendar + pilot_academic.timedelta(days=offset)).isoformat()
        rows = call(one, "agenda", {"fecha": at})["clases"]
        assert [row["ordinal"] for row in rows] == [1, 2]
        assert all(row["fin"] - row["inicio"] == minutes for row in rows)
        assert rows[0]["pausas"][0]["fin"] - rows[0]["pausas"][0]["inicio"] == 30
    exception = (calendar + pilot_academic.timedelta(days=3)).isoformat()
    suspended = call(one, "agenda", {"fecha": exception})["clases"]
    assert len(suspended) == 2 and all(row["suspendida"] and not row["habilitada"] for row in suspended)
    next_monday = (calendar + pilot_academic.timedelta(days=7)).isoformat()
    newer = call(one, "agenda", {"fecha": next_monday})["clases"]
    assert len(newer) == 2 and all(row["fin"] - row["inicio"] == 50 for row in newer)
    monday = call(one, "agenda", {"fecha": day})["clases"]
    assert [row["estado_asistencia"] for row in monday] == ["con_marcas", "sin_sesion"]
    assert {row["bloque_id"] for row in monday}.isdisjoint(row["bloque_id"] for row in newer)
    address = {"periodo": "mobile-period", "bloque": monday[0]["bloque_id"], "fecha": day}
    detail = call(one, "clase", address)
    official = detail["oficial"]
    assert official["id"] == monday[0]["sesion_id"] and official["hora"] == 1
    assert official["revision"] == 1 and official["marcas_asistencia"] == [
        {"estado": "FI", "observacion": "", "matricula_id": "mobile-enrollment"},
    ]
    traditional = catalog(key, one, "sesiones_asistencia", periodo_id="eq.mobile-period",
                          fecha="eq." + day, select="id,revision")
    assert traditional == [{"id": official["id"], "revision": 1}]
    denied(403, two, "clase", address)
    submitted = {**address, "asignacion": "mobile-assignment-academic", "id": official["id"],
                 "accion": "marcar", "revision": 0, "marcas": {"mobile-enrollment": {"estado": "P", "observacion": ""}}}
    denied(409, one, "submit", submitted)
    sql("update public.periodos_lectivos set estado='cerrado' where id_periodo='mobile-period'")
    denied(403, one, "submit", {**submitted, "revision": 1})
    sql("update public.periodos_lectivos set estado='activo' where id_periodo='mobile-period'")
    sql("update public.asignaciones_docente set activo=false where id_asignacion='mobile-assignment-academic'")
    assert call(one, "agenda", {"fecha": day})["clases"] == []
    denied(403, one, "clase", address)
    sql("update public.asignaciones_docente set activo=true where id_asignacion='mobile-assignment-academic'")
    if datetime.now(ZoneInfo("America/Guayaquil")).date() < calendar:
        verify_transfer(key, config, one, official["id"], lambda: call(one, "clase", address))
    else:
        raise AssertionError("El ensayo necesita una clase futura para comprobar el traslado.")
    print("M2.4.2: 40/45/50 minutos, recreo, excepción, sesión oficial, cierre, asignación e historial de traslado.")


def verify_transfer(key, config, token, original_session, read_class):
    credentials = {"email": "m242-rector@example.test", "password": secrets.token_urlsafe(32)}
    administrator = database_api(config["SERVICE_ROLE_KEY"], "/auth/v1/admin/users", data={
        **credentials, "email_confirm": True,
    })
    account = administrator["id"]
    if not re.fullmatch(r"[0-9a-f-]{36}", account):
        raise RuntimeError("Identificador de fixture inválido")
    sql(f"""
      insert into private.user_roles(user_id,role) values ('{account}','admin_general');
      insert into public.paralelos(id_paralelo,nombre) values ('mobile-b','Traslado QA');
    """)
    admin_token = database_api(key, "/auth/v1/token?grant_type=password", data=credentials)["access_token"]
    today = datetime.now(ZoneInfo("America/Guayaquil")).date().isoformat()
    applied = database_api(key, "/rest/v1/rpc/gestionar_vigencia_matricula", token=admin_token, data={
        "p_matricula": "mobile-enrollment", "p_periodo": "mobile-period", "p_curso": "mobile-course",
        "p_paralelo": "mobile-a", "p_accion": "trasladar", "p_fecha_efectiva": today,
        "p_curso_destino": "mobile-course", "p_paralelo_destino": "mobile-b",
    })
    assert applied is True
    canonical = catalog(key, token, "sesiones_asistencia", id="eq." + original_session,
        select="id,paralelo_id,marcas_asistencia(matricula_id,estado)")
    assert canonical == [{"id": original_session, "paralelo_id": "mobile-a",
                          "marcas_asistencia": [{"matricula_id": "mobile-enrollment", "estado": "FI"}]}]
    previous_student = next(student for student in read_class()["alumnos"] if student["id"] == "mobile-enrollment")
    assert previous_student["editable"] is False and previous_student["vigencias"][0]["hasta"] == today



def capture_auth_mail(recipient, kind):
    mailpit = "http://127.0.0.1:54324/api/v1"
    for _ in range(30):
        with urlopen(mailpit + "/messages", timeout=5) as response:
            messages = json.load(response)["messages"] or []
        for message in messages:
            if not any(item["Address"] == recipient for item in message["To"]):
                continue
            with urlopen(mailpit + "/message/" + message["ID"], timeout=5) as response:
                content = unescape(json.load(response)["HTML"])
            for link in re.findall(r'https?://[^\s"<]+', content):
                query = parse_qs(urlsplit(link).query)
                if query.get("type") == [kind] and query.get("token"):
                    return query["token"][0]
        time.sleep(1)
    raise RuntimeError("Mailpit no recibió el mensaje Auth esperado")


def renew_academic_credentials(config, fixture):
    accounts = json.loads(fixture.read_text())
    teacher = accounts["academic-peer"]
    key = config["ANON_KEY"]
    original_email = teacher["email"]
    old_password = teacher["password"]
    sign_in = "/auth/v1/token?grant_type=password"
    authentic = database_api(key, sign_in, data={"email": original_email, "password": old_password})
    updated_email = "mobile-qa-academic-peer-updated@example.test"
    database_api(key, "/auth/v1/user", token=authentic["access_token"], method="PUT", data={"email": updated_email})
    assert database_api(key, "/auth/v1/user", token=authentic["access_token"])["email"] == original_email
    for recipient in (original_email, updated_email):
        otp = capture_auth_mail(recipient, "email_change")
        database_api(key, "/auth/v1/verify", data={"token_hash": otp, "type": "email_change"})
    updated = database_api(key, sign_in, data={"email": updated_email, "password": old_password})
    assert identity(key, updated["access_token"])["userId"] == teacher["userId"]
    database_api(key, "/auth/v1/recover", data={"email": updated_email})
    recovery = capture_auth_mail(updated_email, "recovery")
    verified = database_api(key, "/auth/v1/verify", data={"token_hash": recovery, "type": "recovery"})
    assert verified["user"]["id"] == teacher["userId"]
    password = secrets.token_urlsafe(32)
    database_api(key, "/auth/v1/user", token=verified["access_token"], method="PUT", data={"password": password})
    try:
        database_api(key, sign_in, data={"email": updated_email, "password": old_password})
    except Rejected as failure:
        assert failure.status == 400
    else:
        raise AssertionError("Auth aceptó la contraseña anterior")
    accounts["academic-peer"] = {**teacher, "email": updated_email, "password": password}
    fixture.write_text(json.dumps(accounts), encoding="utf-8")
    print("M2.4.2: doble confirmación y recuperación ejercitadas en Auth y Mailpit desechables.")


if __name__ == "__main__":
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise SystemExit("Este fixture solo se ejecuta en el runner aislado.")
    action, config_path, *args = sys.argv[1:]
    config = json.loads(Path(config_path).read_text())
    reported = urlsplit(config.get("API_URL", config.get("REST_URL", "")))
    if reported.scheme != "http" or reported.hostname not in {"127.0.0.1", "localhost"} or reported.port != 54321:
        raise SystemExit("La API del runner debe estar en loopback.")
    if action == "provision":
        provision(config, Path(args[0]))
    elif action == "verify-academic":
        verify_academic(config, Path(args[0]))
    elif action == "renew-academic-credentials":
        renew_academic_credentials(config, Path(args[0]))
    elif action == "serve":
        serve(config["ANON_KEY"], Path(args[0]), Path(config_path).with_name("ui-short-grant"))
    else:
        raise SystemExit("Acción desconocida")
