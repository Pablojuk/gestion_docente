"""Matriz HTTP con GoTrue, portal, PostgREST y datos ficticios de la suite académica."""
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import time
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

from playwright.sync_api import sync_playwright

cfg = json.loads((Path(os.environ["GD_TEST_DIR"]) / "status.json").read_text())
base = (cfg.get("API_URL") or cfg["REST_URL"].removesuffix("/rest/v1")).rstrip("/")
assert base == "http://127.0.0.1:54321"
assert os.environ["GD_TEST_CONTAINER"] == "supabase_db_gd-remediation-test"
portal_url = "http://127.0.0.1:4191"
callback = "ec.edu.ueeh.gestiondocente.pruebas://auth/callback"
public = cfg["ANON_KEY"]
service = cfg["SERVICE_ROLE_KEY"]
section = 0


def ok(message):
    global section
    section += 1
    print(f"ok {section} - {message}")


def api(path, body=None, token=None, expected=(200,), form=False, method=None):
    headers = {"apikey": service if token == service else public}
    if token:
        headers["Authorization"] = "Bearer " + token
    payload = None
    if body is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded" if form else "application/json"
        payload = (urlencode(body) if form else json.dumps(body)).encode()
    req = Request(base + path, headers=headers, data=payload, method=method)
    try:
        with urlopen(req, timeout=15) as response:
            status, raw = response.status, response.read()
    except HTTPError as error:
        status, raw = error.code, error.read()
    data = json.loads(raw) if raw else None
    if status not in expected:
        # Nunca se imprimen tokens ni correos.
        error_code = data.get("code", data.get("error", "")) if isinstance(data, dict) else ""
        detail = data.get("message", "")[:240] if isinstance(data, dict) and path.startswith("/rest/v1/") else ""
        raise AssertionError(f"{path.split('?')[0]}: HTTP {status}, esperado {expected}; código {error_code} {detail}")
    return data


def sql(query):
    res = subprocess.run(
        ["docker", "exec", "-i", os.environ["GD_TEST_CONTAINER"],
         "psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres"],
        input=query, text=True, capture_output=True,
    )
    if res.returncode:
        raise RuntimeError("Falló el SQL del fixture OAuth: " + res.stderr.strip())
    return res.stdout.strip()


def rpc(name, body, token, expected=(200,)):
    return api("/rest/v1/rpc/" + name, body, token, expected)


def parse_claims(token):
    # Las claims solo son evidencia. Las solicitudes se verifican en los servicios reales.
    body = token.split(".")[1]
    return json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))


def new_client():
    value = api("/auth/v1/admin/oauth/clients", {
        "client_name": "Gestión Docente Android QA",
        "client_type": "public",
        "token_endpoint_auth_method": "none",
        "redirect_uris": [callback],
        "grant_types": ["authorization_code", "refresh_token"],
    }, service, (201,))
    client_id = value.get("client_id") or value.get("id")
    assert re.fullmatch(r"[a-f0-9-]{36}", client_id)
    assert not value.get("client_secret")
    return client_id


def new_account(name, roles, teacher_id=None):
    credentials = {"email": f"android-{name}@example.test", "password": secrets.token_urlsafe(28)}
    user = api("/auth/v1/admin/users", {**credentials, "email_confirm": True}, service)
    actor = user["id"]
    assert re.fullmatch(r"[0-9a-f-]{36}", actor)
    values = ",".join(f"('{actor}','{role}')" for role in roles)
    sql(f"insert into private.user_roles (user_id,role) values {values};")
    if teacher_id:
        sql(f"update public.docentes set user_id='{actor}' where id_docente='{teacher_id}';")
    return actor, credentials


def begin(browser, credentials):
    verifier = secrets.token_urlsafe(32)
    state = secrets.token_urlsafe(32)
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip("=")
    params = urlencode({"redirect_uri": callback, "state": state, "code_challenge": challenge})
    page = browser.new_page()
    try:
        page.goto(portal_url + "/start?" + params)
        page.get_by_label("Correo institucional").fill(credentials["email"])
        page.get_by_label("Contraseña").fill(credentials["password"])
        page.get_by_role("button", name="Autorizar acceso docente").click()
        link = page.get_by_role("link", name="Volver a Gestión Docente")
        try:
            link.wait_for(timeout=15_000)
        except Exception as error:
            status = page.locator("#status").text_content(timeout=2_000)
            raise AssertionError(f"El portal no devolvió el código OAuth: {status}") from error
        redirect = urlsplit(link.get_attribute("href"))
        assert f"{redirect.scheme}://{redirect.netloc}{redirect.path}" == callback
        query = parse_qs(redirect.query)
        assert query["state"] == [state]
        return {
            "client_id": client, "grant_type": "authorization_code", "redirect_uri": callback,
            "code": query["code"][0], "code_verifier": verifier,
        }
    finally:
        page.close()


def exchange(fields, expected=(200,)):
    return api("/auth/v1/oauth/token", fields, expected=expected, form=True)


