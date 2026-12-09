import assert from 'node:assert/strict'
import { readdir, readFile, writeFile } from 'node:fs/promises'

const pgliteModule = process.argv[2]
if (!pgliteModule) throw new Error('Indica el módulo de PGlite instalado fuera del proyecto.')
const { PGlite } = await import(pgliteModule)
const migrations = new URL('../supabase/migrations/', import.meta.url)
const catalog = await readFile(new URL('./backend-catalog.sql', import.meta.url), 'utf8')
const files = (await readdir(migrations)).filter(name => /^\d{14}_.+\.sql$/.test(name)).sort()

// Emula únicamente los objetos gestionados que referencian las migraciones.
// No implementa los servicios Auth, Storage, PostgREST o Edge.
const platform = `
  create role anon;
  create role authenticated;
  create role service_role bypassrls;
  create schema auth;
  create schema storage;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb, raw_app_meta_data jsonb,
    email text, encrypted_password text, last_sign_in_at timestamptz, email_confirmed_at timestamptz, banned_until timestamptz);
  create table auth.sessions (id uuid primary key, user_id uuid references auth.users, not_after timestamptz);
  create function auth.uid() returns uuid language sql stable as
    'select nullif(current_setting(''request.jwt.claim.sub'',true),'''')::uuid';
  create function auth.jwt() returns jsonb language sql stable as
    'select nullif(current_setting(''request.jwt.claims'',true),'''')::jsonb';
  grant usage on schema auth to anon, authenticated, service_role;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint,
    allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text);
  alter table storage.objects enable row level security;
`

const db = await PGlite.create()
let backup
let expected
try {
  await db.exec(platform)
  for (const file of files) {
    try {
      await db.exec(await readFile(new URL(file, migrations), 'utf8'))
    } catch (error) {
      throw new Error(`Falló la migración ${file}: ${error.message}`, { cause: error })
    }
  }
  expected = (await db.query(catalog)).rows
  assert.ok(expected.length > 0)
  for (const table of ['auth.users', 'public.estudiantes', 'public.matriculas', 'public.cuadernos_por_insumos']) {
    const { rows } = await db.query(`select count(*)::int as cantidad from ${table}`)
    assert.equal(rows[0].cantidad, 0)
  }
  await db.exec(`
    insert into auth.users(id, raw_user_meta_data)
    values ('00000000-0000-4000-8000-000000000001', '{"full_name":"Usuario sintético de respaldo"}');
    insert into storage.objects(bucket_id,name)
    values ('identidad-grafica','institucional/00000000-0000-4000-8000-000000000001.png');
  `)
  await db.exec(`
    update auth.users set email_confirmed_at=now();
    begin;
    savepoint no_admin;
  `)
  const hardening = files.find(file => file.endsWith('_evitar_roles_automaticos_en_alta.sql'))
  const hardeningSql = await readFile(new URL(hardening, migrations), 'utf8')
  await assert.rejects(db.exec(hardeningSql), /administ[r]ador general/)
  await db.exec(`
    rollback to savepoint no_admin;
    insert into private.user_roles (user_id,role)
      values ('00000000-0000-4000-8000-000000000001','admin_general');
  `)
  await db.exec(hardeningSql)
  await db.exec(`
    insert into auth.users(id,raw_user_meta_data,email_confirmed_at)
      values ('00000000-0000-4000-8000-000000000002','{"full_name":"Segundo usuario de prueba","role":"admin_general"}',now());
    set local role authenticated;
    set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000001';
  `)
  assert.deepEqual((await db.query('select role from public.my_roles')).rows, [{ role: 'admin_general' }])
  await db.exec(`set local request.jwt.claim.sub = '00000000-0000-4000-8000-000000000002';`)
  assert.deepEqual((await db.query('select role from public.my_roles')).rows, [])
  await db.exec('rollback')
  await db.exec('begin')
  await db.exec(await readFile(new URL('./auth-fixture.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('./matriculas-fixture.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('./matriculas-verificar.sql', import.meta.url), 'utf8'))
  await db.exec('rollback')
  await db.exec('begin')
  await db.exec(await readFile(new URL('./auth-fixture.sql', import.meta.url), 'utf8'))
  await db.exec(await readFile(new URL('./certificados-verificar.sql', import.meta.url), 'utf8'))
  if (process.argv[3]) {
    const { rows } = await db.query(`select instantanea from private.certificados_compartidos
      where (matricula_id like 'mat-nivel-%' or instantanea#>>'{grupo,curso_id}' in ('CUR-000','CUR-00A','CUR-00B'))
      order by matricula_id,corte`)
    await writeFile(process.argv[3], JSON.stringify(rows.map(fila => fila.instantanea)))
  }
  await db.exec(await readFile(new URL('./enlaces-verificar.sql', import.meta.url), 'utf8'))
  await db.exec('rollback')
  backup = await db.dumpDataDir('gzip')
} finally {
  await db.close()
}

const recovered = await PGlite.create({ loadDataDir: backup })
try {
  const actual = (await recovered.query(catalog)).rows
  assert.deepEqual(actual, expected)
  for (const relation of ['auth.users', 'public.profiles', 'storage.objects']) {
    const { rows } = await recovered.query(`select count(*)::int as cantidad from ${relation}`)
    assert.equal(rows[0].cantidad, 1)
  }
  console.log(JSON.stringify({ server: (await recovered.query("show server_version")).rows[0].server_version, migrations: files.length, restored: true, roleContinuity: true, matriculasContextual: true, certificados: true, objects: actual }, null, 2))
} finally {
  await recovered.close()
}
