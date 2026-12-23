import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { gradeCases, regular, specialCases } from './grade-cases.mjs'

const vite = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, server: { middlewareMode: true, hmr: false }, appType: 'custom' })
after(() => vite.close())
const load = path => vite.ssrLoadModule('/src/' + path + '.ts')
const notes = await load('lib/cuaderno-insumos')
const { resultadoComportamientoTrimestral } = await load('lib/comportamiento')
const { resultadoSocioemocional } = await load('lib/cuaderno-elemental')
const { datosTrimestrales } = await load('features/boletines/calculo')
const { perfilDeDesarrollo, escalaDesarrollo } = await load('lib/cuaderno-desarrollo')
const { resumirCursoDesarrollo } = await load('features/boletines/consolidado-desarrollo')
const { diasDeAsistencia, asistenciaDelEstudiante, sesionesDentroDelCalendario } = await load('features/documentos/asistencia')
const { fechasEntre, esDiaLaborable, aplicabilidadAsistencia } = await load('lib/asistencia')
const { parseStudentWorkbook, prepareStudentRows, validateStudentRows } = await load('lib/student-import')
const { nota } = await load('features/boletines/plantilla')
const { firmaDocente, firmaRectorado } = await load('features/documentos/firmas')
const { etiquetaPeriodo } = await load('lib/periodo-lectivo')
const { mensajeInicioSesion, mensajeCambioContrasena, mensajeRecuperacion } = await load('auth/mensajes')

test('etiqueta períodos con datos disponibles y distingue estados sin inventar un régimen', () => {
  const periodo = { anio_inicio: 2027, anio_fin: 2028, estado: 'activo' }
  assert.equal(etiquetaPeriodo({ ...periodo, modelo_evaluacion: 'costa_2027' }), '2027–2028 · Modelo Costa 2027 · Activo')
  assert.equal(etiquetaPeriodo({ ...periodo, regimen: 'Sierra', estado: 'cerrado' }), '2027–2028 · Sierra · Cerrado')
  assert.equal(etiquetaPeriodo({ ...periodo, modelo_evaluacion: 'vigente' }), '2027–2028 · Activo')
})

test('mensajes de autenticación en español sin distinguir cuentas inexistentes', () => {
  assert.equal(mensajeInicioSesion({ code: 'user_not_found' }), mensajeInicioSesion({ code: 'invalid_credentials' }))
  assert.match(mensajeInicioSesion({ code: 'over_request_rate_limit' }), /demasiados intentos/)
  assert.match(mensajeRecuperacion, /^Si el correo está registrado/)
  assert.match(mensajeCambioContrasena({ code: 'otp_expired' }), /enlace nuevo/)
})

for (const c of gradeCases) {
  test(c.id + ' cálculo cuantitativo', () => {
    const insumos = c.insumos ?? regular
    const applied = notes.notasAplicadas(insumos, c.notes, c.improvements ?? {})
    const effective = notes.aplicarProyectoConsolidado(insumos, applied, c.weight ?? null, c.project)
    const result = notes.resultadoDeFila('numerico', effective.insumos, effective.notas, effective.peso)
    assert.equal(result.resultado, c.expected)
    assert.equal(result.completo, c.expected !== null)
  })
}

for (const c of specialCases) {
  test(c.id + ' cálculo de materia especial', () => {
    const result = notes.resultadoDeFila(c.profile, c.insumos, c.notes)
    assert.equal(result.completo ? result.resultado : null, c.expected)
  })
}

