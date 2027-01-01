import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { gzipSync } from 'node:zlib'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

const approved = '5257e224ceb328f0c87b0c3910383986bbcefb5b'
const web = resolve(process.argv[2])
const output = resolve(process.argv[3] ?? fileURLToPath(new URL('../../app/src/main/assets/documentos', import.meta.url)))
const commit = execFileSync('git', ['-C', web, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
if (commit !== approved) throw new Error('Usa la revisión web aprobada de A6.')
execFileSync('git', ['-C', web, 'diff', '--quiet', 'HEAD', '--', 'src', 'public/assets'])

const require = createRequire(resolve(web, 'package.json'))
const { build } = await import(require.resolve('vite'))
const entry = fileURLToPath(new URL('./renderer.ts', import.meta.url))
const supabase = resolve(web, 'src/lib/supabase')
await build({
  root: web,
  configFile: false,
  publicDir: false,
  envFile: false,
  resolve: { alias: { '@web': resolve(web, 'src') } },
  plugins: [{
    name: 'solo-render-local',
    enforce: 'pre',
    resolveId(source, importer) {
      if (importer && source.startsWith('.') && resolve(dirname(importer), source).replace(/\.ts$/, '') === supabase)
        return '\0a6-no-transport'
    },
    load(id) { if (id === '\0a6-no-transport') return 'export const supabase = null' },
  }],
  build: {
    lib: { entry, name: 'GestionDocumentos', formats: ['iife'], fileName: () => 'renderer.js' },
    target: 'es2022',
    minify: true,
    write: false,
  },
}).then(result => {
  mkdirSync(output, { recursive: true })
  for (const { output: assets } of Array.isArray(result) ? result : [result]) {
    for (const asset of assets) {
      if (asset.type !== 'chunk' || asset.fileName !== 'renderer.js') throw new Error('Salida documental inesperada')
      writeFileSync(resolve(output, asset.fileName + '.gz'), gzipSync(asset.code, { level: 9 }))
    }
  }
})
for (const file of ['ueeh-logo.webp', 'ministerio-logo.png']) {
  copyFileSync(resolve(web, 'public/assets', file), resolve(output, file))
}
const engine = readFileSync(fileURLToPath(new URL('./engine.html', import.meta.url)))
writeFileSync(resolve(output, 'engine.html'), engine)
