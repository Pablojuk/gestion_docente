import { createPortalHandler } from './portal-core.mjs'
import { html, script, css, crestBase64 } from './worker-assets.generated.mjs'

const origin = 'https://gestion-docente-qa.pinkredwood32.chatgpt.site'
const supabase = 'https://fkogpzvwmvgaidgbwgwq.supabase.co'
const redirect = 'ec.edu.ueeh.gestiondocente.pruebas://auth/callback'
const paths = new Set(['/start', '/consent', '/consent.js', '/consent.css', '/escudo.png'])
const qaHtml = html.replace('</h1>', ' · QA</h1>')
const handler = createPortalHandler({ html: qaHtml, script, css, requireTeacherProfile: true,
  crest: Uint8Array.from(atob(crestBase64), character => character.charCodeAt(0)) })

export function rateLimiter(db, max, clock = Date.now) {
  return {
    async limit({ key }) {
      const minute = Math.floor(clock() / 60_000)
      const [update] = await db.batch([
        db.prepare(`INSERT INTO android_qa_limits (minute, token, attempts) VALUES (?, ?, 1)
          ON CONFLICT (minute, token) DO UPDATE SET attempts = min(attempts + 1, ?)
          RETURNING attempts`).bind(minute, key, max + 1),
        db.prepare(`DELETE FROM android_qa_limits WHERE rowid IN
          (SELECT rowid FROM android_qa_limits WHERE minute < ? ORDER BY minute LIMIT 128)`).bind(minute),
      ])
      const count = update.results[0]?.attempts
      return { success: Number.isInteger(count) && count <= max }
    },
  }
}

// Invocar solo para las rutas del portal. Las demás rutas las sirve la web aprobada.
export function serveAndroidQa(request, env) {
  const url = new URL(request.url)
  if (url.origin !== origin || !paths.has(url.pathname)) return null
  if (!env.ANDROID_QA_DB) return new Response('Portal de QA no disponible.', {
    status: 503, headers: { 'Cache-Control': 'no-store', 'Content-Type': 'text/plain; charset=utf-8' },
  })
  return handler(request, {
    GD_AUTH_PUBLIC_ORIGIN: origin, GD_SUPABASE_URL: supabase,
    GD_SUPABASE_PUBLIC_KEY: env.GD_SUPABASE_PUBLIC_KEY,
    GD_ANDROID_CLIENT_ID: env.GD_ANDROID_CLIENT_ID,
    GD_ANDROID_REDIRECT_URI: redirect,
    RATE_LIMITER: rateLimiter(env.ANDROID_QA_DB, 15), START_RATE_LIMITER: rateLimiter(env.ANDROID_QA_DB, 30),
  })
}
