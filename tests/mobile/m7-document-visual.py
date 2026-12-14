"""Directed browser test of the real React flow with a synthetic native bridge."""
import base64
import io
import os
from pathlib import Path
import re
import shutil
import socket
import subprocess
import time
from urllib.request import urlopen
from zipfile import ZipFile
import xml.etree.ElementTree as ET

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]


def verify_xlsx(payload):
    with ZipFile(io.BytesIO(base64.b64decode(payload))) as excel:
        book = ET.fromstring(excel.read("xl/workbook.xml"))
        assert any(sheet.get("name") == "Boletín" for sheet in book.findall(".//{*}sheet"))
        rows = ET.fromstring(excel.read("xl/worksheets/sheet1.xml"))
        assert len(rows.findall(".//{*}row")) >= 200
        assert not rows.findall(".//{*}f")
        numbers = [cell.findtext("{*}v") for cell in rows.findall(".//{*}c") if cell.get("t", "n") == "n"]
        assert "9.25" in numbers and "8" in numbers, numbers[:25]
        content = b"".join(excel.read(name) for name in excel.namelist() if name.endswith(".xml"))
        assert all(value.encode() in content for value in ("Último estudiante", "Álvarez", "=1+1"))


def main():
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = sock.getsockname()[1]
    url = f"http://127.0.0.1:{port}/tests/mobile/m7-documents-preview.html"
    args = [str(ROOT / "node_modules/.bin/vite"), "--config", "tests/mobile/m7-documents-preview.config.ts",
            "--host", "127.0.0.1", "--port", str(port), "--strictPort"]
    with subprocess.Popen(args, cwd=ROOT, stdout=subprocess.DEVNULL) as server:
        try:
            for _ in range(100):
                try:
                    urlopen(url, timeout=1).close()
                    break
                except OSError:
                    time.sleep(.1)
            with sync_playwright() as playwright:
                browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"))
                page = browser.new_page(viewport={"width": 392, "height": 800})
                external = []
                page.on("request", lambda request: external.append(request.url)
                        if request.url.startswith(("http:", "https:")) and not request.url.startswith(f"http://127.0.0.1:{port}/") else None)
                page.goto(url)
                frame = page.frame_locator("iframe")
                expect(frame.get_by_text("Álvarez, Estudiante QA", exact=True)).to_be_visible(timeout=10000)
                expect(frame.get_by_text("Grupo, Último estudiante", exact=True)).to_be_visible()
                page.get_by_role("button", name="Guardar Excel").click()
                expect(page.get_by_text("Archivo Excel guardado.")).to_be_visible(timeout=15000)
                verify_xlsx(page.evaluate("m7.exports.find(item => item.action === 'saveExcel').base64"))
                page.get_by_role("button", name="Imprimir / Guardar PDF").click()
                exported = page.evaluate("m7.exports.find(item => item.action === 'print').html")
                assert "Gestión Docente · Datos sintéticos" in exported
                print_view = browser.new_page()
                print_view.set_content(exported, wait_until="load")
                pdf = print_view.pdf(prefer_css_page_size=True, print_background=True)
                pages = len(re.findall(rb"/Type\s*/Page\b", pdf))
                assert pages > 2 and len(pdf) > 12000
                boxes = re.findall(rb"/MediaBox\s*\[0 0 ([0-9.]+) ([0-9.]+)\]", pdf)
                assert boxes and all( (585 < float(width) < 610 and 830 < float(height) < 860)
                    or (830 < float(width) < 860 and 585 < float(height) < 610) for width, height in boxes)
                if shutil.which("pdftotext"):
                    text = subprocess.check_output(["pdftotext", "-", "-"], input=pdf).decode("utf-8")
                    assert "Álvarez" in text and "Último estudiante" in text
                print_view.close()

                page.get_by_label("Tipo de reporte").select_option("asistencia")
                page.wait_for_function("m7.calls.some(call => call.path === 'sesiones_asistencia')")
                assert "limit=30" in page.evaluate("m7.calls.find(call => call.path === 'sesiones_asistencia').query")
                expect(frame.get_by_text("Álvarez, Estudiante QA", exact=True)).to_be_visible()
                page.get_by_label("Período del reporte").select_option("anual")
                expect(frame.get_by_text("Grupo, Último estudiante", exact=True)).to_be_visible()
                assert not external, external

                page.get_by_label("Tipo de consulta").select_option("certificates")
                page.get_by_label("Estudiante").select_option("m7-001")
                expect(frame.get_by_text("Álvarez, Estudiante QA", exact=True)).to_be_visible()
                expect(page.get_by_role("button", name="Imprimir / Guardar PDF")).to_have_count(0)
                page.get_by_label("Tipo de consulta").select_option("detail")
                page.get_by_label("Estudiante").select_option("m7-001")
                expect(page.get_by_text("9,25 / 10", exact=True)).to_be_visible()
                expect(page.get_by_role("button", name="Generar enlace")).to_have_count(0)
                assert page.evaluate("""() => {
                  const h = m7.sanitize('<img src="https://carga.invalid"><script>0</script><a href="https://carga.invalid">x</a>');
                  return !h.includes('carga.invalid') && !h.includes('<script');
                }""")
                page.goto(url + "?offline")
                expect(page.get_by_text("Vista provisional", exact=False)).to_be_visible()
                expect(page.get_by_text("9,25 / 10", exact=True)).to_be_visible()
                assert page.evaluate("m7.calls.every(call => call.refresh === false)")
                browser.close()
                print(f"M7: selección web y offline, asistencia, Excel y PDF de {pages} páginas.")
        finally:
            server.terminate()


if __name__ == "__main__":
    main()
