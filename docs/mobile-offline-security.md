# Seguridad offline · M2.3 Android

## Estado

El primer bloque añade autenticación en línea con un Supabase desechable. El APK de autenticación mantiene cerrado el acceso al almacén académico. Los controles siguientes constituyen el diseño de los bloques pendientes y deberán verificarse antes de habilitar acceso offline.

| Amenaza o condición | Control propuesto | Evidencia necesaria |
|---|---|---|
| Manipulación de JavaScript o preferencias | El nativo verifica permiso y desbloqueo en cada operación. El ámbito se deduce del permiso verificado y la conexión, sin aceptar un usuario o institución seleccionados por la WebView. | Pruebas directas del puente, degradación y conexiones obsoletas. |
| Permiso alterado, reutilizado por otra cuenta o copiado a otro dispositivo | Emitir una autorización local asimétrica tras verificar la sesión y el alcance en el servidor. Incluir versión, identificador, usuario, institución, dispositivo, alcance, instante de emisión y vencimiento. Atar la emisión a prueba de posesión de una clave nativa del dispositivo y verificar con claves públicas aprobadas, rotables y asociadas al entorno. | Rechazo de firmas inválidas, algoritmo desconocido, identidad, institución, ámbito o dispositivo ajenos, y replay. |
| Ampliación indebida por un cambio de fecha | Anclar el permiso a la hora autorizada por el servidor, a un reloj monotónico y a una referencia verificable del arranque. Aceptar hasta 72 horas. Requerir validación en línea ante reinicio, pérdida de referencia o inconsistencia. La hora de pared queda reservada para visualización. | Expiración al límite, adelanto y atraso de fecha, pausa, cierre, reinicio y ausencia del indicador de arranque. |
| Desbloqueo simulado o dispositivo sin protección | Evaluar AndroidX Biometric y la credencial segura del sistema con claves de Android Keystore que requieran autenticación. En cada versión admitida, bloquear el acceso si el desbloqueo no puede proteger criptográficamente la apertura. | Emulador y teléfono configurado con credencial, biometría compatible, cancelación, bloqueo y falta de bloqueo seguro. |
| Acceso cruzado, cierre de sesión o pérdida del permiso | Inutilizar la conexión nativa y liberar la clave activa. Conservar los borradores cifrados por usuario e institución. Probar cualquier transición de envolturas SQLCipher con bases existentes y sin reemplazo destructivo. | Persistencia tras cierre, cambio de usuario, pérdida de permisos, rechazo de conexión anterior y recuperación ante transición interrumpida. |
| Robo de token o exposición de datos | Mantener las sesiones y las claves en componentes nativos. Evaluar cifrado para la sesión persistente, no inclusión en respaldo y ausencia de credenciales en URLs, logs y paquetes. | Pruebas de rotación, revocación, errores y observación de logs y empaquetado. |

## Alcance de la garantía

El desbloqueo autoriza el uso temporal de material local previamente autorizado. La renovación exige validación en línea. Las escrituras futuras de sincronización requerirán autorización independiente del servidor y revisión del alcance vigente. Una revocación remota durante un período sin red solo se conoce al reconectar. Un sistema operativo comprometido, código nativo manipulado o un atacante con acceso privilegiado al proceso quedan fuera de la garantía de un piloto Android.

Antes de incorporar datos reales deben aprobarse la autoridad emisora y su gestión de claves, los contratos de revisión de permisos, los límites de operación offline y la política de recuperación autorizada. También deben pasar las pruebas instrumentales y físicas sobre el ciclo de vida, el reloj, Keystore, la migración y el aislamiento. Se requiere autorización específica para acceder a servicios o datos institucionales.
