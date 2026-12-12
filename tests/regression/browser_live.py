"""Contrasta dos enlaces sintéticos con la interfaz y el PostgREST del runner."""
import json
from pathlib import Path
import os
import re
from subprocess import DEVNULL, Popen, TimeoutExpired
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright



def open_module(page, module):
    menu = page.get_by_role("button", name="Abrir menú")
    if menu.is_visible():
        menu.click()
    page.locator(f'[data-module="{module}"]').click()


def login(page, app, identity):
    page.goto(app)
    page.get_by_label("Correo electrónico").fill(identity["email"])
    page.get_by_label("Contraseña", exact=True).fill(identity["password"])
    page.get_by_role("button", name="Ingresar").click()
    expect(page.locator('[data-module="horario"]')).to_be_attached()


def verify_live_timetable(browser, app, route, config):
    evidence = Path("m24-visual")
    evidence.mkdir(exist_ok=True)
    admin = browser.new_context(viewport={"width": 1300, "height": 1080})
    admin.route("**/*", route)
    page = admin.new_page()
    login(page, app, config["admin"])
    open_module(page, "horario")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_role("button", name="Administrar jornadas y horarios").click()
    settings = page.get_by_role("region", name="Configuración de jornadas")
    settings.get_by_role("button", name="Copiar versión", exact=True).first.click()
    for duration, end in [(45, "12:45"), (40, "12:10"), (50, "13:20")]:
        settings.get_by_label("Minutos por clase", exact=True).fill(str(duration))
        summary = settings.get_by_text("Ingreso 07:00", exact=False)
        expect(summary).to_contain_text(f"Salida {end}")
        expect(summary).to_contain_text("30 min de recreo")
        summary.scroll_into_view_if_needed()
        page.screenshot(path=evidence / f"jornada-{duration}-minutos.png")
    open_module(page, "docentes")
    row = page.get_by_role("row", name=re.compile("Prueba Uno"))
    row.locator("summary").click()
    endpoint = "/functions/v1/account-management"

    def account_response(action):
        return lambda response: (response.url.endswith(endpoint) and response.request.method == "POST"
                                 and response.request.post_data_json["action"] == action)

    with page.expect_response(account_response("inspect")) as inspected, page.expect_response(account_response("history")) as history:
        row.get_by_role("button", name="Administrar cuenta").click()
    assert inspected.value.status == 200 and history.value.status == 200
    identity = inspected.value.json()
    assert identity["email"] == config["teacher"]["email"] and identity["verified"] is True
    account_dialog = page.get_by_role("dialog", name="Administrar cuenta docente")
    confirmed_email = account_dialog.get_by_text("Correo en Auth", exact=True).locator("..")
    expect(confirmed_email).to_have_text(f'Correo en Auth {config["teacher"]["email"]} · Confirmado')
    page.screenshot(path=evidence / "cuenta-docente-sintetica.png")
    page.get_by_role("dialog").get_by_role("button", name="Cerrar").click()
    page.get_by_role("button", name="Registrar docente", exact=True).click()
    form = page.get_by_role("dialog", name="Registrar docente")
    form.get_by_label("Nombres").fill("Docente")
    form.get_by_label("Apellidos").fill("Alta M24 QA")
    form.get_by_label("Identificación").fill("QA-M24-NUEVA")
    form.get_by_role("button", name="Registrar docente", exact=True).click()
    added = page.get_by_role("row", name=re.compile("QA-M24-NUEVA"))
    expect(added).to_be_visible()
    added.locator("summary").click()
    added.get_by_role("button", name="Editar ficha").click()
    form = page.get_by_role("dialog", name="Editar docente")
    form.get_by_label("Título profesional").fill("Título QA")
    form.get_by_role("button", name="Guardar cambios").click()
    expect(added).to_contain_text("Título QA")
    admin.close()
    context = browser.new_context(viewport={"width": 430, "height": 950}, is_mobile=True, has_touch=True)
    context.route("**/*", route)
    page = context.new_page()
    login(page, app, config["teacher"])
    open_module(page, "horario")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_label("Fecha del horario").fill(config["monday"])
    first_class = page.get_by_role("article").filter(has_text="1.º período")
    second_class = page.get_by_role("article").filter(has_text="2.º período")
    expect(first_class.get_by_text("Sin sesión", exact=True)).to_be_visible()
    first_class.get_by_role("button", name="Abrir asistencia").click()
    student = page.get_by_role("button", name=f'Prueba, Estudiante Uno · {config["monday"]} · hora 1 · Presente sugerido · sin sesión')
    expect(student).to_be_enabled()
    student.click()
    dlg = page.get_by_role("dialog", name="Detalle y justificación", exact=True)
    dlg.get_by_role("radio", name="Falta injustificada").check()
    page.route("**/rest/v1/rpc/guardar_asistencia_horario", lambda route: route.abort(), times=1)
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(dlg.get_by_role("alert")).to_contain_text("No se pudo")
    expect(page.get_by_text("Asistencia guardada.", exact=True)).to_have_count(0)
    expect(dlg.get_by_role("radio", name="Falta injustificada")).to_be_checked()
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(page.get_by_text("Asistencia guardada.", exact=True)).to_be_visible()
    page.screenshot(path=evidence / "horario-y-asistencia.png", full_page=True)
    page.get_by_role("button", name="Volver al horario").click()
    expect(first_class.get_by_text("Con marcas registradas", exact=True)).to_be_visible()
    expect(second_class.get_by_text("Sin sesión", exact=True)).to_be_visible()
    second_class.get_by_role("button", name="Abrir asistencia").click()
    prefix = f'Prueba, Estudiante Uno · {config["monday"]} · hora '
    page.get_by_role("button", name=prefix + "2 · Presente sugerido · sin sesión").click()
    dlg.get_by_role("radio", name="Falta justificada").check()

    def drop_committed_response(route):
        if route.request.method != "POST":
            route.fallback()
            return
        response = route.fetch(max_retries=0)
        assert response.status == 200 and response.json() == 1
        route.abort()

    path = "**/rest/v1/rpc/guardar_asistencia_horario"
    page.route(path, drop_committed_response)
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(dlg.get_by_role("alert")).to_contain_text("No se pudo")
    page.unroute(path, drop_committed_response)
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(dlg.get_by_role("alert")).to_contain_text("La sesión cambió.")
    dlg.get_by_role("button", name="Recargar").click()
    expect(page.get_by_role("button", name=prefix + "2 · Falta justificada")).to_be_visible()
    page.get_by_role("button", name="Volver al horario").click()
    expect(second_class.get_by_text("Con marcas registradas", exact=True)).to_be_visible()

    def bulletin_cells():
        open_module(page, "boletines")
        page.get_by_label("Período lectivo").select_option("qa-period")
        page.get_by_label("Tipo de reporte").select_option("asistencia")
        page.get_by_label("Período del reporte").select_option("qa-t1")
        report = page.frame_locator('iframe.boletines-vista[title^="Asistencia"]')
        cells = report.locator("table.principal tbody tr").filter(has_text="Prueba, Estudiante Uno").locator("td")
        expect(cells).to_have_count(9)
        return [cell.strip() for cell in cells.all_text_contents()]

    before = bulletin_cells()
    assert before[-7:-2] == ["2", "0", "0", "1", "1"]
    open_module(page, "asistencia")
    page.get_by_label("Período lectivo").select_option("qa-period")
    page.get_by_label("Curso", exact=True).select_option("CUR-001")
    page.get_by_label("Asignatura", exact=True).select_option("ASIG-001")
    page.get_by_label("Mes de asistencia").select_option(config["monday"][:7])
    expect(page.get_by_role("button", name=prefix + "2 · Falta justificada")).to_be_visible()
    page.get_by_role("button", name="Observaciones").click()
    page.get_by_role("button", name=prefix + "1 · Falta injustificada").click()
    expect(dlg.get_by_role("radio", name="Falta injustificada")).to_be_checked()
    dlg.get_by_role("textbox", name="Observación o motivo de justificación").fill("Comprobación tradicional QA")
    dlg.get_by_role("button", name="Guardar detalle").click()
    expect(page.get_by_text("Asistencia guardada.", exact=True)).to_be_visible()
    assert bulletin_cells() == before
    print("M24-BOLETIN: dos períodos consecutivos conservan las mismas celdas tras guardar por la entrada tradicional.")
    context.close()
    print("UI-M24 aprobado: vista previa dinámica y asistencia idéntica desde horario y menú tradicional.")

