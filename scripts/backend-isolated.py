"""Prueba de servicios y restauración. Solo admite la API local del simulacro."""

import base64
from concurrent.futures import ThreadPoolExecutor
import json
from html import unescape
import os
from pathlib import Path
import re
import secrets
import runpy
import subprocess
import sys
import time
from threading import Barrier
from datetime import date, timedelta
from uuid import uuid4
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlsplit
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
        diagnostic = ""
        if sys.argv[1] == "academic" and path.startswith("/rest/v1/"):
            try:
                detail = json.loads(body)
                diagnostic = f" ({detail.get('code', '')}: {detail.get('message', '')})"
            except (ValueError, AttributeError):
                pass
        raise RuntimeError(f"{method} {path}: HTTP {status}, esperado {expected}{diagnostic}")
    return body


def auth_mail_token(email, kind, seen=None):
    # Mailpit is the disposable SMTP catcher. Never follow links or print token data.
    if seen is None:
        seen = set()
    mailpit = "http://127.0.0.1:54324/api/v1"
    for _ in range(30):
        with urlopen(mailpit + "/messages", timeout=5) as reply:
            messages = json.load(reply)["messages"] or []
        for item in messages:
            if item["ID"] in seen or not any(r["Address"] == email for r in item["To"]):
                continue
            with urlopen(mailpit + "/message/" + item["ID"], timeout=5) as reply:
                message = json.load(reply)
            for link in re.findall(r'https?://[^\s"<]+', unescape(message.get("HTML") or message.get("Text") or "")):
                query = parse_qs(urlsplit(link).query)
                if query.get("type") == [kind] and query.get("token"):
                    seen.add(item["ID"])
                    return query["token"][0]
        time.sleep(1)
    raise AssertionError("Mailpit no recibió el mensaje esperado en el tiempo disponible.")


