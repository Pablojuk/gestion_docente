# Autenticación móvil · M2.3 Android

## Bloque A · Sesión real en línea

El APK de depuración `ec.gestiondocente.piloto.auth` abre la pantalla de acceso solo cuando el puente nativo `PilotAuth` está registrado. React envía el correo y la contraseña al plugin. La contraseña pasa temporalmente por el formulario y el puente y el formulario la limpia al enviar. El cliente nativo recibe únicamente el token de acceso y la duración. Devuelve a React el estado y, tras validación, el docente, la institución y sus asignaciones. Los contratos TypeScript quedan libres de APIs de Android.

El gateway de prueba escucha exclusivamente en el loopback del runner. `adb reverse` lo conecta al loopback del APK de prueba. Supabase Auth local autentica el correo y la contraseña. El gateway consulta `auth/v1/user`, `roles_de_sesion`, la ficha activa, la institución y las asignaciones activas con el propio token del usuario. PostgREST aplica RLS. El piloto admite solo docentes sintéticos. La clave pública se usa en el runner. La clave de servicio vive allí durante la preparación de fixtures y solo sirve para crear usuarios sintéticos. La operación normal usa el rol del usuario. No se agregaron RPC ni migraciones.

El endpoint nativo es fijo, rechaza redirecciones y usa únicamente el puerto local del piloto. El HTTP de loopback pertenece al APK de depuración generado con `-PmobileAuthPilot=true`. El APK de M2.1 queda como variante de almacenamiento sintético. El APK de autenticación no registra su puente de almacenamiento y tiene un identificador distinto. La política `connect-src 'none'` de la WebView sigue vigente.

## Sesión y cambio de cuenta

El token de acceso se conserva en la memoria del componente nativo durante la actividad. La caducidad se comprueba con `elapsedRealtime` y la duración que entregó Supabase. Cada validación consulta Auth y `roles_de_sesion`. La pantalla retira la identidad al perder conexión o pasar a segundo plano, y vuelve a consultar al reanudar o reconectar. La revocación se detecta en la próxima consulta. El cierre descarta el token local y solicita el cierre de la sesión en el servidor. Si falla la red, la UI muestra que el cierre remoto quedó sin confirmar. El cambio de cuenta requiere primero cerrar la sesión anterior.

En este bloque, la sesión termina al cerrar el proceso o expirar el token. La respuesta al cliente nativo omite el refresh token. La persistencia cifrada de sesión y la rotación de tokens corresponden al Bloque F. El APK no emite una autorización offline ni habilita acceso al almacén por conocer la identidad remota. Véase el [modelo de seguridad offline](mobile-offline-security.md).

## Reproducibilidad y límites

En [GitHub Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698) el stack local desechable usa la versión de Supabase CLI ya probada y una copia temporal de las migraciones. Genera contraseñas aleatorias por ejecución, entrega el fixture al paquete de instrumentación en su directorio privado y lo retira al leerlo. Al cerrar el trabajo se elimina el stack. El [APK verificado](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698/artifacts/16357799147) proviene del commit `b985be3` y solo sirve para el ensayo junto a ese gateway y cuentas efímeras. Un proceso local que controle el puerto de loopback puede suplantar el gateway de prueba. Por eso se reserva para el runner y credenciales efímeras. Antes de cualquier uso fuera del runner se requiere una arquitectura de servidor con TLS, configuración explícita de entorno, revisión de los permisos y una autorización separada.

El [registro de pruebas](mobile-testing.md) identifica la revisión probada y distingue verificación local, CI y teléfono físico. Referencia para el ciclo remoto de tokens. [Sesiones de Supabase](https://supabase.com/docs/guides/auth/sessions)
