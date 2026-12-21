"""Regresión visual sobre una instancia desechable con costa-fixture.sql."""
import csv
import json
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from urllib.error import HTTPError
from urllib.request import Request, urlopen
import os
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright


def login(page, origin, email="docente.costa@example.test"):
    page.goto(origin + "/gestion_docente/")
    page.get_by_label("Correo electrónico").fill(email)
    page.get_by_label("Contraseña", exact=True).fill(os.environ["COSTA_QA_PASSWORD"])
    page.get_by_role("button", name="Ingresar").click()

    abrir_modulo(page)


def abrir_modulo(page):
    module = page.locator('[data-module="calificaciones"]')
    expect(module).to_be_attached()
    if page.get_by_role("button", name="Abrir menú").is_visible():
        page.get_by_role("button", name="Abrir menú").click()
    module.click()
    expect(page.get_by_label("Período lectivo")).to_be_visible()


def abrir(page, curso, materia="ASIG-001", periodo="costa-qa"):
    page.get_by_label("Período lectivo").select_option(periodo)
    page.get_by_label("Curso", exact=True).select_option(curso)
    page.get_by_label("Materia").select_option(materia)
    expect(page.get_by_role("table", name="Insumos y calificaciones")).to_be_visible()


def parcial(page, n):
    boton = page.get_by_role("button", name=f"Parcial {n}", exact=True)
    boton.click()
    expect(boton).to_have_attribute("aria-pressed", "true")
    expect(page.get_by_role("button", name=f"Parcial {3 - n}", exact=True)).to_have_attribute("aria-pressed", "false")


def agregar(page, nombre):
    page.get_by_role("button", name="Nuevo insumo").click()
    page.get_by_label("Nombre del insumo").fill(nombre)
    page.get_by_role("button", name="Aplicar", exact=True).click()


def renombrar(page, anterior, nuevo):
    page.get_by_role("button", name=f"Editar {anterior}", exact=True).click()
    page.get_by_label("Nombre del insumo").fill(nuevo)
    page.get_by_role("button", name="Aplicar", exact=True).click()


def pegar(input_box, texto):
    input_box.evaluate("""(element, texto) => {
        const clipboardData = new DataTransfer()
        clipboardData.setData('text/plain', texto)
        element.dispatchEvent(new ClipboardEvent('paste', {clipboardData, bubbles: true, cancelable: true}))
    }""", texto)


def guardar(page):
    with page.expect_response(lambda response: "/rpc/guardar_cuaderno_costa_2027" in response.url) as guardado:
        page.get_by_role("button", name="Guardar borrador").click()
    assert guardado.value.ok, guardado.value.text()
    expect(page.get_by_text("Borrador guardado.", exact=True)).to_be_visible()


def cabecera(page, nombre):
    return page.get_by_role("columnheader", name=re.compile(r"^" + re.escape(nombre) + r"(?:\s|$)"))


