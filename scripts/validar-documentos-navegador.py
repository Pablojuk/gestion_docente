"""Comprobación opcional de PDF y Excel con snapshots sintéticos de check-backend-replay."""
from datetime import datetime, timedelta, timezone
import json
import os
import re
from pathlib import Path
from subprocess import check_output
import sys
import time
from tempfile import TemporaryDirectory

from openpyxl import load_workbook
from playwright.sync_api import sync_playwright

origin = "http://127.0.0.1:4188"
api = "http://127.0.0.1:54321"
snapshots = json.loads(Path(sys.argv[1]).read_text())
assert all(snapshot["alumno"]["id"] == "alumno" for snapshot in snapshots)
tokens = {f"{i + 1:064x}": snapshot for i, snapshot in enumerate(snapshots)}
cors = {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Cache-Control": "no-store"}


def route_request(route):
    url = route.request.url
    if url.startswith(origin + "/"):
        return route.continue_()
    if not url.startswith(api + "/rest/v1/rpc/"):
        return route.abort()
    if route.request.method == "OPTIONS":
        return route.fulfill(status=204, headers=cors)
    result = None
    if url.endswith("/consultar_certificado_compartido"):
        snapshot = tokens.get(route.request.post_data_json["p_token"])
        if snapshot:
            result = {"instantanea": snapshot, "vence_en": (datetime.now(timezone.utc) + timedelta(days=1)).isoformat()}
    return route.fulfill(headers=cors, json=result)


with TemporaryDirectory(prefix="gd-doc-") as tmp, sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.environ.get("GD_CHROMIUM"),
                                 args=["--no-sandbox", "--disable-gpu"])
    page = browser.new_page(accept_downloads=True)
    page.route("**/*", route_request)
    print_page = browser.new_page()
    current_html = [""]
    print_page.route("**/*", route_request)
    print_page.route("**/gd-print-fixture", lambda route: route.fulfill(
        content_type="text/html", body=current_html[0]))
    paths = set()
    for token, snapshot in tokens.items():
        course = snapshot["grupo"]["curso_id"]
        corte = snapshot["corte"]
        paths.add((course, corte))
        page.bring_to_front()
        page.goto(f"{origin}/gestion_docente/?fixture={len(paths)}#certificado={token}")
        frame = page.frame_locator('iframe[title="Certificado del estudiante"]')
        html = frame.locator("html")
        try:
            frame.get_by_text(re.compile(re.escape(snapshot["alumno"]["nombre"]), re.I)).first.wait_for(timeout=8000)
        except Exception:
            print(f"Falló {course}/{corte}: {page.locator('body').inner_text()}", file=sys.stderr)
            if page.locator("iframe").count():
                print(frame.locator("body").inner_text()[:500], file=sys.stderr)
            raise
        assert frame.locator("script").count() == 0
        assert frame.locator("body").inner_text().find("IDENTIFICACION_NO_PUBLICA") < 0
        for logo in frame.locator("img").all():
            logo.evaluate("i => i.decode()")
        assert frame.locator("img").count() == 2, (course, corte)
        if course in {"CUR-000", "CUR-00A", "CUR-00B"}:
            assert frame.get_by_text("C+", exact=True).count() >= 1, (course, corte)
            if corte != "tri-cert":
                assert frame.get_by_text("A+", exact=True).count() >= 1, (course, corte)
        if course in {"CUR-INI1", "CUR-INI2", "CUR-PREP"}:
            assert frame.locator("td").get_by_text("A", exact=True).count() == 1, (course, corte)
        current_html[0] = html.evaluate("el => '<!doctype html>'+el.outerHTML")
        print_page.goto(origin + "/gd-print-fixture")
        pdf = Path(tmp) / "certificado.pdf"
        print_page.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
        contenido = check_output(["pdftotext", "-layout", str(pdf), "-"], text=True).upper()
        assert all(part.upper() in contenido for part in snapshot["alumno"]["nombre"].split()), (course, corte)
    assert len(paths) == 24

    del tokens[token]
    page.wait_for_timeout(3100)
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    page.get_by_text("El enlace ya no está disponible.", exact=False).wait_for()
    assert page.locator("iframe").count() == 0

    with page.expect_download() as captured:
        page.evaluate("""async () => {
          const { descargarExcelBoletin } = await import('/gestion_docente/src/features/boletines/excel.ts')
          await descargarExcelBoletin('<table><tr><th>Estudiante</th><th>Nota</th></tr><tr><td>Estudiante ficticio</td><td>8,15</td></tr></table>', 'boletin-sintetico')
        }""")
    xlsx = Path(tmp) / captured.value.suggested_filename
    captured.value.save_as(xlsx)
    with xlsx.open("rb") as source:
        book = load_workbook(source, read_only=True)
        assert any("Estudiante ficticio" in row and 8.15 in row for row in book.active.values)
        book.close()
    contexto = browser.new_context()
    usuario = {"id": "00000000-0000-4000-8000-000000000050", "email": "pestanas@example.test",
               "aud": "authenticated", "role": "authenticated", "app_metadata": {}, "user_metadata": {}}
    def servir_sesiones(route):
        url = route.request.url
        if url == origin + "/gd-session-fixture":
            return route.fulfill(content_type="text/html", body="<!doctype html><title>Sesión sintética</title>")
        if url.startswith(api + "/auth/v1/"):
            if route.request.method == "OPTIONS":
                return route.fulfill(status=204, headers=cors)
            if "/token?" in url:
                return route.fulfill(headers=cors, json={"access_token": "opaque-fixture-token",
                    "refresh_token": "opaque-fixture-refresh", "token_type": "bearer", "expires_in": 600,
                    "expires_at": int(time.time()) + 600, "user": usuario})
            if "/logout" in url:
                return route.fulfill(status=204, headers=cors)
            if url.endswith("/user"):
                return route.fulfill(headers=cors, json=usuario)
        return route_request(route)
    contexto.route("**/*", servir_sesiones)
    pestana1, pestana2 = contexto.new_page(), contexto.new_page()
    for pestana in (pestana1, pestana2):
        pestana.goto(origin + "/gd-session-fixture")
        pestana.evaluate("""async () => {
          window.auth = (await import('/gestion_docente/src/lib/supabase.ts')).supabase.auth;
          window.authEvents = [];
          window.auth.onAuthStateChange(event => { window.authEvents.push(event) });
        }""")
    assert pestana1.evaluate("""async () => {
      const {error} = await window.auth.signInWithPassword({email:'pestanas@example.test', password:'fixture-only'});
      return !error;
    }""")
    pestana2.wait_for_function("window.authEvents.includes('SIGNED_IN')")
    assert pestana1.evaluate("async () => !(await window.auth.signOut({scope:'local'})).error")
    pestana2.wait_for_function("window.authEvents.includes('SIGNED_OUT')")
    assert pestana2.evaluate("async () => (await window.auth.getSession()).data.session === null")
    contexto.close()
    browser.close()
    print(f"Chromium: {len(paths)} certificados, dos logos por certificado, PDFs, revocación al volver, Excel numérico y cierre sincronizado entre pestañas.")
