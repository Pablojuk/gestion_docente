import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true }, appType: 'custom' })
after(() => server.close())
const { bloquesJornada, cambioCantidadPeriodos, planDelDia } = await server.ssrLoadModule('/src/features/horario/jornadas.ts')
const { distribuirIntervalos, mesDesplazado } = await server.ssrLoadModule('/src/features/horario/presentacion.ts')
const pausa = { despues: 4, minutos: 30, tipo: 'recreo', nombre: '' }
const plan = { inicio: 420, cantidad: 7, minutos: 45, duraciones: {}, pausas: [pausa] }

test('jornadas de 45, 40 y 50 minutos mantienen el recreo y calculan la salida', () => {
  for (const [minutos, fin] of [[45, 765], [40, 730], [50, 800]]) {
    const result = bloquesJornada({ ...plan, minutos })
    assert.equal(result.at(-1).fin, fin)
    assert.equal(result[4].ordinal, null)
    assert.equal(result[4].fin - result[4].inicio, 30)
  }
})

test('múltiples pausas, duración por período y día especial conservan el plan habitual', () => {
  const especial = { ...plan, duraciones: { 2: 50 }, pausas: [pausa, { ...pausa, despues: 2, minutos: 20 }] }
  const config = { base: plan, dias: [1, 2], especiales: { 2: especial } }
  assert.equal(bloquesJornada(planDelDia(config, 1)).at(-1).fin, 765)
  assert.equal(bloquesJornada(planDelDia(config, 2)).at(-1).fin, 790)
  assert.equal(planDelDia(config, 3), null)
  assert.throws(() => bloquesJornada({ ...plan, minutos: 0 }))
  assert.throws(() => bloquesJornada({ ...plan, inicio: 1435 }))
  assert.throws(() => bloquesJornada({ ...plan, pausas: [{ ...pausa, despues: 8 }] }))
})


test('preparar la reducción identifica ajustes afectados y deja intacto el plan al cancelar', () => {
  const original = { ...plan, duraciones: { 2: 40, 7: 50 }, pausas: [pausa, { ...pausa, despues: 7 }] }
  const cambio = cambioCantidadPeriodos(original, 4)
  assert.deepEqual(cambio.duracionesQuitadas, [7])
  assert.deepEqual(cambio.pausasQuitadas, [original.pausas[1]])
  assert.deepEqual(cambio.plan.duraciones, { 2: 40 })
  assert.deepEqual(cambio.plan.pausas, [pausa])
  assert.equal(bloquesJornada(cambio.plan).length, 5)
  assert.equal(original.cantidad, 7)
  assert.deepEqual(original.duraciones, { 2: 40, 7: 50 })
  assert.equal(original.pausas.length, 2)
})

test('reducir un día especial conserva sus pausas válidas y deja intacta la jornada base', () => {
  const alIngreso = { ...pausa, despues: 0 }
  const especial = { ...plan, duraciones: { 6: 40 }, pausas: [alIngreso] }
  const config = { base: plan, dias: [1, 2], especiales: { 2: especial } }
  const cambio = cambioCantidadPeriodos(planDelDia(config, 2), 4)
  assert.deepEqual(cambio.duracionesQuitadas, [6])
  assert.deepEqual(cambio.plan.pausas, [alIngreso])
  assert.equal(planDelDia(config, 1), plan)
  assert.equal(planDelDia(config, 2), especial)
  const ampliacion = cambioCantidadPeriodos(especial, 10)
  assert.deepEqual(ampliacion.duracionesQuitadas, [])
  assert.deepEqual(ampliacion.pausasQuitadas, [])
  assert.deepEqual(ampliacion.plan.duraciones, especial.duraciones)
  for (const valor of [0, NaN, 25, 2.5]) assert.equal(cambioCantidadPeriodos(especial, valor), null)
})

test('la cuadrícula conserva los intervalos y separa clases superpuestas y pausas', () => {
  const a = { inicio: 420, fin: 465 }
  const b = { inicio: 430, fin: 480 }
  const c = { inicio: 465, fin: 505 }
  const recreo = { inicio: 505, fin: 525 }
  const posiciones = distribuirIntervalos([recreo, b, c, a])
  assert.deepEqual(posiciones, [
    { evento: a, carril: 0, total: 2 },
    { evento: b, carril: 1, total: 2 },
    { evento: c, carril: 0, total: 2 },
    { evento: recreo, carril: 0, total: 1 },
  ])
  assert.equal(mesDesplazado('2028-01-31', 1), '2028-02-29')
  assert.equal(mesDesplazado('2026-12-31', 1), '2027-01-31')
})
