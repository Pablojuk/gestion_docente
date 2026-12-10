import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readdirSync } from 'node:fs'
import { gradeCases, regular, specialCases } from './grade-cases.mjs'
import { sql } from './postgres.mjs'

test('DB-01 el historial aislado coincide exactamente con las migraciones versionadas', () => {
  const expected = readdirSync(new URL('../../supabase/migrations/', import.meta.url))
    .filter(name => /^\d+_.+\.sql$/.test(name)).map(name => name.split('_')[0]).sort()
  assert.deepEqual(sql('select version from supabase_migrations.schema_migrations order by version;').split('\n'), expected)
})

const inputs = [...gradeCases, ...specialCases].map(c => ({
  id: c.id, insumos: c.insumos ?? regular, notes: c.notes, improvements: c.improvements ?? {},
  weight: c.weight ?? null, project: c.project ?? null, subject: c.subject ?? null,
}))
const results = JSON.parse(sql(`
  select jsonb_object_agg(id, case when subject is null
    then private.nota_trimestral_para_cierre(insumos,notes,improvements,weight,project)
    else private.puntaje_certificado(subject,insumos,notes,improvements,weight,project) end)
  from jsonb_to_recordset($qa$${JSON.stringify(inputs)}$qa$) as x(
    id text, insumos jsonb, notes jsonb, improvements jsonb, weight smallint, project integer, subject text);
`))
for (const c of [...gradeCases, ...specialCases]) {
  test(c.id + ' PostgreSQL coincide con el resultado de referencia', () => assert.equal(results[c.id], c.expected))
}