print("TAP version 13")
client = new_client()
sql(f"insert into private.android_oauth_client (client_id) values ('{client}');")
teacher_id, teacher = new_account("docente", ["docente"], "qa-doc1")
dual_id, dual = new_account("dual", ["docente", "admin_institucional"], "qa-doc2")
_, admin = new_account("admin", ["admin_institucional"])
with subprocess.Popen(
    ["node", "android-native/security-lab/portal/server.mjs"],
    env={**os.environ, "GD_AUTH_PUBLIC_ORIGIN": portal_url, "GD_SUPABASE_URL": base,
         "GD_SUPABASE_PUBLIC_KEY": public, "GD_ANDROID_CLIENT_ID": client,
         "GD_ANDROID_REDIRECT_URI": callback, "GD_AUTH_LOOPBACK": "1"},
) as portal:
    try:
        for _ in range(40):
            try:
                with urlopen(portal_url + "/escudo.png", timeout=2) as response:
                    assert response.read(8) == b"\x89PNG\r\n\x1a\n"
                break
            except URLError:
                time.sleep(0.25)
        else:
            raise RuntimeError("El portal OAuth no arrancó")
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True)
            wrong_pkce = begin(browser, teacher)
            exchange({**wrong_pkce, "code_verifier": secrets.token_urlsafe(32)}, (400,))
            teacher_session = exchange(begin(browser, teacher))
            dual_grant = begin(browser, dual)
            dual_session = exchange(dual_grant)
            exchange(dual_grant, (400,))
            ok("Portal real, OAuth con PKCE, verificador incorrecto y reutilización de código rechazados")
            exchange(begin(browser, admin), (400, 403))
            ok("Administrador sin rol docente rechazado por el servidor al emitir la sesión")
            browser.close()
    finally:
        portal.terminate()

teacher_token = teacher_session["access_token"]
dual_token = dual_session["access_token"]
dual_web = api("/auth/v1/token?grant_type=password", dual)["access_token"]
web_claims = parse_claims(dual_web)
native_claims = parse_claims(dual_token)
assert native_claims["role"] == "android_docente" and native_claims["client_id"] == client
assert web_claims["role"] == "authenticated" and "client_id" not in web_claims
assert web_claims["sub"] == native_claims["sub"] == dual_id
assert web_claims["session_id"] != native_claims["session_id"]
for token, actor, teacher_code in [(teacher_token, teacher_id, "qa-doc1"), (dual_token, dual_id, "qa-doc2")]:
    assert rpc("roles_de_sesion", {}, token) == [{"role": "docente"}]
    identity = rpc("identificar_sesion_android", {}, token)
    assert (identity["id"], identity["teacher_id"]) == (actor, teacher_code)
    assignments = api("/rest/v1/asignaciones_docente?select=docente_id,curso:cursos(nombre),paralelo:paralelos(nombre),materia:asignaturas(nombre)", token=token)
    assert {row["docente_id"] for row in assignments} == {teacher_code}
    assert all(row["curso"] and row["paralelo"] and row["materia"] for row in assignments)
    assert api("/rest/v1/docentes?select=id_docente", token=token) == [{"id_docente": teacher_code}]
    assert isinstance(api("/rest/v1/historial_documental?select=id", token=token), list)
assert {row["role"] for row in rpc("roles_de_sesion", {}, dual_web)} == {"docente", "admin_institucional"}
assert {row["docente_id"] for row in api("/rest/v1/asignaciones_docente?select=docente_id", token=dual_web)} >= {"qa-doc1", "qa-doc2"}
assert rpc("verificar_sesion_cuenta", {
    "p_usuario": dual_id, "p_sesion": web_claims["session_id"], "p_admin": True,
}, service) is True
assert rpc("verificar_sesion_cuenta", {
    "p_usuario": dual_id, "p_sesion": native_claims["session_id"], "p_admin": True,
}, service) is False
ok("Una identidad, dos sesiones independientes y permisos web conservados para la cuenta dual")

common = {"p_periodo": "qa-period", "p_curso": "CUR-001", "p_paralelo": "qa-a", "p_asignatura": "ASIG-001"}
assert any(row["id"] == "qa-m1" for row in rpc("listar_nomina_asistencia", common, teacher_token))
rpc("listar_nomina_asistencia", {**common, "p_asignatura": "ASIG-002"}, teacher_token, (403,))
assert "filas" in rpc("consultar_cierre_android", common, teacher_token)
rpc("consultar_cierre_android", {**common, "p_asignatura": "ASIG-002"}, teacher_token, (403,))
report = {"p_matricula": "qa-m1", "p_trimestre": "qa-t1", "p_asignatura": "ASIG-001", "p_accion": "vista"}
assert "informe" in rpc("gestionar_detalle_notas", report, teacher_token)
rpc("gestionar_detalle_notas", {**report, "p_asignatura": "ASIG-002"}, teacher_token, (403,))
api("/rest/v1/account_security_audit?select=*", token=dual_token, expected=(401, 403, 404))
api("/rest/v1/asignaciones_docente?docente_id=eq.qa-doc2", {"activo": False}, dual_token,
    (401, 403), method="PATCH")