def sql(statement):
    result = subprocess.run(
        ["docker", "exec", "-i", "supabase_db_gd-remediation-test", "psql", "-XAt",
         "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
        input=statement, text=True, check=True, capture_output=True,
    )
    return result.stdout.strip()


def sign_in(account):
    return json.loads(api("/auth/v1/token?grant_type=password", method="POST", data=account))["access_token"]


def academic_postgrest():
    account = {"email": "academico-qa@example.test", "password": secrets.token_urlsafe(28)}
    user = json.loads(api("/auth/v1/admin/users", service, "POST", {**account, "email_confirm": True}))
    assert re.fullmatch(r"[0-9a-f-]{36}", user["id"])
    sql(f"insert into private.user_roles (user_id,role) values ('{user['id']}','admin_general')")
    admin = sign_in(account)
    fields = {"p_matricula": "qa-m1", "p_trimestre": "qa-t1", "p_asignatura": "ASIG-001"}
    cut = {"p_matricula": "qa-m1", "p_corte": "qa-t1"}

    def rpc(name, payload, actor=None):
        response = api("/rest/v1/rpc/" + name, actor, "POST", payload, code=(200, 204))
        return json.loads(response) if response else None

    raw = sql("""select notas#>>'{qa-m1,a}' from public.cuadernos_por_insumos
        where periodo_id='qa-period' and trimestre_id='qa-t1' and asignatura_id='ASIG-001';""")
    assert raw == "740"
    view = rpc("gestionar_detalle_notas", {**fields, "p_accion": "vista"}, admin)
    assert view["informe"]["notas"] == {"a": 740, "p": 800, "e": 900}
    note = rpc("gestionar_detalle_notas", {**fields, "p_accion": "crear", "p_version": view["version"]}, admin)
    cert = rpc("emitir_certificado_compartido", cut, admin)
    published = rpc("leer_detalle_notas", {"p_token": note["token"]})["informe"]
    assert published["estudiante"] == "Prueba, Estudiante Uno"
    assert published["notas"]["a"] == 740
    assert "qa-m2" not in json.dumps(published)
    snapshot = rpc("consultar_certificado_compartido", {"p_token": cert["token"]})["instantanea"]
    assert snapshot["alumno"] == {"id": "alumno", "nombre": published["estudiante"]}
    assert snapshot["grupo"]["paralelo_id"] == "qa-a" and snapshot["periodo"]["id_periodo"] == "qa-period"
    assert next(row["n"] for row in snapshot["puntajes"] if row["id"] == "ASIG-001") == 773
    before_attendance = snapshot.get("asistencia", {}).get("T1", {})
    future_monday = sql("select (date_trunc('week',now() at time zone 'America/Guayaquil')::date+7)::text")
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", future_monday)
    monday = (date.fromisoformat(future_monday) - timedelta(days=14)).isoformat()
    plan = {"inicio": 420, "cantidad": 7, "minutos": 45, "duraciones": {},
            "pausas": [{"tipo": "recreo", "nombre": "", "despues": 4, "minutos": 30}]}
    rules = {"dias": [1, 2, 3, 4, 5], "base": plan, "especiales": {}}
    assignment = sql("select id_asignacion from public.asignaciones_docente where docente_id='qa-doc1' and asignatura_id='ASIG-001' and paralelo_id='qa-a'")
    teacher = {"email": "horario-qa@example.test", "password": secrets.token_urlsafe(28)}
    teacher_user = json.loads(api("/auth/v1/admin/users", service, "POST", {**teacher, "email_confirm": True}))
    teacher_id = teacher_user["id"]
    assert teacher_user["email"] == teacher["email"] and teacher_user["email_confirmed_at"]
    assert re.fullmatch(r"[0-9a-f-]{36}", teacher_id)
    sql(f"""insert into private.user_roles(user_id,role) values ('{teacher_id}','docente');
        update public.docentes set user_id='{teacher_id}' where id_docente='qa-doc1';""")
    edge_account = "/functions/v1/account-management"
    origin = os.environ["GD_TEST_BROWSER_ORIGIN"]
    inspect = {"action": "inspect", "user_id": teacher_id}
    api(edge_account, admin, "POST", inspect, code=403, origin="https://pablojuk.github.io")
    account_view = json.loads(api(edge_account, admin, "POST", inspect, origin=origin, no_store=True))
    assert account_view["email"] == teacher["email"] and account_view["verified"] is True
    assert account_view["email_pending"] is None
    print("M24-A: Auth confirmó el correo y Edge autorizó exclusivamente el origen web del ensayo.")

    enrollment = {"p_matricula": "qa-m1", "p_periodo": "qa-period", "p_curso": "CUR-001", "p_paralelo": "qa-a"}
    rpc("gestionar_vigencia_matricula", {
        **enrollment, "p_accion": "confirmar", "p_fecha_efectiva": "2024-01-01"
    }, admin)
    journey = rpc("guardar_jornada_horario", {
        "p_id": None, "p_revision": None, "p_periodo": "qa-period", "p_serie": None,
        "p_nombre": "Matutina QA", "p_desde": future_monday, "p_hasta": None, "p_configuracion": rules,
    }, admin)
    rpc("activar_jornada_horario", {"p_id": journey["id"], "p_revision": journey["revision"]}, admin)
    rpc("guardar_bloques_horario", {
        "p_jornada": journey["id"], "p_asignacion": assignment, "p_dia": 1, "p_primero": 1,
        "p_ultimo": 2, "p_desde": future_monday, "p_hasta": None, "p_reemplaza": None,
    }, admin)
    # Semilla histórica ficticia. Los RPC de planificación conservan el rechazo retroactivo.
    assert re.fullmatch(r"[0-9a-f-]{36}", journey["id"])
    sql(f'''
        begin;
        update public.jornadas_horario set desde='{monday}' where id='{journey["id"]}';
        update public.horarios_docentes set desde='{monday}' where jornada_id='{journey["id"]}';
        select private.validar_bloque_horario(id) from public.horarios_docentes where jornada_id='{journey["id"]}';
        commit;
    ''')
    subprocess.run(
        [sys.executable, "-u", "tests/regression/browser_live.py"],
        input=json.dumps({"api": base, "key": public, "note": note["token"], "cert": cert["token"],
                          "admin": account, "teacher": teacher, "monday": monday, "origin": origin}),
        text=True, check=True, timeout=160,
    )
    preserved = rpc("consultar_certificado_compartido", {"p_token": cert["token"]})["instantanea"]
    assert preserved == snapshot, "Una modificación de asistencia alteró una instantánea emitida."
    rpc("gestionar_detalle_notas", {**fields, "p_accion": "revocar"}, admin)
    api("/rest/v1/rpc/revocar_enlace_certificado", admin, "POST", cut, code=(200, 204))
    assert rpc("leer_detalle_notas", {"p_token": note["token"]}) is None
    assert rpc("consultar_certificado_compartido", {"p_token": cert["token"]}) is None
    teacher_token = sign_in(teacher)
    actual = rpc("consultar_horario", {"p_periodo": "qa-period", "p_desde": monday, "p_hasta": monday}, teacher_token)
    assert [item["ordinal"] for item in actual] == [1, 2]
    assert all(item["estado_asistencia"] == "con_marcas" for item in actual)
    assert len({item["sesion_id"] for item in actual}) == 2
    first = actual[0]
    revision_query = f"select revision from public.sesiones_asistencia where id='{first['sesion_id']}'"
    revision = int(sql(revision_query))
    assert revision == 2, "El guardado tradicional debe incrementar la revisión de la primera sesión."
    data = {"p_fecha": monday, "p_id": first["sesion_id"], "p_accion": "marcar",
            "p_revision": revision, "p_marcas": {"qa-m1": {"estado": "FI", "observacion": "Comprobación tradicional QA"}}}
    traditional = {**data, "p_periodo": "qa-period", "p_trimestre": "qa-t1", "p_curso": "CUR-001",
                   "p_paralelo": "qa-a", "p_asignatura": "ASIG-001", "p_hora": 1, "p_tema": ""}
    contextual = {**data, "p_bloque": first["bloque_id"]}
    contenders = Barrier(2)
    def concurrent_save(name, body):
        contenders.wait(timeout=5)
        return json.loads(api("/rest/v1/rpc/" + name, teacher_token, "POST", body, code=(200, 500)))
    with ThreadPoolExecutor(max_workers=2) as workers:
        left = workers.submit(concurrent_save, "cambiar_asistencia", traditional)
        right = workers.submit(concurrent_save, "guardar_asistencia_horario", contextual)
        saved = [left.result(), right.result()]
    assert saved.count(revision + 1) == 1
    assert [value["code"] for value in saved if isinstance(value, dict)] == ["40001"]
    assert sql(revision_query) == str(revision + 1)
    assert sql(f"select count(*) from public.marcas_asistencia where sesion_id='{first['sesion_id']}'") == "1"
    print("M24-CON: escrituras concurrentes por ambas vías, una revisión aceptada y una rechazada.")
    new_cert = rpc("emitir_certificado_compartido", cut, admin)
    new_snapshot = rpc("consultar_certificado_compartido", {"p_token": new_cert["token"]})["instantanea"]
    assert new_snapshot["asistencia"]["T1"]["injustificado"] == before_attendance.get("injustificado", 0) + 1
    assert new_snapshot["puntajes"] == snapshot["puntajes"]
    api("/rest/v1/rpc/revocar_enlace_certificado", admin, "POST", cut, code=(200, 204))
    print("M24-DOC aprobado: certificado anterior intacto y nuevo consolidado con los mismos puntajes.")
    sql("update public.periodos_lectivos set estado='cerrado' where id_periodo='qa-period'")
    try:
        for name, params, expected in (
            ("cambiar_asistencia", traditional, "P0001"),
            ("guardar_asistencia_horario", contextual, "42501"),
        ):
            result = json.loads(api("/rest/v1/rpc/" + name, teacher_token, "POST",
                                    {**params, "p_revision": revision + 1}, code=(400, 403)))
            assert result["code"] == expected
        assert sql(revision_query) == str(revision + 1)
    finally:
        sql("update public.periodos_lectivos set estado='activo' where id_periodo='qa-period'")
    print("M24-CIERRE: ambas entradas rechazan cambios en el período cerrado.")
    runpy.run_path("tests/regression/academic_lifecycle.py")["verify_lifecycle"](rpc, api, admin, sql)
    verify_timetable_volume(rpc, admin, future_monday, rules)
    print("API-01 aprobado: Auth y RPC reales, calificación SQL, detalle, certificado, lectura pública y revocación.")


def verify_timetable_volume(rpc, admin, monday, rules):
    # Los seis grupos tienen docentes y paralelos distintos, sin codocencia.
    sql(f"""
      insert into public.periodos_lectivos (id_periodo,anio_inicio,anio_fin,fecha_inicio,fecha_fin)
      values ('qa-volumen',2024,2025,'{monday}','{monday}'::date+31);
      insert into public.docentes(id_docente,nombres,apellidos,identificacion)
      select 'qa-vol-d'||i,'Docente QA',i::text,'QA-VOL-'||i from generate_series(1,6) i;
      insert into public.paralelos(id_paralelo,nombre)
      select 'qa-vol-p'||i,'Volumen QA '||i from generate_series(1,6) i;
      insert into public.asignaciones_docente
        (id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id)
      select 'qa-vol-a'||i,'qa-vol-d'||i,'ASIG-001','CUR-001','qa-vol-p'||i,'qa-volumen'
      from generate_series(1,6) i;
    """)
    journey = rpc("guardar_jornada_horario", {
        "p_id": None, "p_revision": None, "p_periodo": "qa-volumen", "p_serie": None,
        "p_nombre": "Volumen QA", "p_desde": monday, "p_hasta": None, "p_configuracion": rules,
    }, admin)
    rpc("activar_jornada_horario", {"p_id": journey["id"], "p_revision": journey["revision"]}, admin)
    for group in range(1, 7):
        for weekday in range(1, 6):
            rpc("guardar_bloques_horario", {
                "p_jornada": journey["id"], "p_asignacion": f"qa-vol-a{group}", "p_dia": weekday,
                "p_primero": 1, "p_ultimo": 7, "p_desde": monday, "p_hasta": None, "p_reemplaza": None,
            }, admin)
    end = (date.fromisoformat(monday) + timedelta(days=30)).isoformat()
    scope = {"p_periodo": "qa-volumen", "p_desde": monday, "p_hasta": end}
    pages = []
    for offset in (0, 500):
        payload = api(f"/rest/v1/rpc/consultar_horario?limit=500&offset={offset}", admin, "POST", scope)
        pages.append(json.loads(payload))
    assert [len(page) for page in pages] == [500, 466]
    assert len({(event["fecha"], event["bloque_id"]) for page in pages for event in page}) == 966
    print("M24-VOL: 210 bloques, 966 clases en 31 días y dos páginas sin pérdidas ni duplicados.")



phase = sys.argv[1]
if phase == "academic":
    assert os.environ.get("GITHUB_ACTIONS") == "true"
    academic_postgrest()
    sys.exit(0)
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
    allowed_origin = os.environ.get("GD_TEST_BROWSER_ORIGIN", "https://pablojuk.github.io")
    api(account_endpoint, admin_token, "OPTIONS", code=(200, 204), origin=allowed_origin)
    api(account_endpoint, admin_token, "POST", payload, code=403, origin="https://unrelated.example.test")
    api(account_endpoint, admin_token, "POST", payload, origin=allowed_origin, no_store=True)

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

    def manage(action, code=200, operation=None, **extra):
        return json.loads(api(account_endpoint, admin_token, "POST",
                              {"action": action, "reason": "Cuenta sintética para recuperación",
                               "user_id": teacher_id, "operation_id": operation or str(uuid4()), **extra},
                              code=code, no_store=True))

    def roles(token):
        return {row["role"] for row in json.loads(api("/rest/v1/rpc/roles_de_sesion", token))}

    assert roles(teacher_token) == {"docente"}

    def account_status(token):
        return json.loads(api("/rest/v1/rpc/get_current_account_security_status", token))[0]

    suspension = str(uuid4())
    sql(f"""
      create function private.test_delay_fixture_ban() returns trigger language plpgsql as $$
      begin
        if new.id='{teacher_id}'::uuid then perform pg_sleep(1); end if;
        return new;
      end; $$;
      create trigger test_delay_fixture_ban before update of banned_until on auth.users
        for each row execute function private.test_delay_fixture_ban();
    """)
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            first = pool.submit(manage, "suspend", 200, suspension)
            for _ in range(30):
                if sql(f"select exists(select 1 from private.account_operations where id='{suspension}' and finished_at is null)") == "t":
                    break
                time.sleep(0.03)
            opposing = manage("reactivate", 409, str(uuid4()))
            assert opposing["status"] == "busy"
            assert first.result()["status"] == "completed"
    finally:
        sql("""drop trigger test_delay_fixture_ban on auth.users;
            drop function private.test_delay_fixture_ban();""")
    assert manage("suspend", operation=suspension)["status"] == "completed"
    assert manage("suspend", 409, suspension, reason="Otro motivo de prueba")["status"] == "conflict"
    assert sql(f"select count(*) from public.account_security_audit where details->>'operation_id'='{suspension}'") == "1"
    assert account_status(teacher_token)["is_suspended"] is True
    assert roles(teacher_token) == set()
    api("/auth/v1/token?grant_type=password", method="POST", data=teacher, code=400)
    manage("reset_password", code=409)
    manage("reactivate")
    teacher_token = sign_in(teacher)

    sql(f"update public.docentes set correo_contacto=null where user_id='{teacher_id}'")
    assert manage("inspect")["email"] == teacher_email
    api(account_endpoint, teacher_token, "POST", {"action": "inspect", "user_id": teacher_id}, code=403)
    sql(f"update auth.users set recovery_sent_at=now()-interval '2 days' where id='{teacher_id}'")
    reset = str(uuid4())
    sent = manage("reset_password", operation=reset)
    assert sent["status"] == "completed" and not ({"temporary_password", "enlace", "action_link"} & sent.keys())
    assert manage("reset_password", operation=reset)["status"] == "completed"
    token = auth_mail_token(teacher_email, "recovery")
    verified = json.loads(api("/auth/v1/verify", method="POST", data={"token_hash": token, "type": "recovery"}))
    assert verified["user"]["id"] == teacher_id
    api("/auth/v1/verify", method="POST", data={"token_hash": token, "type": "recovery"}, code=(400, 403))
    teacher["password"] = secrets.token_urlsafe(28)
    api("/auth/v1/user", verified["access_token"], "PUT", {"password": teacher["password"]})
    teacher_token = sign_in(teacher)
    assert manage("reconcile_email")["completed"]
    assert sql(f"select correo_contacto from public.docentes where user_id='{teacher_id}'") == teacher_email
    assert sql(f"select count(*) from public.account_security_audit where details->>'operation_id'='{reset}' and action='recovery_requested'") == "1"

    new_teacher_email = "recuperacion-actualizada@example.test"
    assert manage("request_email_change", email=new_teacher_email)["completed"]
    assert manage("inspect")["email"] == teacher_email
    assert json.loads(api("/rest/v1/rpc/mi_cambio_correo_docente", teacher_token)) == new_teacher_email
    manage("reconcile_email", code=409)
    api("/auth/v1/user", teacher_token, "PUT", {"email": new_teacher_email})
    for recipient in (teacher_email, new_teacher_email):
        token = auth_mail_token(recipient, "email_change")
        api("/auth/v1/verify", method="POST", data={"token_hash": token, "type": "email_change"})
    assert manage("reconcile_email")["completed"]
    assert sql(f"select correo_contacto from public.docentes where user_id='{teacher_id}'") == new_teacher_email
    teacher["email"] = new_teacher_email
    token_before_revoke = sign_in(teacher)
    assert manage("revoke_sessions")["completed"]
    assert roles(token_before_revoke) == set()
    api("/rest/v1/docentes?id_docente=eq.doc-recuperacion", admin_token, "DELETE", code=(400, 409))
    sql("insert into public.docentes(id_docente,nombres,apellidos,identificacion) values ('m24-baja','Docente','Sintético','M24-BAJA')")
    api("/rest/v1/docentes?id_docente=eq.m24-baja", admin_token, "DELETE", code=204)
    assert sql("select count(*) from public.docentes where id_docente='m24-baja'") == "0"
    print("restored: correo real capturado, recuperación de un solo uso, reconciliación, revocación y baja segura aprobadas.")

    # Auth, PostgREST y dos sesiones independientes del docente.
    session = json.loads(api("/auth/v1/token?grant_type=password", method="POST", data=teacher))
    tab_token = session["access_token"]
    second = sign_in(teacher)
    rotated = json.loads(api("/auth/v1/token?grant_type=refresh_token", method="POST",
                             data={"refresh_token": session["refresh_token"]}))
    assert roles(rotated["access_token"]) == {"docente"}
    api("/auth/v1/logout?scope=local", rotated["access_token"], "POST", code=204)
    assert roles(tab_token) == set() and roles(second) == {"docente"}
    api("/auth/v1/token?grant_type=refresh_token", method="POST",
        data={"refresh_token": rotated["refresh_token"]}, code=400)
    sql(f"update auth.sessions set not_after=now()-interval '1 second' where user_id='{teacher_id}'")
    assert roles(second) == set()
    new_session = sign_in(teacher)
    sql(f"update private.user_roles set is_active=false where user_id='{teacher_id}' and role='docente'")
    assert roles(new_session) == set()

    expired = json.loads(api("/auth/v1/admin/generate_link", service, "POST",
                             {"type": "recovery", "email": new_teacher_email}))
    sql(f"update auth.users set recovery_sent_at=now()-interval '2 days' where id='{teacher_id}'")
    api("/auth/v1/verify", method="POST",
        data={"token_hash": expired["hashed_token"], "type": "recovery"}, code=(400, 403))

    rector_id = sql("select user_id from private.user_roles where role='admin_general' and is_active")
    assert re.fullmatch(r"[0-9a-f-]{36}", rector_id)
    api("/rest/v1/rpc/assign_user_role", admin_token, "POST",
        {"_user_id": rector_id, "_role": "admin_general", "_is_active": False}, code=(400, 409))
    assert roles(admin_token) == {"admin_general"}
    alternate = {"email": "rector-secundario@example.test", "password": secrets.token_urlsafe(24)}
    alternate_id = json.loads(api("/auth/v1/admin/users", service, "POST",
                                  {**alternate, "email_confirm": True}))["id"]
    api("/rest/v1/rpc/assign_user_role", admin_token, "POST",
        {"_user_id": alternate_id, "_role": "admin_general", "_is_active": True}, code=204)
    alternate_token = sign_in(alternate)

    def retirar(token, target):
        api("/rest/v1/rpc/assign_user_role", token, "POST",
            {"_user_id": target, "_role": "admin_general", "_is_active": False}, code=(204, 400, 403, 409))

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(retirar, admin_token, alternate_id)
        second_change = pool.submit(retirar, alternate_token, rector_id)
        first.result()
        second_change.result()
    assert sum("admin_general" in roles(token) for token in (admin_token, alternate_token)) == 1
    print("restored: concurrencia, auditoría única, último administrador, reconciliación, renovación, revocación y recuperación expirada aprobadas.")
