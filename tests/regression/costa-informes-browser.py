"""Comprueba el recorrido de los docentes y representantes en el stack aislado."""
import os
import re
from zipfile import ZipFile
from urllib.parse import parse_qs, urlparse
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


def revisar_cuaderno_movil(page, evidencia):
    tabla = page.get_by_role("table", name="Insumos y calificaciones")
    expect(tabla).to_be_visible()
    for ancho in (355, 390):
        page.set_viewport_size({"width": ancho, "height": 844})
        scroll = page.locator(".cuaderno-scroll")
        scroll.scroll_into_view_if_needed()
        medidas = scroll.evaluate("""e => {
            const nombre = e.querySelector('tbody .cuaderno-fijo');
            const nota = e.querySelector('tbody input');
            const antes = nombre.getBoundingClientRect().left;
            e.scrollLeft = 500;
            return { antes, despues: nombre.getBoundingClientRect().left,
                nota: nota.getBoundingClientRect().height, ancho: e.clientWidth,
                nombre: nombre.getBoundingClientRect().width };
        }""")
        assert abs(medidas["antes"] - medidas["despues"]) <= 2, medidas
        assert medidas["nota"] >= 40 and medidas["ancho"] - medidas["nombre"] >= 130, medidas
        page.screenshot(path=evidencia / f"cuaderno-{ancho}.png")
        scroll.evaluate("e => e.scrollLeft = 0")
    page.set_viewport_size({"width": 1440, "height": 1050})


def pegar_notas_movil(page):
    page.set_viewport_size({"width": 355, "height": 767})
    nota = page.locator('input[data-fila="1"][data-columna="0"]')
    expect(nota).to_be_editable()
    nota.evaluate("""e => {
        const portapapeles = new DataTransfer();
        portapapeles.setData('text/plain', '9,50\\t8,25');
        e.dispatchEvent(new ClipboardEvent('paste', {clipboardData: portapapeles, bubbles: true, cancelable: true}));
    }""")
    expect(nota).to_have_value("9,50")
    expect(page.locator('input[data-fila="1"][data-columna="1"]')).to_have_value("8,25")
    page.get_by_role("button", name="Guardar borrador", exact=True).click()
    expect(page.get_by_text("Borrador guardado.", exact=True)).to_be_visible()
    page.set_viewport_size({"width": 1440, "height": 1050})


def revisar_foco_dialogo(page, nombre):
    abrir = page.get_by_role("button", name=nombre, exact=True)
    abrir.click()
    dialogo = page.get_by_role("dialog", name=nombre)
    expect(dialogo).to_be_visible()
    assert dialogo.evaluate("e => e.contains(document.activeElement)")
    for _ in range(10):
        page.keyboard.press("Tab")
        assert page.evaluate("document.activeElement.closest('dialog[open]') !== null || document.activeElement === document.body")
    page.keyboard.press("Escape")
    expect(dialogo).to_have_count(0)
    expect(abrir).to_be_focused()


def mostrar_pdf(page, browser, destino, selector="iframe.boletines-vista"):
    marcado = page.locator(selector).get_attribute("srcdoc")
    assert marcado
    muestra = browser.new_page(viewport={"width": 1060, "height": 1240})
    muestra.set_content(marcado, wait_until="networkidle")
    muestra.screenshot(path=destino.with_suffix(".png"), full_page=True)
    pdf = muestra.pdf(path=destino.with_suffix(".pdf"), prefer_css_page_size=True, print_background=True)
    assert pdf.startswith(b"%PDF-") and len(pdf) > 5000
    muestra.close()


def revisar_documento_movil(page, browser, destino):
    marcado = page.locator("iframe.boletines-vista").get_attribute("srcdoc")
    for ancho in (355, 390):
        muestra = browser.new_page(viewport={"width": ancho, "height": 844})
        muestra.set_content(marcado, wait_until="load")
        regiones = muestra.locator(".documento-tabla")
        expect(regiones.first).to_be_visible()
        medidas = regiones.evaluate_all("es => es.map(e => ({visible: e.clientWidth, total: e.scrollWidth}))")
        assert any(m["total"] > m["visible"] > 0 for m in medidas), medidas
        assert regiones.first.locator("th, td").first.evaluate("e => parseFloat(getComputedStyle(e).fontSize) >= 12")
        muestra.screenshot(path=destino.with_name(f"{destino.name}-{ancho}.png"), full_page=True)
        muestra.close()


