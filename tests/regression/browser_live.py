"""Contrasta dos enlaces sintéticos con la interfaz y el PostgREST del runner."""
import json
import os
from subprocess import DEVNULL, Popen, TimeoutExpired
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright


def verify_live_documents(config):
    origin = "http://127.0.0.1:4190"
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
            context.route("**/*", lambda route:
                          route.continue_() if route.request.url.startswith((origin + "/", api + "/"))
                          else route.abort())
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
        for field in ("key", "note", "cert"):
            diagnostic = diagnostic.replace(settings[field], "[fixture]")
        raise SystemExit(f"UI-API-01 falló: {diagnostic}") from None
    print("UI-API-01 aprobado: los dos visores públicos mostraron en Chromium el mismo registro PostgreSQL vía PostgREST.")