test('Costa 2027 calcula formativa con cinco notas y conserva las ponderaciones configuradas', () => {
  const insumos = [
    { id: 'tarea', tipo: 'aporte', parcial: 1 },
    { id: 'taller', tipo: 'aporte', parcial: 1 },
    { id: 'leccion', tipo: 'aporte', parcial: 1 },
    { id: 'trabajo', tipo: 'aporte', parcial: 2 },
    { id: 'problemas', tipo: 'aporte', parcial: 2 },
    { id: 'proyecto', tipo: 'proyecto' },
    { id: 'evaluacion', tipo: 'evaluacion' },
  ]
  const fila = { tarea: 800, taller: 900, leccion: 700, trabajo: 1000, problemas: 900, proyecto: 800, evaluacion: 1000 }
  assert.equal(notes.promedioDelParcial(insumos, fila, 1), 800)
  assert.equal(notes.promedioDelParcial(insumos, fila, 2), 950)
  assert.deepEqual(notes.resultadoDeFila('numerico', insumos, fila, 15), {
    promAportes: 860, promSumativas: 900, ponderacion: { formativa: 602, sumativa: 270 }, resultado: 872, completo: true,
  })
  assert.equal(notes.resultadoDeFila('numerico', insumos, fila, 20).resultado, 862)
})

test('Costa 2027 usa notas mejoradas, omite vacíos y trunca la media de los parciales', () => {
  const insumos = [
    { id: 'a', tipo: 'aporte', parcial: 1 }, { id: 'b', tipo: 'aporte', parcial: 1 },
    { id: 'c', tipo: 'aporte', parcial: 1 }, { id: 'd', tipo: 'aporte', parcial: 2 },
  ]
  const aplicadas = notes.notasAplicadas(insumos, { a: 602, b: 801 }, { a: 901 })
  assert.equal(aplicadas.a, 751)
  assert.equal(notes.promedioDelParcial(insumos, aplicadas, 1), 776)
  assert.equal(notes.promedioDelParcial(insumos, aplicadas, 2), null)
  assert.equal(notes.promedioDelParcial(insumos, { a: 790, b: 791, c: 791 }, 1), 790)
  const elemental = notes.resultadoDeFila('elemental', insumos, { a: 700, b: 850, c: 800, d: 900 })
  assert.equal(elemental.resultado, 812)
  assert.equal(notes.aLetra(elemental.resultado), 'B+')
  assert.equal(elemental.ponderacion, undefined)
})

test('CAL-20 interpretación de decimales, escala, cero y vacío', () => {
  for (const [text, expected] of [
    ['1', 100], [' 4,00 ', 400], ['4.01', 401], ['6,99', 699], ['7', 700], ['7.01', 701],
    ['8,99', 899], ['9', 900], ['10,00', 1000], ['', null], ['  ', null],
    ['0', undefined], ['0,99', undefined], ['10,01', undefined], ['7,001', undefined],
    ['-1', undefined], ['1e1', undefined], ['NaN', undefined],
  ]) assert.equal(notes.leerNota(text), expected, JSON.stringify(text))
  assert.equal(notes.notaVisible(401), '4,01')
  assert.deepEqual(notes.conNota({}, 'm', 'a', 0), { m: { a: 0 } })
  assert.deepEqual(notes.conNota({ m: { a: 0 } }, 'm', 'a', null), {})
})

test('CAL-21 equivalencias y umbrales de mejora', () => {
  const expected = [[400, 'NA'], [401, 'PA'], [699, 'PA'], [700, 'AA'], [701, 'AA'], [899, 'AA'], [900, 'DA'], [1000, 'DA']]
  assert.deepEqual(expected.map(([n]) => [n, notes.equivalenciaAcademica(n)?.codigo]), expected)
  assert.deepEqual([699, 700, 701, 899, 900, 1000].map(n => notes.reglaDeMejora('evaluacion', n)?.tope), [700, undefined, 900, 900, undefined, undefined])
  assert.deepEqual([699, 700].map(n => notes.reglaDeMejora('aporte', n)?.tope), [1000, undefined])
  assert.equal(notes.promedio([400, 401]), 400)
  assert.equal(notes.promedio([]), null)
})

test('CAL-22 se trunca el total después de la suma de las ponderaciones', () => {
  const result = notes.resultadoDeFila('numerico', regular, { a: 799, p: 799, e: 807 })
  assert.deepEqual(result.ponderacion, { formativa: 559, sumativa: 240 })
  assert.equal(result.promSumativas, 803)
  assert.equal(result.resultado, 800)
})