def revisar_reporte_asignatura(browser, url, evidencia):
    docente = browser.new_page(viewport={"width": 1440, "height": 1050})
    docente.goto(url)
    ingresar(docente, "docente.otro@example.test")
    expect(docente.locator('[data-module="certificados"]')).to_have_count(0)
    docente.locator('[data-module="asistencia"]').click()
    elegir(docente, "Curso", "CUR-001")
    expect(docente.get_by_label("Mes de asistencia")).to_be_visible()
    expect(docente.get_by_role("button", name="Preparar días de clase")).to_have_count(0)
    expect(docente.get_by_role("button", name="Nueva sesión / fecha")).to_have_count(0)
    expect(docente.get_by_role("button", name="Ver trimestre completo")).to_be_enabled()
    if docente.get_by_role("button", name="Registrar ausencia de jornada completa").count():
        expect(docente.get_by_role("button", name="Registrar ausencia de jornada completa")).to_be_enabled()
    docente.close()

    tutor = browser.new_page(viewport={"width": 1440, "height": 1050})
    tutor.goto(url)
    ingresar(tutor, "docente.costa@example.test")
    expect(tutor.locator('[data-module="certificados"]')).to_be_visible()
    titulo_actividad = "Tarea de números enteros"
    tutor.locator('[data-module="calificaciones"]').click()
    elegir(tutor, "Período lectivo", "costa-qa")
    elegir(tutor, "Curso", "CUR-001")
    elegir(tutor, "Paralelo", "costa-qa-a")
    elegir(tutor, "Materia", "ASIG-001")
    expect(tutor.get_by_label("Período lectivo", exact=True).locator("option:checked")).to_have_text("2027–2028 · Modelo Costa 2027 · Activo")
    revisar_cuaderno_movil(tutor, evidencia)
    tutor.get_by_role("button", name="Editar Tarea", exact=True).click()
    tutor.get_by_label("Nombre del insumo").fill(titulo_actividad)
    tutor.get_by_role("button", name="Aplicar", exact=True).click()
    tutor.get_by_role("button", name="Guardar borrador", exact=True).click()
    expect(tutor.get_by_text("Borrador guardado.", exact=True)).to_be_visible()
    pegar_notas_movil(tutor)
    tutor.locator('[data-module="reporte-notas"]').click()
    elegir(tutor, "Período lectivo", "costa-qa")

    vista = tutor.frame_locator("iframe.boletines-vista")
    for curso, materia, estudiante, modelo in (
        ("CUR-000", "ASIG-001", "costa-qa-m4", "A"),
        ("CUR-004", "ASIG-001", "costa-qa-m3", "B superior"),
        ("CUR-007", "ASIG-CYT", "costa-qa-m5", "B bachillerato"),
        ("CUR-001", "ASIG-001", "costa-qa-m1", "B"),
    ):
        elegir(tutor, "Curso", curso)
        elegir(tutor, "Paralelo", "costa-qa-a")
        elegir(tutor, "Asignatura", materia)
        elegir(tutor, "Estudiante", estudiante)
        expect(vista.locator("h1")).to_have_text("Reporte individual de notas por asignatura")
        expect(vista.locator(".franja")).to_contain_text("Modelo " + modelo[0])
        expect(vista.locator("thead th")).to_have_count(7)
        expect(vista.get_by_role("columnheader", name="Fecha", exact=True)).to_have_count(0)
        if modelo == "B":
            expect(vista.get_by_role("rowheader", name=titulo_actividad, exact=True)).to_be_visible()
        if modelo in ("A", "B"):
            mostrar_pdf(tutor, browser, evidencia / f"reporte-individual-modelo-{modelo.lower()}")

    elegir(tutor, "Parcial", "2")
    expect(vista.locator(".membrete")).to_contain_text("Parcial 2")
    elegir(tutor, "Parcial", "1")
    observacion = "Observación sintética de Matemática. " * 32
    tutor.get_by_label("Observaciones pedagógicas de la asignatura").fill(observacion)
    expect(tutor.get_by_role("button", name="Compartir reporte")).to_be_disabled()
    tutor.get_by_role("button", name="Guardar cambios").click()
    expect(vista.locator(".pedagogia")).to_contain_text(observacion.strip())
    tutor.get_by_role("button", name="Compartir reporte").click()
    dialogo = tutor.get_by_role("dialog", name="Compartir reporte")
    expect(dialogo).to_contain_text("Cualquier persona que reciba este enlace")
    dialogo.get_by_role("button", name="Generar enlace").click()
    campo = dialogo.get_by_role("textbox", name="Enlace temporal")
    expect(campo).to_be_visible()
    enlace = campo.input_value()

    visitante = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True)
    visitante.goto(enlace)
    documento = visitante.frame_locator("iframe.certificado-publico-vista")
    expect(documento.locator(".ficha")).to_contain_text("Demo, Andrea")
    expect(documento.locator(".pedagogia")).to_contain_text(observacion.strip())
    expect(documento.get_by_role("rowheader", name=titulo_actividad, exact=True)).to_be_visible()
    expect(visitante.get_by_role("button", name="Ingresar")).to_have_count(0)
    assert visitante.evaluate("document.documentElement.scrollWidth <= innerWidth")
    visitante.screenshot(path=evidencia / "reporte-compartido-movil.png", full_page=True)
    dialogo.get_by_role("button", name="Revocar enlace").click()
    expect(dialogo.get_by_role("status")).to_have_text("Enlace revocado.")
    visitante.reload()
    expect(visitante.get_by_role("alert")).to_contain_text("revocado")
    visitante.goto(enlace[:-1] + ("0" if enlace[-1] != "0" else "1"))
    expect(visitante.get_by_role("alert")).to_contain_text("inválido")
    visitante.close()
    dialogo.get_by_role("button", name="Cerrar", exact=True).click()
    tutor.locator('[data-module="certificados"]').click()
    expect(tutor.get_by_role("heading", name="Certificados", exact=True)).to_be_visible()
    elegir(tutor, "Período lectivo", "costa-qa")
    elegir(tutor, "Curso", "CUR-001")
    elegir(tutor, "Paralelo", "costa-qa-a")
    elegir(tutor, "Tipo de documento", "certificado")
    elegir(tutor, "Corte del certificado", "costa-qa-t1")
    elegir(tutor, "Estudiante", "costa-qa-m1")
    expect(vista.get_by_text("Observaciones y recomendaciones de aprendizaje", exact=True)).to_have_count(0)
    mostrar_pdf(tutor, browser, evidencia / "certificado-de-tutoria")
    tutor.get_by_role("button", name="Compartir certificado", exact=True).click()
    tutor.get_by_role("button", name="Generar enlace", exact=True).click()
    enlace_cert = tutor.get_by_role("textbox", name="Enlace temporal").input_value(timeout=15000)
    assert "#certificado-publico=" in enlace_cert
    anonimo = browser.new_page()
    anonimo.goto(enlace_cert)
    expect(anonimo.frame_locator("iframe").get_by_text("Demo, Andrea", exact=False).first).to_be_attached()
    expect(anonimo.get_by_role("button", name="Ingresar")).to_have_count(0)
    expect(anonimo.frame_locator("iframe").get_by_text("Observaciones y recomendaciones de aprendizaje", exact=True)).to_have_count(0)
    tutor.get_by_role("button", name="Revocar enlace", exact=True).click()
    expect(tutor.get_by_text("Enlace revocado.", exact=True)).to_be_visible()
    anonimo.reload()
    expect(anonimo.get_by_role("alert")).to_contain_text("revocado")
    anonimo.close()
    tutor.close()


