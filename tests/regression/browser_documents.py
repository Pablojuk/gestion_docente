"""Pruebas Chromium con documentos, rutas React y respuestas sintéticas."""
from datetime import datetime, timedelta, timezone
import os
from pathlib import Path
import re
from subprocess import check_output
from tempfile import TemporaryDirectory
import unittest

from openpyxl import Workbook, load_workbook
from playwright.sync_api import expect, sync_playwright

ORIGIN = "http://127.0.0.1:4188"
APP = ORIGIN + "/gestion_docente/"
API = "http://127.0.0.1:54321/"
HOST = APP + "tests/regression/browser-fixture.html"
PRINT = ORIGIN + "/qa-document-print"
CORS = {"Access-Control-Allow-Origin": ORIGIN, "Access-Control-Allow-Headers": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Cache-Control": "no-store"}
HARNESS = """async () => { window.qa = await import('/gestion_docente/tests/regression/browser-fixture.tsx'); }"""


def closure_data(name, revision=1, grade=None):
    return {"estado": "supletorios", "editable": True, "revision": revision, "filas": [
        {"id": "m1", "nombre": name, "codigo": "QA1", "t1": 650, "t2": 650, "t3": 650, "promedio": 650,
         "supletorio": grade, "definitiva": 650 if grade is not None else None},
        {"id": "m2", "nombre": "Estudiante QA Revisión", "codigo": "QA2", "t1": 400, "t2": 400, "t3": 400,
         "promedio": 400, "supletorio": None, "definitiva": 400}]}



class BrowserQA(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.playwright = sync_playwright().start()
        cls.addClassCleanup(cls.playwright.stop)
        engine = os.environ.get("GD_BROWSER", "chromium")
        cls.browser = getattr(cls.playwright, engine).launch(executable_path=os.environ.get("GD_CHROMIUM"))
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.context = self.browser.new_context(accept_downloads=True)
        self.addCleanup(self.context.close)
        self.context.set_default_timeout(10_000)
        self.context.route("**/*", self.route_request)
        self.page = self.context.new_page()
        self.html = ""
        self.rpc = None
        self.auth_fixture = None
        self.temp = self.enterContext(TemporaryDirectory(prefix="gd-academic-browser-"))

    def route_request(self, route):
        url = route.request.url
        if url == PRINT:
            return route.fulfill(content_type="text/html", body=self.html)
        if url.startswith(ORIGIN + "/"):
            return route.continue_()
        if url.startswith(API + "auth/v1/") and self.auth_fixture:
            if route.request.method == "OPTIONS":
                return route.fulfill(status=204, headers=CORS)
            if "/token?grant_type=password" in url:
                return self.respond(route, self.auth_fixture)
            if url.endswith("/user"):
                return self.respond(route, self.auth_fixture["user"])
        if url.startswith(API + "rest/v1/"):
            if route.request.method == "OPTIONS":
                return route.fulfill(status=204, headers=CORS)
            if self.rpc:
                return self.rpc(route)
            return self.respond(route, None)
        return route.abort()

    @staticmethod
    def respond(route, data, status=200):
        return route.fulfill(headers=CORS, status=status, json=data)

    def iniciar_sesion_sintetica(self):
        correo = "representante@example.test"
        self.auth_fixture = {
            "access_token": "sesion-sintetica", "refresh_token": "renovacion-sintetica",
            "token_type": "bearer", "expires_in": 3600,
            "user": {"id": "00000000-0000-4000-8000-000000000001", "email": correo, "aud": "authenticated"},
        }
        self.page.get_by_role("textbox", name="Correo electrónico").fill(correo)
        self.page.get_by_label("Contraseña", exact=True).fill("fixture-local")
        self.page.get_by_role("button", name="Ingresar").click()

    def load_harness(self):
        self.page.goto(HOST)
        self.page.evaluate(HARNESS)

    def report(self, kind, course="CUR-001", subject="ASIG-001"):
        data = self.page.evaluate("params => window.qa.reporte(...params)", [kind, course, subject])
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

    def test_reports_preserve_level_and_special_subject_values(self):
        self.load_harness()
        for course, subject, expected in (
            ("CUR-000", "ASIG-001", "B+"),
            ("CUR-004", "ASIG-001", "8,15"),
            ("CUR-007", "ASIG-001", "8,15"),
            ("CUR-001", "ASIG-00B", "Gusto por la lectura en desarrollo intermedio"),
            ("CUR-004", "ASIG-000", "Siempre"),
        ):
            report, _ = self.report("trimestral", course, subject)
            student = report.locator("tbody tr").filter(has_text="Estudiante QA Inicial").first
            expect(student.get_by_text(expected, exact=True)).to_be_visible()
            report.close()

    def test_login_route_and_public_route_load_their_respective_views(self):
        self.page.goto(APP)
        expect(self.page.get_by_role("heading", name="Iniciar sesión")).to_be_visible()
        expect(self.page.get_by_role("button", name="Ingresar")).to_be_enabled()
        self.page.evaluate("() => { location.hash = 'notas=' + 'a'.repeat(64) }")
        expect(self.page.get_by_role("heading", name="Consulta de documentos")).to_be_visible()
        expect(self.page.get_by_role("heading", name="Iniciar sesión")).to_have_count(0)
        self.iniciar_sesion_sintetica()
        expect(self.page.get_by_role("heading", name="Detalle de notas")).to_be_visible()

    def test_navigation_by_profile_and_individual_report(self):
        perfil = {"rol": "docente", "tutor": False}
        reporte = {
            "clase": "asignatura", "alumno": "Estudiante Sintético", "curso": "Quinto EGB", "paralelo": "A",
            "asignatura": "Matemática", "docentes": "Docente Sintético", "institucion": "Unidad Educativa Emiliano Hinostroza",
            "anio_inicio": 2027, "anio_fin": 2028, "trimestre": "Trimestre 1", "parcial": 1, "elemental": False,
            "cualitativa": False, "editable": True, "insumos": [{"id": "a", "titulo": "Actividad del primer parcial",
                "tipo": "aporte", "parcial": 1}, {"id": "b", "titulo": "Actividad pendiente", "tipo": "aporte", "parcial": 1}],
            "notas": {"a": 875}, "mejoras": {}, "textos": None,
        }

        def entregar(route):
            recurso = route.request.url.split("?")[0].rsplit("/", 1)[-1]
            if recurso == "roles_de_sesion":
                return self.respond(route, [{"role": perfil["rol"]}])
            if recurso == "tutores_curso":
                return self.respond(route, [{"docente_id": "tutor-sintetico"}] if perfil["tutor"] else [])
            if recurso == "periodos_lectivos":
                return self.respond(route, [
                    {"id_periodo": "costa-qa", "anio_inicio": 2027, "anio_fin": 2028, "estado": "activo", "modelo_evaluacion": "costa_2027"},
                    {"id_periodo": "previo-qa", "anio_inicio": 2026, "anio_fin": 2027, "estado": "cerrado", "modelo_evaluacion": "vigente"},
                ])
            if recurso == "trimestres":
                return self.respond(route, [{"id_trimestre": f"t{n}", "nombre": f"Trimestre {n}"} for n in (1, 2, 3)])
            if recurso == "asignaciones_docente":
                return self.respond(route, [{"curso": {"id": "CUR-001", "nombre": "Quinto EGB"},
                    "paralelo": {"id": "PAR-001", "nombre": "A"}, "materia": {"id": "ASIG-001", "nombre": "Matemática"}}])
            if recurso == "listar_nomina_asistencia":
                return self.respond(route, [{"id": "qa-m1", "nombre": "Estudiante Sintético", "editable": True, "vigencias": []}])
            if recurso == "gestionar_reporte_asignatura":
                solicitud = route.request.post_data_json
                if solicitud["p_accion"] == "vista":
                    return self.respond(route, {"informe": reporte, "revision": "vista-sintetica"})
                if solicitud["p_accion"] == "representantes":
                    return self.respond(route, [])
            if recurso == "gestionar_detalle_notas":
                trimestre = int(route.request.post_data_json["p_trimestre"][-1])
                insumos = [
                    {"id": "formativa", "titulo": f"Investigación aplicada del trimestre {trimestre}", "tipo": "aporte"},
                    {"id": "proyecto", "titulo": "Aplicación interdisciplinaria", "tipo": "proyecto"},
                    {"id": "evaluacion", "titulo": "Evaluación de cierre", "tipo": "evaluacion"},
                ]
                nota = 700 + 100 * trimestre
                return self.respond(route, {"informe": {
                    "estudiante": "Estudiante Sintético", "curso": "Quinto EGB", "paralelo": "A",
                    "periodo": "2027–2028", "trimestre": f"Trimestre {trimestre}", "materia": "Matemática",
                    "curso_id": "CUR-001", "asignatura_id": "ASIG-001", "peso": 15, "insumos": insumos,
                    "notas": {i["id"]: nota for i in insumos}, "mejoras": {}, "valoracion": None,
                }, "version": "sintetica", "vence_en": None})
            return self.respond(route, None)

        self.rpc = entregar
        nav = self.page.get_by_role("navigation", name="Navegación principal")
        carpeta = os.environ.get("GD_EVIDENCIA_PERFILES")
        for etiqueta, rol, tutor in [("docente", "docente", False), ("tutor", "docente", True),
                                    ("rectorado", "admin_general", False)]:
            with self.subTest(perfil=etiqueta):
                perfil.update(rol=rol, tutor=tutor)
                self.page.goto(APP)
                self.page.evaluate("localStorage.clear()")
                self.page.reload()
                self.iniciar_sesion_sintetica()
                expect(nav.get_by_role("button", name="Reporte de notas")).to_be_visible()
                expect(nav.get_by_role("button", name="Certificados")).to_have_count(int(tutor or rol == "admin_general"))
                expect(nav.get_by_role("button", name="Estudiantes")).to_have_count(int(rol == "admin_general"))
                if rol == "docente":
                    expect(nav.get_by_role("button", name="Mis asignaciones")).to_be_visible()
                if carpeta:
                    self.page.screenshot(path=str(Path(carpeta) / f"perfil-{etiqueta}.png"))
                if etiqueta == "docente":
                    nav.get_by_role("button", name="Reporte de notas").click()
                    self.page.get_by_label("Curso", exact=True).select_option("CUR-001")
                    self.page.get_by_label("Paralelo", exact=True).select_option("PAR-001")
                    self.page.get_by_label("Asignatura", exact=True).select_option("ASIG-001")
                    self.page.get_by_label("Estudiante", exact=True).select_option("qa-m1")
                    marco = self.page.frame_locator("iframe[title='Reporte de notas · Matemática']")
                    expect(marco.get_by_role("heading", name="Reporte individual de notas por asignatura")).to_be_visible()
                    evaluada = marco.get_by_role("row").filter(has_text="Actividad del primer parcial")
                    expect(evaluada.get_by_role("cell", name="8,75", exact=True)).to_be_visible()
                    pendiente = marco.get_by_role("row").filter(has_text="Actividad pendiente")
                    expect(pendiente.get_by_role("cell", name="Pendiente", exact=True).first).to_be_visible()
                    if carpeta:
                        self.page.screenshot(path=str(Path(carpeta) / "reporte-notas.png"), full_page=True)
                    self.page.get_by_label("Tipo de reporte").select_option("trimestral")
                    expect(marco.get_by_role("row", name=re.compile("Investigación aplicada del trimestre 1"))).to_be_visible()
                    self.page.get_by_label("Tipo de reporte").select_option("anual")
                    expect(marco.get_by_role("row", name=re.compile("Investigación aplicada del trimestre 3"))).to_be_visible()
                    expect(marco.get_by_text("Promedio anual", exact=True)).to_be_visible()
                    expect(marco.locator(".indicadores").get_by_text("9,00", exact=True)).to_have_count(2)
                    expect(self.page.get_by_label("Parcial", exact=True)).to_have_count(0)
                    expect(self.page.get_by_role("button", name="Descargar PDF")).to_be_enabled()
                    self.html = marco.locator("html").evaluate("n => '<!doctype html>' + n.outerHTML")
                    documento = self.context.new_page()
                    documento.goto(PRINT)
                    pdf = Path(self.temp) / "notas-anuales.pdf"
                    documento.pdf(path=pdf, prefer_css_page_size=True, print_background=True)
                    texto = check_output(["pdftotext", str(pdf), "-"], text=True)
                    self.assertIn("Investigación aplicada del trimestre 3", texto)
                    self.assertEqual(len([p for p in texto.split("\f") if p.strip()]), 1)
                    self.page.get_by_label("Período lectivo").select_option("previo-qa")
                    expect(self.page.get_by_label("Tipo de reporte").locator('option[value="parcial"]')).to_have_count(0)

    def test_alta_docente_por_excel(self):
        enviados = []

        def entregar(route):
            recurso = route.request.url.split("?")[0].rsplit("/", 1)[-1]
            if recurso == "roles_de_sesion":
                return self.respond(route, [{"role": "admin_general"}])
            if recurso == "docentes":
                return self.respond(route, [])
            if recurso == "importar_fichas_docentes":
                enviados.extend(route.request.post_data_json["p_filas"])
                return self.respond(route, {"creadas": 1, "actualizadas": 0})
            return self.respond(route, None)

        self.rpc = entregar
        self.page.goto(APP)
        self.iniciar_sesion_sintetica()
        self.page.get_by_role("navigation").get_by_role("button", name="Docentes", exact=True).click()
        self.page.get_by_text("Importar docentes desde Excel", exact=True).click()
        carpeta = os.environ.get("GD_EVIDENCIA_PERFILES", self.temp)
        destino = Path(carpeta) / "plantilla-docentes.xlsx"
        with self.page.expect_download() as descargado:
            self.page.get_by_role("button", name="Descargar plantilla Excel").click()
        descargado.value.save_as(destino)
        libro = load_workbook(destino)
        self.assertEqual(libro.sheetnames, ["Docentes", "Instrucciones"])
        self.assertEqual(libro["Docentes"]["A2"].value, "0000000001")
        self.assertEqual(libro["Docentes"]["A2"].data_type, "s")
        libro["Docentes"].append([celda.value for celda in libro["Docentes"][2]])
        invalido = self.temp + "/duplicados.xlsx"
        libro.save(invalido)
        libro.close()
        archivo = self.page.get_by_label("Archivo de docentes", exact=True)
        archivo.set_input_files(invalido)
        expect(self.page.get_by_text("Identificación duplicada en el Excel.", exact=True)).to_have_count(2)
        expect(self.page.get_by_role("button", name="Confirmar importación")).to_be_disabled()
        archivo.set_input_files(destino)
        expect(self.page.get_by_text("Altas: 1. Actualizaciones: 0. Filas con errores: 0.")).to_be_visible()
        self.page.get_by_role("button", name="Confirmar importación").click()
        expect(self.page.get_by_text("Fichas creadas: 1. Actualizadas: 0.")).to_be_visible()
        self.assertEqual(len(enviados), 1)
        self.assertEqual(enviados[0]["identificacion"], "0000000001")


    def test_attendance_effective_dates_matrix_and_bulk_request(self):
        self.load_harness()
        submitted = []
        students = [{"id": "qa-alta", "nombre": "QA Incorporación", "editable": True,
                     "vigencias": [{"desde": "2024-01-08", "hasta": None}]},
                    {"id": "qa-legado", "nombre": "QA Legado", "editable": True, "vigencias": []},
                    {"id": "qa-traslado", "nombre": "QA Origen", "editable": False,
                     "vigencias": [{"desde": "2024-01-01", "hasta": "2024-01-08"}]}]
        sessions = [
            {"id": "00000000-0000-4000-8000-000000000081", "fecha": "2024-01-05", "hora": 1,
             "revision": 0, "tema": "", "marcas_asistencia": [{"matricula_id": "qa-traslado", "estado": "FI",
                                                              "observacion": "Marca de origen"}]},
            {"id": "00000000-0000-4000-8000-000000000082", "fecha": "2024-01-08", "hora": 1,
             "revision": 0, "tema": "", "marcas_asistencia": []},
        ]

        def deliver(route):
            resource = route.request.url.split("?", 1)[0].rsplit("/", 1)[-1]
            if resource == "listar_nomina_asistencia":
                return self.respond(route, students)
            if resource == "sesiones_asistencia":
                return self.respond(route, sessions)
            if resource == "cambiar_asistencia":
                submitted.append(route.request.post_data_json)
                return self.respond(route, 1)
            return self.respond(route, None)

        self.rpc = deliver
        self.page.evaluate("() => window.qa.renderAsistencia()")
        expect(self.page.get_by_role("button", name="QA Incorporación · 2024-01-05 · hora 1 · No aplica")).to_be_disabled()
        expect(self.page.get_by_role("button", name="QA Legado · 2024-01-08 · hora 1 · Sin fecha verificada")).to_be_disabled()
        expect(self.page.get_by_role("button", name="QA Origen · 2024-01-05 · hora 1 · Falta injustificada")).to_be_visible()
        expect(self.page.get_by_role("button", name="Marcar todos presentes · 2024-01-05 · 1")).to_be_disabled()
        self.page.get_by_role("button", name="Marcar todos presentes · 2024-01-08 · 1").click()
        expect(self.page.get_by_text("Asistencia guardada.", exact=True)).to_be_visible()
        self.assertEqual(len(submitted), 1)
        self.assertEqual(submitted[0]["p_marcas"], {"qa-alta": {"estado": "P", "observacion": ""}})
        self.assertEqual(submitted[0]["p_fecha"], "2024-01-08")

    def test_attendance_mobile_layout_and_sticky_scroll(self):
        self.page.set_viewport_size({"width": 390, "height": 844})
        self.load_harness()
        students = [
            {"id": f"qa-m-{i}", "nombre": f"Estudiante Móvil {i:02d}", "editable": True,
             "vigencias": [{"desde": "2024-01-01", "hasta": None}]}
            for i in range(1, 19)
        ]
        sessions = [
            {"id": f"00000000-0000-4000-8000-0000000001{i:02d}", "fecha": f"2024-01-{10 + i:02d}",
             "hora": 1, "revision": 1, "tema": "", "marcas_asistencia": []}
            for i in range(1, 7)
        ]

        def deliver(route):
            resource = route.request.url.split("?", 1)[0].rsplit("/", 1)[-1]
            if resource == "listar_nomina_asistencia":
                return self.respond(route, students)
            if resource == "sesiones_asistencia":
                return self.respond(route, sessions)
            if resource == "cambiar_asistencia":
                payload = route.request.post_data_json
                for s in sessions:
                    if s["id"] == payload["p_id"]:
                        s["revision"] += 1
                        marks = {m["matricula_id"]: m for m in s["marcas_asistencia"]}
                        for mid, val in payload["p_marcas"].items():
                            marks[mid] = {"matricula_id": mid, **val}
                        s["marcas_asistencia"] = list(marks.values())
                        return self.respond(route, s["revision"])
                return self.respond(route, 2)
            return self.respond(route, None)

        self.rpc = deliver
        self.page.evaluate("""() => {
          const qa = document.getElementById('qa');
          const agenda = document.createElement('section');
          agenda.className = 'horario-agenda';
          const host = document.createElement('section');
          host.className = 'horario-asistencia';
          agenda.appendChild(host);
          qa.replaceWith(agenda);
          const wrap = document.createElement('section');
          wrap.className = 'grades-page horario-page';
          agenda.parentNode.insertBefore(wrap, agenda);
          wrap.appendChild(agenda);
          host.id = 'qa';
          window.qa.renderAsistencia();
        }""")
        first_cell = self.page.get_by_role("button", name="Estudiante Móvil 01 · 2024-01-11 · hora 1 · Presente por defecto")
        last_cell = self.page.get_by_role("button", name="Estudiante Móvil 18 · 2024-01-16 · hora 1 · Presente por defecto")
        expect(first_cell).to_be_visible()
        overflow = self.page.evaluate("() => document.documentElement.scrollWidth <= window.innerWidth")
        self.assertTrue(overflow, "La matriz de asistencia no debe desbordar el ancho móvil dentro de horario-asistencia.")
        first_cell.click()
        expect(self.page.get_by_role("button", name="Estudiante Móvil 01 · 2024-01-11 · hora 1 · Falta injustificada")).to_be_visible()
        last_cell.click()
        expect(self.page.get_by_role("button", name="Estudiante Móvil 18 · 2024-01-16 · hora 1 · Falta injustificada")).to_be_visible()

    def horario_asistencia_fixture(self, width):
        fecha = "2024-01-10"
        fecha_futura = "2024-01-22"
        self.page.set_viewport_size({"width": width, "height": 844})
        self.page.clock.set_fixed_time(datetime(2024, 1, 15, 14, tzinfo=timezone.utc))
        self.load_harness()
        students = [
            {"id": f"qa-v{i}", "nombre": f"QA Estudiante {i:02d}", "editable": True,
             "vigencias": [{"desde": "2024-01-01", "hasta": None}]}
            for i in range(1, 19)
        ] + [{"id": "qa-bloqueada", "nombre": "QA Sin vigencia", "editable": True, "vigencias": []}]
        sessions = {}
        writes = []
        pending = []

        def guardar(route):
            payload = route.request.post_data_json
            writes.append(payload)
            f = payload["p_fecha"]
            if payload["p_accion"] == "crear":
                self.assertNotIn(f, sessions)
                sessions[f] = {"id": payload["p_id"], "fecha": f, "hora": 1, "tema": "",
                               "revision": 0, "marcas_asistencia": []}
            row = sessions[f]
            self.assertEqual(payload["p_id"], row["id"])
            self.assertEqual(payload["p_revision"], row["revision"])
            self.assertNotIn("qa-bloqueada", payload["p_marcas"])
            marks = {m["matricula_id"]: m for m in row["marcas_asistencia"]}
            marks.update({key: {"matricula_id": key, **mark} for key, mark in payload["p_marcas"].items()})
            row["marcas_asistencia"] = list(marks.values())
            row["revision"] += 1
            return self.respond(route, row["revision"])

        def deliver(route):
            url = route.request.url
            resource = url.split("?", 1)[0].rsplit("/", 1)[-1]
            if resource == "listar_nomina_asistencia":
                return self.respond(route, students)
            if resource == "sesiones_asistencia":
                rows = [s for f, s in sessions.items() if f"fecha=eq.{f}" in url]
                return self.respond(route, rows)
            if resource == "consultar_horario":
                query = route.request.post_data_json
                rows = [{"bloque_id": f"qa-bloque-{f}", "fecha": f, "ordinal": 1, "inicio": 420, "fin": 465,
                         "habilitada": True, "suspendida": False, "pausas": [], "docente_nombre": "QA Docente",
                         "curso_id": "CUR-001", "curso_nombre": "5.º EGB", "paralelo_id": "qa-a",
                         "paralelo_nombre": "A", "asignatura_id": "ASIG-001", "asignatura_nombre": "Lengua",
                         "trimestre_id": "qa-t1", "trimestre_nombre": "QA T1", "trimestre_inicio": "2024-01-01",
                         "trimestre_fin": "2024-03-31", "sesion_id": sessions.get(f, {}).get("id"),
                         "estado_asistencia": "con_marcas" if f in sessions else "sin_sesion"}
                        for f in [fecha, fecha_futura] if query["p_desde"] <= f <= query["p_hasta"]]
                return self.respond(route, rows)
            if resource == "guardar_asistencia_horario":
                if not writes:
                    pending.append(route)
                    return None
                return guardar(route)
            return self.respond(route, [])

        self.rpc = deliver
        self.page.evaluate("() => window.qa.renderHorario()")
        return fecha, fecha_futura, sessions, writes, pending, guardar

    def test_horario_asistencia_fullscreen_preserves_context(self):
        fecha, _, _, _, _, _ = self.horario_asistencia_fixture(1440)
        date = self.page.get_by_label("Fecha del horario")
        view = self.page.get_by_role("combobox", name="Vista", exact=True)
        filter_input = self.page.get_by_label("Filtrar clases")
        self.page.locator("#qa").evaluate("(el) => { el.style.padding = '450px 0 600px'; }")
        date.fill(fecha)
        view.select_option("semana")
        filter_input.fill("Lengua")
        self.page.get_by_role("button", name="Mes siguiente del calendario").click()
        self.page.evaluate("() => window.scrollTo(0, 300)")
        self.page.locator(".horario-bloque").filter(has_text="Lengua").click()
        detail = self.page.get_by_role("dialog", name="Lengua", exact=True)
        opener = detail.get_by_role("button", name="Abrir asistencia")
        # El detalle y el calendario se mantienen montados mientras la asistencia está al frente.
        scroll = self.page.evaluate("() => window.scrollY")
        self.assertGreater(scroll, 0)
        opener.click()
        screen = self.page.locator(".horario-asistencia-pantalla[open]")
        expect(screen.get_by_role("heading", name="Lengua")).to_be_visible()
        self.assertEqual(screen.evaluate("(el) => Math.round(el.getBoundingClientRect().width)"), 1440)
        screen.get_by_role("button", name="Cerrar asistencia").click()
        expect(screen).to_have_count(0)
        expect(opener).to_be_focused()
        self.assertEqual(self.page.evaluate("() => window.scrollY"), scroll)
        expect(date).to_have_value(fecha)
        expect(view).to_have_value("semana")
        expect(filter_input).to_have_value("Lengua")
        expect(self.page.locator(".horario-lateral").get_by_role("heading", name="febrero de 2024")).to_be_visible()
        opener.click()
        expect(screen).to_be_visible()
        self.page.keyboard.press("Escape")
        expect(screen).to_have_count(0)
        expect(opener).to_be_focused()

    def test_horario_asistencia_mobile_first_mark_and_back(self):
        fecha, fecha_futura, sessions, writes, pending, guardar = self.horario_asistencia_fixture(390)
        date = self.page.get_by_label("Fecha del horario")
        date.fill(fecha)
        opener = self.page.get_by_role("button", name="Abrir asistencia")
        opener.click()
        screen = self.page.locator(".horario-asistencia-pantalla[open]")
        cell = screen.get_by_role("button", name=re.compile(r"QA Estudiante 01 · .* · hora 1 · "))
        expect(cell).to_have_accessible_name(re.compile("Presente sugerido"))
        expect(screen.get_by_text("0 sesiones", exact=True)).to_be_visible()
        expect(screen.get_by_role("button", name=re.compile("QA Sin vigencia.*Sin fecha verificada"))).to_be_disabled()
        self.assertIn("1 de 19", screen.get_by_text("Matrículas activas sin vigencia", exact=False).inner_text())
        scroll = screen.get_by_role("region", name="Matriz de asistencia desplazable")
        self.assertTrue(scroll.evaluate("(el) => el.scrollWidth > el.clientWidth && el.scrollHeight > el.clientHeight"))
        self.assertTrue(screen.evaluate("(el) => el.scrollWidth <= el.clientWidth"))
        cell.click()
        detail = self.page.get_by_role("dialog", name="Detalle y justificación")
        expect(detail.get_by_role("radio", name="Presente", exact=True)).to_be_checked()
        detail.get_by_role("radio", name="Falta justificada").check()
        detail.get_by_role("textbox", name="Observación o motivo de justificación").fill("Novedad de prueba")
        detail.get_by_role("button", name="Guardar detalle").click()
        expect(screen.get_by_role("button", name="Cerrar asistencia", include_hidden=True)).to_be_disabled()
        self.page.evaluate("() => history.back()")
        self.page.wait_for_function("() => Boolean(history.state?.gestionDocenteAsistencia)")
        expect(detail).to_be_visible()
        self.assertFalse(sessions)
        self.assertEqual(len(pending), 1)
        guardar(pending.pop())
        expect(cell).to_have_accessible_name(re.compile("Falta justificada"))
        expect(screen.get_by_text("1 sesiones", exact=True)).to_be_visible()
        expect(screen.get_by_role("button", name=re.compile("QA Estudiante 02.*Presente por defecto"))).to_be_visible()
        for name in ["Presente", "Falta injustificada", "Atraso", "Falta justificada"]:
            cell.click()
            expect(cell).to_have_accessible_name(re.compile(f"· {name}$"))
        self.assertEqual(len(sessions), 1)
        self.assertEqual([x["p_accion"] for x in writes], ["crear"] + ["marcar"] * 4)
        self.assertEqual(len({x["p_id"] for x in writes}), 1)
        self.assertEqual([x["p_revision"] for x in writes], list(range(5)))
        self.assertEqual(sessions[fecha]["marcas_asistencia"][0]["observacion"], "Novedad de prueba")
        self.page.evaluate("() => history.back()")
        expect(screen).to_have_count(0)
        expect(opener).to_be_focused()
        expect(self.page.get_by_text("Con marcas registradas", exact=True)).to_be_visible()
        opener.click()
        screen.get_by_role("button", name="Volver al horario").click()
        expect(screen).to_have_count(0)
        sessions[fecha_futura] = {"id": "00000000-0000-4000-8000-000000000301", "fecha": fecha_futura,
                                   "hora": 1, "tema": "", "revision": 1,
                                   "marcas_asistencia": [{"matricula_id": "qa-v1", "estado": "P", "observacion": ""}]}
        date.fill(fecha_futura)
        opener.click()
        expect(screen.get_by_text("El registro de asistencia estará disponible desde la fecha de la clase.")).to_be_visible()
        expect(cell).to_have_accessible_name(re.compile("· Presente$"))
        expect(screen.locator(".asistencia-verde")).to_have_text("0")
        cell.click()
        expect(detail.get_by_role("radio", name="Presente", exact=True)).to_be_disabled()
        expect(detail.get_by_role("button", name="Guardar detalle")).to_have_count(0)
        self.assertEqual(len(writes), 5)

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
        self.iniciar_sesion_sintetica()
        expect(self.page.get_by_role("alert")).to_contain_text("No se pudo consultar")
        self.page.get_by_role("button", name="Reintentar").click()
        expect(self.page.get_by_role("heading", name=note["estudiante"])).to_be_visible()
        expect(self.page.locator(".detalle-notas-resultado")).to_contain_text("8,15 / 10")
        expect(self.page.locator(".detalle-notas-informe header")).to_contain_text("Paralelo A · 2024–2025")
        self.page.evaluate("hash => { location.hash = hash }", "notas=" + "b" * 64)
        expect(self.page.get_by_text("El documento no está disponible para esta cuenta o el enlace ya venció.", exact=False)).to_be_visible()
        expect(self.page.locator(".detalle-notas-informe")).to_have_count(0)

    def test_cierre_context_change_and_duplicate_save(self):
        self.load_harness()
        held = []
        writes = []

        def deliver(route):
            if not route.request.url.endswith("/gestionar_cierre_anual"):
                return self.respond(route, None)
            payload = route.request.post_data_json
            if payload["p_accion"] == "guardar":
                writes.append(payload)
                return self.respond(route, closure_data("Estudiante QA Vigente", 2, 50))
            if payload["p_curso"] == "CUR-004":
                held.append(route)
                return
            return self.respond(route, closure_data("Estudiante QA Vigente"))

        self.rpc = deliver
        with self.page.expect_request(lambda r: r.method == "POST" and r.url.endswith("/gestionar_cierre_anual")):
            self.page.evaluate("() => window.qa.renderCierre('CUR-004')")
        self.page.evaluate("() => window.qa.renderCierre('CUR-001')")
        expect(self.page.get_by_role("rowheader", name=re.compile(r"^Estudiante QA Vigente\b"))).to_be_visible()
        self.assertEqual(len(held), 1)
        with self.page.expect_response(lambda r: r.request.method == "POST" and
                                       r.url.endswith("/gestionar_cierre_anual") and
                                       r.request.post_data_json["p_curso"] == "CUR-004"):
            self.respond(held[0], closure_data("Estudiante QA Anterior"))
        expect(self.page.get_by_role("rowheader", name=re.compile(r"^Estudiante QA Vigente\b"))).to_be_visible()
        expect(self.page.get_by_role("rowheader", name=re.compile(r"^Estudiante QA Anterior\b"))).to_have_count(0)
        expect(self.page.get_by_text("Revisión de Junta", exact=True)).to_be_visible()

        self.page.get_by_role("textbox", name="Nota de supletorio de Estudiante QA Vigente").fill("0,50")
        button = self.page.get_by_role("button", name="Guardar supletorios")
        with self.page.expect_response(lambda r: r.request.method == "POST" and
                                       r.url.endswith("/gestionar_cierre_anual") and
                                       r.request.post_data_json["p_accion"] == "guardar"):
            button.dblclick()
        expect(self.page.get_by_text("Supletorios guardados.")).to_be_visible()
        expect(button).to_be_disabled()
        self.assertEqual(len(writes), 1)
        self.assertEqual(writes[0]["p_revision"], 1)
        self.assertEqual(writes[0]["p_notas"], {"m1": 50})
        expect(self.page.get_by_text("No alcanzó el mínimo · Revisión de Junta", exact=True)).to_be_visible()


    def test_cierre_retry_after_lost_save_response(self):
        self.load_harness()
        writes = []

        def deliver(route):
            payload = route.request.post_data_json
            if payload["p_accion"] == "consultar":
                return self.respond(route, closure_data("Estudiante QA Reintento",
                    revision=2 if writes else 1, grade=50 if writes else None))
            writes.append(payload)
            if len(writes) == 1:
                return route.abort("connectionreset")
            return self.respond(route, {"code": "40001", "message": "El cierre cambió. Actualiza la hoja."}, status=409)

        self.rpc = deliver
        self.page.evaluate("() => window.qa.renderCierre('CUR-001')")
        field = self.page.get_by_role("textbox", name="Nota de supletorio de Estudiante QA Reintento")
        field.fill("0,50")
        save = self.page.get_by_role("button", name="Guardar supletorios")
        save.click()
        expect(self.page.get_by_role("alert")).to_contain_text("No se pudo")
        expect(field).to_have_value("0,50")
        save.click()
        expect(self.page.get_by_role("alert")).to_contain_text("El cierre cambió")
        self.assertEqual([entry["p_revision"] for entry in writes], [1, 1])
        self.page.once("dialog", lambda dialog: dialog.accept())
        self.page.get_by_role("button", name="Descartar y actualizar").click()
        expect(field).to_have_value("0,50")
        expect(self.page.get_by_text("No alcanzó el mínimo · Revisión de Junta", exact=True)).to_be_visible()

    def test_xlsx_import_duplicates_and_confirmation(self):
        self.load_harness()
        imports = []
        catalogs = {
            "periodos_lectivos": [{"id_periodo": "qa-period", "anio_inicio": 2024, "anio_fin": 2025, "estado": "activo"}],
            "cursos": [{"id_curso": "CUR-001", "nombre": "Quinto EGB"}],
            "paralelos": [{"id_paralelo": "qa-a", "nombre": "A"}],
        }

        def deliver(route):
            url = route.request.url
            if url.endswith("/importar_estudiantes_por_periodo"):
                payload = route.request.post_data_json
                imports.append(payload)
                return self.respond(route, {"confirmada": payload["p_confirmar"], "errores": [],
                    "resumen": {"estudiantes_nuevos": 2, "estudiantes_existentes": 0,
                     "matriculas_nuevas": 2, "matriculas_existentes": 0, "nombres_distintos": 0}})
            resource = url.split("?", 1)[0].rsplit("/", 1)[-1]
            return self.respond(route, catalogs.get(resource, []))

        def workbook(second_id):
            book = Workbook()
            book.active.append(["Cédula", "Curso", "Paralelo", "Nombres", "Apellidos"])
            book.active.append(["0000000801", "Quinto EGB", "A", "Ana", "Prueba"])
            book.active.append([second_id, "Quinto EGB", "A", "Eva", "Prueba"])
            path = Path(self.temp) / f"qa-{second_id}.xlsx"
            book.save(path)
            return path

        self.rpc = deliver
        self.page.evaluate("() => window.qa.renderImportacion()")
        self.page.get_by_label("Período lectivo").select_option("qa-period")
        self.page.get_by_label("Fecha efectiva de las nuevas incorporaciones").fill("2024-01-08")
        file = self.page.get_by_label("Archivo Excel")
        file.set_input_files(workbook("0000000801"))
        expect(self.page.get_by_text("2 filas · 2 por corregir en el Excel")).to_be_visible()
        validate = self.page.get_by_role("button", name="Validar contra el padrón")
        expect(validate).to_be_disabled()
        self.assertEqual(imports, [])
        file.set_input_files(workbook("0000000802"))
        validate.click()
        self.page.get_by_role("button", name="Confirmar importación").click()
        expect(self.page.locator("output")).to_contain_text("Matrículas nuevas: 2")
        self.assertEqual([item["p_confirmar"] for item in imports], [False, True])
        self.assertEqual([r["identificacion"] for r in imports[1]["p_filas"]], ["0000000801", "0000000802"])
        self.assertEqual(imports[1]["p_periodo"], "qa-period")
        self.assertEqual(imports[1]["p_fecha_efectiva"], "2024-01-08")


if __name__ == "__main__":
    unittest.main(verbosity=2)