def probar_main(page, evidence):
    abrir(page, "CUR-001")
    expect(page.get_by_role("button", name="Parcial 1", exact=True)).to_have_attribute("aria-pressed", "true")
    renombrar(page, "Aporte 1", "Actividad 1")
    for n in range(2, 8):
        agregar(page, f"Actividad {n}")
    primera = page.get_by_label("Actividad 1 de Demo, Andrea", exact=True)
    primera.focus()
    pegar(primera, "6,02\t8,10\t9,00\r\n7,00\t8,00\t9,00")
    expect(primera).to_have_value("6,02")
    primera.press("Enter")
    expect(page.get_by_label("Actividad 1 de Demo, Bruno", exact=True)).to_be_focused()
    page.get_by_role("button", name="Registrar refuerzo de Actividad 1 de Demo, Andrea").click()
    page.get_by_role("dialog").get_by_label("Nota del refuerzo").fill("9,01")
    page.get_by_role("dialog").get_by_role("button", name=re.compile("Aplicar")).click()
    expect(page.get_by_text("Adicional 9,01 · Aplica 7,51")).to_be_visible()
    grid = page.get_by_role("region", name="Cuadrícula del cuaderno")
    grid.evaluate("(el) => { el.scrollLeft = 100; }")

    parcial(page, 2)
    expect(cabecera(page, "Actividad 1")).to_have_count(0)
    for n in range(8, 14):
        agregar(page, f"Actividad {n}")
    agregar(page, "Actividad temporal")
    renombrar(page, "Actividad temporal", "Actividad para retirar")
    page.get_by_role("button", name="Quitar Actividad para retirar").click()
    expect(cabecera(page, "Actividad para retirar")).to_have_count(0)
    segunda = page.get_by_label("Actividad 8 de Demo, Andrea", exact=True)
    pegar(segunda, "10,00\t9,00\t8,00\t7,00\t8,01\t9,00")
    expect(segunda).to_have_value("10,00")
    ultima = page.get_by_label("Actividad 13 de Demo, Andrea", exact=True)
    pegar(ultima, "8,00\t9,00")
    expect(page.get_by_role("alert")).to_contain_text("parcial abierto")
    expect(ultima).to_have_value("9,00")

    parcial(page, 1)
    assert grid.evaluate("(el) => el.scrollLeft") == 100
    expect(primera).to_have_value("6,02")
    expect(cabecera(page, "Actividad 8")).to_have_count(0)
    expect(page.get_by_text("Adicional 9,01 · Aplica 7,51")).to_be_visible()
    guardar(page)
    page.reload()
    abrir_modulo(page)
    abrir(page, "CUR-001")
    expect(primera).to_have_value("6,02")
    expect(page.get_by_role("button", name="Quitar Actividad 1")).to_be_disabled()
    expect(page.get_by_text("Adicional 9,01 · Aplica 7,51")).to_be_visible()
    grid.evaluate("(el) => { el.scrollLeft = 0; }")
    page.screenshot(path=evidence / "despues-parcial-1.png", full_page=True)

    parcial(page, 2)
    expect(segunda).to_have_value("10,00")
    expect(cabecera(page, "Actividad 1")).to_have_count(0)
    expect(cabecera(page, "Proyecto interdisciplinar individual")).to_have_count(1)
    expect(cabecera(page, "Promedio del curso")).to_have_count(1)
    expect(cabecera(page, "Evaluación 1")).to_have_count(1)
    page.screenshot(path=evidence / "despues-parcial-2.png", full_page=True)
    with page.expect_download() as downloaded:
        page.get_by_role("button", name="Exportar CSV").click()
    ruta = evidence / "exportacion-dos-parciales.csv"
    downloaded.value.save_as(ruta)
    with ruta.open(encoding="utf-8-sig", newline="") as file:
        filas = list(csv.reader(file, delimiter=";"))
    encabezados = filas[0]
    assert sum(i.startswith("Parcial 1 · Actividad ") for i in encabezados) == 7
    assert sum(i.startswith("Parcial 2 · Actividad ") for i in encabezados) == 6
    assert filas[1][encabezados.index("Nota aplicada · Parcial 1 · Actividad 1")] == "7,51"
    assert filas[1][encabezados.index("Parcial 2 · Actividad 8")] == "10,00"
    print("Media: 7 + 6, borrador, posición horizontal, Excel, teclado, renombrado, baja, refuerzo y CSV verificados.")


def probar_ejemplo(page, evidence):
    abrir(page, "CUR-004")
    renombrar(page, "Aporte 1", "Tarea")
    agregar(page, "Taller")
    agregar(page, "Lección escrita")
    pegar(page.get_by_label("Tarea de Demo, Camila"), "8,00\t9,00\t7,00")
    parcial(page, 2)
    agregar(page, "Trabajo individual")
    agregar(page, "Resolución de problemas")
    pegar(page.get_by_label("Trabajo individual de Demo, Camila"), "10,00\t9,00")
    page.get_by_label("Proyecto interdisciplinar individual de Demo, Camila").fill("8")
    page.get_by_label("Evaluación 1 de Demo, Camila").fill("10")
    guardar(page)
    fila = page.get_by_role("row", name=re.compile("Demo, Camila"))
    celdas = fila.locator("td")
    expect(celdas.nth(-8)).to_have_text("8,00")
    expect(celdas.nth(-7)).to_have_text("9,50")
    expect(celdas.nth(-6)).to_have_text("8,60")
    expect(celdas.nth(-5)).to_have_text("6,02")
    expect(celdas.nth(-4)).to_have_text("2,70")
    expect(celdas.nth(-3)).to_have_text("8,72")
    expect(fila.get_by_text(re.compile(r"^1/\d+ materias$"))).to_be_visible()
    page.get_by_role("columnheader", name="Promedio Parcial 1", exact=True).evaluate("""header => {
        const grid = header.closest('.cuaderno-scroll')
        const roster = grid.querySelector('thead .cuaderno-fijo')
        grid.scrollLeft += header.getBoundingClientRect().left - roster.getBoundingClientRect().right
    }""")
    page.screenshot(path=evidence / "ejemplo-8-72.png", full_page=True)
    print("Superior: 3 + 2, 8,00 / 9,50 / 8,60, ponderaciones 6,02 + 2,70 y trimestre 8,72.")


