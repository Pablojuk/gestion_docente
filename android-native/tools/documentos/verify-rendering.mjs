import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { mkdirSync, readFileSync } from 'node:fs'

const web = resolve(process.argv[2])
const output = resolve(process.argv[3])
mkdirSync(output, { recursive: true })
const assets = fileURLToPath(new URL('../../app/src/main/assets/documentos', import.meta.url))
const viteRequire = createRequire(resolve(web, 'package.json'))
const { createServer: createVite } = await import(viteRequire.resolve('vite'))
const pw = createRequire(process.env.A6_PLAYWRIGHT)
const { chromium } = pw('playwright')
const vite = await createVite({ root: web, configFile: false, envFile: false,
  server: { middlewareMode: true, hmr: false }, appType: 'custom' })
const server = createServer((request, response) => {
  if (request.url === '/a6-reference') {
    response.setHeader('Content-Type', 'text/html')
    response.end('<!doctype html><title>Referencia web A6</title>')
  } else vite.middlewares(request, response)
})
await new Promise(done => server.listen(0, '127.0.0.1', done))
const origin = `http://127.0.0.1:${server.address().port}`
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM, headless: true, args: ['--no-sandbox'] })

const matricula = { id: 'alumno', nombre: 'Estudiante Sintético con Apellidos Extensos', identificacion: 'PRUEBA-01', codigo: 'DOC-01' }
const periodo = { id_periodo: 'periodo', anio_inicio: 2027, anio_fin: 2028, modelo_evaluacion: 'costa_2027',
  porcentaje_proyecto: 15, estado: 'activo', fecha_inicio: '2027-05-03', fecha_fin: '2028-02-15' }
const historico = { ...periodo, anio_inicio: 2026, anio_fin: 2027, modelo_evaluacion: 'vigente' }
const trimestres = [1,2,3].map(numero => ({ id_trimestre: 't' + numero, numero, nombre: 'Trimestre ' + numero,
  fecha_inicio: ['2027-05-03','2027-08-03','2027-11-03'][numero-1], fecha_fin: ['2027-08-02','2027-10-29','2028-02-15'][numero-1] }))
const institucion = { nombre: 'Unidad Educativa Emiliano Hinostroza', codigo_amie: 'PRUEBA', rector: 'Econ. Rector de Prueba' }
const tutor = { nombres: 'Tutora', apellidos: 'Docente Sintética', titulo: 'Lcda.' }
const group = { curso_id: 'CUR-001', curso_nombre: '5.º EGB', paralelo_id: 'PAR-A', paralelo_nombre: 'A' }
const titulo = 'Proyecto y actividades de cálculo con su nombre real'
const texto = 'Observación pedagógica sintética reservada'
const recomendacion = 'Recomendación sintética de acompañamiento'
const materias = { 'ASIG-001': 'Matemática', 'ASIG-002': 'Lengua y Literatura' }
const base = { esquema: 1, fecha: '2027-08-01', alumno: matricula, grupo: group, periodo, institucion, tutor, rector: null,
  corte: 't1', trimestres, asignaciones: [{ asignatura_id: 'ASIG-001', nombre: 'Matemática', docente: tutor }], materias,
  insumosDesarrollo: [], puntajes: trimestres.map(t => ({ id: 'ASIG-001', id_trimestre: t.id_trimestre, n: 872, registrada: true })),
  cierres: {}, asistencia: { T1: {registro: 3, justificacion: 1, injustificado: 1, total: 1} },
  texto_general: { observaciones: texto, recomendaciones: recomendacion, revision: 1, automatico: false } }
const insumos = [{ id:'a', titulo, tipo:'aporte', parcial: 1 }, { id:'b', titulo:'Aporte del segundo parcial', tipo:'aporte', parcial: 2 },
  { id:'p', titulo:'Proyecto interdisciplinar', tipo:'proyecto' }, { id:'s', titulo:'Evaluación sumativa', tipo:'evaluacion' }]
const grades = { estudiante: matricula.nombre, curso: group.curso_nombre, paralelo:'A', periodo: '2027–2028',
  curso_id: 'CUR-001', asignatura_id: 'ASIG-001', materia: 'Matemática', peso:15,
  insumos, notas: {a:600,b:900,p:800,s:1000}, mejoras: {a:900}, valoracion:null }
