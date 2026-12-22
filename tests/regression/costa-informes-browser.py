"""Prueba con la demo Costa aislada y datos sintéticos de los cuatro subniveles."""
import os
import re
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def informe(page):
    return page.frame_locator("iframe.boletines-vista")


def elegir(page, etiqueta, valor):
    page.get_by_label(etiqueta, exact=True).select_option(valor)


def guardar_muestra(page, browser, evidencia, nombre):
    expect(informe(page).locator("article")).to_be_visible()
    marcado = page.locator("iframe.boletines-vista").get_attribute("srcdoc")
    assert marcado
    muestra = browser.new_page(viewport={"width": 1060, "height": 1240})
    muestra.set_content(marcado, wait_until="networkidle")
    assert muestra.locator(".logo-box img").evaluate_all("(imgs) => imgs.length === 2 && imgs.every(i => i.complete && i.naturalWidth > 0)")
    assert muestra.locator(".hoja-a4").evaluate("(el) => el.scrollWidth <= el.clientWidth + 2")
    muestra.screenshot(path=evidencia / f"{nombre}.png", full_page=True)
    muestra.pdf(path=evidencia / f"{nombre}.pdf", prefer_css_page_size=True, print_background=True)
    muestra.close()


def abrir_grupo(page, curso, paralelo="costa-qa-a", materia="ASIG-001"):
    elegir(page, "Curso", curso)
    elegir(page, "Paralelo", paralelo)
    elegir(page, "Asignatura", materia)


