# Autenticación de Gestión Docente

## Flujo de acceso

- Inicio de sesión con correo y contraseña mediante Supabase Auth.
- Recuperación de contraseña con enlace de un solo uso.
- La pantalla de recuperación solo permite cambiar la contraseña cuando Supabase emite el evento `PASSWORD_RECOVERY` y existe una sesión válida.
- La contraseña se actualiza con `supabase.auth.updateUser({ password })`; no se escribe en tablas académicas ni en el repositorio.
- Después de actualizarla, se cierra la sesión local para exigir un nuevo inicio de sesión.

## Autorización por roles

La aplicación consulta los roles del usuario autenticado mediante la vista `public.my_roles`. Esta vista debe conservar `security_invoker = true` y las políticas RLS de `private.user_roles`.

- `admin_general` y `admin_institucional`: acceso a configuración institucional.
- `docente`: acceso al espacio docente.
- Una cuenta sin roles activos no entra al panel.

La interfaz orienta la navegación. Las políticas RLS de PostgreSQL son la autoridad final para autorizar lecturas y escrituras.

## GitHub Pages

El sitio se publica bajo la ruta `/gestion_docente/`. Vite usa esa ruta como `base` y los recursos estáticos se construyen con `import.meta.env.BASE_URL`.

Para habilitar el despliegue:

1. En GitHub, abre Settings > Pages y selecciona GitHub Actions como fuente.
2. En Settings > Secrets and variables > Actions > Variables, crea:
   - `VITE_SUPABASE_URL`: URL del proyecto Supabase.
   - `VITE_SUPABASE_PUBLISHABLE_KEY`: clave publicable `sb_publishable_...` (nunca usar una clave secreta o `service_role`).
   - `ENABLE_PAGES_DEPLOY`: valor `true`.
3. Ejecuta el workflow `Deploy Gestión Docente to GitHub Pages`.

## URL Configuration de Supabase

Cuando GitHub Pages esté publicado, configura:

- Site URL: `https://pablojuk.github.io/gestion_docente/`
- Redirect URL permitida: `https://pablojuk.github.io/gestion_docente/**`
- Para desarrollo local: `http://localhost:5173/gestion_docente/**`

La aplicación envía los enlaces de recuperación a `?auth=reset-password` dentro de la ruta publicada.

## Datos personales

Los datos personales, cuentas, credenciales, roles, calificaciones y asistencias permanecen en Supabase. GitHub contiene código, recursos gráficos institucionales y documentación técnica sin datos personales.
