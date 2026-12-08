import type { Firmas } from '../documentos/firmas'
import type { TotalesAsistencia } from '../documentos/asistencia'
import { cursosMedia, cursosSuperior, COMPORTAMIENTO } from '../../lib/cuaderno-elemental'
import { nombrePeriodo, type Alumno, type Institucion, type Periodo, type Trimestre } from '../boletines/datos'
import { nombreDePdf } from '../boletines/plantilla'
import type { notasDelCertificado, GrupoCertificado, MateriaCertificado } from './datos'
import estilos from './certificado.css?inline'

const plantillas = import.meta.glob<string>('./plantillas/*.html', { query: '?raw', import: 'default' })
const clave = (nombre: string) => nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleUpperCase('es').trim()

function escribirNotas(fila: Element, materia: MateriaCertificado) {
  const datos = { t1: materia.notas[0], t2: materia.notas[1], t3: materia.notas[2], supletorio: materia.supletorio, promedio: materia.promedioAnual, final: materia.final }
  for (const celda of fila.querySelectorAll<HTMLElement>('[data-academic-field]')) {
    const campo = celda.dataset.academicField as keyof typeof datos
    celda.textContent = datos[campo] ?? ''
  }
}

function anadirMateria(doc: Document, cuerpo: Element, materia: MateriaCertificado, campos: string[]) {
  const fila = doc.createElement('tr')
  fila.dataset.subject = materia.nombre
  const titulo = fila.insertCell()
  titulo.className = 'text-left-cell'
  titulo.textContent = materia.nombre
  for (const campo of campos) fila.insertCell().dataset.academicField = campo
  escribirNotas(fila, materia)
  cuerpo.append(fila)
  return fila
}

function agregarEncabezadoTrimestral(tabla: HTMLTableElement | null, etiqueta: string) {
  if (!tabla || tabla.tHead) return
  const fila = tabla.createTHead().insertRow()
  for (const texto of [etiqueta, 'T1', 'T2', 'T3']) {
    const celda = tabla.ownerDocument.createElement('th')
    celda.scope = 'col'
    celda.textContent = texto
    fila.append(celda)
  }
  fila.cells[0].className = 'text-left-cell w-1/3'
}

