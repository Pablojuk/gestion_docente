"""Exercise the actual React preview with external font requests held open."""
import os
from pathlib import Path
import socket
import subprocess
from urllib.request import urlopen

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]

with socket.socket() as sock:
    sock.bind(("127.0.0.1", 0))
    port = sock.getsockname()[1]
url = f"http://127.0.0.1:{port}/gestion_docente/tests/mobile/report-preview.html"
with subprocess.Popen([str(ROOT / "node_modules/.bin/vite"), "--host", "127.0.0.1", "--port", str(port),
                       "--strictPort"], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) as server:
    try:
        import time
        for _ in range(80):
            try:
                urlopen(url, timeout=1).close()
                break
            except OSError:
                time.sleep(.1)
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.environ.get("CHROMIUM_EXECUTABLE"))
            for suffix in ("", "?annual"):
                page = browser.new_page()
                requests = []
                page.route("https://fonts.googleapis.com/**", lambda route: requests.append(route))
                page.goto(url + suffix, wait_until="domcontentloaded")
                button = page.get_by_role("button", name="Imprimir / Guardar PDF")
                try:
                    expect(button).to_be_enabled(timeout=4000)
                    expect(page.frame_locator("iframe.boletines-vista").get_by_text("Estudiante QA", exact=True)).to_be_visible()
                    assert not requests, "El reporte aún solicita una hoja externa"
                finally:
                    for request in requests:
                        request.abort()
                    page.close()
            browser.close()
            print("Vista trimestral y anual de asistencia legibles e imprimibles con fuentes externas bloqueadas.")
    finally:
        server.terminate()
