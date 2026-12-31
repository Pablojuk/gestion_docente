// Renderer Android A6. Kotlin performs all authenticated requests.
import { prepararInstantanea } from '@web/features/certificados/instantanea'
import { quitarObservacionesDeAprendizaje } from '@web/features/certificados/sin-observaciones'
import { renderizarInforme, renderizarInformeDeCertificados } from '@web/features/informes/documentos'
import { renderizarReporteAsignatura } from '@web/features/informes/reporte-asignatura'
import { renderizarConsolidadoAsignatura } from '@web/features/informes/consolidado-asignatura'
import { generarReporte } from '@web/features/boletines/reporte'
import { generarBoletinDesarrollo } from '@web/features/boletines/desarrollo'
import { firmaDocente, firmaRectorado } from '@web/features/documentos/firmas'
import { perfilDelCuaderno } from '@web/lib/cuaderno-insumos'

const base = 'https://appassets.androidplatform.net/a6/'
const logosBase = { institucional: base + 'ueeh-logo.webp', mineduc: base + 'ministerio-logo.png' }
const asLogos = (custom: boolean[]) => ({
  institucional: custom[0] ? base + 'logo-institucional' : logosBase.institucional,
  mineduc: custom[1] ? base + 'logo-mineduc' : logosBase.mineduc,
})

function withSelectedSignatures(defaults: ReturnType<typeof defaultSignatures>, rows: any = {}) {
  return Object.assign(defaults, Object.fromEntries(Object.entries(rows).map(([role, person]) => [role, firmaDocente(person as Parameters<typeof firmaDocente>[0])])))
}

function defaultSignatures(tutor: any, rector: string, docente: string) {
  return { tutor: firmaDocente(tutor), rector: firmaRectorado(rector), docente }
}

function tutorAndRector(data: any) {
  const { firmantesAndroid, ...original } = data
  return {
    ...original,
    tutor: firmantesAndroid?.tutor ?? original.tutor,
    rector: firmantesAndroid?.rector ?? original.rector,
  }
}

function applySubjectSignatures(parsed: Document, data: any) {
  const slots = parsed.querySelectorAll('footer .firmas > div')
  const teachers = data.firmantesAndroid
  const names = [
    firmaDocente(teachers?.docente),
    teachers?.rector ? firmaDocente(teachers.rector) : firmaRectorado(data.rectorPredeterminadoAndroid),
  ]
  for (const [index, name] of names.entries()) {
    const slot = slots[index]
    if (!slot || !name) continue
    const signer = slot.querySelector('strong') ?? parsed.createElement('strong')
    signer.textContent = name
    if (!signer.parentElement) slot.prepend(signer)
  }
}

function adaptScreenColumns(parsed: Document, kind: string, attendance: boolean) {
  if (kind !== 'certificado' && !attendance) return
  const certificateHead = /^(?:promedio(?: anual)?|supletorio|nota definitiva|definitiva)$/
  for (const table of parsed.querySelectorAll('table')) {
    for (const cell of table.querySelectorAll('th')) {
      const label = (cell.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase()
      const isCertificateColumn = kind === 'certificado' && certificateHead.test(label)
      const col = cell.parentElement?.parentElement?.querySelectorAll('tr').length === 1
        ? table.querySelectorAll('col')[cell.cellIndex] : null
      const isAttendanceColumn = attendance && col?.matches('.c-dias,.c-pres,.c-finj,.c-fjus,.c-p,.c-f,.c-j')
      if (!isCertificateColumn && !isAttendanceColumn) continue
      cell.classList.add('android-wide-heading')
      table.classList.add('android-scroll-columns')
    }
  }
  const style = parsed.createElement('style')
  style.textContent = `@media screen {
    table.android-scroll-columns { table-layout: auto !important; min-width: max-content; }
    table.android-scroll-columns th.android-wide-heading {
      min-width: 6.5em; white-space: normal !important; overflow-wrap: normal;
      line-height: 1.2; padding-inline: 0.45em;
    }
  }`
  parsed.head.append(style)
}

export async function render(kind: string, data: any, customLogos: boolean[] = []) {
  const logos = asLogos(customLogos)
  let document: { html: string, titulo: string, nombrePdf: string }
  switch (kind) {
    case 'certificado': document = await prepararInstantanea(tutorAndRector(data), logos); break
    case 'aprendizaje-certificados': document = await renderizarInformeDeCertificados(tutorAndRector(data), logos); break
    case 'aprendizaje': document = await renderizarInforme(tutorAndRector(data), logos); break
    case 'asignatura-parcial': {
      const report = renderizarReporteAsignatura(data, logos)
      document = { ...report, nombrePdf: report.archivo }
      break
    }
    case 'asignatura': {
      const first = data.informes[0]
      const profile = first && perfilDelCuaderno(first.curso_id, first.asignatura_id)
      if (profile !== 'elemental' && profile !== 'numerico') throw new Error('Este corte no tiene un reporte individual de notas.')
      document = renderizarConsolidadoAsignatura(data.informes, profile, data.anual, logos)
      break
    }
    case 'boletin': {
      const { tutor, asignacion, institucion, firmantesAndroid, ...rest } = data
      const firmas = withSelectedSignatures(defaultSignatures(tutor, institucion.rector, firmaDocente(asignacion.docente)), firmantesAndroid)
      document = await generarReporte({ ...rest, asignacion, institucion, firmas, logos })
      break
    }
    case 'desarrollo': {
      const { tutor, asignaciones, institucion, periodo, trimestres, anual, datos, alumno, firmantesAndroid } = data
      const docente = [...new Set(asignaciones.map(a => firmaDocente(a.docente)).filter(Boolean))].join(' · ')
      document = await generarBoletinDesarrollo(asignaciones, institucion, periodo, trimestres, anual, datos, alumno,
        withSelectedSignatures(defaultSignatures(tutor, institucion.rector, docente), firmantesAndroid), logos)
      break
    }
    default: throw new Error('Tipo de documento no disponible.')
  }
  const parsed = new DOMParser().parseFromString(document.html, 'text/html')
  if (kind === 'asignatura' || kind === 'asignatura-parcial') applySubjectSignatures(parsed, data)
  if (kind === 'certificado' || kind === 'aprendizaje-certificados') quitarObservacionesDeAprendizaje(parsed)
  adaptScreenColumns(parsed, kind, kind === 'boletin' && data.tipo === 'asistencia')
  parsed.querySelectorAll('script,iframe,object,embed,form,base,meta[http-equiv]').forEach(node => node.remove())
  const csp = parsed.createElement('meta')
  csp.httpEquiv = 'Content-Security-Policy'
  csp.content = "default-src 'none'; style-src 'unsafe-inline'; img-src " + base + " data:; base-uri 'none'; form-action 'none'"
  parsed.head.prepend(csp)
  return {
    html: '<!doctype html>' + parsed.documentElement.outerHTML,
    titulo: document.titulo,
    nombrePdf: document.nombrePdf,
    horizontal: Array.from(parsed.querySelectorAll('style')).some(style => /@page\s*\{[^}]*size\s*:\s*A4\s+landscape/i.test(style.textContent || '')),
  }
}
