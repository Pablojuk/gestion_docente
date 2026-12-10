# Seguridad offline · M2.3 Android

## Estado

El Bloque B añade la emisión de un permiso firmado y su verificación al recibirlo. El APK de autenticación mantiene cerrado el acceso al almacén académico. Esta etapa comprueba el intercambio y la integridad del permiso. El uso durante una sesión offline y el desbloqueo siguen como etapas separadas.

| Amenaza o condición | Control propuesto | Evidencia necesaria |
|---|---|---|
| Manipulación de JavaScript o preferencias | El nativo verifica permiso y desbloqueo en cada operación. El ámbito se deduce del permiso verificado y la conexión, sin aceptar un usuario o institución seleccionados por la WebView. | Pruebas directas del puente, degradación y conexiones obsoletas. |
| Permiso alterado, reutilizado por otra cuenta o copiado a otro dispositivo | Emitir una autorización local asimétrica tras verificar la sesión y el alcance en el servidor. Incluir versión, identificador, usuario, institución, dispositivo, alcance, instante de emisión y vencimiento. Atar la emisión a prueba de posesión de una clave nativa del dispositivo y verificar con claves públicas aprobadas, rotables y asociadas al entorno. | Rechazo de firmas inválidas, algoritmo desconocido, identidad, institución, ámbito o dispositivo ajenos, y replay. |
| Ampliación indebida por un cambio de fecha | Anclar el permiso a la hora autorizada por el servidor, a un reloj monotónico y a una referencia verificable del arranque. Aceptar hasta 72 horas. Requerir validación en línea ante reinicio, pérdida de referencia o inconsistencia. La hora de pared queda reservada para visualización. | Expiración al límite, adelanto y atraso de fecha, pausa, cierre, reinicio y ausencia del indicador de arranque. |
| Desbloqueo simulado o dispositivo sin protección | Evaluar AndroidX Biometric y la credencial segura del sistema con claves de Android Keystore que requieran autenticación. En cada versión admitida, bloquear el acceso si el desbloqueo no puede proteger criptográficamente la apertura. | Emulador y teléfono configurado con credencial, biometría compatible, cancelación, bloqueo y falta de bloqueo seguro. |
| Acceso cruzado, cierre de sesión o pérdida del permiso | Inutilizar la conexión nativa y liberar la clave activa. Conservar los borradores cifrados por usuario e institución. Probar cualquier transición de envolturas SQLCipher con bases existentes y sin reemplazo destructivo. | Persistencia tras cierre, cambio de usuario, pérdida de permisos, rechazo de conexión anterior y recuperación ante transición interrumpida. |
| Robo de token o exposición de datos | Mantener las sesiones y las claves en componentes nativos. Evaluar cifrado para la sesión persistente, no inclusión en respaldo y ausencia de credenciales en URLs, logs y paquetes. | Pruebas de rotación, revocación, errores y observación de logs y empaquetado. |

## Contrato firmado y confianza

El formato es JWS compacto con tipo `gd-offline+jwt` y algoritmo fijo RS256 (RSA de 2048 bits y SHA-256). Android verifica mediante JCA `SHA256withRSA`. El gateway de prueba usa `cryptography` 50.0.2 en un entorno virtual del runner para firmar y validar la prueba ECDSA P-256 con SHA-256 del dispositivo. El formato RS256 usa directamente el resultado de firma de Java y evita conversiones de representación para el JWS. El desafío se firma con un prefijo de dominio fijo y no se utiliza para otras operaciones. [RFC 7518](https://www.rfc-editor.org/rfc/rfc7518.html) · [Android Keystore](https://developer.android.com/reference/android/security/keystore/KeyGenParameterSpec)

| Campo | Contenido |
|---|---|
| `v`, `jti` | Versión 1 del contrato e identificador UUID único. |
| `iss`, `aud`, `env` | Emisor `gd-mobile-pilot-issuer`, audiencia `gd-android-offline` y entorno `gd-isolated-ci`. La firma es independiente de la de Supabase. |
| `sub`, `institution`, `role`, `scope` | Docente e institución verificados y lista de identificadores de asignaciones activas. El gateway obtiene los datos con el token del docente. El APK compara el conjunto exacto contra su propia consulta de sesión. Si el alcance cambia entre las consultas, la solicitud se rechaza. |
| `session`, `device`, `nonce` | Huella SHA-256 del token validado, huella del SPKI de la clave del dispositivo y desafío de la solicitud en curso. La huella no transporta el token. |
| `iat`, `exp` | Instantes Unix en segundos, fijados por el emisor. El validador rechaza duraciones superiores a 72 horas. |
| `kid` | Huella SHA-256 de la clave pública del emisor. El validador exige que corresponda a la clave DER empaquetada. |

La prueba de posesión registra desafíos efímeros en memoria. Su consumo es atómico dentro del gateway y el mismo desafío no puede emitir un segundo permiso. En producción harían falta un emisor detrás de TLS, almacenamiento de desafíos con consumo atómico entre instancias, límites por cuenta y una revisión de autorización transaccional. Esta prueba acredita posesión de la clave presentada. No acredita por sí sola hardware seguro o integridad remota del dispositivo. El APK Android genera su clave dentro de Keystore y el ensayo instrumental verifica ese recorrido en el emulador.

### Rotación y control temporal pendiente

Para este piloto se crea una clave nueva por ejecución. Solo su APK de prueba confía en ella. La clave privada nunca se incorpora al proyecto ni a los artefactos. Para una futura rotación con clientes instalados, distribuir primero un conjunto de claves confiables por entorno, seleccionar estrictamente por `kid`, firmar con la clave nueva cuando los clientes la reconozcan y retirar la anterior tras el vencimiento máximo de los permisos, salvo revocación anticipada por incidente. El APK nunca debe aceptar una clave de verificación descargada del mismo mensaje que debe verificar.

La verificación inicial aplica `iat` y `exp` con la fecha de pared al recibir el permiso. El APK no inicia una autorización reutilizable. El Bloque C debe establecer el anclaje monotónico, la referencia de arranque, la protección contra rollback, la sustitución de permisos y el comportamiento ante cierre del proceso o pérdida de continuidad. Ante referencias inciertas, deberá exigir validación en línea. Cambiar la fecha del teléfono no debe renovar ni prolongar un permiso cuando ese bloque se implemente.

## Alcance de la garantía

El desbloqueo autoriza el uso temporal de material local previamente autorizado. La renovación exige validación en línea. Las escrituras futuras de sincronización requerirán autorización independiente del servidor y revisión del alcance vigente. Una revocación remota durante un período sin red solo se conoce al reconectar. Un sistema operativo comprometido, código nativo manipulado o un atacante con acceso privilegiado al proceso quedan fuera de la garantía de un piloto Android.

Antes de incorporar datos reales deben aprobarse la autoridad emisora y su gestión de claves, los contratos de revisión de permisos, los límites de operación offline y la política de recuperación autorizada. También deben pasar las pruebas instrumentales y físicas sobre el ciclo de vida, el reloj, Keystore, la migración y el aislamiento. Se requiere autorización específica para acceder a servicios o datos institucionales.

## Aislamiento de puente verificado

El Bloque B queda verificado en [Android 36 a 16 KiB](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075). Se mantienen el enlace del permiso al dispositivo y al desafío y el rechazo del puente de almacenamiento en el APK de autenticación. El control de vigencia tras reanudar o reiniciar corresponde al Bloque C.
