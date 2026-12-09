"""Prueba de servicios y restauración. Solo admite la API local del simulacro."""

import base64
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

work = Path(os.environ["GD_TEST_DIR"])
config = json.loads((work / "status.json").read_text())
base = (config.get("API_URL") or config.get("REST_URL", "").removesuffix("/rest/v1")).rstrip("/")
assert urlsplit(base).hostname in {"127.0.0.1", "localhost"}
assert urlsplit(base).port == 54321
assert os.environ["GD_TEST_CONTAINER"] == "supabase_db_gd-remediation-test"
public = config["ANON_KEY"]
service = config["SERVICE_ROLE_KEY"]
credentials = work / "fixture.json"
image = work / "logo.png"


def api(path, token=None, method="GET", data=None, code=200, origin=None, no_store=False):
    key = service if token == service else public
    headers = {"apikey": key, "Authorization": "Bearer " + (token or key)}
    if origin:
        headers["Origin"] = origin
    if method == "OPTIONS":
        headers["Access-Control-Request-Method"] = "POST"
    if isinstance(data, bytes):
        payload = data
        headers["Content-Type"] = "image/png"
    else:
        payload = json.dumps(data).encode() if data is not None else None
        headers["Content-Type"] = "application/json"
    try:
        with urlopen(Request(base + path, data=payload, headers=headers, method=method), timeout=15) as response:
            status, body = response.status, response.read()
            if no_store:
                assert response.headers.get("Cache-Control") == "no-store"
            if origin:
                # Supabase CLI's gateway can supply CORS independently of the Edge handler.
                assert any(value in (origin, "*") for value in
                           response.headers.get_all("Access-Control-Allow-Origin", []))
    except HTTPError as err:
        status, body = err.code, err.read()
    except URLError as err:
        raise RuntimeError(f"Fallo de transporte en {path}") from err
    expected = code if isinstance(code, tuple) else (code,)
    if status not in expected:
        raise RuntimeError(f"{method} {path}: HTTP {status}, esperado {expected}")
    return body


