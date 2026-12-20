# Portal OAuth Docente en Cloudflare Workers Free (`workers.dev`)

Adaptación de [server.mjs](server.mjs) al modelo **Fetch API** de Cloudflare Workers Free sin contratar servicios de pago, preservando los recursos originales (`consent.html`, `consent.js`, `consent.css`, `escudo_ueeh.png`), la lógica OAuth 2.1 + PKCE S256 y todas las protecciones de seguridad.

## Archivos
- `portal-core.mjs`: lógica HTTP/Fetch API portable (funciona en Cloudflare Workers y Node.js 22+).
- `worker.mjs`: punto de entrada para Cloudflare Workers (importa directamente los recursos originales).
- `wrangler.jsonc`: configuración para Cloudflare Workers Free (`workers_dev: true`, `observability.enabled: false`, sin secretos ni `service_role`).
- `worker.test.mjs`: pruebas automatizadas de seguridad y flujo OAuth/CSRF/rate-limit.

## Interacción con `Site URL` de la web (sin modificarla)
Supabase Auth construye `Location: <Site URL><Authorization Path>?authorization_id=...` al responder `GET /auth/v1/oauth/authorize`. Este Worker realiza esa llamada server-side con `redirect: 'manual'`, extrae **únicamente** `authorization_id` y redirige al navegador a `/consent` dentro de su propio origen `https://<worker>.<subdominio>.workers.dev`.

Por lo tanto, **`Site URL` (`https://pablojuk.github.io/gestion_docente/`) y la plataforma web no necesitan modificarse**.

## Variables requeridas (nunca incluir `service_role` ni `sb_secret_`)
- `GD_AUTH_PUBLIC_ORIGIN`: origen HTTPS exacto del Worker (ej. `https://gd-android-auth-portal.<subdominio>.workers.dev`, sin `/` final).
- `GD_SUPABASE_URL`: `https://pvfmyvymhwrwaqtzmmho.supabase.co` (o la URL del proyecto aislado en pruebas).
- `GD_SUPABASE_PUBLIC_KEY`: clave publicable `sb_publishable_...` (o `ANON_KEY` en laboratorio local).
- `GD_ANDROID_CLIENT_ID`: UUID del cliente OAuth público aprobado.
- `GD_ANDROID_REDIRECT_URI`: `ec.edu.ueeh.gestiondocente://auth/callback` (institucional) o `ec.edu.ueeh.gestiondocente.pruebas://auth/callback` (pruebas).

## Pruebas locales (Node.js 22+)
```sh
node --test worker.test.mjs
```

## Despliegue (solo cuando se autorice)
```sh
npx wrangler login
npx wrangler secret put GD_SUPABASE_PUBLIC_KEY
npx wrangler deploy --var GD_AUTH_PUBLIC_ORIGIN:https://<worker>.<subdominio>.workers.dev \
  --var GD_SUPABASE_URL:https://<proyecto>.supabase.co \
  --var GD_ANDROID_CLIENT_ID:<uuid>
```
