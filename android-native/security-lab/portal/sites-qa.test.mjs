import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { rateLimiter, serveAndroidQa } from './sites-qa.mjs'

const db = new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('./sites-qa-limits.sql', import.meta.url), 'utf8'))
const binding = {
  prepare(sql) { return { bind: (...params) => ({ statement: db.prepare(sql), params }) } },
  async batch(items) {
    db.exec('begin')
    try {
      const results = items.map(({ statement, params }, index) => index === 0
        ? { results: statement.all(...params) } : statement.run(...params))
      db.exec('commit')
      return results
    } catch (error) {
      db.exec('rollback')
      throw error
    }
  },
}
let now = 0
const consent = rateLimiter(binding, 15, () => now)
const starts = rateLimiter(binding, 30, () => now)
for (let attempt = 1; attempt <= 18; attempt += 1) {
  assert.equal((await consent.limit({key: 'consent:a'})).success, attempt <= 15)
  assert.equal((await starts.limit({key: 'start:a'})).success, true)
}
assert.equal((await consent.limit({key: 'consent:b'})).success, true)
now = 60_000
assert.equal((await consent.limit({key: 'consent:a'})).success, true)
assert.equal(db.prepare('select count(*) as count from android_qa_limits').get().count, 1)
const root = 'https://gestion-docente-qa.pinkredwood32.chatgpt.site'
assert.equal(serveAndroidQa(new Request(`${root}/start`), {}).status, 503)
assert.equal(serveAndroidQa(new Request(`${root}/costa-2027/`), {}), null)
assert.equal(serveAndroidQa(new Request('https://pablojuk.github.io/start'), {}), null)
console.log('OK límites de solicitudes en SQLite, aislamiento de rutas y fallo seguro sin base')