def verificar_alta_auth(page):
    origen = os.environ["VITE_SUPABASE_URL"]
    assert urlparse(origen).hostname in ("127.0.0.1", "localhost")
    clave = os.environ["VITE_SUPABASE_PUBLISHABLE_KEY"]
    sesion = page.evaluate("""() => {
        const clave = Object.keys(localStorage).find(k => /^sb-.*-auth-token$/.test(k))
        return clave ? JSON.parse(localStorage[clave]).access_token : null
    }""")
    assert sesion, "Rectorado debe tener una sesión para activar la ficha sintética"
    cabeceras = {"apikey": clave, "Authorization": f"Bearer {sesion}"}
    correo = "correo-ficha@example.test"
    fichas = page.request.get(origen + "/rest/v1/docentes", headers=cabeceras,
                             params={"select": "id_docente", "correo_contacto": f"eq.{correo}"})
    assert fichas.ok and len(fichas.json()) == 1
    id_docente = fichas.json()[0]["id_docente"]
    alta = page.request.post(origen + "/functions/v1/provision-teacher", headers=cabeceras,
                            data={"docente": id_docente, "correo": correo})
    assert alta.ok, f"El alta sintética de Supabase devolvió HTTP {alta.status}"
    datos = alta.json()
    assert datos["estado"] == "enlace" and datos["correo"] == correo
    enlace = urlparse(datos["enlace"])
    assert enlace.hostname in ("localhost", "127.0.0.1", "kong")
    codigo = parse_qs(enlace.query)["token"][0]
    verificacion = page.request.post(origen + "/auth/v1/verify", headers={"apikey": clave},
                                    data={"token_hash": codigo, "type": "recovery"})
    assert verificacion.ok, f"El primer ingreso sintético devolvió HTTP {verificacion.status}"
    sesion_docente = verificacion.json()["access_token"]
    cambio_clave = page.request.put(origen + "/auth/v1/user", headers={
        "apikey": clave, "Authorization": f"Bearer {sesion_docente}",
    }, data={"password": os.environ["COSTA_QA_PASSWORD"]})
    assert cambio_clave.ok and cambio_clave.json().get("email") == correo

    solicitud = page.request.post(origen + "/functions/v1/account-management", headers=cabeceras, data={
        "user_id": verificacion.json()["user"]["id"], "action": "request_email_change",
        "email": "correo-ficha-nuevo@example.test",
    })
    assert solicitud.ok, f"La solicitud de cambio de correo devolvió HTTP {solicitud.status}"
    estado = page.request.get(origen + "/auth/v1/user", headers={
        "apikey": clave, "Authorization": f"Bearer {sesion_docente}",
    })
    assert estado.ok and estado.json()["email"] == correo


