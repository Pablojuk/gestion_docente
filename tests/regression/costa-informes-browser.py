"""Comprueba el recorrido de los docentes y representantes en el stack aislado."""
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def ingresar(page, correo):
    page.get_by_label("Correo electrónico").fill(correo)
    page.get_by_label("Contraseña", exact=True).fill(os.environ["COSTA_QA_PASSWORD"])
    with page.expect_response(lambda r: "/auth/v1/token?grant_type=password" in r.url) as acceso:
        page.get_by_role("button", name="Ingresar", exact=True).click()
    assert acceso.value.ok, f"Auth rechazó el acceso sintético con HTTP {acceso.value.status}"



def elegir(page, etiqueta, valor):
    page.get_by_label(etiqueta, exact=True).select_option(valor, timeout=10000)


def mostrar_pdf(page, browser, destino, selector="iframe.boletines-vista"):
    marcado = page.locator(selector).get_attribute("srcdoc")
    assert marcado
    muestra = browser.new_page(viewport={"width": 1060, "height": 1240})
    muestra.set_content(marcado, wait_until="networkidle")
    muestra.screenshot(path=destino.with_suffix(".png"), full_page=True)
    pdf = muestra.pdf(path=destino.with_suffix(".pdf"), prefer_css_page_size=True, print_background=True)
    assert pdf.startswith(b"%PDF-") and len(pdf) > 5000
    muestra.close()