rpc("assign_user_role", {"_user_id": dual_id, "_role": "admin_general", "_is_active": True},
    dual_token, (401, 403, 404))
rpc("gestionar_cierre_anual", {**common, "p_accion": "cerrar"}, dual_token, (401, 403, 404))
api("/auth/v1/user", {"data": {"qa_android": True}}, dual_token, (401, 403), method="PUT")
api("/functions/v1/account-management", {"action": "inspect", "user_id": teacher_id}, dual_token, (401, 403))
scope_check = sql("""select not pg_has_role('android_docente','authenticated','USAGE')
  and not pg_has_role('android_docente','service_role','USAGE')
  and not has_schema_privilege('android_docente','auth','USAGE')
  and not has_function_privilege('android_docente',
    'public.verificar_sesion_cuenta(uuid,uuid,boolean)','EXECUTE')
  and not has_table_privilege('android_docente','public.asignaciones_docente','INSERT,UPDATE,DELETE')
  and not has_function_privilege('android_docente',
    'public.gestionar_cierre_anual(text,text,text,text,text,integer,jsonb,text)','EXECUTE');""")
assert scope_check == "t"
ok("RLS, nóminas, informes y cierre anual docente respetan las asignaciones; ACL y Edge restringen administración")

monday = sql("select (date_trunc('week',now() at time zone 'America/Guayaquil')::date)::text")
classes = rpc("consultar_horario", {"p_periodo": "qa-period", "p_desde": monday, "p_hasta": monday}, teacher_token)
assert classes
slot = classes[0]
session_id = slot["sesion_id"]
before = api(f"/rest/v1/sesiones_asistencia?select=revision&id=eq.{session_id}", token=teacher_token)[0]
attendance = {"p_bloque": slot["bloque_id"], "p_fecha": monday, "p_id": session_id,
              "p_accion": "marcar", "p_revision": before["revision"],
              "p_marcas": {"qa-m1": {"estado": "P", "observacion": ""}}}
assert rpc("guardar_asistencia_horario", attendance, teacher_token) == attendance["p_revision"] + 1
rows = api("/rest/v1/sesiones_asistencia?select=id,revision,marcas_asistencia(matricula_id,estado)",
           token=teacher_token)
assert any(row["id"] == slot["sesion_id"] and row["marcas_asistencia"] for row in rows)
sheet = api("/rest/v1/cuadernos_por_insumos?select=revision,insumos,notas,mejoras,proyecto_individual"
            "&periodo_id=eq.qa-period&trimestre_id=eq.qa-t1&curso_id=eq.CUR-001"
            "&paralelo_id=eq.qa-a&asignatura_id=eq.ASIG-001", token=teacher_token)[0]
write = {**common, "p_trimestre": "qa-t1", "p_revision": sheet["revision"],
         "p_insumos": sheet["insumos"], "p_notas": sheet["notas"]}
assert rpc("guardar_cuaderno_por_insumos", write, teacher_token) == sheet["revision"] + 1
rpc("guardar_cuaderno_por_insumos", {**write, "p_asignatura": "ASIG-002"}, teacher_token, (403,))
ok("Lectura y guardado HTTP reales de asistencia y cuaderno; escritura en alcance ajeno rechazada")

refresh = {"grant_type": "refresh_token", "client_id": client, "refresh_token": dual_session["refresh_token"]}
api("/auth/v1/token?grant_type=refresh_token", {"refresh_token": refresh["refresh_token"]}, expected=(400, 401, 403))
fresh = exchange(refresh)
claims = parse_claims(fresh["access_token"])
assert claims["role"] == "android_docente" and claims["session_id"] == native_claims["session_id"]
rpc("revocar_sesion_android", {}, fresh["access_token"], (200, 204))
rpc("identificar_sesion_android", {}, fresh["access_token"], (403,))
assert api("/rest/v1/docentes?select=id_docente", token=fresh["access_token"]) == []
exchange({**refresh, "refresh_token": fresh["refresh_token"]}, (400, 401, 403))
assert "admin_institucional" in {row["role"] for row in rpc("roles_de_sesion", {}, dual_web)}
sql(f"update private.user_roles set is_active=false where user_id='{teacher_id}' and role='docente';")
rpc("identificar_sesion_android", {}, teacher_token, (403,))
assert api("/rest/v1/asignaciones_docente?select=id_asignacion", token=teacher_token) == []
ok("Renovación conserva alcance; cierre local y cambio de rol bloquean acceso sin cerrar sesión web")
sql(f"update private.user_roles set is_active=true where user_id='{teacher_id}' and role='docente';")
assert rpc("identificar_sesion_android", {}, teacher_token)["id"] == teacher_id
api(f"/auth/v1/admin/oauth/clients/{client}", token=service, expected=(204,), method="DELETE")
rpc("identificar_sesion_android", {}, teacher_token, (403,))
assert api("/rest/v1/asignaciones_docente?select=id_asignacion", token=teacher_token) == []
assert "admin_institucional" in {row["role"] for row in rpc("roles_de_sesion", {}, dual_web)}
ok("La baja del cliente OAuth revoca el acceso a la API incluso con un token aún vigente")
print(f"1..{section}")
