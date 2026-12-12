"""Validación integral aislada (Fase B y Fase D) para el candidato web pastel.

Se ejecuta exclusivamente contra la copia efímera local de Supabase en GitHub Actions
y el bundle compilado servido localmente (127.0.0.1).
"""

from datetime import date, timedelta
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import time
import traceback
from urllib.error import HTTPError, URLError
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

from playwright.sync_api import expect, sync_playwright


API = os.environ.get("GD_QA_API", "http://127.0.0.1:54321").rstrip("/")
ORIGIN = os.environ.get("GD_QA_ORIGIN", "http://127.0.0.1:4192").rstrip("/")
APP = ORIGIN + "/gestion_docente/"
CONTAINER = "supabase_db_gd-remediation-test"
ACTIVE_PAGE = None


def track_page(page):
    global ACTIVE_PAGE
    ACTIVE_PAGE = page
    return page


def capture_failure_diagnostics(exc):
    diag_dir = Path("qa-diagnostics")
    diag_dir.mkdir(exist_ok=True)
    tb = traceback.format_exc()
    (diag_dir / "failure-traceback.txt").write_text(tb, encoding="utf-8")
    print(f"[QA-DIAG] Traceback guardado en qa-diagnostics/failure-traceback.txt:\n{tb}", file=sys.stderr, flush=True)

    page = ACTIVE_PAGE
    if page is None or page.is_closed():
        (diag_dir / "failure-dom.json").write_text(json.dumps({"error": repr(exc), "page": None}, indent=2), encoding="utf-8")
        return
    try:
        page.screenshot(path=str(diag_dir / "failure-screenshot.png"), full_page=True)
    except Exception as shot_err:
        print(f"[QA-DIAG] No se pudo capturar screenshot: {shot_err}", file=sys.stderr, flush=True)
    try:
        dom_info = page.evaluate("""() => {
          const ae = document.activeElement;
          const sidebar = document.querySelector('#app-sidebar');
          return {
            url: location.href,
            title: document.title,
            viewport: { innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth },
            activeElement: ae ? {
              tag: ae.tagName,
              id: ae.id || null,
              className: typeof ae.className === 'string' ? ae.className : null,
              ariaLabel: ae.getAttribute('aria-label'),
              text: (ae.textContent || '').trim().slice(0, 120),
              insideSidebar: !!(sidebar && sidebar.contains(ae)),
            } : null,
            sidebar: sidebar ? {
              className: sidebar.className,
              open: sidebar.classList.contains('open'),
              inert: sidebar.hasAttribute('inert'),
              role: sidebar.getAttribute('role'),
            } : null,
            openDialogs: [...document.querySelectorAll('dialog[open]')].map(d => (d.textContent || '').trim().slice(0, 200)),
            alerts: [...document.querySelectorAll('[role="alert"]')].map(a => (a.textContent || '').trim()),
          };
        }""")
        dom_info["error"] = repr(exc)
        (diag_dir / "failure-dom.json").write_text(json.dumps(dom_info, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"[QA-DIAG] Estado DOM y foco:\n{json.dumps(dom_info, ensure_ascii=False, indent=2)}", file=sys.stderr, flush=True)
    except Exception as dom_err:
        print(f"[QA-DIAG] No se pudo inspeccionar DOM: {dom_err}", file=sys.stderr, flush=True)
    try:
        html = page.content()
        (diag_dir / "failure-dom.html").write_text(html, encoding="utf-8")
    except Exception as html_err:
        print(f"[QA-DIAG] No se pudo guardar HTML: {html_err}", file=sys.stderr, flush=True)


def verify_isolation_preconditions():
    assert os.environ.get("GITHUB_ACTIONS") == "true", "Requiere GitHub Actions."
    assert os.environ.get("GD_TEST_CONTAINER") == CONTAINER, "Contenedor aislado requerido."
    assert not os.environ.get("SUPABASE_ACCESS_TOKEN"), "SUPABASE_ACCESS_TOKEN debe estar vacío."
    assert not os.environ.get("SUPABASE_DB_URL"), "SUPABASE_DB_URL debe estar vacío."
    assert urlsplit(API).hostname in {"127.0.0.1", "localhost"} and urlsplit(API).port == 54321
    assert urlsplit(ORIGIN).hostname in {"127.0.0.1", "localhost"}
    config_toml = Path("supabase/config.toml").read_text(encoding="utf-8")
    assert 'project_id = "gd-remediation-test"' in config_toml
    assert not Path("supabase/.temp/project-ref").exists(), "No debe existir supabase/.temp/project-ref."


def load_local_keys():
    work = Path(os.environ["GD_TEST_DIR"])
    status = json.loads((work / "status.json").read_text(encoding="utf-8"))
    return status["ANON_KEY"], status["SERVICE_ROLE_KEY"]


def sql(statement):
    try:
        result = subprocess.run(
            ["docker", "exec", "-i", CONTAINER, "psql", "-XAt",
             "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres"],
            input=statement, text=True, check=True, capture_output=True,
        )
        return result.stdout.strip()
    except subprocess.CalledProcessError as err:
        print(f"[QA-SQL-ERROR] psql exit={err.returncode}\nSTDOUT:\n{err.stdout}\nSTDERR:\n{err.stderr}", file=sys.stderr, flush=True)
        raise


def api(path, anon_key, service_key, token=None, method="GET", data=None, expected=(200,)):
    if token is None:
        assert anon_key != service_key, "anon_key no puede coincidir con service_key."
        key = anon_key
        bearer = anon_key
    else:
        key = service_key if token == service_key else anon_key
        bearer = token
    headers = {"apikey": key, "Authorization": "Bearer " + bearer}
    payload = None
    if data is not None:
        payload = json.dumps(data).encode("utf-8")
        headers["Content-Type"] = "application/json"
    try:
        with urlopen(Request(API + path, data=payload, headers=headers, method=method), timeout=15) as resp:
            status, body = resp.status, resp.read()
    except HTTPError as err:
        status, body = err.code, err.read()
    except URLError as err:
        raise RuntimeError(f"Fallo de transporte en {path}: {err}") from err
    allowed = expected if isinstance(expected, tuple) else (expected,)
    if status not in allowed:
        raise RuntimeError(f"{method} {path}: HTTP {status}, esperado {allowed}, body={body[:300]!r}")
    return status, body


def sign_in(email, password, anon_key, service_key):
    _, body = api(
        "/auth/v1/token?grant_type=password", anon_key, service_key,
        method="POST", data={"email": email, "password": password},
    )
    return json.loads(body)["access_token"]


def seed_synthetic_dataset(anon_key, service_key, *, attendance_only=False):
    print("[QA] Sembrando datos sintéticos en contenedor aislado...", flush=True)
    admin = {"email": "admin-pastel-qa@example.test", "password": secrets.token_urlsafe(24)}
    doc1 = {"email": "doc1-pastel-qa@example.test", "password": secrets.token_urlsafe(24)}
    doc2 = {"email": "doc2-pastel-qa@example.test", "password": secrets.token_urlsafe(24)}

    def create_user(account):
        _, body = api("/auth/v1/admin/users", anon_key, service_key, token=service_key,
                      method="POST", data={**account, "email_confirm": True})
        uid = json.loads(body)["id"]
        assert re.fullmatch(r"[0-9a-f-]{36}", uid)
        return uid

    admin_id = create_user(admin)
    doc1_id = create_user(doc1)
    doc2_id = create_user(doc2)

    week_offset = -7 if attendance_only else 7
    monday = sql(f"select (date_trunc('week', (now() at time zone 'America/Guayaquil'))::date + ({week_offset}))::text")
    assert re.fullmatch(r"\d{4}-\d{2}-\d{2}", monday)

    sql(f"""
    insert into private.user_roles (user_id, role) values
      ('{admin_id}', 'admin_general'),
      ('{doc1_id}', 'docente'),
      ('{doc2_id}', 'docente');

    insert into public.institucion (nombre, codigo_amie, rector, vicerrector)
    values ('Unidad Educativa Pastel QA', '99H99999', 'Rector QA', 'Vicerrector QA')
    on conflict (singleton) do update set
      nombre = excluded.nombre,
      codigo_amie = excluded.codigo_amie,
      provincia = null,
      rector = excluded.rector,
      vicerrector = excluded.vicerrector;

    insert into public.configuracion_sistema (id, escala_minima, escala_maxima, primer_uso_completado)
    values (1, 0, 10, true)
    on conflict (id) do update set
      escala_minima = excluded.escala_minima,
      escala_maxima = excluded.escala_maxima,
      primer_uso_completado = excluded.primer_uso_completado;

    insert into public.cursos (id_curso, nombre, nivel) values
      ('CUR-001', '5to EGB', 'EGB'),
      ('CUR-004', '8vo EGB', 'EGB')
    on conflict (id_curso) do nothing;

    insert into public.paralelos (id_paralelo, nombre) values
      ('qa-a', 'QA A'),
      ('qa-b', 'QA B')
    on conflict (id_paralelo) do update set nombre = excluded.nombre;

    insert into public.asignaturas (id_asignatura, nombre) values
      ('ASIG-001', 'Matemática QA'),
      ('ASIG-002', 'Lengua QA')
    on conflict (id_asignatura) do update set nombre = excluded.nombre;

    delete from public.asignaturas_por_curso where curso_id in ('CUR-001', 'CUR-004');
    insert into public.asignaturas_por_curso (curso_id, asignatura_id) values
      ('CUR-001', 'ASIG-001'),
      ('CUR-004', 'ASIG-002');

    insert into public.periodos_lectivos (id_periodo, anio_inicio, anio_fin, estado, fecha_inicio, fecha_fin) values
      ('qa-period', 2026, 2027, 'activo', '2026-01-01', '2040-06-30')
    on conflict (id_periodo) do update set estado = 'activo', fecha_inicio = '2026-01-01', fecha_fin = '2040-06-30';

    insert into public.trimestres (id_trimestre, periodo_id, numero, nombre, fecha_inicio, fecha_fin) values
      ('qa-t1', 'qa-period', 1, 'Primer Trimestre QA', '2026-01-01', '2040-01-31'),
      ('qa-t2', 'qa-period', 2, 'Segundo Trimestre QA', '2040-02-01', '2040-03-31'),
      ('qa-t3', 'qa-period', 3, 'Tercer Trimestre QA', '2040-04-01', '2040-06-30')
    on conflict (id_trimestre) do nothing;

    insert into public.docentes (id_docente, nombres, apellidos, identificacion, user_id) values
      ('qa-doc1', 'Docente', 'Uno QA', 'QA-DOC-1', '{doc1_id}'),
      ('qa-doc2', 'Docente', 'Dos QA', 'QA-DOC-2', '{doc2_id}')
    on conflict (id_docente) do update set user_id = excluded.user_id;

    insert into public.asignaciones_docente (id_asignacion, docente_id, asignatura_id, curso_id, paralelo_id, periodo_id) values
      ('qa-asig-1', 'qa-doc1', 'ASIG-001', 'CUR-001', 'qa-a', 'qa-period'),
      ('qa-asig-2', 'qa-doc2', 'ASIG-002', 'CUR-004', 'qa-b', 'qa-period')
    on conflict (id_asignacion) do nothing;

    insert into public.estudiantes (id_estudiante, codigo, apellidos, nombres) values
      ('qa-e1', 'QA-E1', 'Prueba', 'Estudiante Uno'),
      ('qa-e2', 'QA-E2', 'Prueba', 'Estudiante Dos')
    on conflict (id_estudiante) do nothing;

    insert into public.matriculas (id_matricula, estudiante_id, curso_id, paralelo_id, periodo_id, estado) values
      ('qa-m1', 'qa-e1', 'CUR-001', 'qa-a', 'qa-period', 'activa'),
      ('qa-m2', 'qa-e2', 'CUR-001', 'qa-a', 'qa-period', 'activa')
    on conflict (id_matricula) do nothing;
    """)

    admin_tok = sign_in(admin["email"], admin["password"], anon_key, service_key)
    for mat in ("qa-m1", "qa-m2"):
        api("/rest/v1/rpc/gestionar_vigencia_matricula", anon_key, service_key, token=admin_tok, method="POST",
            data={"p_matricula": mat, "p_periodo": "qa-period", "p_curso": "CUR-001", "p_paralelo": "qa-a",
                  "p_accion": "confirmar", "p_fecha_efectiva": "2026-01-01"}, expected=(200, 204))

    if attendance_only:
        sql('''
        insert into public.estudiantes (id_estudiante, codigo, apellidos, nombres)
        values ('qa-e3', 'QA-E3', 'Prueba', 'Estudiante Sin Vigencia');
        insert into public.matriculas (id_matricula, estudiante_id, curso_id, paralelo_id, periodo_id, estado)
        values ('qa-m3', 'qa-e3', 'CUR-001', 'qa-a', 'qa-period', 'activa');
        ''')
        assert sql("select count(*) from private.vigencias_asistencia_matricula where matricula_id='qa-m3' and desde is not null") == "0"

    return {"admin": admin, "doc1": doc1, "doc2": doc2, "monday": monday}


def verify_auth_rls_and_isolation(anon_key, service_key, cfg):
    # Confirmar previamente que existen registros sintéticos reales antes de validar RLS
    assert int(sql("select count(*) from public.estudiantes where id_estudiante in ('qa-e1','qa-e2')")) == 2
    assert int(sql("select count(*) from public.matriculas where id_matricula in ('qa-m1','qa-m2')")) == 2
    assert int(sql("select count(*) from public.docentes where id_docente in ('qa-doc1','qa-doc2')")) == 2

    # 1. Anónimo (sin token y exclusivamente con anon_key) rechazado por permisos (401/403, nunca 400 ni 200)
    for path in ("/rest/v1/estudiantes?select=id_estudiante",
                 "/rest/v1/matriculas?select=id_matricula",
                 "/rest/v1/docentes?select=id_docente",
                 "/rest/v1/sesiones_asistencia?select=id",
                 "/rest/v1/marcas_asistencia?select=sesion_id,matricula_id",
                 "/rest/v1/jornadas_horario?select=id",
                 "/rest/v1/horarios_docentes?select=id",
                 "/rest/v1/cuadernos_por_insumos?select=periodo_id,asignatura_id"):
        api(path, anon_key, service_key, token=None, method="GET", expected=(401, 403))
    api("/rest/v1/rpc/consultar_horario", anon_key, service_key, token=None, method="POST",
        data={"p_periodo": "qa-period", "p_desde": cfg["monday"], "p_hasta": cfg["monday"]}, expected=(401, 403))

    # 2. Docente rechazado en operaciones administrativas y aislado sobre registros sintéticos existentes
    doc1_tok = sign_in(cfg["doc1"]["email"], cfg["doc1"]["password"], anon_key, service_key)
    doc2_tok = sign_in(cfg["doc2"]["email"], cfg["doc2"]["password"], anon_key, service_key)

    _, doc2_students = api("/rest/v1/estudiantes?select=id_estudiante", anon_key, service_key, token=doc2_tok, method="GET")
    assert json.loads(doc2_students) == [], f"doc2 leyó estudiantes fuera de su asignación: {doc2_students}"
    _, doc2_enrollments = api("/rest/v1/matriculas?select=id_matricula", anon_key, service_key, token=doc2_tok, method="GET")
    assert json.loads(doc2_enrollments) == [], f"doc2 leyó matrículas fuera de su asignación: {doc2_enrollments}"
    _, doc2_teachers = api("/rest/v1/docentes?select=id_docente", anon_key, service_key, token=doc2_tok, method="GET")
    assert json.loads(doc2_teachers) == [{"id_docente": "qa-doc2"}], f"doc2 vio otros docentes: {doc2_teachers}"

    api("/rest/v1/rpc/guardar_jornada_horario", anon_key, service_key, token=doc1_tok, method="POST",
        data={"p_id": None, "p_revision": None, "p_periodo": "qa-period", "p_serie": None, "p_nombre": "Ilegal",
              "p_desde": cfg["monday"], "p_hasta": None,
              "p_configuracion": {"dias": [1], "base": {"inicio": 420, "cantidad": 6, "minutos": 45, "duraciones": {}, "pausas": []}, "especiales": {}}},
        expected=(401, 403))
    api("/rest/v1/rpc/gestionar_vigencia_matricula", anon_key, service_key, token=doc1_tok, method="POST",
        data={"p_matricula": "qa-m1", "p_periodo": "qa-period", "p_curso": "CUR-001", "p_paralelo": "qa-a",
              "p_accion": "retirar", "p_fecha_efectiva": "2026-02-01"},
        expected=(401, 403))
    status, body = api("/rest/v1/institucion?singleton=eq.true", anon_key, service_key, token=doc1_tok,
                       method="PATCH", data={"nombre": "Alterada"}, expected=(200, 204, 401, 403))
    if status in (200, 204):
        assert sql("select nombre from public.institucion where singleton=true") == "Unidad Educativa Pastel QA"

    # 3. Aislamiento entre docentes: doc2 no ve las clases de doc1
    _, doc2_classes = api("/rest/v1/rpc/consultar_horario", anon_key, service_key, token=doc2_tok, method="POST",
                          data={"p_periodo": "qa-period", "p_desde": cfg["monday"], "p_hasta": cfg["monday"]})
    assert json.loads(doc2_classes) == []
    print("QA-AUTH-RLS: anónimo bloqueado, operaciones admin rechazadas a docente y aislamiento entre docentes verificado.")


def isolated_route(route):
    url = route.request.url
    if url == ORIGIN + "/favicon.ico":
        route.fulfill(status=204, body="")
    elif url.startswith((ORIGIN + "/", API + "/", "data:", "blob:")):
        route.continue_()
    elif url.startswith("https://fonts.googleapis.com/"):
        route.fulfill(status=200, content_type="text/css", body="")
    else:
        route.abort()


def open_module(page, module):
    menu = page.get_by_role("button", name="Abrir menú")
    if menu.is_visible():
        menu.click()
    page.locator(f'[data-module="{module}"]').click()


def login_ui(page, identity):
    page.goto(APP)
    page.get_by_label("Correo electrónico").fill(identity["email"])
    page.get_by_label("Contraseña", exact=True).fill(identity["password"])
    page.get_by_role("button", name="Ingresar").click()
    expect(page.locator('[data-module="horario"]')).to_be_attached()


def check_b1_b2_visual(browser, engine_name, cfg):
    console_errors = []
    page_errors = []

    def attach_error_listeners(page):
        page.on("console", lambda msg: console_errors.append(f"{engine_name}: {msg.text}") if msg.type == "error" else None)
        page.on("pageerror", lambda err: page_errors.append(f"{engine_name}: {err}"))

    # 1. Móvil 390px: B1 buscador + menú móvil + perfil + B2 Configuración contraste
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    ctx.route("**/*", isolated_route)
    page = track_page(ctx.new_page())
    attach_error_listeners(page)
    login_ui(page, cfg["admin"])

    overflow_390 = page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")
    assert overflow_390, f"{engine_name}: overflow horizontal en Dashboard 390px"

    search_input = page.get_by_label("Buscar módulo")
    expect(search_input).to_be_visible()
    assert search_input.get_attribute("placeholder") == "Buscar módulo…"
    metrics = search_input.evaluate("""el => {
      const r = el.getBoundingClientRect();
      return { width: r.width, clientWidth: el.clientWidth, scrollWidth: el.scrollWidth };
    }""")
    assert metrics["clientWidth"] >= 98, f"{engine_name}: buscador móvil demasiado estrecho: {metrics}"
    assert metrics["scrollWidth"] <= metrics["clientWidth"] + 1, f"{engine_name}: texto 'Buscar módulo…' recortado: {metrics}"

    # Probar búsqueda, resultados dentro del viewport y navegación por teclado
    search_input.fill("Config")
    results = page.locator(".search-results")
    expect(results).to_be_visible()
    results_box = results.bounding_box()
    assert results_box and results_box["x"] >= 0 and results_box["x"] + results_box["width"] <= 390.5, f"{engine_name}: resultados fuera de viewport: {results_box}"
    results.get_by_role("button", name="Configuración").click()
    expect(page.get_by_role("heading", name="Configuración institucional")).to_be_visible()
    expect(page.locator(".settings-section-heading").first).to_be_visible()
    assert page.locator('.settings-field input[placeholder="Escribe aquí"]').count() >= 1

    # Probar menú móvil (teclado Escape con foco verificado, ratón y toque) y perfil
    open_menu_btn = page.get_by_role("button", name="Abrir menú")
    close_menu_btn = page.locator("#app-sidebar .sidebar-close")

    open_menu_btn.click()
    expect(page.locator("#app-sidebar.open")).to_be_visible()
    expect(close_menu_btn).to_be_focused()
    assert close_menu_btn.evaluate("el => el === document.activeElement && document.querySelector('#app-sidebar').contains(el)"), \
        f"{engine_name}: Cerrar menú debe tener foco dentro de #app-sidebar"
    page.keyboard.press("Escape")
    expect(page.locator("#app-sidebar.open")).to_have_count(0)
    expect(open_menu_btn).to_be_focused()

    # Cierre por ratón sobre Cerrar menú y devolución de foco
    open_menu_btn.click()
    expect(page.locator("#app-sidebar.open")).to_be_visible()
    expect(close_menu_btn).to_be_focused()
    close_menu_btn.click()
    expect(page.locator("#app-sidebar.open")).to_have_count(0)
    expect(open_menu_btn).to_be_focused()

    # Cierre táctil (tap en backdrop fuera del panel de 300px) y devolución de foco
    open_menu_btn.tap()
    expect(page.locator("#app-sidebar.open")).to_be_visible()
    expect(close_menu_btn).to_be_focused()
    page.locator(".mobile-backdrop.visible").tap(position={"x": 360, "y": 400})
    expect(page.locator("#app-sidebar.open")).to_have_count(0)
    expect(open_menu_btn).to_be_focused()

    page.locator(".top-profile summary").click()
    expect(page.locator(".top-profile[open]")).to_be_visible()
    page.locator(".top-profile summary").click()

    # B2: Contraste WCAG AA (>= 4.5:1) en textos auxiliares y placeholders de Configuración
    contrast_report = page.evaluate("""() => {
      function parseRgb(str) {
        const m = str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)/);
        return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : null;
      }
      function lum([r, g, b]) {
        const a = [r, g, b].map(v => {
          v /= 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        });
        return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
      }
      function ratio(fg) {
        const l1 = lum([255, 255, 255]);
        const l2 = lum(fg);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      }
      const checks = [
        ['section_desc', document.querySelector('.settings-section-heading p')],
        ['subheading', document.querySelector('.settings-subheading span')],
        ['help_note', document.querySelector('.settings-help-note')],
        ['check_small', document.querySelector('.settings-check small')],
      ];
      const out = {};
      for (const [name, el] of checks) {
        const rgb = parseRgb(getComputedStyle(el).color);
        out[name] = { color: getComputedStyle(el).color, ratio: Number(ratio(rgb).toFixed(2)) };
      }
      const inp = document.querySelector('.settings-field input[placeholder="Escribe aquí"]');
      const phColor = getComputedStyle(inp, '::placeholder').color;
      out['placeholder'] = { color: phColor, ratio: Number(ratio(parseRgb(phColor)).toFixed(2)) };
      return out;
    }""")
    for key, val in contrast_report.items():
        assert val["ratio"] >= 4.5, f"{engine_name}: contraste insuficiente en {key}: {val}"
    assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"), f"{engine_name}: overflow en Configuración 390px"
    ctx.close()

    # 2. Tablet 768px y Desktop 1440px sin overflow
    for width, height in ((768, 1024), (1440, 900)):
        c = browser.new_context(viewport={"width": width, "height": height})
        c.route("**/*", isolated_route)
        p = track_page(c.new_page())
        attach_error_listeners(p)
        login_ui(p, cfg["admin"])
        open_module(p, "configuracion")
        expect(p.get_by_role("heading", name="Configuración institucional")).to_be_visible()
        assert p.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"), f"{engine_name}: overflow en {width}px"
        c.close()

    assert not console_errors, f"Errores de consola en {engine_name}: {console_errors}"
    assert not page_errors, f"Errores de página en {engine_name}: {page_errors}"
    print(f"QA-B1-B2-{engine_name.upper()}: buscador 390px sin recorte, contraste AA >= 4.5:1 ({contrast_report}) y 0 errores de consola.")


def verify_plan_editor_and_schedule(browser, anon_key, service_key, cfg):
    print("[QA] Iniciando verify_plan_editor_and_schedule...", flush=True)
    ctx = browser.new_context(viewport={"width": 1440, "height": 900})
    ctx.route("**/*", isolated_route)
    page = track_page(ctx.new_page())
    login_ui(page, cfg["admin"])
    open_module(page, "horario")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_role("button", name="Administrar jornadas y horarios").click()
    panel = page.get_by_role("region", name="Configuración de jornadas")
    panel.get_by_role("button", name="Nueva jornada").click()
    panel.get_by_label("Nombre", exact=True).fill("Jornada PlanEditor QA")
    panel.get_by_label("Vigente desde").fill(cfg["monday"])
    panel.get_by_label("Minutos por clase", exact=True).fill("45")

    panel.locator("summary", has_text="Duración especial de un período").click()
    panel.get_by_label("Período 2", exact=True).fill("40")
    panel.get_by_label("Período 7", exact=True).fill("50")

    panel.get_by_role("button", name="Agregar recreo o bloque").click()
    pausa0 = panel.locator(".horario-pausa").nth(0)
    pausa0.get_by_label("Nombre").fill("Recreo 1")
    pausa0.get_by_label("Ubicación").select_option("3")
    pausa0.get_by_label("Minutos").fill("20")

    panel.get_by_role("button", name="Agregar recreo o bloque").click()
    pausa1 = panel.locator(".horario-pausa").nth(1)
    pausa1.get_by_label("Nombre").fill("Pausa 7")
    pausa1.get_by_label("Ubicación").select_option("7")
    pausa1.get_by_label("Minutos").fill("15")

    save_calls = []
    page.on("request", lambda req: save_calls.append(req.url) if "/rest/v1/rpc/guardar_jornada_horario" in req.url else None)

    qty = panel.get_by_label("Cantidad de períodos")
    qty.fill("6")
    qty.press("Enter")
    dlg = page.get_by_role("dialog", name="Reducir a 6 períodos")
    expect(dlg).to_be_visible()
    expect(dlg).to_contain_text("Duraciones especiales de los períodos 7.")
    expect(dlg).to_contain_text("Pausa 7 después del período 7.")
    dlg.get_by_role("button", name="Cancelar").click()
    expect(dlg).to_have_count(0)
    expect(qty).to_have_value("7")
    expect(panel.get_by_label("Período 7", exact=True)).to_have_value("50")
    assert panel.locator(".horario-pausa").count() == 2
    assert len(save_calls) == 0, "Cancelar reducción no debe enviar guardado al servidor."

    qty.fill("6")
    qty.press("Enter")
    dlg = page.get_by_role("dialog", name="Reducir a 6 períodos")
    expect(dlg).to_be_visible()
    dlg.get_by_role("button", name="Confirmar reducción").click()
    expect(dlg).to_have_count(0)
    expect(qty).to_have_value("6")
    expect(panel.get_by_label("Período 2", exact=True)).to_have_value("40")
    expect(panel.locator(".horario-pausa")).to_have_count(1)
    expect(panel.locator(".horario-pausa").nth(0).get_by_label("Nombre")).to_have_value("Recreo 1")

    with page.expect_response(lambda r: r.url.endswith("/rest/v1/rpc/guardar_jornada_horario") and r.status == 200):
        panel.get_by_role("button", name="Guardar borrador").click()
    expect(panel.get_by_text("Borrador guardado.")).to_be_visible()
    assert len(save_calls) == 1

    # Recarga completa de página para verificar persistencia real en PostgreSQL
    page.reload()
    open_module(page, "horario")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_role("button", name="Administrar jornadas y horarios").click()
    panel = page.get_by_role("region", name="Configuración de jornadas")
    panel.locator("li", has_text="Jornada PlanEditor QA").get_by_role("button", name="Editar").click()
    expect(panel.get_by_label("Cantidad de períodos")).to_have_value("6")
    panel.locator("summary", has_text="Duración especial de un período").click()
    expect(panel.get_by_label("Período 2", exact=True)).to_have_value("40")
    expect(panel.locator(".horario-pausa")).to_have_count(1)

    stored_cfg = json.loads(sql("select (configuracion->'base')::text from public.jornadas_horario where nombre='Jornada PlanEditor QA'"))
    assert stored_cfg["cantidad"] == 6
    assert stored_cfg["duraciones"] == {"2": 40}
    assert len(stored_cfg["pausas"]) == 1 and stored_cfg["pausas"][0]["despues"] == 3 and stored_cfg["pausas"][0]["minutos"] == 20
    print("QA-PLANEDITOR: reducción 7->6, cancelación intacta, confirmación selectiva, RPC real y persistencia tras recarga aprobados.")

    # Configurar jornada publicada v1 + v2 versionada + bloques simultáneos + duraciones variables + día suspendido
    next_monday, _ = seed_attendance_timetable(anon_key, service_key, cfg)
    monday = cfg["monday"]
    print("[QA] Jornadas v1/v2 y excepción de feriado configuradas; verificando vistas semana/mes...", flush=True)

    # Verificar vistas semanal (carriles simultáneos + duraciones variables + recreo) y mensual en Admin
    page.get_by_role("button", name="Administrar jornadas y horarios").click()
    page.get_by_label("Fecha del horario").fill(monday)
    page.get_by_label("Vista").select_option("semana")
    grid = page.get_by_role("region", name="Cuadrícula horaria semanal")
    expect(grid).to_be_visible()
    b1 = grid.locator("button.horario-bloque", has_text="Matemática QA").first.bounding_box()
    b2 = grid.locator("button.horario-bloque", has_text="Matemática QA").nth(1).bounding_box()
    b_sim = grid.locator("button.horario-bloque", has_text="Lengua QA").first.bounding_box()
    assert b1 and b2 and b_sim
    assert abs(b1["x"] - b_sim["x"]) > 20, f"Bloques simultáneos deben usar carriles distintos: {b1} vs {b_sim}"
    assert b2["height"] > b1["height"] + 15, f"Duración variable (65m vs 45m) debe reflejarse en altura: {b1} vs {b2}"
    expect(grid.locator(".horario-bloque.pausa", has_text="Recreo Principal")).to_be_visible()
    expect(page.get_by_role("region", name="Calendario auxiliar")).to_be_visible()

    page.get_by_label("Vista").select_option("mes")
    expect(page.locator(".horario-agenda-mes")).to_be_visible()
    page.locator(".horario-agenda-mes button", has_text="3 clases").first.click()
    expect(page.get_by_label("Vista")).to_have_value("dia")
    ctx.close()
    return next_monday


def seed_attendance_timetable(anon_key, service_key, cfg, *, attendance_only=False):
    admin_tok = sign_in(cfg["admin"]["email"], cfg["admin"]["password"], anon_key, service_key)

    def rpc(name, payload, token=admin_tok, expected=(200, 204)):
        _, body = api("/rest/v1/rpc/" + name, anon_key, service_key, token=token, method="POST", data=payload, expected=expected)
        return json.loads(body) if body else None

    monday = cfg["monday"]
    monday_date = date.fromisoformat(monday)
    suspension = (monday_date + timedelta(days=21 if attendance_only else 7)).isoformat()
    future = (monday_date + timedelta(days=14)).isoformat()
    start = future if attendance_only else monday
    v2_date = (monday_date + timedelta(days=28 if attendance_only else 14)).isoformat()
    rules_v1 = {
        "dias": [1, 2, 3, 4, 5],
        "base": {"inicio": 420, "cantidad": 4, "minutos": 45, "duraciones": {"2": 65},
                 "pausas": [{"tipo": "recreo", "nombre": "Recreo Principal", "despues": 2, "minutos": 25}]},
        "especiales": {},
    }
    j1 = rpc("guardar_jornada_horario", {
        "p_id": None, "p_revision": None, "p_periodo": "qa-period", "p_serie": None,
        "p_nombre": "Matutina Oficial QA", "p_desde": start, "p_hasta": None, "p_configuracion": rules_v1,
    })
    rpc("activar_jornada_horario", {"p_id": j1["id"], "p_revision": j1["revision"]})
    # Bloques para doc1 (CUR-001 qa-a ASIG-001 periodos 1..2) y doc2 simultáneo (CUR-004 qa-b ASIG-002 periodo 1)
    rpc("guardar_bloques_horario", {
        "p_jornada": j1["id"], "p_asignacion": "qa-asig-1", "p_dia": 1, "p_primero": 1, "p_ultimo": 2,
        "p_desde": start, "p_hasta": None, "p_reemplaza": None,
    })
    rpc("guardar_bloques_horario", {
        "p_jornada": j1["id"], "p_asignacion": "qa-asig-2", "p_dia": 1, "p_primero": 1, "p_ultimo": 1,
        "p_desde": start, "p_hasta": None, "p_reemplaza": None,
    })
    # Jornada versionada y excepción en la primera vigencia.
    j2 = rpc("guardar_jornada_horario", {
        "p_id": None, "p_revision": None, "p_periodo": "qa-period", "p_serie": j1["serie"],
        "p_nombre": "Matutina Oficial QA v2", "p_desde": v2_date, "p_hasta": None, "p_configuracion": rules_v1,
    })
    rpc("activar_jornada_horario", {"p_id": j2["id"], "p_revision": j2["revision"]})
    assert sql(f"select hasta::text from public.jornadas_horario where id='{j1['id']}'") == v2_date
    rpc("configurar_excepcion_horario", {
        "p_jornada": j1["id"], "p_fecha": suspension, "p_motivo": "Feriado institucional QA",
        "p_plan": None, "p_retirar": False,
    })
    if attendance_only:
        # El servidor prohíbe publicar retroactivamente. Preparar el histórico de la
        # jornada ficticia en el contenedor efímero, antes de probar los RPC de asistencia.
        assert re.fullmatch(r"[0-9a-f-]{36}", j1["id"])
        sql(f'''
        begin;
        update public.jornadas_horario set desde='{monday}' where id='{j1["id"]}';
        update public.horarios_docentes
        set desde='{monday}', hasta=least(hasta, '{v2_date}'::date)
        where jornada_id='{j1["id"]}';
        select private.validar_bloque_horario(id) from public.horarios_docentes where jornada_id='{j1["id"]}';
        commit;
        ''')
    return suspension, future


def verify_teacher_attendance_documents_e2e(browser, anon_key, service_key, cfg, next_monday, *, future=None):
    print("[QA] Iniciando verify_teacher_attendance_documents_e2e...", flush=True)
    monday = cfg["monday"]
    # Docente en móvil 390px: verifica ocultación de módulos admin, agenda móvil, día suspendido y flujo completo de asistencia
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    ctx.route("**/*", isolated_route)
    page = track_page(ctx.new_page())
    login_ui(page, cfg["doc1"])
    expect(page.locator('[data-module="docentes"]')).to_have_count(0)
    expect(page.locator('[data-module="configuracion"]')).to_have_count(0)

    open_module(page, "horario")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_label("Fecha del horario").fill(next_monday)
    expect(page.get_by_text("Feriado institucional QA").first).to_be_visible()
    expect(page.get_by_role("button", name="Abrir asistencia")).to_have_count(0)

    # Verificar que el servidor también rechaza asistencia en día suspendido
    doc1_tok = sign_in(cfg["doc1"]["email"], cfg["doc1"]["password"], anon_key, service_key)
    blk1 = sql("select id from public.horarios_docentes where asignacion_id='qa-asig-1' and ordinal=1 and jornada_id=(select id from public.jornadas_horario where nombre='Matutina Oficial QA') limit 1")
    api("/rest/v1/rpc/guardar_asistencia_horario", anon_key, service_key, token=doc1_tok, method="POST",
        data={"p_bloque": blk1, "p_fecha": next_monday, "p_id": "00000000-0000-4000-8000-000000000101",
              "p_accion": "crear", "p_revision": 0, "p_marcas": {"qa-m1": {"estado": "P", "observacion": ""}}},
        expected=(401, 403))

    if future:
        assert date.fromisoformat(monday) < date.fromisoformat(sql(
            "select ((now() at time zone 'America/Guayaquil')::date)::text"
        )) < date.fromisoformat(future)
        page.get_by_label("Fecha del horario").fill(future)
        page.get_by_role("article").filter(has_text="1.º período").get_by_role("button", name="Abrir asistencia").click()
        future_panel = page.get_by_role("dialog", name="Matemática QA", exact=True)
        expect(future_panel.get_by_text("El registro de asistencia estará disponible desde la fecha de la clase.")).to_be_visible()
        expect(future_panel.get_by_role("button", name=f"Prueba, Estudiante Uno · {future} · hora 1 · Sin registro")).to_be_disabled()
        expect(future_panel.get_by_text("0 sesiones", exact=True)).to_be_visible()
        future_panel.get_by_role("button", name="Cerrar asistencia").click()
        expect(future_panel).to_have_count(0)
        assert sql(f"select count(*) from public.sesiones_asistencia where periodo_id='qa-period' and fecha='{future}'") == "0"
        print("G5-FUTURA: bloqueo, cero sesiones y cero totales en fecha futura.", flush=True)

    # Volver al lunes habilitado y abrir asistencia del 1.º período
    page.get_by_label("Fecha del horario").fill(monday)
    assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")
    first_class = page.get_by_role("article").filter(has_text="1.º período")
    second_class = page.get_by_role("article").filter(has_text="2.º período")
    page.get_by_label("Filtrar clases").fill("Matemática")
    opener = first_class.get_by_role("button", name="Abrir asistencia")
    opener.scroll_into_view_if_needed()
    scroll_before = page.evaluate("window.scrollY")
    opener.tap()
    panel = page.get_by_role("dialog", name="Matemática QA", exact=True)
    expect(panel).to_be_visible()
    assert panel.evaluate("(d) => { const r = d.getBoundingClientRect(); return d.matches(':modal') && r.width === innerWidth && r.height === innerHeight }")
    expect(panel.get_by_role("table", name="Matriz de asistencia", exact=True)).to_be_visible()
    first_cell = panel.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Presente sugerido · sin sesión")
    expect(first_cell).to_be_enabled()
    expect(first_cell).to_have_text("P")
    expect(panel.get_by_text("0 sesiones", exact=True)).to_be_visible()
    assert sql("select count(*) from public.sesiones_asistencia where periodo_id='qa-period'") == "0"
    if future:
        expect(panel.get_by_text("Matrículas activas sin vigencia confirmada para esta fecha: 1 de 3.", exact=False)).to_be_visible()
        expect(panel.get_by_role("button", name=f"Prueba, Estudiante Sin Vigencia · {monday} · hora 1 · Sin fecha verificada")).to_be_disabled()
    assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"), "Overflow en asistencia abierta desde horario"

    # Crear sesión desde la celda (sin sesión previa) y luego usar marcación colectiva
    first_cell.tap()
    dlg = page.get_by_role("dialog", name="Detalle y justificación", exact=True)
    expect(dlg.get_by_role("radio", name="Presente", exact=True)).to_be_checked()
    with page.expect_response(lambda r: r.url == f"{API}/rest/v1/rpc/guardar_asistencia_horario"
                              and r.request.method == "POST") as first_save:
        dlg.get_by_role("button", name="Guardar detalle").click()
    assert first_save.value.status == 200 and first_save.value.json() == 1
    assert first_save.value.request.post_data_json["p_accion"] == "crear"
    assert first_save.value.request.post_data_json["p_revision"] == 0
    session_scope = f"periodo_id='qa-period' and fecha='{monday}' and hora=1 and asignatura_id='ASIG-001'"
    first_session = sql(f"select id from public.sesiones_asistencia where {session_scope}")
    assert re.fullmatch(r"[0-9a-f-]{36}", first_session)
    assert sql(f"select revision from public.sesiones_asistencia where id='{first_session}'") == "1"
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Presente", exact=True)).to_be_visible()
    expect(panel.get_by_role("button", name=f"Prueba, Estudiante Dos · {monday} · hora 1 · Presente por defecto")).to_be_visible()
    print(f"G5-PRIMERA: {monday}, guardar_asistencia_horario revision 1, presente implícito tras la sesión.", flush=True)

    revision = 1
    if future:
        prefix = f"Prueba, Estudiante Uno · {monday} · hora 1 · "
        states = (("Presente", "P"), ("Falta injustificada", "FI"), ("Atraso", "AT"),
                  ("Falta justificada", "FJ"), ("Presente", "P"))
        for (previous, _), (label, code) in zip(states, states[1:]):
            panel.get_by_role("button", name=prefix + previous, exact=True).tap()
            cell = panel.get_by_role("button", name=prefix + label, exact=True)
            expect(cell).to_be_enabled()
            expect(cell).to_have_text(code)
            revision += 1
            assert sql(f"select revision from public.sesiones_asistencia where id='{first_session}'") == str(revision)
            assert sql(f"select estado from public.marcas_asistencia where sesion_id='{first_session}' and matricula_id='qa-m1'") == code
        assert sql("select count(*) from public.marcas_asistencia where matricula_id='qa-m3'") == "0"
        print("G5-ESTADOS: P → FI → AT → FJ → P, revisiones crecientes y matrícula no verificada sin marcas.", flush=True)

    # Marcación colectiva: Todos presentes
    page.get_by_role("button", name=f"Marcar todos presentes · {monday} · 1").click()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Presente")).to_be_visible()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Dos · {monday} · hora 1 · Presente")).to_be_visible()

    # Cambiar qa-m1 a AT con observación y qa-m2 a FJ con observación en modo Observaciones
    page.get_by_role("button", name="Observaciones").click()
    page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Presente").click()
    dlg.get_by_role("radio", name="Atraso").check()
    dlg.get_by_role("textbox", name="Observación o motivo de justificación").fill("Atraso tráfico QA")
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Atraso")).to_be_visible()

    page.get_by_role("button", name=f"Prueba, Estudiante Dos · {monday} · hora 1 · Presente").click()
    dlg.get_by_role("radio", name="Falta justificada").check()
    dlg.get_by_role("textbox", name="Observación o motivo de justificación").fill("Permiso médico QA")
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Dos · {monday} · hora 1 · Falta justificada")).to_be_visible()
    # X debe devolver el foco, la fecha, la vista, el filtro y la posición del horario.
    panel.get_by_role("button", name="Cerrar asistencia").tap()
    expect(panel).to_have_count(0)
    expect(opener).to_be_focused()
    expect(page.get_by_label("Fecha del horario")).to_have_value(monday)
    expect(page.get_by_label("Vista")).to_have_value("dia")
    expect(page.get_by_label("Filtrar clases")).to_have_value("Matemática")
    assert abs(page.evaluate("window.scrollY") - scroll_before) <= 2
    expect(first_class.get_by_text("Con marcas registradas", exact=True)).to_be_visible()
    print("G5-PANTALLA: diálogo en pantalla completa, observaciones y retorno X al horario con foco y contexto.", flush=True)

    # 2.º período: marcar qa-m1 como FI
    second_class.get_by_role("button", name="Abrir asistencia").click()
    page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 2 · Presente sugerido · sin sesión").click()
    dlg.get_by_role("radio", name="Falta injustificada").check()
    dlg.get_by_role("textbox", name="Observación o motivo de justificación").fill("Inasistencia hora 2 QA")
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 2 · Falta injustificada")).to_be_visible()
    page.get_by_role("button", name="Volver al horario").click()

    # Verificar sesión oficial única en PostgreSQL
    assert sql(f"select count(*) from public.sesiones_asistencia where periodo_id='qa-period' and fecha='{monday}' and hora=1 and asignatura_id='ASIG-001'") == "1"
    session1_id = sql(f"select id from public.sesiones_asistencia where periodo_id='qa-period' and fecha='{monday}' and hora=1 and asignatura_id='ASIG-001'")
    assert session1_id == first_session
    assert sql(f"select estado||'|'||observacion from public.marcas_asistencia where sesion_id='{session1_id}' and matricula_id='qa-m1'") == "AT|Atraso tráfico QA"
    assert sql(f"select estado||'|'||observacion from public.marcas_asistencia where sesion_id='{session1_id}' and matricula_id='qa-m2'") == "FJ|Permiso médico QA"

    # Abrir módulo Asistencia tradicional y actualizar la MISMA sesión (AT -> P)
    open_module(page, "asistencia")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_label("Mes de asistencia").select_option(monday[:7])
    assert page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth"), "Overflow en Asistencia tradicional móvil"
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Atraso")).to_be_visible()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Dos · {monday} · hora 1 · Falta justificada")).to_be_visible()
    page.get_by_role("button", name="Observaciones").click()
    page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Atraso").click()
    dlg.get_by_role("radio", name="Presente").check()
    dlg.get_by_role("textbox", name="Observación o motivo de justificación").fill("Regularizado en clase QA")
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(page.get_by_role("button", name=f"Prueba, Estudiante Uno · {monday} · hora 1 · Presente")).to_be_visible()

    # Confirmar cero duplicados y misma sesión oficial actualizada
    assert sql(f"select count(*) from public.sesiones_asistencia where periodo_id='qa-period' and fecha='{monday}' and hora=1 and asignatura_id='ASIG-001'") == "1"
    assert sql(f"select id||':'||revision from public.sesiones_asistencia where id='{session1_id}'") == f"{session1_id}:{revision + 4}"
    assert sql(f"select estado||'|'||observacion from public.marcas_asistencia where sesion_id='{session1_id}' and matricula_id='qa-m1'") == "P|Regularizado en clase QA"

    # Boletines PDF: verificar reporte de asistencia (qa-m1: 2 sesiones, 1 P, 0 AT, 1 FI, 0 FJ; qa-m2: 1 sesion, 0 P, 0 AT, 0 FI, 1 FJ)
    open_module(page, "boletines")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_label("Tipo de reporte").select_option("asistencia")
    page.get_by_label("Período del reporte").select_option("qa-t1")
    report = page.frame_locator('iframe.boletines-vista[title^="Asistencia"]')
    row_m1 = report.locator("table.principal tbody tr").filter(has_text="Prueba, Estudiante Uno").locator("td")
    expect(row_m1).to_have_count(9)
    assert [c.strip() for c in row_m1.all_text_contents()][-7:-2] == ["2", "1", "0", "1", "0"]
    row_m2 = report.locator("table.principal tbody tr").filter(has_text="Prueba, Estudiante Dos").locator("td")
    assert [c.strip() for c in row_m2.all_text_contents()][-7:-2] == ["2", "1", "0", "0", "1"]
    ctx.close()

    # Certificados: guardar notas para qa-m1, verificar RLS poblado con sesiones/marcas/horarios/cuadernos y emitir certificado
    admin_tok = sign_in(cfg["admin"]["email"], cfg["admin"]["password"], anon_key, service_key)
    cols = [{"id": k, "tipo": t, "titulo": t} for k, t in (("a", "aporte"), ("p", "proyecto"), ("e", "evaluacion"))]
    api("/rest/v1/rpc/guardar_cuaderno_con_proyecto", anon_key, service_key, token=admin_tok, method="POST",
        data={"p_periodo": "qa-period", "p_trimestre": "qa-t1", "p_curso": "CUR-001", "p_paralelo": "qa-a",
              "p_asignatura": "ASIG-001", "p_revision": 0, "p_insumos": cols,
              "p_notas": {"qa-m1": {"a": 850, "p": 850, "e": 850}}, "p_mejoras": {}, "p_proyecto_individual": {}})

    # Aislamiento RLS verificado con datos sintéticos ya poblados en todas las tablas operativas
    assert int(sql("select count(*) from public.jornadas_horario where periodo_id='qa-period'")) >= 2
    assert int(sql("select count(*) from public.horarios_docentes")) >= 3
    assert int(sql("select count(*) from public.sesiones_asistencia where periodo_id='qa-period'")) == 2
    assert int(sql("select count(*) from public.marcas_asistencia")) >= 3
    assert int(sql("select count(*) from public.cuadernos_por_insumos where periodo_id='qa-period'")) == 1

    for path in ("/rest/v1/estudiantes?select=id_estudiante",
                 "/rest/v1/matriculas?select=id_matricula",
                 "/rest/v1/docentes?select=id_docente",
                 "/rest/v1/sesiones_asistencia?select=id",
                 "/rest/v1/marcas_asistencia?select=sesion_id,matricula_id",
                 "/rest/v1/jornadas_horario?select=id",
                 "/rest/v1/horarios_docentes?select=id",
                 "/rest/v1/cuadernos_por_insumos?select=periodo_id,asignatura_id"):
        api(path, anon_key, service_key, token=None, method="GET", expected=(401, 403))

    doc2_tok = sign_in(cfg["doc2"]["email"], cfg["doc2"]["password"], anon_key, service_key)
    for isolated_path in ("/rest/v1/estudiantes?select=id_estudiante",
                          "/rest/v1/matriculas?select=id_matricula",
                          "/rest/v1/sesiones_asistencia?select=id",
                          "/rest/v1/marcas_asistencia?select=sesion_id,matricula_id",
                          "/rest/v1/jornadas_horario?select=id",
                          "/rest/v1/horarios_docentes?select=id",
                          "/rest/v1/cuadernos_por_insumos?select=periodo_id,asignatura_id"):
        _, rows = api(isolated_path, anon_key, service_key, token=doc2_tok, method="GET")
        assert json.loads(rows) == [], f"doc2 leyó registros ajenos en {isolated_path}: {rows}"

    _, doc2_schedule = api("/rest/v1/rpc/consultar_horario", anon_key, service_key, token=doc2_tok, method="POST",
                           data={"p_periodo": "qa-period", "p_desde": monday, "p_hasta": monday})
    doc2_items = json.loads(doc2_schedule)
    assert len(doc2_items) == 1 and doc2_items[0]["asignatura_id"] == "ASIG-002" and doc2_items[0]["curso_id"] == "CUR-004"

    api("/rest/v1/rpc/guardar_asistencia_horario", anon_key, service_key, token=doc2_tok, method="POST",
        data={"p_bloque": blk1, "p_fecha": monday, "p_id": session1_id, "p_accion": "marcar",
              "p_revision": revision + 4, "p_marcas": {"qa-m1": {"estado": "FI", "observacion": "Acceso indebido"}}},
        expected=(401, 403))
    api("/rest/v1/rpc/cambiar_asistencia", anon_key, service_key, token=doc2_tok, method="POST",
        data={"p_periodo": "qa-period", "p_trimestre": "qa-t1", "p_curso": "CUR-001", "p_paralelo": "qa-a",
              "p_asignatura": "ASIG-001", "p_id": session1_id, "p_accion": "marcar", "p_revision": revision + 4,
              "p_fecha": monday, "p_hora": 1, "p_tema": "", "p_marcas": {"qa-m1": {"estado": "FI", "observacion": "Acceso indebido"}}},
        expected=(401, 403))
    api("/rest/v1/rpc/emitir_certificado_compartido", anon_key, service_key, token=doc2_tok, method="POST",
        data={"p_matricula": "qa-m1", "p_corte": "qa-t1"}, expected=(401, 403))
    assert sql(f"select id||':'||revision from public.sesiones_asistencia where id='{session1_id}'") == f"{session1_id}:{revision + 4}"
    print("QA-RLS-POBLADO: aislamiento anónimo y cruzado entre docentes verificado sobre datos reales.")
    _, cert_raw = api("/rest/v1/rpc/emitir_certificado_compartido", anon_key, service_key, token=admin_tok,
                      method="POST", data={"p_matricula": "qa-m1", "p_corte": "qa-t1"})
    cert = json.loads(cert_raw)
    _, snap_raw = api("/rest/v1/rpc/consultar_certificado_compartido", anon_key, service_key, token=None,
                      method="POST", data={"p_token": cert["token"]})
    snap = json.loads(snap_raw)["instantanea"]
    assert snap["asistencia"]["T1"]["registro"] == 1
    assert snap["asistencia"]["T1"]["total"] == 1  # En días mixtos P(4) > FI(2) prevalece P en asistencia diaria consolidada

    pub_ctx = browser.new_context(viewport={"width": 1280, "height": 900})
    pub_ctx.route("**/*", isolated_route)
    pub_page = track_page(pub_ctx.new_page())
    pub_page.goto(APP + "#certificado=" + cert["token"])
    frame = pub_page.frame_locator('iframe[title="Certificado del estudiante"]')
    expect(frame.get_by_text("Prueba, Estudiante Uno", exact=False).first).to_be_visible()
    expect(frame.get_by_text("8,50", exact=True).first).to_be_visible()
    pub_ctx.close()
    print("QA-ASISTENCIA-DOCS: horario->colectivo->P/FI/AT/FJ->tradicional->sesión única->boletín->certificado aprobados.")


