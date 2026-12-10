# Autenticación móvil · M2.3 Android

## Bloque A · Sesión real en línea

El APK de depuración `ec.gestiondocente.piloto.auth` abre la pantalla de acceso solo cuando el puente nativo `PilotAuth` está registrado. React envía el correo y la contraseña al plugin. La contraseña pasa temporalmente por el formulario y el puente y el formulario la limpia al enviar. El cliente nativo recibe únicamente el token de acceso y la duración. Devuelve a React el estado y, tras validación, el docente, la institución y sus asignaciones. Los contratos TypeScript quedan libres de APIs de Android.

El gateway de prueba escucha exclusivamente en el loopback del runner. `adb reverse` lo conecta al loopback del APK de prueba. Supabase Auth local autentica el correo y la contraseña. El gateway consulta `auth/v1/user`, `roles_de_sesion`, la ficha activa, la institución y las asignaciones activas con el propio token del usuario. PostgREST aplica RLS. El piloto admite solo docentes sintéticos. La clave pública se usa en el runner. La clave de servicio vive allí durante la preparación de fixtures y solo sirve para crear usuarios sintéticos. La operación normal usa el rol del usuario. No se agregaron RPC ni migraciones.

El endpoint nativo es fijo, rechaza redirecciones y usa únicamente el puerto local del piloto. El HTTP de loopback pertenece al APK de depuración generado con `-PmobileAuthPilot=true`. El APK de M2.1 queda como variante de almacenamiento sintético. El APK de autenticación no registra su puente de almacenamiento y tiene un identificador distinto. La política `connect-src 'none'` de la WebView sigue vigente.

## Sesión y cambio de cuenta

El token de acceso se conserva en la memoria del componente nativo durante la actividad. La caducidad se comprueba con `elapsedRealtime` y la duración que entregó Supabase. Cada validación consulta Auth y `roles_de_sesion`. La pantalla retira la identidad al perder conexión o pasar a segundo plano, y vuelve a consultar al reanudar o reconectar. La revocación se detecta en la próxima consulta. El cierre descarta el token local y solicita el cierre de la sesión en el servidor. Si falla la red, la UI muestra que el cierre remoto quedó sin confirmar. El cambio de cuenta requiere primero cerrar la sesión anterior.

En este bloque, la sesión termina al cerrar el proceso o expirar el token. La respuesta al cliente nativo omite el refresh token. La persistencia cifrada de sesión y la rotación de tokens corresponden al Bloque F. El Bloque A se limita a la sesión remota. El Bloque B añade el ensayo independiente descrito a continuación. Véase el [modelo de seguridad offline](mobile-offline-security.md).

## Bloque B · Emisión y validación nativa de permisos

El método nativo `PilotAuth.requestOfflinePermit()` revalida la sesión y las asignaciones, obtiene un desafío aleatorio del gateway y lo firma con una clave P-256 de Android Keystore. La clave privada del dispositivo no sale de Keystore. El gateway vincula el desafío a la clave pública, al hash del token de acceso y a la identidad. Lo acepta una sola vez, durante un máximo de 60 segundos medidos con reloj monotónico en el servidor. En la emisión vuelve a consultar Auth, el rol, el estado institucional y las asignaciones activas bajo RLS. El cliente solo aporta clave pública, desafío y prueba. El servidor deriva los permisos y limita la vigencia a 72 horas.

El APK recibe y verifica el permiso exclusivamente en código nativo. La WebView recibe un acuse de verificación y un vencimiento en segundos Unix. El permiso completo y los tokens permanecen fuera de la respuesta del puente. El acuse se usa para el ensayo, sin ventana de acceso offline, persistencia del permiso ni registro del puente de SQLite. Se mantiene `connect-src 'none'`. El control temporal que permita reutilizar un permiso durante el uso offline corresponde al Bloque C.

## Reproducibilidad y límites

En [GitHub Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698) el stack local desechable usa la versión de Supabase CLI ya probada y una copia temporal de las migraciones. Genera contraseñas aleatorias por ejecución, entrega el fixture al paquete de instrumentación en su directorio privado y lo retira al leerlo. Al cerrar el trabajo se elimina el stack. El [APK verificado](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698/artifacts/16357799147) proviene del commit `b985be3` y solo sirve para el ensayo junto a ese gateway y cuentas efímeras. Un proceso local que controle el puerto de loopback puede suplantar el gateway de prueba. Por eso se reserva para el runner y credenciales efímeras. Antes de cualquier uso fuera del runner se requiere una arquitectura de servidor con TLS, configuración explícita de entorno, revisión de los permisos y una autorización separada.

El [registro de pruebas](mobile-testing.md) identifica la revisión probada y distingue verificación local, CI y teléfono físico. Referencia para el ciclo remoto de tokens. [Sesiones de Supabase](https://supabase.com/docs/guides/auth/sessions)

El flujo de B reutiliza el job Android y el Supabase local desechable del Bloque A. Cada ejecución genera un firmante RSA en el directorio temporal del runner y empaqueta en el APK de autenticación solo su clave pública DER. El APK resultante corresponde al firmante de esa ejecución. Una nueva ejecución con otra clave requiere su APK correspondiente. El gateway sigue siendo HTTP de loopback para ensayos exclusivamente sintéticos. La emisión y la verificación con Keystore aprobaron en CI. La suite global se detuvo durante el arranque de la WebView y no archivó el APK de autenticación de B. [Pruebas móviles](mobile-testing.md)

### Validación del aislamiento de WebView

La ejecución [48468805075](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075) aprobó el Bloque B. La prueba independiente comprueba el registro nativo de `PilotAuth`, la ausencia de `AttendanceLocal` y el rechazo de una invocación JavaScript directa a ese puente. El APK de ensayo usa el firmante efímero de esa ejecución y el gateway local sintético. [APK](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075/artifacts/16365152274).

## Bloque C · Consulta temporal independiente

La sesión remota y el anclaje de vigencia conservan ciclos de vida independientes. El proceso nuevo sigue sin token de Supabase. Puede consultar si un permiso previamente emitido conserva vigencia temporal en el mismo arranque. `PilotAuth.offlineStatus()` informa `valid`, `expired` o `blocked` y no acepta parámetros de tiempo o identidad. `signOut()` informa por separado la invalidación local y el resultado del cierre remoto. La renovación exige sesión en línea validada y un desafío del emisor. La UI y el acceso académico permanecen en sus flujos previos. [Modelo temporal](mobile-offline-security.md)
