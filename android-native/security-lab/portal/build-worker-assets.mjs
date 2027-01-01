import { readFile, writeFile } from 'node:fs/promises'

// Genera módulos de activos para el bundle de Cloudflare Workers sin duplicar los originales en Git.
const [html, script, css, crest] = await Promise.all([
  readFile(new URL('./consent.html', import.meta.url), 'utf8'),
  readFile(new URL('./consent.js', import.meta.url), 'utf8'),
  readFile(new URL('./consent.css', import.meta.url), 'utf8'),
  readFile(new URL('../../app/src/main/res/drawable-nodpi/escudo_ueeh.png', import.meta.url)),
])

const out = `// Archivo generado automáticamente por build-worker-assets.mjs (no editar ni commitear).
export const html = ${JSON.stringify(html)}
export const script = ${JSON.stringify(script)}
export const css = ${JSON.stringify(css)}
export const crestBase64 = ${JSON.stringify(crest.toString('base64'))}
`
await writeFile(new URL('./worker-assets.generated.mjs', import.meta.url), out, 'utf8')
