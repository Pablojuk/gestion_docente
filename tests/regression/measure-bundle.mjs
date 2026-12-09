import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'

const dir = resolve(process.argv[2] ?? 'dist')
const manifest = JSON.parse(await readFile(resolve(dir, '.vite/manifest.json'), 'utf8'))
const entries = Object.keys(manifest).filter(key => manifest[key].isEntry)
const visited = new Set()
const initial = new Set()

function visit(key) {
  if (visited.has(key)) return
  visited.add(key)
  const entry = manifest[key]
  initial.add(entry.file)
  for (const css of entry.css ?? []) initial.add(css)
  for (const dependency of entry.imports ?? []) visit(dependency)
}

entries.forEach(visit)

async function totals(files) {
  const buffers = await Promise.all(files.map(file => readFile(resolve(dir, file))))
  return {
    archivos: files.length,
    bytes: buffers.reduce((sum, bytes) => sum + bytes.length, 0),
    bytesGzip: buffers.reduce((sum, bytes) => sum + gzipSync(bytes).length, 0),
  }
}

const scriptsAndCss = (await readdir(resolve(dir, 'assets')))
  .filter(name => /\.(?:js|css)$/.test(name)).map(name => 'assets/' + name)
console.log(JSON.stringify({ inicialJsCss: await totals([...initial]), totalJsCss: await totals(scriptsAndCss) }, null, 2))