def verify_live_documents(config):
    origin = config["origin"]
    assert origin == "http://127.0.0.1:4190"
    app = origin + "/gestion_docente/"
    api = config["api"]
    assert api in {"http://127.0.0.1:54321", "http://localhost:54321"}
    env = {**os.environ, "VITE_SUPABASE_URL": api, "VITE_SUPABASE_PUBLISHABLE_KEY": config["key"]}
    args = ["node", "node_modules/vite/bin/vite.js", "--host", "127.0.0.1", "--port", "4190", "--strictPort"]
    vite = Popen(args, env=env, stdout=DEVNULL, stderr=DEVNULL)
    try:
        for attempt in range(35):
            if vite.poll() is not None:
                raise RuntimeError("Vite terminó al iniciar el visor de integración.")
            try:
                with urlopen(app, timeout=1):
                    break
            except URLError:
                if attempt == 34:
                    raise RuntimeError("Vite no respondió en el visor de integración.") from None
                time.sleep(0.4)

        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            context = browser.new_context()
            def isolated_route(route):
                if route.request.url.startswith((origin + "/", api + "/")):
                    route.continue_()
                else:
                    route.abort()

            context.route("**/*", isolated_route)
            page = context.new_page()
            page.goto(app + "#notas=" + config["note"])
            expect(page.get_by_role("heading", name="Prueba, Estudiante Uno")).to_be_visible()
            expect(page.locator(".detalle-notas-resultado")).to_contain_text("7,73 / 10")
            expect(page.locator(".detalle-notas-informe header")).to_contain_text("QA A")
            expect(page.get_by_text("Estudiante Dos", exact=False)).to_have_count(0)
            page.goto(app + "#certificado=" + config["cert"])
            certificate = page.frame_locator('iframe[title="Certificado del estudiante"]')
            expect(certificate.get_by_text("Prueba, Estudiante Uno", exact=False).first).to_be_visible()
            expect(certificate.get_by_text("7,73", exact=True).first).to_be_visible()
            expect(certificate.get_by_text("Estudiante Dos", exact=False)).to_have_count(0)
            context.close()
            verify_live_timetable(browser, app, isolated_route, config)
            browser.close()
    finally:
        vite.terminate()
        try:
            vite.wait(timeout=5)
        except TimeoutExpired:
            vite.kill()
            vite.wait()


if __name__ == "__main__":
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise SystemExit("El visor con servicios reales se verifica en el runner aislado.")
    settings = json.load(sys.stdin)
    try:
        verify_live_documents(settings)
    except Exception as error:
        diagnostic = str(error)
        for value in (settings["key"], settings["note"], settings["cert"],
                      settings["admin"]["password"], settings["teacher"]["password"]):
            diagnostic = diagnostic.replace(value, "[fixture]")
        raise SystemExit(f"UI-API-01 falló: {diagnostic}") from None
    print("UI-API-01 aprobado: los dos visores públicos mostraron en Chromium el mismo registro PostgreSQL vía PostgREST.")