def revisar_rectorado(page):
    page.locator('[data-module="horario"]').click()
    expect(page.get_by_text("Selecciona un docente para consultar su horario.")).to_be_visible()
    elegir(page, "Docente", "costa-qa-doc")
    expect(page.get_by_role("region", name="Consulta del horario")).to_be_visible()
    elegir(page, "Docente", "costa-qa-otro")
    expect(page.get_by_role("region", name="Consulta del horario")).to_be_visible()

    page.locator('[data-module="calificaciones"]').click()
    elegir(page, "Período lectivo", "costa-qa")
    filtros = page.locator('.grades-filters .grades-select')
    geometria = filtros.evaluate_all("es => es.map(e => {const r=e.getBoundingClientRect();return {x:r.x,y:r.y,fin:r.right};})")
    assert len({f['y'] for f in geometria}) == 2, geometria
    assert all(a['y'] != b['y'] or a['fin'] <= b['x'] for a, b in zip(geometria, geometria[1:])), geometria
    elegir(page, "Docente", "costa-qa-otro")
    elegir(page, "Curso", "CUR-001")
    elegir(page, "Paralelo", "costa-qa-a")
    elegir(page, "Materia", "ASIG-002")
    expect(page.get_by_label("Materia", exact=True).locator('option[value="ASIG-001"]')).to_have_count(0)
    elegir(page, "Docente", "costa-qa-doc")
    elegir(page, "Curso", "CUR-001")
    elegir(page, "Paralelo", "costa-qa-a")
    elegir(page, "Materia", "ASIG-001")
    expect(page.get_by_label("Materia", exact=True).locator('option[value="ASIG-002"]')).to_have_count(0)

    page.locator('[data-module="configuracion"]').click()
    expect(page.get_by_role("heading", name="Parámetros generales del sistema")).to_be_visible()

    page.locator('[data-module="docentes"]').click()
    revisar_foco_dialogo(page, "Registrar docente")
    page.get_by_role("button", name="Registrar docente", exact=True).click()
    ficha = page.get_by_role("dialog", name="Registrar docente")
    ficha.get_by_label("Nombres").fill("Docente")
    ficha.get_by_label("Apellidos").fill("Correo QA")
    ficha.get_by_label("Identificación").fill("0000000035")
    ficha.get_by_label("Correo electrónico").fill("CORREO-FICHA@EXAMPLE.TEST")
    ficha.get_by_role("button", name="Registrar docente", exact=True).click()
    expect(page.get_by_text("correo-ficha@example.test", exact=True)).to_be_visible()
    verificar_alta_auth(page)
    page.locator('[data-module="estudiantes"]').click()
    revisar_foco_dialogo(page, "Registrar estudiante")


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
        revisar_documento_movil(page, browser, evidencia / "certificado-movil")
        elegir(page, "Parcial", "2")
        expect(vista.locator(".tabla-calificaciones")).to_contain_text("9,50")
        recomendacion = "Completar y revisar las actividades formativas."
        page.get_by_role("textbox", name="Recomendaciones de aprendizaje").fill(recomendacion)
        expect(page.get_by_role("button", name="Imprimir / Guardar PDF")).to_have_count(0)
        page.get_by_role("button", name="Guardar observaciones y recomendaciones").click()
        expect(vista.locator(".bloque-observaciones")).to_contain_text(recomendacion)
        page.get_by_role("button", name="Actualizar").click()
        expect(page.get_by_role("textbox", name="Recomendaciones de aprendizaje")).to_have_value(recomendacion)

        page.get_by_role("button", name="Compartir informe", exact=True).click()
        dialogo = page.get_by_role("dialog", name="Compartir informe")
        expect(dialogo.get_by_label("Correo de la cuenta verificada")).to_have_count(0)
        dialogo.get_by_role("button", name="Generar enlace", exact=True).click()
        campo = dialogo.get_by_role("textbox", name="Enlace temporal")
        expect(campo).to_be_visible()
        enlace = campo.input_value()
        assert "#informe-publico=" in enlace
        expect(dialogo.get_by_role("link", name="Compartir por WhatsApp")).to_have_attribute("href", re.compile(r"^https://wa\.me/\?text="))

        tercero = browser.new_page(viewport={"width": 390, "height": 880})
        tercero.goto(enlace)
        expect(tercero.get_by_role("button", name="Ingresar", exact=True)).to_have_count(0)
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
        expect(tercero.get_by_role("alert")).to_contain_text("revocado")
        dialogo.get_by_role("button", name="Cerrar", exact=True).click()
        tercero.close()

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
        expect(page.get_by_role("button", name="Compartir certificado")).to_be_enabled()
        filtros = page.locator('.certificado-filtros').last.locator('select')
        alturas = filtros.evaluate_all("es => es.map(e => e.getBoundingClientRect().height)")
        assert max(alturas) - min(alturas) <= 1, alturas
        expect(page.get_by_text("Observaciones y recomendaciones del documento", exact=True)).to_have_count(0)
        expect(vista.get_by_text("Observaciones y recomendaciones de aprendizaje", exact=True)).to_have_count(0)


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
        revisar_documento_movil(page, browser, evidencia / "boletin-movil")
        with page.expect_download() as descarga:
            page.get_by_role("button", name="Descargar Excel").click()
        archivo = evidencia / "boletin-grupal-trimestral.xlsx"
        descarga.value.save_as(archivo)
        with ZipFile(archivo) as libro:
            assert "xl/workbook.xml" in libro.namelist()
        elegir(page, "Período del reporte", "anual")
        expect(vista.locator("#tbody-anual")).to_be_attached()
        expect(vista.get_by_text("1.er Trim.", exact=True).first).to_be_attached()
        mostrar_pdf(page, browser, evidencia / "boletin-grupal-anual")
        revisar_rectorado(page)
        revisar_reporte_asignatura(browser, url, evidencia)
        browser.close()

    print("Certificados, parciales, trimestre 8,72, anual, modo provisional, PDF, representantes, revocación, historial y boletines.")


if __name__ == "__main__":
    main()