const partialSubject = { clase: 'asignatura', alumno: matricula.nombre, curso: group.curso_nombre, paralelo: 'A', asignatura: 'Matemática',
  docentes: 'Tutora Docente Sintética', institucion: institucion.nombre, anio_inicio: 2027, anio_fin: 2028, trimestre: 'Trimestre 1',
  parcial: 1, elemental: false, cualitativa: false, editable: false, emitido_en: '2027-08-01T17:00:00Z',
  insumos: [insumos[0]], notas:{a:600}, mejoras:{a:900}, textos:{observacion:texto,recomendacion,revision:1} }
const asig = { ...group, docente_id: 'docente', curso:{nombre:group.curso_nombre}, paralelo:{nombre:'A'},
  asignatura_id:'ASIG-001', asignatura:{nombre:'Matemática'}, docente:tutor }
const attendanceData = {
  periodo, institucion, tutor, asignacion:asig, anual:false, compacto:false, tipo:'asistencia', trimestres:[trimestres[0]],
  datos:{ alumnos:[{ ...matricula, vigencias:[{desde:'2027-05-03',hasta:null}] }], cuadernos:[], valoraciones:[], cierre:null, proyectos:null,
    sesiones:[{trimestre_id:'t1',fecha:'2027-05-05',marcas_asistencia:[{matricula_id:'alumno',estado:'FI'}]},
      {trimestre_id:'t1',fecha:'2027-05-06',marcas_asistencia:[{matricula_id:'alumno',estado:'FJ'}]}] }
}
const development = (id, name, competency) => ({
  ...base, grupo: { ...group, curso_id:id, curso_nombre:name }, materias:{ 'ASIG-CIA':'Desarrollo integral' },
  asignaciones:[{ asignatura_id:'ASIG-CIA', nombre:'Desarrollo integral', docente:tutor }],
  insumosDesarrollo:[{trimestre_id:'t1',asignatura_id:'ASIG-CIA',insumos:[],
    notas:{alumno:{[`${competency}:d1`]:'A', [`${competency}:observacion`]:texto}}}],
})
const prep = development('CUR-PREP','Preparatoria','prep-identidad')
const aprendizajeParcial = { clase:'parcial', fecha:base.fecha, definitivo:true, alumno:matricula, grupo:group, periodo,
  trimestre:trimestres[0], parcial:1, institucion, tutor, rector:null,
  datos:{ materias:[{ id:'ASIG-001', nombre:'Matemática', insumos:[insumos[0]], notas:{a:600}, mejoras:{a:900} }],
    civica:null, texto:{ observaciones:texto, recomendaciones:recomendacion, revision:1 } },
}
const longActivities = Array.from({ length: 36 }, (_, ordinal) => ({
  id: 'a' + ordinal, titulo: 'Actividad registrada por el docente · ' + (ordinal + 1) +
    ' · Ejercicio ampliado de evaluación con descripción', tipo: 'aporte', parcial: ordinal % 2 + 1,
}))
const longGrades = { ...grades, insumos: [...longActivities, ...insumos.slice(2)], notas: {
  ...Object.fromEntries(longActivities.map((item, index) => [item.id, 750 + (index % 8) * 25])), p: 850, s: 925,
}}
const signers = {
  tutor: { nombres: 'Ana', apellidos: 'Firma Tutora', titulo: 'Magíster' },
  docente: { nombres: 'Ana', apellidos: 'Firma Docente', titulo: 'Magíster' },
  rector: { nombres: 'Eva', apellidos: 'Firma Rectora', titulo: 'Ingeniera' },
}
const cases = [
  ['certificado-inicial1','certificado',development('CUR-INI1','Inicial 1','23-vinculo')],
  ['certificado-inicial2','certificado',development('CUR-INI2','Inicial 2','34-identidad')],
  ['certificado-preparatoria','certificado',prep],
  ['certificado-preparatoria-anual','certificado',{...prep,corte:'anual'}],
  ['certificado-elemental','certificado',{...base,grupo:{...group,curso_id:'CUR-000',curso_nombre:'2.º EGB'}}],
  ['certificado-media','certificado',base],
  ['certificado-media-firmantes','certificado',{...base,firmantesAndroid:{tutor:signers.tutor,rector:signers.rector}}],
  ['certificado-superior','certificado',{...base,grupo:{...group,curso_id:'CUR-004',curso_nombre:'8.º EGB'}}],
  ['certificado-bgu','certificado',{...base,grupo:{...group,curso_id:'CUR-007',curso_nombre:'1.º BGU'}}],
  ['certificado-tercero-bgu','certificado',{...base,corte:'t3',grupo:{...group,curso_id:'CUR-009',curso_nombre:'3.º BGU'}}],
  ['certificado-historico','certificado',{...base,periodo:historico}],
  ['aprendizaje-parcial','aprendizaje',aprendizajeParcial],
  ['aprendizaje-parcial-firmantes','aprendizaje',{...aprendizajeParcial,firmantesAndroid:{tutor:signers.tutor,rector:signers.rector}}],
  ['aprendizaje-trimestral','aprendizaje',{...base,clase:'trimestral',definitivo:true}],
  ['aprendizaje-anual','aprendizaje',{...base,corte:'t3',clase:'anual',definitivo:false}],
  ['aprendizaje-en-certificados','aprendizaje-certificados',{...base,clase:'trimestral',definitivo:true}],
  ['boletin-asistencia','boletin',attendanceData],
  ['boletin-asistencia-anual','boletin',{...attendanceData,anual:true,trimestres}],
  ['boletin-asistencia-firmantes','boletin',{...attendanceData, firmantesAndroid: {
    docente: {nombres:'Ana',apellidos:'Firma Docente',titulo:'Magíster'},
    rector: {nombres:'Eva',apellidos:'Firma Rectora',titulo:'Ingeniera'},
  }}],
  ['boletin-calificaciones','boletin',{...attendanceData,tipo:'notas',
    datos:{ ...attendanceData.datos, cuadernos:[{ trimestre_id:'t1', insumos, notas:{alumno:grades.notas}, mejoras:{alumno:grades.mejoras} }] }}],
  ['boletin-desarrollo','desarrollo',{ ...prep, asignaciones:[{...asig,curso_id:'CUR-PREP',asignatura_id:'ASIG-CIA',
    asignatura:{nombre:'Desarrollo integral'}}], datos:{alumnos:[matricula],cuadernos:prep.insumosDesarrollo},anual:false }],
  ['reporte-parcial','asignatura-parcial',partialSubject],
  ['reporte-parcial-firmantes','asignatura-parcial',{...partialSubject,firmantesAndroid:{docente:signers.docente,rector:signers.rector}}],
  ['reporte-trimestral','asignatura',{informes:[{...grades,trimestre:'Trimestre 1'}],anual:false}],
  ['reporte-anual','asignatura',{informes:trimestres.map(t => ({...grades,trimestre:t.nombre})),anual:true}],
  ['reporte-anual-firmantes','asignatura',{informes:trimestres.map(t => ({...grades,trimestre:t.nombre})),anual:true,
    firmantesAndroid:{docente:signers.docente},rectorPredeterminadoAndroid:'Ing. Eva Firma Rectora'}],
  ['reporte-anual-multipagina','asignatura',{informes:trimestres.map(t => ({...longGrades,trimestre:t.nombre})),anual:true}],
]

