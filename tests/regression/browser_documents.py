"""Pruebas Chromium con documentos, rutas React y respuestas sintéticas."""
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
from subprocess import check_output
from tempfile import TemporaryDirectory
import unittest

from openpyxl import load_workbook
from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:4188"
APP = ORIGIN + "/gestion_docente/"
API = "http://127.0.0.1:54321/"
HOST = ORIGIN + "/qa-document-host"
PRINT = ORIGIN + "/qa-document-print"
CORS = {"Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Cache-Control": "no-store"}
HARNESS = """async () => { window.qa = await import('/gestion_docente/tests/regression/browser-fixture.tsx'); }"""


class BrowserQA(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        cls.browser = cls.playwright.chromium.launch(executable_path=os.environ.get("GD_CHROMIUM"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.context = self.browser.new_context(accept_downloads=True)
        self.addCleanup(self.context.close)
        self.context.route("**/*", self.route_request)
        self.page = self.context.new_page()
        self.html = ""
        self.rpc = None
        self.temp = self.enterContext(TemporaryDirectory(prefix="gd-academic-browser-"))

    def route_request(self, route):
        url = route.request.url
        if url == HOST:
            return route.fulfill(content_type="text/html", body="<!doctype html><title>QA</title><div id='qa'></div>")
        if url == PRINT:
            return route.fulfill(content_type="text/html", body=self.html)
        if url.startswith(ORIGIN + "/"):
            return route.continue_()
        if url.startswith(API + "rest/v1/rpc/"):
            if route.request.method == "OPTIONS":
                return route.fulfill(status=204, headers=CORS)
            if self.rpc:
                return self.rpc(route)
            return self.respond(route, None)
        return route.abort()

    @staticmethod
    def respond(route, data, status=200):
        return route.fulfill(headers=CORS, status=status, json=data)

    def load_harness(self):
        self.page.goto(HOST)
        self.page.evaluate(HARNESS)

    def report(self, kind):
        data = self.page.evaluate("kind => window.qa.reporte(kind)", kind)
        self.html = data["html"]
        report = self.context.new_page()
        report.goto(PRINT)
        return report, data

    def test_docs_reports_pdf_and_excel(self):
        self.load_harness()
        report, data = self.report("trimestral")
        row = report.locator("table.principal tbody tr").filter(has_text="Estudiante QA Inicial")
        expect(row.get_by_text("8,15", exact=True)).to_have_count(1)
        expect(report.get_by_text("Institución QA", exact=True)).to_have_count(1)
        for text in ["ECON. ADA PRUEBA", "LCDA. EVA PRUEBA"]:
            expect(report.get_by_text(text, exact=True)).to_have_count(1)
        self.assertIn("Curso QA Media", data["titulo"])
        self.assertIn("Paralelo QA A", data["titulo"])
        self.assertIn("2024–2025", data["titulo"])
        self.assertFalse(data["cerrado"])
        expect(report.locator("img")).to_have_count(2)
        for img in report.locator("img").all():
            img.evaluate("img => img.decode()")
        with self.page.expect_download() as result:
            self.page.evaluate("() => window.qa.descargarReporte()")
        save = Path(self.temp) / "reporte.xlsx"
        result.value.save_as(save)
        book = load_workbook(save, read_only=True)
        self.addCleanup(book.close)
        self.assertTrue(any("Estudiante QA Inicial" in row and 8.15 in row for row in book.active.values))

        report, data = self.report("anual")
        self.assertTrue(data["cerrado"])
        row = report.locator("table.principal tbody tr").filter(has_text="Estudiante QA Inicial")
        cells = row.locator("td").all_text_contents()
        self.assertEqual(cells.count("8,00"), 3)
        self.assertIn("7,00", cells)
        self.assertIn("9,00", cells)
        self.assertNotIn("8,15", cells)
        self.assertIn("Aprobado", cells)

        report, _ = self.report("paginado")
        pdf = Path(self.temp) / "reporte.pdf"
        report.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
        text = check_output(["pdftotext", "-layout", str(pdf), "-"], text=True)
        self.assertIn("Estudiante QA Inicial", text)
        self.assertIn("Estudiante QA Lista 70", text)
        self.assertGreater(len([page for page in text.split("\f") if page.strip()]), 1)

    def test_asi_report_counts_sessions_by_subject(self):
        self.load_harness()
        for kind, percentage in [("asistencia", "50,00 %"), ("asistencia-anual", "66,67 %")]:
            report, _ = self.report(kind)
            row = report.locator("table.principal tbody tr").filter(has_text="Estudiante QA Inicial")
            cells = row.locator("td").all_text_contents()
            self.assertIn(percentage, [s.strip() for s in cells])
            self.assertIn("Seguimiento", [s.strip() for s in cells])

    def test_shared_notes_offline_retry_and_expiration(self):
        attempted = [False]
        until = datetime.now(timezone.utc) + timedelta(days=1)
        note = {"estudiante": "Estudiante QA Enlace", "curso": "Curso QA", "paralelo": "A", "periodo": "2024–2025",
                "trimestre": "Trimestre QA", "materia": "Materia QA", "curso_id": "CUR-001", "asignatura_id": "ASIG-001",
                "peso": 15, "insumos": [{"id": "a", "tipo": "aporte", "titulo": "Aporte QA"},
                    {"id": "p", "tipo": "proyecto", "titulo": "Proyecto QA"},
                    {"id": "e", "tipo": "evaluacion", "titulo": "Evaluación QA"}],
                "notas": {"a": 800, "p": 800, "e": 900}, "mejoras": {}, "valoracion": None}
        def deliver(route):
            if not route.request.url.endswith("/leer_detalle_notas"):
                return self.respond(route, None)
            if not attempted[0]:
                attempted[0] = True
                return route.abort("internetdisconnected")
            end = until if route.request.post_data_json["p_token"] == "a" * 64 else until - timedelta(days=2)
            return self.respond(route, {"informe": note, "creado_en": datetime.now(timezone.utc).isoformat(),
                                        "vence_en": end.isoformat()})
        self.rpc = deliver
        self.page.goto(APP + "#notas=" + "a" * 64)
        expect(self.page.get_by_role("alert")).to_contain_text("No se pudo consultar")
        self.page.get_by_role("button", name="Reintentar").click()
        expect(self.page.get_by_role("heading", name=note["estudiante"])).to_be_visible()
        expect(self.page.locator(".detalle-notas-resultado")).to_contain_text("8,15 / 10")
        expect(self.page.locator(".detalle-notas-informe header")).to_contain_text("Paralelo A · 2024–2025")
        self.page.evaluate("hash => { location.hash = hash }", "notas=" + "b" * 64)
        expect(self.page.get_by_text("El enlace ya no está disponible.", exact=False)).to_be_visible()
        expect(self.page.locator(".detalle-notas-informe")).to_have_count(0)

    def test_cierre_context_change_and_duplicate_save(self):
        self.load_harness()
        held = []
        writes = []

        def result(name, revision=1, grade=None):
            return {"estado": "supletorios", "editable": True, "revision": revision, "filas": [
                {"id": "m1", "nombre": name, "codigo": "QA1", "t1": 650, "t2": 650, "t3": 650, "promedio": 650,
                 "supletorio": grade, "definitiva": 650 if grade is not None else None},
                {"id": "m2", "nombre": "Estudiante QA Revisión", "codigo": "QA2", "t1": 400, "t2": 400, "t3": 400,
                 "promedio": 400, "supletorio": None, "definitiva": 400}]}

        def deliver(route):
            if not route.request.url.endswith("/gestionar_cierre_anual"):
                return self.respond(route, None)
            payload = route.request.post_data_json
            if payload["p_accion"] == "guardar":
                writes.append((route, payload))
                return
            if payload["p_curso"] == "CUR-004":
                held.append(route)
                return
            return self.respond(route, result("Estudiante QA Vigente"))

        self.rpc = deliver
        with self.page.expect_request(lambda r: r.method == "POST" and r.url.endswith("/gestionar_cierre_anual")):
            self.page.evaluate("() => window.qa.renderCierre('CUR-004')")
        self.page.evaluate("() => window.qa.renderCierre('CUR-001')")
        expect(self.page.get_by_text("Estudiante QA Vigente", exact=True)).to_be_visible()
        self.assertEqual(len(held), 1)
        with self.page.expect_response(lambda r: r.request.method == "POST" and
                                       r.url.endswith("/gestionar_cierre_anual") and
                                       r.request.post_data_json["p_curso"] == "CUR-004"):
            self.respond(held[0], result("Estudiante QA Anterior"))
        expect(self.page.get_by_text("Estudiante QA Vigente", exact=True)).to_be_visible()
        expect(self.page.get_by_text("Estudiante QA Anterior", exact=True)).to_have_count(0)
        expect(self.page.get_by_text("Revisión de Junta", exact=True)).to_be_visible()

        self.page.get_by_role("textbox", name="Nota de supletorio de Estudiante QA Vigente").fill("0,50")
        button = self.page.get_by_role("button", name="Guardar supletorios")
        button.dblclick()
        expect(button).to_be_disabled()
        self.assertEqual(len(writes), 1)
        route, payload = writes[0]
        self.assertEqual(payload["p_revision"], 1)
        self.assertEqual(payload["p_notas"], {"m1": 50})
        self.respond(route, result("Estudiante QA Vigente", 2, 50))
        expect(self.page.get_by_text("Supletorios guardados.")).to_be_visible()
        expect(self.page.get_by_text("No alcanzó el mínimo · Revisión de Junta", exact=True)).to_be_visible()


if __name__ == "__main__":
    unittest.main(verbosity=2)
