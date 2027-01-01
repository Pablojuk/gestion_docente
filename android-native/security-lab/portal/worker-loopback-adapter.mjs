import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { createPortalHandler } from './portal-core.mjs'

// Adaptador HTTP loopback exclusivamente para pruebas de integración locales / CI
// contra un Supabase desechable (ejecuta exactamente portal-core.mjs).
const [html, script, css, crest] = await Promise.all([
  readFile(new URL('./consent.html', import.meta.url), 'utf8'),
  readFile(new URL('./consent.js', import.meta.url), 'utf8'),
  readFile(new URL('./consent.css', import.meta.url), 'utf8'),
  readFile(new URL('../../app/src/main/res/drawable-nodpi/escudo_ueeh.png', import.meta.url)),
])

const env = { ...process.env }
const port = Number(env.GD_AUTH_PORT || '4191')
const handler = createPortalHandler({ html, script, css, crest })

createServer(async (req, res) => {
  try {
    const origin = env.GD_AUTH_PUBLIC_ORIGIN || `http://127.0.0.1:${port}`
    const url = new URL(req.url || '/', origin)
    const headers = new Headers()
    for (const [k, v] of Object.entries(req.headers)) {
      if (Array.isArray(v)) {
        for (const item of v) headers.append(k, item)
      } else if (v !== undefined) {
        headers.set(k, v)
      }
    }
    const hasBody = !['GET', 'HEAD'].includes(req.method || 'GET')
    const chunks = []
    if (hasBody) {
      let total = 0
      for await (const chunk of req) {
        total += chunk.length
        chunks.push(chunk)
        if (total > 8192) break
      }
    }
    const request = new Request(url, {
      method: req.method,
      headers,
      body: hasBody ? Buffer.concat(chunks) : undefined,
    })
    const response = await handler(request, env)
    const outHeaders = {}
    response.headers.forEach((value, key) => {
      outHeaders[key] = value
    })
    res.writeHead(response.status, outHeaders)
    const body = new Uint8Array(await response.arrayBuffer())
    res.end(body)
  } catch {
    if (!res.headersSent) {
      res.writeHead(502, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify({ message: 'No se pudo autorizar el acceso.' }))
    }
  }
}).listen(port, '127.0.0.1')