try {
  const context = await browser.newContext({ timezoneId: 'America/Guayaquil' })
  await context.route('https://appassets.androidplatform.net/a6/**', route => {
    const path = new URL(route.request().url()).pathname.split('/').at(-1)
    if (!['engine.html','renderer.js','ueeh-logo.webp','ministerio-logo.png'].includes(path)) return route.fulfill({status:404})
    if (path === 'renderer.js') return route.fulfill({ contentType:'application/javascript',
      body:gunzipSync(readFileSync(resolve(assets,'renderer.js.gz'))) })
    return route.fulfill({ path: resolve(assets,path), headers:{ 'Access-Control-Allow-Origin':'*' } })
  })
  await context.route(`${origin}/a6-print`, route => route.fulfill({ status:200, contentType:'text/html',body:'<!doctype html>' }))
  const android = await context.newPage()
  await android.goto('https://appassets.androidplatform.net/a6/engine.html')
  const reference = await context.newPage()
  await reference.goto(origin + '/a6-reference')
  const pdfPage = await context.newPage()
  await pdfPage.goto(origin + '/a6-print')
  for (const [name, kind, model] of cases) {
    const native = await android.evaluate(([kind,data]) => window.GestionDocumentos.render(kind,data,[]), [kind,model])
    const expected = await reference.evaluate(async ([kind,payload]) => {
      const logos = { institucional: 'https://appassets.androidplatform.net/a6/ueeh-logo.webp',
        mineduc:'https://appassets.androidplatform.net/a6/ministerio-logo.png' }
      const { firmaDocente, firmaRectorado } = await import('/src/features/documentos/firmas.ts')
      const tutorAndRector = { ...payload, tutor:payload.firmantesAndroid?.tutor ?? payload.tutor,
        rector:payload.firmantesAndroid?.rector ?? payload.rector }
      let doc
      if (kind === 'certificado') {
        const { prepararInstantanea } = await import('/src/features/certificados/instantanea.ts')
        const { quitarObservacionesDeAprendizaje } = await import('/src/features/certificados/sin-observaciones.ts')
        doc = await prepararInstantanea(tutorAndRector,logos)
        const parsed = new DOMParser().parseFromString(doc.html,'text/html')
        quitarObservacionesDeAprendizaje(parsed)
        doc.html = '<!doctype html>' + parsed.documentElement.outerHTML
      } else if (kind.startsWith('aprendizaje')) {
        const { renderizarInforme, renderizarInformeDeCertificados } = await import('/src/features/informes/documentos.ts')
        doc = await (kind === 'aprendizaje' ? renderizarInforme : renderizarInformeDeCertificados)(tutorAndRector,logos)
      } else if (kind === 'asignatura-parcial') {
        const { renderizarReporteAsignatura } = await import('/src/features/informes/reporte-asignatura.ts')
        const report = renderizarReporteAsignatura(payload,logos)
        doc = { ...report, nombrePdf: report.archivo }
      } else if (kind === 'asignatura') {
        const { renderizarConsolidadoAsignatura } = await import('/src/features/informes/consolidado-asignatura.ts')
        doc = renderizarConsolidadoAsignatura(payload.informes,'numerico',payload.anual,logos)
      } else if (kind === 'desarrollo') {
        const { generarBoletinDesarrollo } = await import('/src/features/boletines/desarrollo.ts')
        const d = payload
        doc = await generarBoletinDesarrollo(d.asignaciones,d.institucion,d.periodo,d.trimestres,d.anual,d.datos,d.alumno,
          { tutor:firmaDocente(d.tutor), rector:firmaRectorado(d.institucion.rector), docente:firmaDocente(d.asignaciones[0].docente) },logos)
      } else {
        const { generarReporte } = await import('/src/features/boletines/reporte.ts')
        doc = await generarReporte({...payload, logos, firmas:{ tutor:firmaDocente(payload.tutor),
          rector:firmaRectorado(payload.institucion.rector), docente:firmaDocente(payload.asignacion.docente),
          ...Object.fromEntries(Object.entries(payload.firmantesAndroid ?? {}).map(([role,s])=>[role,firmaDocente(s)])),
        }})
      }
      if (kind.startsWith('asignatura') && payload.firmantesAndroid) {
        const parsed = new DOMParser().parseFromString(doc.html, 'text/html')
        const [teacher, director, guardian] = parsed.querySelectorAll('footer .firmas > div')
        teacher.innerHTML = '<strong>MGS. ANA FIRMA DOCENTE</strong>Docente de la asignatura'
        director.innerHTML = '<strong>ING. EVA FIRMA RECTORA</strong>Rectorado'
        if (guardian.textContent !== 'Representante legal · Recibí conforme') throw new Error('Firma del representante')
        doc.html = '<!doctype html>' + parsed.documentElement.outerHTML
      }
      return doc
    }, [kind,model])
    assert.equal(native.titulo, expected.titulo, name)
    assert.equal(native.nombrePdf, expected.nombrePdf, name)
    assert.ok(native.nombrePdf.trim().length > 0, name + ' nombre de archivo')
    const htmlBody = html => pdfPage.evaluate(html => {
      const body = new DOMParser().parseFromString(html,'text/html').body
      for (const node of body.querySelectorAll('.android-wide-heading,.android-scroll-columns')) {
        node.classList.remove('android-wide-heading','android-scroll-columns')
        if (!node.classList.length) node.removeAttribute('class')
      }
      return body.innerHTML
    },html)
    assert.equal(await htmlBody(native.html), await htmlBody(expected.html), name + ' contenido y firmas')
    if (kind === 'certificado' || kind === 'aprendizaje-certificados') {
      assert.doesNotMatch(native.html, /Observación pedagógica sintética reservada|Recomendación sintética de acompañamiento|Observaciones y recomendaciones de aprendizaje/, name)
    }
    if (kind === 'asignatura-parcial' || kind === 'aprendizaje' && name !== 'aprendizaje-anual')
      assert.match(native.html, /Observación pedagógica sintética reservada/, name)
    if (kind.startsWith('asignatura') && !name.endsWith('multipagina')) assert.ok(native.html.includes(titulo), name)
    if (name === 'reporte-parcial') assert.ok(native.html.includes('7,50'), 'Parcial aplica el refuerzo')

    for (const [target, doc] of [['android',native],['web',expected]]) {
      await pdfPage.setContent(doc.html.replace(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi,''), {waitUntil:'load'})
      await pdfPage.evaluate(() => document.fonts.ready)
      const png = await pdfPage.locator('header img, .logo-img, .encabezado img').count()
      if (target === 'android' && (name === 'certificado-superior' || name.startsWith('boletin-asistencia'))) {
        const headings = await pdfPage.locator('.android-wide-heading').evaluateAll(nodes => nodes.map(node => ({
          width: node.clientWidth, line: parseFloat(getComputedStyle(node).lineHeight),
        })))
        assert.equal(headings.length, name === 'certificado-superior' ? 3 : 4, name + ' columnas del visor')
        assert.ok(headings.every(heading => heading.width >= heading.line * 4), name + ' ancho de columnas')
      }
      if (png > 0) {
        const loaded = await pdfPage.locator('header img, .logo-img, .encabezado img').evaluateAll(images => images.every(i=>i.complete && i.naturalWidth>0))
        assert.ok(loaded, name + ' logotipos')
      }
      await pdfPage.pdf({path:resolve(output,`${name}-${target}.pdf`), format:'A4', preferCSSPageSize:true, printBackground:true})
    }
    const a = resolve(output,`${name}-android.pdf`)
    const w = resolve(output,`${name}-web.pdf`)
    const readText = path => execFileSync('pdftotext',['-layout',path,'-'],{encoding:'utf8'}).replace(/\r/g,'')
    assert.equal(readText(a), readText(w), name + ' paginación y texto del PDF')
    if (name.endsWith('-firmantes')) {
      const docente = name.startsWith('certificado') || name.startsWith('aprendizaje') ? 'TUTORA' : 'DOCENTE'
      const text = readText(a).replace(/\s+/g, ' ')
      assert.ok(text.includes('MGS. ANA FIRMA ' + docente), name)
      assert.ok(text.includes('ING. EVA FIRMA RECTORA'), name)
    }
    if (kind.startsWith('asignatura') && model.firmantesAndroid) {
      const guardian = await pdfPage.locator('footer .firmas > div').last().innerHTML()
      assert.equal(guardian, 'Representante legal · Recibí conforme', name)
    }
    const info = path => execFileSync('pdfinfo',[path],{encoding:'utf8'}).split('\n').filter(l=>/^Pages:|^Page size:/.test(l))
    assert.deepEqual(info(a), info(w), name)
    const raster = path => execFileSync('pdftoppm',['-r','80','-png','-f','1','-l','1',path],{maxBuffer:3*1024*1024})
    assert.deepEqual(raster(a),raster(w),name + ' primera página, disposición y firmas')
    if (name.endsWith('multipagina')) assert.ok(Number(info(a)[0].split(':').at(-1)) > 1, name)
    assert.match(info(a).find(l=>l.startsWith('Page size:')) ?? '', /A4|595\.\d+ x 841\.\d+|841\.\d+ x 595\.\d+/)
    console.log(name, info(a).join(' · '))
  }
  console.log(`${cases.length} pares PDF con el mismo contenido y paginación.`)
} finally {
  await browser.close()
  await vite.close()
  await new Promise(done => server.close(done))
}