test('NIV-01 perfiles de los seis niveles y materias especiales configuradas', () => {
  const subjects = ['ASIG-001', 'ASIG-00A', 'ASIG-00C', 'ASIG-00B', 'ASIG-000', 'ASIG-CYT']
  const matrix = [
    ['CUR-INI1', ['-', '-', '-', '-', '-', '-']], ['CUR-INI2', ['-', '-', '-', '-', '-', '-']],
    ['CUR-PREP', ['-', '-', '-', '-', '-', '-']], ['CUR-000', ['elemental', 'civica', 'comportamiento', 'lectura', '-', '-']],
    ['CUR-001', ['numerico', 'civica', 'comportamiento', 'lectura', '-', '-']],
    ['CUR-004', ['numerico', 'civica', 'comportamiento', 'lectura', 'ovp', '-']],
    ['CUR-007', ['numerico', 'civica', 'comportamiento', '-', '-', 'numerico']],
  ]
  for (const [course, expected] of matrix) {
    assert.deepEqual(subjects.map(s => notes.perfilDelCuaderno(course, s) ?? '-'), expected, course)
  }
  assert.equal(perfilDeDesarrollo('CUR-INI1', 'ASIG-CIA'), true)
  assert.equal(perfilDeDesarrollo('CUR-INI2', 'ASIG-006'), false)
  assert.equal(perfilDeDesarrollo('CUR-PREP', 'ASIG-006'), true)
  assert.equal(perfilDeDesarrollo('CUR-PREP', 'ASIG-007'), true)
  assert.equal(notes.usaProyectoInterdisciplinar('CUR-007', 'ASIG-CYT'), false)
})

const student = { id: 'mat-sintetica', nombre: 'Estudiante Ficticio' }
const t1 = { id_trimestre: 'T1', numero: 1, fecha_inicio: '2040-05-01', fecha_fin: '2040-05-31' }

test('CUAL-08 ACA-04: prevalecen los insumos completos y se conserva la valoración directa con faltantes', () => {
  const insumos = [{ id: 'a', tipo: 'aporte', titulo: 'A' }, { id: 'b', tipo: 'aporte', titulo: 'B' }]
  const data = { valoraciones: [{ matricula_id: student.id, trimestre_id: 'T1', valoracion: 'C+' }], cuadernos: [] }
  for (const [values, result, letter] of [[{ a: 950, b: 960 }, 955, 'A+'], [{ a: 950 }, null, 'C+']]) {
    data.cuadernos = [{ trimestre_id: 'T1', insumos, notas: { [student.id]: values } }]
    const actual = datosTrimestrales(data, 'elemental', student, t1, null)
    assert.equal(actual.n, result)
    assert.equal(actual.oficial, letter)
  }
})

test('CUAL-09 destrezas y escalas en Inicial y Preparatoria', () => {
  assert.deepEqual(escalaDesarrollo.map(s => s.id), ['A', 'EP', 'I', 'NE'])
  for (const [course, key] of [
    ['CUR-INI1', '23-vinculo:d1'], ['CUR-INI2', '34-identidad:d1'], ['CUR-PREP', 'prep-identidad:d1'],
  ]) {
    for (const [value, expected] of [['A', 'A'], ['EP', 'EP'], ['I', 'I'], ['NE', 'NE'], [undefined, null]]) {
      const data = { alumnos: [student], cuadernos: [{ trimestre_id: 'T1', asignatura_id: 'ASIG-CIA',
        insumos: [], notas: { [student.id]: { [key]: value } } }] }
      assert.equal(resumirCursoDesarrollo(course, data, 'T1').filas[0].resumen, expected, course)
    }
  }
})

