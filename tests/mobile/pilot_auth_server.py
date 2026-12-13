"""GitHub Actions fixture gateway. This server is only for the isolated debug APK."""

import base64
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


def serve(key, signing_key, short_grant_marker):
    permits = PilotPermits(signing_key)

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
                elif self.path in {"/validate", "/logout", "/permit/challenge", "/permit/issue", "/academic/context", "/academic/sync"}:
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
                        elif self.path == "/academic/sync":
                            payload = self.read_payload(768 * 1024)
                            if set(payload) != {"p_operacion", "p_captura", "p_huella"} or not all(
                                isinstance(value, str) for value in payload.values()
                            ):
                                raise Rejected(400)
                            result = database_api(key, "/rest/v1/rpc/sincronizar_asistencia_android_v1",
                                                  token=token, data=payload)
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
                data = json.dumps(result).encode()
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

def provision(config, fixture):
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


ALLOWED_CI_REFS = {
    "refs/heads/feature/mobile-offline-first",
    "refs/heads/feature/m3-android-diseno",
    "refs/heads/qa/m3-cierre-integrado",
    "refs/heads/feature/m4-sincronizacion-asistencia",
    "refs/heads/feature/m4-sincronizacion-integral",
}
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
    if action == "provision":
        provision(config, target_file)
    else:
        serve(config["ANON_KEY"], target_file, config_file.with_name("ui-short-grant"))
