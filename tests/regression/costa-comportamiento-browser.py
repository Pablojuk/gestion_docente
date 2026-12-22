"""Comportamiento y Cívica en una demostración local con datos sintéticos."""
import csv
import os
from pathlib import Path

from playwright.sync_api import expect, sync_playwright


def guardar(page):
    with page.expect_response(lambda r: r.url.endswith("/rpc/guardar_cuaderno_socioemocional_costa")) as saved:
        page.get_by_role("button", name="Guardar borrador").click()
    assert saved.value.ok, saved.value.text()
    expect(page.get_by_text("Borrador guardado.", exact=True)).to_be_visible()


def seleccionar_habilidades(page):
    page.get_by_role("button", name="Elegir habilidades").click()
    for habilidad in ["Manejo de problemas", "Trabajo en equipo", "Empatía",
                      "Relaciones interpersonales", "Manejo del estrés y las tensiones"]:
        page.get_by_role("checkbox", name=habilidad, exact=True).check()
    page.get_by_role("button", name="Aplicar selección").click()
    guardar(page)


def abrir_calificaciones(page):
    page.locator('[data-module="calificaciones"]').click()
    page.get_by_label("Período lectivo").select_option("costa-qa")
    page.get_by_label("Curso", exact=True).select_option("CUR-001")


def main():
    evidencia = Path(os.environ["COSTA_QA_EVIDENCIA"])
    origen = os.environ.get("COSTA_QA_ORIGEN", "http://localhost:8765")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("COSTA_QA_CHROMIUM"))
        page = browser.new_page(viewport={"width": 1540, "height": 1024})
        page.goto(origen + "/gestion_docente/")
        page.get_by_label("Correo electrónico").fill("docente.costa@example.test")
        page.get_by_label("Contraseña", exact=True).fill(os.environ["COSTA_QA_PASSWORD"])
        page.get_by_role("button", name="Ingresar").click()
        abrir_calificaciones(page)
        materia = page.get_by_label("Materia")
        materia.select_option("ASIG-00A")
        seleccionar_habilidades(page)

        materia.select_option("ASIG-00C")
        grid = page.get_by_role("table", name="Insumos y calificaciones")
        row = grid.get_by_role("row", name="Demo, Andrea", exact=False)
        expect(grid.get_by_role("columnheader", name="Manejo del estrés y las tensiones")).to_be_visible()
        expect(grid.get_by_role("columnheader", name="Manejo de conflictos")).to_have_count(0)
        celdas = row.get_by_role("combobox")
        expect(celdas).to_have_count(4)

        for celda in celdas.all():
            celda.select_option("400")
        expect(row).to_contain_text("Transforma los desacuerdos")
        parcial1 = page.get_by_role("button", name="Parcial 1", exact=True)
        parcial2 = page.get_by_role("button", name="Parcial 2", exact=True)
        parcial2.click()
        expect(celdas.first).to_have_value("")
        celdas.first.select_option("100")
        expect(row).to_contain_text("Pendiente")
        parcial1.click()
        expect(celdas.first).to_have_value("400")
        parcial2.click()
        expect(celdas.first).to_have_value("100")
        for celda in celdas.all()[1:]:
            celda.select_option("200")
        guardar(page)

        trimestral = page.get_by_role("button", name="Trimestral", exact=True)
        for boton, nombre in [(parcial1, "parcial-1"), (parcial2, "parcial-2"), (trimestral, "trimestral")]:
            boton.click()
            expect(boton).to_have_attribute("aria-pressed", "true")
            page.locator(".cuaderno").screenshot(path=evidencia / f"{nombre}.png")
        expect(row.get_by_role("combobox")).to_have_count(0)
        expect(row).to_contain_text("Parcial 1 · Siempre")
        expect(row).to_contain_text("Muestra limitaciones para llegar a acuerdos")
        expect(grid.get_by_role("row", name="Demo, Bruno", exact=False)).to_contain_text("Pendiente")

        parcial2.click()
        with page.expect_download() as download:
            page.get_by_role("button", name="Exportar CSV").click()
        assert download.value.suggested_filename.endswith("-Parcial-2.csv")
        with download.value.path().open(encoding="utf-8-sig") as file:
            registros = list(csv.reader(file, delimiter=";"))
        assert registros[1][2:6] == ["N", "O", "O", "O"], registros[1]

        page.get_by_role("button", name="Ir a la selección de Cívica").click()
        expect(parcial2).to_have_attribute("aria-pressed", "true")
        civica = grid.get_by_role("row", name="Demo, Andrea", exact=False)
        expect(civica.get_by_role("combobox")).to_have_count(9)
        equipo = civica.get_by_role("combobox", name="Trabajo en equipo de Demo, Andrea")
        expect(equipo).to_have_value("100")
        equipo.select_option("300")
        civica.get_by_role("combobox", name="Autoconocimiento de Demo, Andrea").select_option("400")
        guardar(page)
        materia.select_option("ASIG-00C")
        expect(parcial2).to_have_attribute("aria-pressed", "true")
        expect(equipo).to_have_value("300")
        equipo.select_option("200")
        page.get_by_role("button", name="Descartar y recargar").click()
        expect(equipo).to_have_value("300")
        parcial1.click()
        expect(equipo).to_have_value("400")

        page.reload()
        abrir_calificaciones(page)
        materia.select_option("ASIG-00A")
        parcial2.click()
        expect(civica.get_by_role("combobox", name="Autoconocimiento de Demo, Andrea")).to_have_value("400")
        materia.select_option("ASIG-001")
        expect(page.get_by_role("button", name="Parcial 1", exact=True)).to_be_visible()
        expect(grid.get_by_role("columnheader", name="Formativa 70 %")).to_be_visible()
        page.get_by_label("Período lectivo").select_option("costa-qa-anterior")
        page.get_by_label("Curso", exact=True).select_option("CUR-001")
        materia.select_option("ASIG-001")
        expect(page.get_by_role("button", name="Parcial 1", exact=True)).to_have_count(0)
        browser.close()
    print("Chromium: selección dinámica, cuatro/nueve habilidades, parciales independientes, borrador, CSV, recarga e histórico aprobados.")


if __name__ == "__main__":
    main()