def main():
    evidencia = Path(os.environ["COSTA_QA_EVIDENCIA"])
    evidencia.mkdir(parents=True, exist_ok=True)
    origen = os.environ.get("COSTA_QA_ORIGEN", "http://localhost:8765")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("COSTA_QA_CHROMIUM"))
        page = browser.new_page(viewport={"width": 1540, "height": 1050})
        page.goto(origen + "/gestion_docente/")
        page.get_by_label("Correo electrónico").fill("docente.costa@example.test")
        page.get_by_label("Contraseña", exact=True).fill(os.environ["COSTA_QA_PASSWORD"])
        page.get_by_role("button", name="Ingresar").click()
        page.locator('[data-module="boletines"]').click()
        elegir(page, "Período lectivo", "costa-qa")
        abrir_grupo(page, "CUR-001")
        selector = page.get_by_label("Informe correspondiente a")
        for trimestre in ("costa-qa-t1", "costa-qa-t2", "costa-qa-t3"):
            elegir(page, "Período del reporte", trimestre)
            expect(selector.locator("option")).to_have_text(["Parcial 1", "Parcial 2", "Trimestral"])
        elegir(page, "Período del reporte", "costa-qa-t1")
        elegir(page, "Informe correspondiente a", "1")
        elegir(page, "Estudiante", "costa-qa-m1")
        expect(informe(page).locator("#doc-parcial")).to_have_text("Parcial 1")
        expect(informe(page).locator(".caja-comportamiento")).to_contain_text("Transforma los desacuerdos")
        expect(informe(page).locator(".tabla-calificaciones")).not_to_contain_text("9,50")
        expect(informe(page).locator(".tabla-calificaciones")).not_to_contain_text("70 %")

        elegir(page, "Informe correspondiente a", "2")
        elegir(page, "Estudiante", "costa-qa-m1")
        expect(informe(page).locator("#doc-parcial")).to_have_text("Parcial 2")
        expect(informe(page).locator(".caja-comportamiento")).to_contain_text("Muestra limitaciones")
        campo = page.get_by_role("textbox", name="Recomendaciones de aprendizaje", exact=True)
        recomendacion = "Revisar las actividades formativas con el equipo docente."
        if campo.input_value() == recomendacion:
            recomendacion += " Revisar el siguiente parcial."
        campo.fill(recomendacion)
        expect(page.get_by_role("button", name="Imprimir / Guardar PDF")).to_have_count(0)
        with page.expect_response(lambda r: r.url.endswith("/rpc/guardar_recomendaciones_parcial_costa")) as saved:
            page.get_by_role("button", name="Guardar observaciones y recomendaciones").click()
        assert saved.value.ok, saved.value.text()
        expect(informe(page).locator(".bloque-observaciones")).to_contain_text("Revisar las actividades formativas")
        page.get_by_role("button", name="Actualizar").click()
        expect(campo).to_have_value(recomendacion, timeout=15000)
        elegir(page, "Estudiante", "costa-qa-m2")
        expect(informe(page).locator(".caja-comportamiento")).to_contain_text("Pendiente")
        expect(informe(page).locator(".bloque-observaciones")).not_to_contain_text("Revisar las actividades formativas")

        elegir(page, "Asignatura", "ASIG-00C")
        elegir(page, "Informe correspondiente a", "trimestral")
        expect(informe(page).locator("table.principal tbody").get_by_text("Muestra limitaciones para llegar a acuerdos", exact=False)).to_be_attached()
        elegir(page, "Asignatura", "ASIG-00B")
        expect(selector).to_have_count(0)
        elegir(page, "Asignatura", "ASIG-001")
        elegir(page, "Período del reporte", "anual")
        expect(selector).to_have_count(0)
        expect(informe(page).get_by_text("1.er Trim.", exact=True).first).to_be_attached()
        elegir(page, "Período del reporte", "costa-qa-t1")
        elegir(page, "Informe correspondiente a", "trimestral")
        expect(informe(page).get_by_text("8,72", exact=True)).to_have_count(0)

        abrir_grupo(page, "CUR-001", "costa-qa-b")
        elegir(page, "Informe correspondiente a", "1")
        expect(informe(page).locator("#doc-estudiante")).to_contain_text("Apellido sintético extenso")
        expect(informe(page).locator(".tabla-calificaciones")).to_contain_text("Pendiente")
        guardar_muestra(page, browser, evidencia, "nombre-largo")

        abrir_grupo(page, "CUR-000")
        expect(informe(page).locator(".tabla-calificaciones")).to_contain_text("Valoración cualitativa")
        assert not informe(page).locator(".tabla-calificaciones tbody").get_by_text(re.compile(r"^\d+,\d{2}$")).count()
        guardar_muestra(page, browser, evidencia, "modelo-A-elemental")

        abrir_grupo(page, "CUR-004")
        expect(informe(page).locator(".tabla-calificaciones")).to_contain_text("8,00")
        guardar_muestra(page, browser, evidencia, "modelo-B-superior")
        elegir(page, "Informe correspondiente a", "2")
        expect(informe(page).locator(".tabla-calificaciones")).to_contain_text("9,50")
        elegir(page, "Informe correspondiente a", "trimestral")
        expect(informe(page).locator("table.principal").get_by_text("8,72", exact=True)).to_be_visible()
        elegir(page, "Informe correspondiente a", "1")
        with page.expect_download() as excel:
            page.get_by_role("button", name="Descargar Excel").click()
        assert excel.value.suggested_filename.endswith(".xlsx")
        page.locator("iframe.boletines-vista").evaluate("(frame) => { frame.contentWindow.print = () => { frame.dataset.impreso = 'si' } }")
        page.get_by_role("button", name="Imprimir / Guardar PDF").click()
        expect(page.locator("iframe.boletines-vista")).to_have_attribute("data-impreso", "si")

        abrir_grupo(page, "CUR-007", materia="ASIG-CYT")
        expect(informe(page).locator(".tabla-calificaciones tbody tr")).to_have_count(13)
        guardar_muestra(page, browser, evidencia, "bachillerato-varias-asignaturas")
        browser.close()

    print("Chromium aprobó los tres trimestres, los parciales, sus conductas, textos por matrícula, el histórico y la exportación.")


if __name__ == "__main__":
    main()