def probar_alcance(page):
    abrir(page, "CUR-000")
    page.get_by_label("Aporte 1 de Demo, Daniel").fill("8,50")
    parcial(page, 2)
    agregar(page, "Lectura comprensiva")
    agregar(page, "Ejercicio oral")
    pegar(page.get_by_label("Lectura comprensiva de Demo, Daniel"), "9,50\t9,50")
    guardar(page)
    expect(page.get_by_role("columnheader", name="Formativa 70 %")).to_have_count(0)
    expect(page.get_by_text("9,16 / 10", exact=True)).to_be_visible()
    expect(page.get_by_text("A-", exact=True)).to_be_visible()
    abrir(page, "CUR-007", "ASIG-CYT")
    parcial(page, 2)
    agregar(page, "Indagación BGU")
    page.get_by_label("Indagación BGU de Demo, Elena").fill("9,00")
    guardar(page)
    expect(page.get_by_label("Indagación BGU de Demo, Elena")).to_have_value("9,00")
    page.get_by_label("Curso", exact=True).select_option("CUR-001")
    page.get_by_label("Materia").select_option("ASIG-00A")
    expect(page.get_by_role("button", name="Elegir habilidades")).to_be_visible()
    expect(page.get_by_role("group", name="Parciales de Cívica").get_by_role(
        "button", name="Parcial 1", exact=True)).to_be_visible()
    abrir(page, "CUR-001", periodo="costa-qa-anterior")
    expect(page.get_by_label("Actividad 2 de Demo, Andrea")).to_have_value("9,00")
    expect(page.get_by_role("button", name="Parcial 1", exact=True)).to_have_count(0)
    print("Elemental (1 + 2), BGU, Cívica, aislamiento de cuadernos e histórico verificados.")


def probar_concurrencia(origin):
    def post(path, payload, token=None):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = f"Bearer {token}"
        req = Request(origin + "/supabase" + path, data=json.dumps(payload).encode(), headers=headers)
        try:
            with urlopen(req, timeout=10) as response:
                return response.status, json.load(response)
        except HTTPError as error:
            return error.code, json.load(error)

    status, session = post("/auth/v1/token?grant_type=password", {
        "email": "docente.costa@example.test", "password": os.environ["COSTA_QA_PASSWORD"],
    })
    assert status == 200
    barrier = Barrier(2)

    def guardar_revision_cero(nota):
        barrier.wait(timeout=5)
        return post("/rest/v1/rpc/guardar_cuaderno_costa_2027", {
            "p_periodo": "costa-qa", "p_trimestre": "costa-qa-t2", "p_curso": "CUR-007",
            "p_paralelo": "costa-qa-a", "p_asignatura": "ASIG-CYT", "p_revision": 0,
            "p_insumos": [{"id": "qa", "titulo": "Prueba de concurrencia", "tipo": "aporte", "parcial": 2}],
            "p_notas": {"costa-qa-m5": {"qa": nota}}, "p_mejoras": {}, "p_proyecto_individual": {},
        }, session["access_token"])

    with ThreadPoolExecutor(max_workers=2) as executor:
        resultados = sorted(executor.map(guardar_revision_cero, [800, 900]), key=lambda r: r[0])
    assert resultados[0] == (200, 1)
    assert resultados[1][0] == 409 and resultados[1][1]["code"] == "PT409"
    print("PostgREST: dos guardados simultáneos con la misma revisión, un éxito y un conflicto.")


def main():
    evidence = Path(os.environ["COSTA_QA_EVIDENCIA"])
    evidence.mkdir(parents=True, exist_ok=True)
    origin = os.environ.get("COSTA_QA_ORIGEN", "http://127.0.0.1:3000")
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=os.environ.get("COSTA_QA_CHROMIUM"))
        escritorio = browser.new_context(viewport={"width": 1540, "height": 1060})
        page = escritorio.new_page()
        page.set_default_timeout(10000)
        if anterior := os.environ.get("COSTA_QA_ANTERIOR"):
            login(page, anterior)
            abrir(page, "CUR-001", periodo="costa-qa-anterior")
            expect(page.get_by_role("button", name="Parcial 1", exact=True)).to_have_count(0)
            expect(cabecera(page, "Actividad 13")).to_be_attached()
            page.screenshot(path=evidence / "antes.png", full_page=True)
        login(page, origin)
        probar_main(page, evidence)
        probar_ejemplo(page, evidence)
        probar_alcance(page)
        movil = browser.new_context(viewport={"width": 390, "height": 880}, is_mobile=True, has_touch=True)
        phone = movil.new_page()
        login(phone, origin)
        abrir(phone, "CUR-001")
        parcial(phone, 2)
        grid = phone.get_by_role("region", name="Cuadrícula del cuaderno")
        estudiante = phone.get_by_role("rowheader", name=re.compile("Demo, Andrea"))
        x_inicial = estudiante.bounding_box()["x"]
        grid.evaluate("(el) => { el.scrollLeft = 200; }")
        assert abs(estudiante.bounding_box()["x"] - x_inicial) <= 1
        expect(phone.get_by_role("button", name="Parcial 1", exact=True)).to_be_visible()
        phone.evaluate("document.activeElement?.blur()")
        phone.screenshot(path=evidence / "movil.png", full_page=True)
        print("Chromium 390 px: selector de parcial y nómina fija al desplazar la cuadrícula.")
        browser.close()
    probar_concurrencia(origin)


if __name__ == "__main__":
    main()
