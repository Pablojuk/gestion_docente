"""Medición de las vistas compiladas con caché fría y retardo HTTP controlado."""
import functools
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from statistics import median
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from time import sleep

from playwright.sync_api import sync_playwright


class FixtureSite(SimpleHTTPRequestHandler):
    def do_GET(self):
        sleep(0.05)
        super().do_GET()

    def log_message(self, *_):
        pass


def measure(browser, dist):
    with TemporaryDirectory(prefix="gd-perf-") as site:
        Path(site, "gestion_docente").symlink_to(Path(dist).resolve(), target_is_directory=True)
        server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(FixtureSite, directory=site))
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        origin = f"http://127.0.0.1:{server.server_port}"

        def route_request(route):
            url = route.request.url
            if url.startswith(origin + "/"):
                return route.continue_()
            if url.startswith("http://127.0.0.1:54321/rest/v1/rpc/"):
                headers = {"Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "*"}
                if route.request.method == "OPTIONS":
                    return route.fulfill(status=204, headers=headers)
                return route.fulfill(headers=headers, json=None)
            return route.abort()

        stats = {}
        try:
            for view, fragment, heading in (
                ("inicio", "", "Iniciar sesión"),
                ("detalle_publico", "#notas=" + "0" * 64, "Detalle de notas"),
            ):
                samples = []
                for _ in range(5):
                    context = browser.new_context()
                    context.route("**/*", route_request)
                    page = context.new_page()
                    requests = []
                    page.on("request", lambda request: requests.append(request.resource_type))
                    page.goto(origin + "/gestion_docente/" + fragment, wait_until="domcontentloaded")
                    page.wait_for_function(
                        "text => Array.from(document.querySelectorAll('h1,h2')).some(h => h.innerText === text)",
                        arg=heading,
                    )
                    ready = page.evaluate("performance.now()")
                    samples.append((ready, requests.count("script"), len(requests)))
                    context.close()
                stats[view] = {
                    "mediana_ms_hasta_vista": round(median(row[0] for row in samples), 1),
                    "mediana_solicitudes_js": median(row[1] for row in samples),
                    "mediana_solicitudes_totales": median(row[2] for row in samples),
                }
        finally:
            server.shutdown()
            server.server_close()
            thread.join()
        return stats


with sync_playwright() as playwright:
    browser = playwright.chromium.launch()
    print(json.dumps({"base": measure(browser, sys.argv[1]), "cambio": measure(browser, sys.argv[2])}, indent=2))
    browser.close()