export async function generarCertificado(
  grupo: GrupoCertificado, alumno: Alumno, institucion: Institucion, periodo: Periodo, corte: Trimestre,
  datos: ReturnType<typeof notasDelCertificado>, firmas: Firmas,
) {
  const formato = cursosMedia.has(grupo.curso_id) ? 'media' : cursosSuperior.has(grupo.curso_id) ? 'superior'
    : grupo.curso_id === 'CUR-009' ? 'tercero-bgu' : 'bgu'
  const html = await plantillas[`./plantillas/${formato}.html`]()
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll('script, .no-print, meta[http-equiv="Content-Security-Policy"], style, input').forEach(el => el.remove())
  const nombreCurso = `${grupo.curso_nombre} · ${grupo.paralelo_nombre}`
  const titulo = `Certificado de calificaciones · ${nombreCurso} · ${corte.nombre}`
  const nombrePdf = nombreDePdf('Certificado', alumno.nombre, nombreCurso.replace(' · ', ' '), corte.nombre, nombrePeriodo(periodo))
  doc.title = nombrePdf

  const csp = doc.createElement('meta')
  csp.httpEquiv = 'Content-Security-Policy'
  csp.content = "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'"
  doc.head.prepend(csp)
  const estilo = doc.createElement('style')
  estilo.textContent = estilos
  doc.head.append(estilo)

  const campos: Record<string, string | null | undefined> = {
    'institution-name': institucion.nombre, amie: institucion.codigo_amie, 'school-year': nombrePeriodo(periodo),
    'student-name': alumno.nombre, 'student-id': datos.identificacion, grade: nombreCurso, schedule: institucion.jornada,
    'tutor-name': firmas.tutor, 'rector-name': firmas.rector,
  }
  for (const campo of doc.querySelectorAll<HTMLElement>('[data-cert-field]')) {
    campo.textContent = campos[campo.dataset.certField ?? ''] ?? ''
  }
  for (const [id, archivo] of [['img-logo-1', 'ueeh-logo.webp'], ['img-logo-2', 'ministerio-logo.png']]) {
    const img = doc.getElementById(id) as HTMLImageElement
    img.src = new URL(`${import.meta.env.BASE_URL}assets/${archivo}`, window.location.origin).href
    img.className = 'logo-certificado'
    img.parentElement?.replaceWith(img)
  }

  const secciones = [...doc.body.querySelectorAll(':scope > section')]
  secciones[0].className = 'ficha-certificado'
  secciones[secciones.length - 1].className = 'firmas-certificado'
  const cabecera = doc.createElement('p')
  cabecera.className = 'corte-certificado'
  cabecera.textContent = `Certificado de calificaciones · ${corte.nombre}`
  secciones[0].before(cabecera)

  const estado = doc.createElement('p')
  estado.className = 'estado-certificado'
  estado.textContent = datos.pendientes > 0 ? 'Hay calificaciones pendientes de registro.' : ''
  if (estado.textContent) cabecera.after(estado)

  doc.querySelectorAll('[data-academic-value]').forEach(el => { el.textContent = '' })
  const materias = new Map(datos.materias.map(m => [clave(m.nombre), m]))
  const incluidas = new Set<string>()
  for (const fila of doc.querySelectorAll<HTMLElement>('[data-subject]')) {
    const materia = materias.get(clave(fila.dataset.subject ?? ''))
    if (!materia || materia.id === COMPORTAMIENTO) { fila.remove(); continue }
    escribirNotas(fila, materia)
    incluidas.add(materia.id)
  }
  const academica = secciones[1].querySelector('tbody')!
  const filaPromedio = academica.querySelector('[data-academic-field="promedio-general"]')!
  filaPromedio.textContent = datos.promedio ?? ''
  const cualitativa = doc.getElementById('optativas-bgu3') ?? secciones[2].querySelector('tbody')!
  for (const materia of datos.materias) {
    if (incluidas.has(materia.id) || materia.id === COMPORTAMIENTO) continue
    const campos = ['t1', 't2', 't3']
    const numerica = materia.tipo === 'numerica'
    const fila = anadirMateria(doc, numerica ? academica : cualitativa, materia,
      numerica ? [...campos, 'promedio', 'supletorio', 'final'] : campos)
    if (numerica) filaPromedio.parentElement?.before(fila)
  }
  agregarEncabezadoTrimestral(cualitativa.closest('table'), 'Asignatura')
  const comportamiento = datos.materias.find(m => m.id === COMPORTAMIENTO)
  const filaComportamiento = doc.querySelector('[data-academic-row="comportamiento"]')
  if (comportamiento && filaComportamiento) {
    escribirNotas(filaComportamiento, comportamiento)
    agregarEncabezadoTrimestral(filaComportamiento.closest('table'), 'Valoración')
  }

  const celdasAsistencia = doc.querySelectorAll<HTMLElement>('[data-asistencia-periodo][data-asistencia-campo]')
  for (const celda of celdasAsistencia) {
    const resumen = datos.asistencia[celda.dataset.asistenciaPeriodo ?? '']
    const campo = celda.dataset.asistenciaCampo as keyof TotalesAsistencia
    celda.textContent = resumen ? String(resumen[campo]) : '—'
  }
  const asistencia = celdasAsistencia[0]?.closest('table')
  if (asistencia) {
    const aviso = doc.createElement('p')
    aviso.className = 'estado-certificado'
    aviso.textContent = Object.keys(datos.asistencia).length
      ? 'Días con registro de sesiones del curso. Los atrasos cuentan como asistencia y las faltas se desglosan por justificación.'
      : 'Sin días de asistencia registrados en este corte.'
    asistencia.after(aviso)
  }
  return { titulo, nombrePdf, html: '<!doctype html>' + doc.documentElement.outerHTML }
}