def main():
    evidencia = Path(os.environ["COSTA_QA_EVIDENCIA"])
    evidencia.mkdir(parents=True, exist_ok=True)
    url = os.environ.get("COSTA_QA_ORIGEN", "http://127.0.0.1:8765") + "/gestion_docente/"

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("COSTA_QA_CHROMIUM"))
        page = browser.new_page(viewport={"width": 1540, "height": 1050})
        page.goto(url)
        ingresar(page, "rectorado.costa@example.test")
        page.locator('[data-module="certificados"]').click()
        expect(page.locator('[data-module="detalle-notas"]')).to_have_count(0)
        elegir(page, "Período lectivo", "costa-qa")
        elegir(page, "Curso", "CUR-001")
        elegir(page, "Paralelo", "costa-qa-a")
        elegir(page, "Tipo de documento", "parcial")
        elegir(page, "Trimestre", "costa-qa-t1")
        elegir(page, "Estudiante", "costa-qa-m1")
        vista = page.frame_locator("iframe.boletines-vista")
        expect(vista.locator("#doc-parcial")).to_have_text("Parcial 1")
        expect(vista.locator(".tabla-calificaciones")).to_contain_text("8,00")
        expect(vista.locator(".caja-comportamiento")).to_contain_text("Transforma los desacuerdos")
        mostrar_pdf(page, browser, evidencia / "modelo-b")
        elegir(page, "Parcial", "2")
        expect(vista.locator(".tabla-calificaciones")).to_contain_text("9,50")
        recomendacion = "Completar y revisar las actividades formativas."
        page.get_by_role("textbox", name="Recomendaciones de aprendizaje").fill(recomendacion)
        expect(page.get_by_role("button", name="Imprimir / Guardar PDF")).to_have_count(0)
        page.get_by_role("button", name="Guardar observaciones y recomendaciones").click()
        expect(vista.locator(".bloque-observaciones")).to_contain_text(recomendacion)
        page.get_by_role("button", name="Actualizar").click()
        expect(page.get_by_role("textbox", name="Recomendaciones de aprendizaje")).to_have_value(recomendacion)

        page.get_by_text("Compartir enlace del informe", exact=True).click()
        page.get_by_label("Correo de la cuenta verificada").fill("representante.costa@example.test")
        page.get_by_role("button", name="Vincular representante verificado").click()
        expect(page.get_by_text("Representante vinculado a este estudiante.")).to_be_visible()
        page.get_by_role("button", name="Generar enlace", exact=True).click()
        campo = page.get_by_role("textbox", name="Enlace del informe")
        expect(campo).to_be_visible()
        enlace = campo.input_value()

        tercero = browser.new_page(viewport={"width": 390, "height": 880})
        tercero.goto(enlace)
        expect(tercero.get_by_role("heading", name="Consulta de documentos")).to_be_visible()
        ingresar(tercero, "otro.representante@example.test")
        expect(tercero.get_by_text("El informe no está disponible", exact=False)).to_be_visible()
        expect(tercero.locator("iframe")).to_have_count(0)
        tercero.get_by_role("button", name="Cambiar de cuenta").click()
        ingresar(tercero, "representante.costa@example.test")
        expect(tercero.frame_locator("iframe").locator("#doc-estudiante")).to_contain_text("Demo, Andrea")
        expect(tercero.frame_locator("iframe").locator("#doc-parcial")).to_have_text("Parcial 2")
        tercero.locator("iframe").evaluate(
            "(frame) => { frame.contentWindow.print = () => { frame.dataset.impreso = 'si' } }"
        )
        tercero.get_by_role("button", name="Imprimir / Guardar PDF").click()
        expect(tercero.locator("iframe")).to_have_attribute("data-impreso", "si")
        mostrar_pdf(tercero, browser, evidencia / "representante", "iframe.certificado-publico-vista")
        page.get_by_role("button", name="Revocar enlace", exact=True).click()
        expect(page.get_by_text("Enlace revocado.", exact=True)).to_be_visible()
        tercero.reload()
        expect(tercero.get_by_text("El informe no está disponible", exact=False)).to_be_visible()

        elegir(page, "Tipo de documento", "trimestral")
        expect(vista.get_by_text("8,72", exact=True).first).to_be_visible()
        expect(vista.get_by_text(recomendacion, exact=False)).to_be_visible()
        expect(vista.locator('[data-academic-field="t2"]')).to_have_count(0)
        page.get_by_text("Observaciones y recomendaciones del documento", exact=True).click()
        page.get_by_role("textbox", name="Observaciones académicas").fill("Observación trimestral sintética.")
        expect(page.get_by_role("button", name="Imprimir / Guardar PDF")).to_have_count(0)
        page.get_by_role("button", name="Guardar observaciones y recomendaciones").click()
        expect(vista.get_by_text("Observación trimestral sintética.", exact=False)).to_be_visible()

        elegir(page, "Estudiante", "costa-qa-m2")
        expect(page.get_by_text("Vista provisional", exact=False)).to_be_visible()
        expect(page.get_by_role("button", name="Imprimir / Guardar PDF")).to_have_count(0)

        elegir(page, "Estudiante", "costa-qa-m1")
        elegir(page, "Tipo de documento", "anual")
        expect(page.get_by_label("Parcial", exact=True)).to_have_count(0)
        expect(page.get_by_label("Trimestre", exact=True)).to_have_count(0)
        expect(vista.locator('[data-academic-field="t3"]').first).to_be_visible()
        elegir(page, "Tipo de documento", "certificado")
        expect(page.get_by_role("heading", name="Certificado individual")).to_be_visible()
        page.get_by_text("Observaciones y recomendaciones del documento", exact=True).click()
        page.get_by_role("textbox", name="Recomendaciones de aprendizaje").fill("Recomendación sintética del certificado.")
        page.get_by_role("button", name="Guardar observaciones y recomendaciones").click()
        expect(vista.get_by_text("Recomendación sintética del certificado.", exact=False)).to_be_visible()


        elegir(page, "Curso", "CUR-000")
        elegir(page, "Paralelo", "costa-qa-a")
        elegir(page, "Tipo de documento", "parcial")
        expect(vista.locator(".tabla-calificaciones")).to_contain_text("Valoración cualitativa")
        mostrar_pdf(page, browser, evidencia / "modelo-a")

        for curso, muestra in (("CUR-004", "superior"), ("CUR-007", "bachillerato")):
            elegir(page, "Curso", curso)
            elegir(page, "Paralelo", "costa-qa-a")
            elegir(page, "Tipo de documento", "parcial")
            expect(vista.locator(".tabla-calificaciones")).to_contain_text("Valoración del parcial")
            expect(vista.locator("#doc-estudiante")).to_contain_text("Camila" if curso == "CUR-004" else "Elena")
            mostrar_pdf(page, browser, evidencia / muestra)

        page.locator('[data-module="documentos"]').click()
        expect(page.get_by_text("Enlace revocado", exact=True)).to_be_visible()
        page.locator('[data-module="boletines"]').click()
        elegir(page, "Período lectivo", "costa-qa")
        page.get_by_label("Docente", exact=True).select_option(label="Costa QA, Docente")
        elegir(page, "Curso", "CUR-001")
        elegir(page, "Paralelo", "costa-qa-a")
        elegir(page, "Asignatura", "ASIG-001")
        expect(page.get_by_label("Informe correspondiente a")).to_have_count(0)
        expect(vista.locator("#tbody-trimestral").get_by_text("8,72", exact=True)).to_be_visible()
        mostrar_pdf(page, browser, evidencia / "boletin-grupal-trimestral")
        elegir(page, "Período del reporte", "anual")
        expect(vista.locator("#tbody-anual")).to_be_attached()
        expect(vista.get_by_text("1.er Trim.", exact=True).first).to_be_attached()
        mostrar_pdf(page, browser, evidencia / "boletin-grupal-anual")
        browser.close()

    print("Certificados, parciales, trimestre 8,72, anual, modo provisional, PDF, representantes, revocación, historial y boletines.")


if __name__ == "__main__":
    main()
