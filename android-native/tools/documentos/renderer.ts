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

export async function render(kind: string, data: any, customLogos: boolean[] = []) {
  const logos = asLogos(customLogos)
  let document: { html: string, titulo: string, nombrePdf: string }
  switch (kind) {
    case 'certificado': document = await prepararInstantanea(data, logos); break
    case 'aprendizaje-certificados': document = await renderizarInformeDeCertificados(data, logos); break
    case 'aprendizaje': document = await renderizarInforme(data, logos); break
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
      const { tutor, asignacion, institucion, ...rest } = data
      const firmas = { tutor: firmaDocente(tutor), rector: firmaRectorado(institucion.rector), docente: firmaDocente(asignacion.docente) }
      document = await generarReporte({ ...rest, asignacion, institucion, firmas, logos })
      break
    }
    case 'desarrollo': {
      const { tutor, asignaciones, institucion, periodo, trimestres, anual, datos, alumno } = data
      const docente = [...new Set(asignaciones.map(a => firmaDocente(a.docente)).filter(Boolean))].join(' · ')
      document = await generarBoletinDesarrollo(asignaciones, institucion, periodo, trimestres, anual, datos, alumno,
        { tutor: firmaDocente(tutor), rector: firmaRectorado(institucion.rector), docente }, logos)
      break
    }
    default: throw new Error('Tipo de documento no disponible.')
  }
  const parsed = new DOMParser().parseFromString(document.html, 'text/html')
  if (kind === 'certificado' || kind === 'aprendizaje-certificados') quitarObservacionesDeAprendizaje(parsed)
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