def run_qa():
    verify_isolation_preconditions()
    anon_key, service_key = load_local_keys()
    cfg = seed_synthetic_dataset(anon_key, service_key)
    verify_auth_rls_and_isolation(anon_key, service_key, cfg)

    with sync_playwright() as pw:
        for engine_name in ("chromium", "webkit"):
            print(f"[QA] Ejecutando B1/B2 en {engine_name}...", flush=True)
            browser = getattr(pw, engine_name).launch()
            try:
                check_b1_b2_visual(browser, engine_name, cfg)
                if engine_name == "chromium":
                    next_monday = verify_plan_editor_and_schedule(browser, anon_key, service_key, cfg)
                    verify_teacher_attendance_documents_e2e(browser, anon_key, service_key, cfg, next_monday)
            finally:
                browser.close()
    print("QA-PASTEL-ISOLATED: TODAS LAS COMPROBACIONES APROBADAS.")


def run_attendance_only():
    verify_isolation_preconditions()
    anon_key, service_key = load_local_keys()
    cfg = seed_synthetic_dataset(anon_key, service_key, attendance_only=True)
    suspended, future = seed_attendance_timetable(anon_key, service_key, cfg, attendance_only=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        try:
            verify_teacher_attendance_documents_e2e(browser, anon_key, service_key, cfg, suspended, future=future)
        finally:
            browser.close()
    print("G5-ASISTENCIA-AISLADA: VALIDACIÓN DIRIGIDA APROBADA.", flush=True)


def main():
    try:
        if sys.argv[1:] != ["--attendance-only"]:
            raise SystemExit("Esta rama QA admite únicamente --attendance-only.")
        run_attendance_only()
    except Exception as exc:
        capture_failure_diagnostics(exc)
        raise


if __name__ == "__main__":
    main()
