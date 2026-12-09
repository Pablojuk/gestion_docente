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


def api(path, token=None, method="GET", data=None, code=200):
    key = service if token == service else public
    headers = {"apikey": key, "Authorization": "Bearer " + (token or key)}
    if isinstance(data, bytes):
        payload = data
        headers["Content-Type"] = "image/png"
    else:
        payload = json.dumps(data).encode() if data is not None else None
        headers["Content-Type"] = "application/json"
    try:
        with urlopen(Request(base + path, data=payload, headers=headers, method=method), timeout=15) as response:
            status, body = response.status, response.read()
    except HTTPError as err:
        status, body = err.code, err.read()
    except URLError as err:
        raise RuntimeError(f"Fallo de transporte en {path}") from err
    if status != code:
        raise RuntimeError(f"{method} {path}: HTTP {status}, esperado {code}")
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
    assert sql("select count(*) from supabase_migrations.schema_migrations") == "47"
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