test('PRO-01 ACA-02: el boletín calcula con la nota provisional recibida del consolidado', () => {
  const data = { valoraciones: [], cuadernos: [{ trimestre_id: 'T1', insumos: regular,
    notas: { [student.id]: { a: 800, p: 800, e: 900 } } }],
  proyectos: { T1: { estudiantes: { [student.id]: { nota: 700, entregadas: 1 } } } } }
  assert.equal(datosTrimestrales(data, 'numerico', student, t1, null).n, 800)
  assert.equal(datosTrimestrales({ ...data, proyectos: {} }, 'numerico', student, t1, null).n, 815)
})

test('ASI-01 ACA-03: día mixto y sesiones de una materia producen totales distintos', () => {
  const sesiones = [['01', 'FI'], ['01', 'FJ'], ['01', 'AT'], ['01', 'P'], ['02', 'FJ'], ['03', 'FI'], ['04', 'AT'],
    ['05'], ['12'], ['31', 'FI']].map(([day, estado]) => ({
    trimestre_id: 'T1', fecha: '2040-05-' + day, marcas_asistencia: estado ? [{ matricula_id: student.id, estado }] : [],
  }))
  const calendar = sesionesDentroDelCalendario(sesiones, { fecha_inicio: '2040-05-01', fecha_fin: '2040-05-30' }, [t1])
  const totals = asistenciaDelEstudiante(diasDeAsistencia(calendar), [t1], student.id, [{ desde: '2040-05-01', hasta: null }], '2040-05-10')
  assert.deepEqual(totals.T1, { registro: 5, justificacion: 1, injustificado: 1, total: 3 })
  assert.deepEqual(totals.ANUAL, totals.T1)
  const single = asistenciaDelEstudiante(diasDeAsistencia([sesiones[0]]), [t1], student.id, [{ desde: '2040-05-01', hasta: null }], '2040-05-10')
  assert.deepEqual(single.T1, { registro: 1, justificacion: 0, injustificado: 1, total: 0 })
  assert.deepEqual(asistenciaDelEstudiante(diasDeAsistencia([]), [t1], student.id, [{ desde: '2040-05-01', hasta: null }], '2040-05-10'), {})
})

test('ASI-02 el calendario incluye los extremos y distingue fin de semana', () => {
  assert.deepEqual(fechasEntre('2040-05-04', '2040-05-06'), ['2040-05-04', '2040-05-05', '2040-05-06'])
  assert.equal(esDiaLaborable('2026-12-04'), true)
  assert.equal(esDiaLaborable('2026-12-05'), false)
})

test('ASI-04 ACA-03: incorporación inclusiva, salida exclusiva y fecha heredada sin verificar', () => {
  const vigencias = [{ desde: '2040-05-03', hasta: '2040-05-05' }, { desde: '2040-05-08', hasta: null }]
  assert.deepEqual(['02','03','04','05','07','08'].map(day => aplicabilidadAsistencia(vigencias, '2040-05-'+day)),
    ['fuera','vigente','vigente','fuera','fuera','vigente'])
  assert.equal(aplicabilidadAsistencia([], '2040-05-01'), 'sin_verificar')
  assert.equal(aplicabilidadAsistencia([{ desde: null, hasta: '2040-05-03' }], '2040-05-02'), 'sin_verificar')
  assert.equal(aplicabilidadAsistencia([{ desde: null, hasta: '2040-05-03' }], '2040-05-03'), 'fuera')

  const dias = diasDeAsistencia(['02','03','05','08'].map(day => ({
    trimestre_id: 'T1', fecha: '2040-05-'+day,
    marcas_asistencia: day === '02' ? [{ matricula_id: student.id, estado: 'FI' }] : [],
  })))
  assert.deepEqual(asistenciaDelEstudiante(dias, [t1], student.id, vigencias, '2040-05-10').T1,
    { registro: 2, justificacion: 0, injustificado: 0, total: 2 })
  assert.deepEqual(asistenciaDelEstudiante(dias, [t1], student.id, [], '2040-05-10').T1,
    { registro: 1, justificacion: 0, injustificado: 1, total: 0 })
})

