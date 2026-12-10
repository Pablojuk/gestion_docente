import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, server: { middlewareMode: true }, optimizeDeps: { noDiscovery: true }, appType: 'custom' })
after(() => server.close())
const { bloquesJornada, planDelDia } = await server.ssrLoadModule('/src/features/horario/jornadas.ts')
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