def sql(statement):
    result = subprocess.run(
        ["docker", "exec", "-i", "supabase_db_gd-remediation-test", "psql", "-XAt",
         "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
        input=statement, text=True, check=True, capture_output=True,
    )
    return result.stdout.strip()


def sign_in(account):
    return json.loads(api("/auth/v1/token?grant_type=password", method="POST", data=account))["access_token"]


phase = sys.argv[1]
assert phase in {"initial", "restored"}
path = "/storage/v1/object/identidad-grafica/institucional/00000000-0000-4000-8000-000000000001.png"
public_path = path.replace("/object/", "/object/public/", 1)
if phase == "initial":
    expected = len(list((work / "stack/supabase/migrations").glob("*.sql")))
    assert int(sql("select count(*) from supabase_migrations.schema_migrations")) == expected
    assert sql("select count(*) from auth.users") == "0"
    accounts = {}
    for role in ("rector", "sinrol"):
        account = {"email": role + "@example.test", "password": secrets.token_urlsafe(28)}
        created = json.loads(api("/auth/v1/admin/users", service, "POST", {**account, "email_confirm": True}))
        assert re.fullmatch(r"[0-9a-f-]{36}", created["id"])
        accounts[role] = account
        if role == "rector":
            rector = created["id"]
    credentials.write_text(json.dumps(accounts))
    assert sql("select count(*) from private.user_roles") == "0"
    sql(f"""
      insert into private.user_roles (user_id,role) values ('{rector}','admin_general');
      insert into public.estudiantes (id_estudiante,codigo,apellidos,nombres)
        values ('fixture-a','FIX-A','Prueba','Estudiante');
    """)
    fixture_bytes = base64.b64decode(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jcFkAAAAASUVORK5CYII="
    )
else:
    accounts = json.loads(credentials.read_text())
    fixture_bytes = image.read_bytes()

admin_token = sign_in(accounts["rector"])
user_token = sign_in(accounts["sinrol"])
assert {r["role"] for r in json.loads(api("/rest/v1/my_roles?select=role", admin_token))} == {"admin_general"}
assert json.loads(api("/rest/v1/my_roles?select=role", user_token)) == []
assert len(json.loads(api("/rest/v1/estudiantes?select=id_estudiante", admin_token))) == 1
assert json.loads(api("/rest/v1/estudiantes?select=id_estudiante", user_token)) == []
print(f"{phase}: Auth, continuidad del rol, PostgREST y RLS básicos aprobados.")

for attempt in range(12):
    try:
        payload = {"action": "list", "reason": "Simulacro aislado de respaldo"}
        api("/functions/v1/account-management", admin_token, "POST", payload)
        api("/functions/v1/account-management", user_token, "POST", payload, 403)
        # Un usuario sin rol puede autenticarse, pero no provisionar docentes.
        api("/functions/v1/provision-teacher", user_token, "POST",
            {"docente": "fixture-docente", "correo": "docente@example.test"}, 403)
        break
    except RuntimeError:
        if attempt == 11:
            raise
        time.sleep(5)
print(f"{phase}: Edge Functions verificadas con sesiones sintéticas.")

api(path, service, "POST", fixture_bytes)
found = api(public_path)
assert found == fixture_bytes
if phase == "initial":
    image.write_bytes(found)
    api("/storage/v1/object/identidad-grafica", service, "DELETE",
        {"prefixes": [path.split("/identidad-grafica/", 1)[1]]})
print(f"{phase}: contenido de Storage verificado por comparación de bytes.")


if phase == "restored":
    account_endpoint = "/functions/v1/account-management"
    official_origin = "https://pablojuk.github.io"
    api(account_endpoint, admin_token, "OPTIONS", code=(200, 204), origin=official_origin)
    api(account_endpoint, admin_token, "POST", payload, code=403, origin="https://unrelated.example.test")
    api(account_endpoint, admin_token, "POST", payload, origin=official_origin, no_store=True)

    sql("""insert into public.docentes (id_docente,nombres,apellidos,identificacion)
        values ('doc-recuperacion','Docente','Ficticio','DOC-REC');""")
    teacher_email = "recuperacion@example.test"
    provision = {"docente": "doc-recuperacion", "correo": teacher_email}
    enabled = json.loads(api("/functions/v1/provision-teacher", admin_token, "POST", provision))
    assert enabled["estado"] == "enlace" and enabled["enlace"]
    repeated = json.loads(api("/functions/v1/provision-teacher", admin_token, "POST", provision))
    assert repeated["estado"] == "enlace"
    assert sql("select count(*) from public.account_security_audit where action='teacher_access_enabled'") == "1"
    recovery = json.loads(api("/auth/v1/admin/generate_link", service, "POST",
                              {"type": "recovery", "email": teacher_email}))
    recovery_session = json.loads(api("/auth/v1/verify", method="POST",
                                      data={"token_hash": recovery["hashed_token"], "type": "recovery"}))
    teacher_id = recovery_session["user"]["id"]
    assert re.fullmatch(r"[0-9a-f-]{36}", teacher_id)
    teacher = {"email": teacher_email, "password": secrets.token_urlsafe(28)}
    api("/auth/v1/user", recovery_session["access_token"], "PUT", {"password": teacher["password"]})
    teacher_token = sign_in(teacher)
    assert {r["role"] for r in json.loads(api("/rest/v1/my_roles?select=role", teacher_token))} == {"docente"}

    def manage(action, code=200):
        return json.loads(api(account_endpoint, admin_token, "POST",
                              {"action": action, "reason": "Cuenta sintética para recuperación",
                               "user_id": teacher_id}, code=code, no_store=True))

    def account_status(token):
        return json.loads(api("/rest/v1/rpc/get_current_account_security_status", token))[0]

    manage("suspend")
    assert account_status(teacher_token)["is_suspended"] is True
    api("/auth/v1/token?grant_type=password", method="POST", data=teacher, code=400)
    manage("reset_password", code=409)
    manage("reactivate")
    teacher_token = sign_in(teacher)

    # Inyecta un fallo de escritura en Auth exclusivamente para la cuenta del fixture.
    sql(f"""
      create function private.test_reject_fixture_password() returns trigger language plpgsql as $$
      begin
        if new.id = '{teacher_id}'::uuid then raise exception 'fallo sintético en Auth'; end if;
        return new;
      end; $$;
      create trigger test_reject_fixture_password before update of encrypted_password on auth.users
        for each row execute function private.test_reject_fixture_password();
    """)
    try:
        failed = manage("reset_password", code=500)
        assert "temporary_password" not in failed and "sintético" not in failed["error"]
        assert account_status(teacher_token)["must_change_password"] is True
    finally:
        sql("""drop trigger test_reject_fixture_password on auth.users;
            drop function private.test_reject_fixture_password();""")
    temporary = manage("reset_password")["temporary_password"]
    temporary_token = sign_in({**teacher, "password": temporary})
    assert account_status(temporary_token)["must_change_password"] is True
    teacher["password"] = secrets.token_urlsafe(28)
    api("/auth/v1/user", temporary_token, "PUT", {"password": teacher["password"]})
    api(account_endpoint, temporary_token, "POST",
        {"action": "complete_password_change", "password": teacher["password"]}, no_store=True)
    assert account_status(sign_in(teacher)) == {"is_suspended": False, "must_change_password": False}
    print("restored: alta idempotente, recuperación Auth, suspensión, reactivación y reintento seguro aprobados.")
