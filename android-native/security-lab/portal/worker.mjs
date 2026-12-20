import { html, script, css, crestBase64 } from './worker-assets.generated.mjs'
import { createPortalHandler } from './portal-core.mjs'

function decodeBase64(b64) {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

const handleRequest = createPortalHandler({
  html,
  script,
  css,
  crest: decodeBase64(crestBase64),
})

export default {
  async fetch(request, env) {
    return handleRequest(request, env)
  },
}
