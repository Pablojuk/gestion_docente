"""Smoke tests against the compiled pilot, with desktop browser engines."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.parse import urlparse

from playwright.sync_api import expect, sync_playwright


def verify_pilot(engine, url):
    with engine.launch() as browser:
        context = browser.new_context(viewport={"width": 360, "height": 700}, has_touch=True)
        page = context.new_page()
        failures = []
        remote_requests = []
        page.on("pageerror", lambda error: failures.append(str(error)))
        page.on("request", lambda request: remote_requests.append(request.url)
                if urlparse(request.url).netloc != urlparse(url).netloc else None)

        page.goto(url)
        expect(page.get_by_role("heading", name="Asistencia por sesión")).to_be_visible()
        expect(page.get_by_text("Piloto móvil · Datos de prueba")).to_be_visible()
        first = page.get_by_role("link", name="Lectura de gráficos")
        assert first.bounding_box()["height"] >= 44
        assert page.locator("body").evaluate("(body) => body.scrollWidth") <= 360

        first.tap()
        expect(page.get_by_role("heading", name="Lectura de gráficos")).to_be_focused()
        expect(page.get_by_role("listitem").filter(has_text="Estudiante de prueba A")).to_contain_text("Presente")
        expect(page.get_by_role("listitem").filter(has_text="Estudiante de prueba B")).to_contain_text("No aplica")
        expect(page.get_by_role("listitem").filter(has_text="Estudiante de prueba C")).to_contain_text("Falta justificada")

        page.go_back()
        expect(page.get_by_role("heading", name="Asistencia por sesión")).to_be_visible()
        context.set_offline(True)
        expect(page.get_by_role("status")).to_have_text("Sin conexión · Consulta local")
        page.get_by_role("link", name="Comparación de datos").tap()
        expect(page.get_by_role("listitem").filter(has_text="Estudiante de prueba A")).to_contain_text("Sin marca")
        expect(page.get_by_role("listitem").filter(has_text="Estudiante de prueba B")).to_contain_text("Atraso")
        expect(page.get_by_role("listitem").filter(has_text="Estudiante de prueba C")).to_contain_text("Vigencia sin verificar")
        page.get_by_role("link", name="Sesiones").tap()
        expect(page.get_by_role("heading", name="Asistencia por sesión")).to_be_visible()
        context.set_offline(False)
        expect(page.get_by_role("status")).to_have_text("Conexión disponible · Consulta local")

        page.get_by_role("button", name="Horario").tap()
        page.get_by_role("button", name="Calendario").tap()
        date = page.get_by_role("button", name="martes, 6 de octubre de 2026, con sesión de prueba")
        expect(date).to_be_visible()
        assert date.bounding_box()["height"] >= 48
        date.tap()
        expect(page.get_by_role("link", name="Comparación de datos")).to_be_visible()
        expect(page.get_by_role("link", name="Lectura de gráficos")).to_have_count(0)
        page.get_by_role("link", name="Comparación de datos").tap()
        page.get_by_role("link", name="Sesiones").tap()
        expect(date).to_have_attribute("aria-pressed", "true")
        page.get_by_role("button", name="Notas").tap()
        expect(page.get_by_role("heading", name="Consulta pendiente")).to_be_visible()
        page.get_by_role("button", name="Perfil").tap()
        expect(page.get_by_role("heading", name="Perfil")).to_be_visible()
        page.set_viewport_size({"width": 320, "height": 540})
        page.locator("html").evaluate("(el) => { el.style.fontSize = '26px' }")
        page.get_by_role("button", name="Horario").tap()
        expect(date).to_be_visible()
        assert page.locator(".app-content").evaluate("(el) => el.scrollWidth <= el.clientWidth")

        page.goto(f"{url}?auth=reset-password#no-es-una-sesion")
        expect(page.get_by_role("heading", name="Asistencia por sesión")).to_be_visible()
        expect(page.get_by_role("textbox")).to_have_count(0)
        assert not remote_requests, remote_requests
        assert not failures, failures

    print(f"{engine.name}: navegación, pantalla táctil, vigencias, consulta sin red y ruta ajena aprobadas")


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory="dist-mobile")
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            url = f"http://127.0.0.1:{server.server_port}/"
            with sync_playwright() as playwright:
                for browser in (playwright.chromium, playwright.webkit):
                    verify_pilot(browser, url)
        finally:
            server.shutdown()
