"""Datos exclusivamente sintéticos para el laboratorio de aceptación."""
import json
from pathlib import Path
import re
import secrets

NAMES = ("one", "two", "rector")
UUID = re.compile(r"[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}")


def seed(campaign, config, sql, atomic_json, private_file, gateway):
    path = campaign.root / "accounts.json"
    if path.exists():
        accounts = json.loads(private_file(path).read_text(encoding="utf-8"))
    else:
        accounts = {name: {"email": f"mobile-qa-{name}@example.test", "password": secrets.token_urlsafe(32)}
                    for name in NAMES}
        atomic_json(path, accounts)

    # El fichero se escribe antes de crear usuarios para reanudar una provisión interrumpida.
    key = config["SERVICE_ROLE_KEY"]
    users = gateway.database_api(key, "/auth/v1/admin/users")["users"]
    by_email = {row["email"]: row["id"] for row in users if row.get("email")}
    if set(by_email) - {row["email"] for row in accounts.values()}:
        raise RuntimeError("La campaña contiene cuentas ajenas al laboratorio.")
    for name in NAMES:
        data = accounts[name]
        expected = f"mobile-qa-{name}@example.test"
        if data["email"] != expected:
            raise RuntimeError("El fichero privado de cuentas no corresponde a la campaña.")
        user_id = by_email.get(expected)
        if user_id is None:
            if "userId" in data:
                raise RuntimeError("Falta una identidad registrada. Restaura el respaldo.")
            user_id = gateway.database_api(key, "/auth/v1/admin/users",
                data={"email": expected, "password": data["password"], "email_confirm": True})["id"]
        if not UUID.fullmatch(user_id) or data.get("userId", user_id) != user_id:
            raise RuntimeError("La identidad sintética cambió.")
        data["userId"] = user_id
        atomic_json(path, accounts)
    if sql("select count(*) from public.trimestres where id_trimestre='m8-trim-3'").strip() == "1":
        return
    one, two, rector = (accounts[name]["userId"] for name in NAMES)
    foundation = f"""
        insert into public.institucion(id_institucion,nombre)
          values ('principal','Institución sintética M2.3')
          on conflict (id_institucion) do update set nombre=excluded.nombre;
        insert into public.cursos(id_curso,nombre,nivel) values ('mobile-course','Curso sintético','EGB');
        insert into public.paralelos(id_paralelo,nombre) values ('mobile-a','Piloto M2.3');
        insert into public.asignaturas(id_asignatura,nombre,codigo) values
          ('mobile-math','Matemática sintética','M23-M'), ('mobile-lang','Lengua sintética','M23-L');
        insert into public.periodos_lectivos(id_periodo,anio_inicio,anio_fin,estado)
          values ('mobile-period',2098,2099,'activo');
        insert into private.user_roles(user_id,role) values
          ('{one}','docente'), ('{two}','docente'), ('{rector}','admin_institucional');
        insert into public.docentes(id_docente,nombres,apellidos,identificacion,user_id) values
          ('mobile-qa-one','Docente','Uno','M8-UNO','{one}'),
          ('mobile-qa-two','Docente','Dos','M8-DOS','{two}'),
          ('mobile-qa-rector','Autoridad','Sintética','M8-RECTOR','{rector}');
        insert into public.asignaciones_docente(id_asignacion,docente_id,asignatura_id,curso_id,paralelo_id,periodo_id) values
          ('mobile-assignment-one','mobile-qa-one','mobile-math','mobile-course','mobile-a','mobile-period'),
          ('mobile-assignment-two','mobile-qa-two','mobile-lang','mobile-course','mobile-a','mobile-period');
    """
    mobile = Path(gateway.__file__).parent
    suites = (mobile / "m4-academic-fixture.sql", mobile / "m6-grade-fixture.sql", Path(__file__).with_name("fixtures.sql"))
    sql("begin;\n" + foundation + "\n".join(path.read_text(encoding="utf-8") for path in suites) + "\ncommit;")


def login(gateway, public_key, account):
    session = gateway.database_api(public_key, "/auth/v1/token?grant_type=password",
                                   data={field: account[field] for field in ("email", "password")})
    if session["user"]["id"] != account["userId"]:
        raise RuntimeError("La identidad sintética no coincide.")
    return session["access_token"]


def grade_scenario(gateway, key, account, revision=None, amount=None):
    if account.get("email") != "mobile-qa-two@example.test":
        raise RuntimeError("El escenario requiere el segundo docente sintético.")
    token = login(gateway, key, account)
    scope = {"p_asignacion": "m6-assignment", "p_trimestre": "m42-trim"}
    student = "m6-student-2"

    def rpc(procedure, data):
        return gateway.database_api(key, "/rest/v1/rpc/" + procedure, token=token, data=data)

    try:
        context = rpc("contexto_calificaciones_android_v1", scope)
        matrix = context["matrix"]
        if revision is not None:
            if revision != matrix["revision"] or amount is None or not 100 <= amount <= 1000:
                raise RuntimeError("Se requiere la revisión oficial actual y una nota entre 100 y 1000 centésimas.")
            matrix["notas"].setdefault(student, {})["aporte-1"] = amount
            result = rpc("guardar_cuaderno_con_proyecto", {
                "p_periodo": context["period"], "p_trimestre": context["term"], "p_curso": context["course"],
                "p_paralelo": context["parallel"], "p_asignatura": context["gradeSubject"], "p_revision": revision,
                "p_insumos": matrix["insumos"], "p_notas": matrix["notas"], "p_mejoras": matrix["mejoras"],
                "p_proyecto_individual": matrix["proyecto_individual"],
            })
            matrix = rpc("contexto_calificaciones_android_v1", scope)["matrix"]
            if result != revision + 1 or matrix["revision"] != result or matrix["notas"][student]["aporte-1"] != amount:
                raise RuntimeError("El contrato oficial no confirmó el resultado.")
        observed = matrix["notas"].get(student, {}).get("aporte-1")
        print(f"{student} · Aporte 1 · R{matrix['revision']} · {observed if observed is not None else 'sin nota'}")
    finally:
        gateway.database_api(key, "/auth/v1/logout?scope=local", token=token, data={})