test('MAT-01 previsualización de Excel preserva ceros y marca duplicados, filas inválidas y catálogo ambiguo', () => {
  const sheet = [['Cédula', 'Grado', 'Paralelo', 'Nombres', 'Apellidos'], ['0000000001', '5 de EGB', 'Á', 'Eva', 'Prueba'],
    [], ['0000000001', '5 EGB', 'A', 'Ana', 'Prueba'], ['123', 'No existe', 'B', '', 'Prueba']]
  const workbook = parseStudentWorkbook(sheet)
  const rows = prepareStudentRows(workbook, '', [{ id: 'c1', nombre: '5 EGB' }], [{ id: 'p1', nombre: 'A' }])
  assert.deepEqual(rows.map(row => row.fila), [2, 4, 5])
  assert.equal(rows[0].identificacion, '0000000001')
  assert.equal(rows[0].curso_id, 'c1')
  assert.equal(rows[0].paralelo_id, 'p1')
  assert.deepEqual([...validateStudentRows(rows)], [[2, ['Cédula repetida en el Excel.']], [4, ['Cédula repetida en el Excel.']],
    [5, ['Verifica la cédula de 10 dígitos.', 'Completa nombres y apellidos.', 'Selecciona el curso y el paralelo.']]])
  assert.throws(() => parseStudentWorkbook([['Cédula', 'Nombres']]), /fila 1/)
  const ambiguous = prepareStudentRows(workbook, '', [{ id: 'c1', nombre: '5 EGB' }, { id: 'c2', nombre: '5 de EGB' }], [])
  assert.equal(ambiguous[0].curso_id, '')
})

test('DOC-01 documento numérico distingue cero de ausencia y firma con formato institucional', () => {
  assert.equal(nota(0), '<td>0,00</td>')
  assert.equal(nota(null), '<td class="sin-datos">—</td>')
  assert.equal(firmaDocente({ titulo: 'Economista', nombres: 'Ada', apellidos: 'Prueba' }), 'ECON. ADA PRUEBA')
  assert.equal(firmaRectorado('Economista Ada Prueba - Rectora'), 'ECON. ADA PRUEBA')
})

const habilidadesComportamiento = [
  'trabajo_equipo', 'empatia', 'relaciones_interpersonales', 'manejo_estres_tension', 'manejo_conflictos',
].map(id => ({ id, tipo: 'aporte' }))
const observacionesDe = valor => ({
  alumno: Object.fromEntries(habilidadesComportamiento.map(h => [h.id, h.id === 'manejo_conflictos' ? 100 : valor])),
})

test('Costa consolida las ocho frecuencias originales con los umbrales cualitativos vigentes', () => {
  const resultado = resultadoComportamientoTrimestral(habilidadesComportamiento,
    { 1: observacionesDe(400), 2: observacionesDe(300) }, 'alumno')
  assert.equal(resultado.resultado, 14)
  assert.equal(resultadoSocioemocional(resultado.resultado, true),
    'Se involucra y participa en iniciativas que favorecen la convivencia pacífica.')
  const segundaCaptura = observacionesDe(300)
  segundaCaptura.alumno.empatia = 200
  const actualizado = resultadoComportamientoTrimestral(habilidadesComportamiento,
    { 1: observacionesDe(400), 2: segundaCaptura }, 'alumno')
  assert.equal(actualizado.resultado, 13.5)
  assert.match(resultadoSocioemocional(actualizado.resultado, true), /^Demuestra habilidades/)
})

test('Costa conserva pendiente el cierre sin las cuatro observaciones de los dos parciales', () => {
  assert.equal(resultadoComportamientoTrimestral(habilidadesComportamiento, { 1: observacionesDe(400) }, 'alumno').resultado, null)
  const incompletas = observacionesDe(300)
  delete incompletas.alumno.empatia
  assert.equal(resultadoComportamientoTrimestral(habilidadesComportamiento,
    { 1: observacionesDe(400), 2: incompletas }, 'alumno').completo, false)
})
