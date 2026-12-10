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

## Bloque D · Operación sintética protegida

`PilotAuth` ofrece `localUnlockAvailability`, `requestLocalUnlock`, `localUnlockStatus` y `lockLocal`. La interfaz permite solicitar un permiso en línea y ensayar el diálogo del sistema. La salida de la prueba es un estado de interfaz. El servidor conserva la autoridad para emitir y renovar. El desbloqueo local no genera un nuevo permiso y el APK de autenticación sigue sin registrar `AttendanceLocal`. [Controles nativos y preparación para E](mobile-offline-security.md)

El APK autónomo, cuando se genera, usa el mismo coordinador y claves del motor Android bajo otro identificador. La actividad de diagnóstico trabaja con un contexto sintético fijo, carece de permiso de red y no incluye el gateway, Supabase ni SQLCipher. Prueba exclusivamente el método de autenticación local, sin afirmar que ejercita permiso firmado o acceso académico.

### Prueba física en el Galaxy S21 Ultra

Usa el artefacto `gestion-docente-m23-unlock-diagnostic-android-debug` de la ejecución enlazada en [Pruebas móviles](mobile-testing.md). Extrae e instala `unlock-diagnostic.apk` y abre **Diagnóstico de desbloqueo**.

1. Pulsa **Consultar método**. Anota si Android indica biometría fuerte, credencial segura o método no disponible.
2. Pulsa **Probar desbloqueo** y cancela el diálogo. Comprueba **Bloqueado** en **Consultar estado**.
3. Haz una prueba con un dedo que el teléfono no reconozca, o con una credencial incorrecta una sola vez si ese es el método seleccionado. Completa otra prueba con el método correcto en el diálogo del sistema. El resultado esperado es **Prueba criptográfica completada**.
4. Pulsa Inicio y vuelve a la app. Usa **Consultar estado** para confirmar que volvió a **Bloqueado**. Repite después de bloquear y desbloquear la pantalla.
5. Registra la versión de Android, el método mostrado y el resultado de cada paso. Las capturas pueden omitir cualquier pantalla donde se introduzca una credencial.

Esta variante funciona en modo avión y prueba una clave local propia, separada del piloto de autenticación. El APK de autenticación y permisos de CI sí depende de su gateway y firmante desechables.

## Bloque E · Uso del permiso para abrir SQLite

La variante de integración incorpora `PilotAuthorizedAttendance`. El puente revalida la firma del permiso sellado, la referencia monotónica, el dispositivo, el ámbito y el JTI antes de iniciar el desbloqueo. La llamada `open()` carece de parámetros de identidad. Puede responder `verificationRequired` al preparar un sobre nuevo. Una segunda llamada muestra el diálogo para descifrar el sobre y abrir SQLite. Solo una apertura aprobada devuelve el identificador de conexión.

El diálogo usa biometría fuerte o la credencial segura del dispositivo cuando está soportada criptográficamente. Cada generación conserva el método con el que se creó. Una clave perdida, un cambio no compatible o un dispositivo sin bloqueo seguro requieren una recuperación autorizada. La aprobación del desafío del Bloque D por sí sola nunca devuelve una conexión. [Almacenamiento local](mobile-local-storage.md) · [Pruebas](mobile-testing.md)

## Bloque F · Persistencia de la sesión remota

El APK de integración guarda un solo estado activo de sesión en el almacén nativo. Cifra el refresh token de Supabase junto con la identidad, la institución, el identificador de sesión comprobado y la fase de renovación. El access token solo vive en memoria nativa y caduca a partir del reloj monotónico del proceso. Al reabrir o reiniciar, la app recupera el refresh token e intenta el intercambio real con Auth. La identidad devuelta se vuelve a consultar bajo RLS y debe coincidir con la sesión guardada. El puente devuelve estados e identidad mínima.

La recuperación remota y el permiso local tienen ciclos de vida distintos. Ante una falta de red o una respuesta temporal del servidor, un permiso offline todavía válido conserva su plazo. Un reinicio exige volver a emitir ese permiso mediante los pasos completos del Bloque B. La recuperación remota por sí sola no emite un permiso, no reabre SQLite ni restituye un desbloqueo. Los 60 segundos del Bloque E se conservan. La revocación confirmada invalida el permiso y la conexión. Un cambio comprobado de asignaciones invalida el permiso anterior.

La app serializa las operaciones remotas entre instancias en un proceso. El cierre local incrementa una generación de solicitudes antes de esperar al servidor. Una respuesta tardía o una autenticación pendiente de una generación anterior no puede guardar tokens ni un permiso. Con conexión, la app solicita el cierre de esa sesión en Supabase. Cuando solo dispone del refresh token puede utilizar un intercambio limitado para obtener un access token con el único propósito de cerrarla. La respuesta indica por separado limpieza local, invalidación offline y cierre confirmado por el servidor. Como un JWT emitido puede conservar validez criptográfica hasta su expiración, la comprobación académica en línea conserva el control de sesión activa de PostgREST.

Supabase rota los refresh tokens y aplica detección de reutilización. Puede devolver el token activo cuando recibe su padre inmediato. El cliente conserva una sola oportunidad de recuperación después de un resultado ambiguo. El intento queda registrado antes de enviar la solicitud. Cuando se confirma que el token no llegó a Auth, se conserva el presupuesto de reintento. Si el servidor confirma la revocación o se agota la recuperación, se exige una nueva autenticación en línea. El piloto conserva la configuración de protección de Auth. [Sesiones de Supabase](https://supabase.com/docs/guides/auth/sessions) · [Cierre de sesión](https://supabase.com/docs/guides/auth/signout)

El flujo de F se probó sobre `84b65cb4760646e443c705c440d0c3ebd14f8473` con el Supabase desechable de CI. [Evidencia de rotación y recuperación](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613)

## Bloque H · Interfaz Android integrada

El formulario autentica mediante `PilotAuth` y limpia su campo de contraseña al enviar. La sesión recuperada se muestra como tal únicamente después de verificarla con el servidor. Una credencial incorrecta, una cuenta sin permisos y una sesión revocada tienen mensajes distintos. La indicación de conectividad del dispositivo va separada del estado devuelto por el servidor. Un gateway inaccesible puede coexistir con una red disponible.

La UI consulta un resumen nativo de vigencia, con un aviso al quedar una hora o menos. La consulta es de solo lectura. Para obtener o renovar la autorización se necesita una sesión verificada y la emisión en línea. Con el permiso vigente, **Desbloquear con Android** abre el diálogo para autorizar SQLite. Si la clave aún está preparándose, el dispositivo solicita una segunda confirmación. Cuando Android cancela o la clave requiere recuperación, se muestra el estado sin abrir la asistencia.

Después de abrir SQLite, la lista de sesiones y sus estudiantes sintéticos proviene del ámbito resuelto en Android. La interfaz lee una sesión y su borrador, permite registrar una marca y guarda las observaciones de forma local. Tras cerrar el proceso o bloquear la pantalla se pide otro desbloqueo. **Cambiar de cuenta** ejecuta el mismo cierre local que **Cerrar sesión** antes de admitir credenciales distintas. [Pruebas](mobile-testing.md#m23--bloque-h)

El recorrido integrado se verificó contra Supabase Auth desechable en `e0f76224d09cf8cc4d9b8a9c60e83cffa4305327`, incluyendo la recuperación de sesión y el cierre tras la revocación. [CI 48606403349](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349)
