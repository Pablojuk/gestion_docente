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

### Rotación y transición al control temporal

Para este piloto se crea una clave nueva por ejecución. Solo su APK de prueba confía en ella. La clave privada nunca se incorpora al proyecto ni a los artefactos. Para una futura rotación con clientes instalados, distribuir primero un conjunto de claves confiables por entorno, seleccionar estrictamente por `kid`, firmar con la clave nueva cuando los clientes la reconozcan y retirar la anterior tras el vencimiento máximo de los permisos, salvo revocación anticipada por incidente. El APK nunca debe aceptar una clave de verificación descargada del mismo mensaje que debe verificar.

En el Bloque B, la verificación inicial todavía consultaba la fecha de pared. El Bloque C reemplaza esa comprobación temporal por el diseño descrito abajo. Las verificaciones de firma, identidad, recurso, sesión, dispositivo y desafío se conservan.

## Alcance de la garantía

El desbloqueo autoriza el uso temporal de material local previamente autorizado. La renovación exige validación en línea. Las escrituras futuras de sincronización requerirán autorización independiente del servidor y revisión del alcance vigente. Una revocación remota durante un período sin red solo se conoce al reconectar. Un sistema operativo comprometido, código nativo manipulado o un atacante con acceso privilegiado al proceso quedan fuera de la garantía de un piloto Android.

Antes de incorporar datos reales deben aprobarse la autoridad emisora y su gestión de claves, los contratos de revisión de permisos, los límites de operación offline y la política de recuperación autorizada. También deben pasar las pruebas instrumentales y físicas sobre el ciclo de vida, el reloj, Keystore, la migración y el aislamiento. Se requiere autorización específica para acceder a servicios o datos institucionales.

## Aislamiento de puente verificado

El Bloque B queda verificado en [Android 36 a 16 KiB](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075). Se mantienen el enlace del permiso al dispositivo y al desafío y el rechazo del puente de almacenamiento en el APK de autenticación. El control de vigencia tras reanudar o reiniciar corresponde al Bloque C.

## Control temporal nativo · Bloque C

1. El código nativo toma una muestra de `elapsedRealtime()` y `BOOT_COUNT` antes de iniciar la solicitud de desafío. El servidor emite el JWS tras validar Auth, el alcance y la prueba de posesión. La pareja firmada `iat` y `exp` fija la vida autorizada. Un desafío fresco, validado y ligado al dispositivo y a esta solicitud permite usar `iat` como referencia del emisor.
2. El intervalo firmado debe ser positivo y de hasta 72 horas. Android le resta un segundo por la precisión de los instantes Unix y cuenta, de forma conservadora, desde el principio de la solicitud. Rechaza la respuesta si el intercambio dura más de 60 segundos, ya consumió su vigencia, cambió el arranque o retrocedió el reloj monotónico. El límite se alcanza en el primer instante monotónico igual o posterior al calculado.
3. En C el APK conservaba solo el anclaje temporal. D incluye también el JWS ya verificado en el mismo sobre cifrado para volver a comprobar la firma antes y después del diálogo. El archivo en `noBackupFilesDir` se escribe atómicamente, se cifra y autentica mediante AES-GCM con una clave no exportable de Android Keystore y se vincula a la clave pública del emisor incluida en el APK. La clave de envoltura se reemplaza antes de grabar un anclaje nuevo. Un anclaje copiado de una emisión anterior falla incluso si se restaura su archivo.
4. Se mantiene la vigencia al minimizar y al abrir otro proceso del mismo arranque, incluida la suspensión del dispositivo. Un arranque distinto, pérdida del archivo o del contador de arranque, inconsistencia o fallo de autenticación del archivo obliga a pedir un permiso nuevo en línea. El cierre de sesión, una nueva sesión en línea y la revocación detectada por el gateway retiran el anclaje anterior. Una reinstalación carece del archivo y de la clave de la instalación anterior. El reloj de pared y la zona horaria no son entradas de estas decisiones.
5. Solo el método nativo de emisión, tras autenticación en línea, puede instalar un anclaje. Una emisión del mismo segundo o anterior a la almacenada se rechaza, además de la comprobación del desafío único. El puente dispone de una consulta de estado de solo lectura. No devuelve el permiso, credenciales o información del almacén.

Un rechazo remoto durante una desconexión se conoce al restablecer la red. Si Android no puede ofrecer un contador de arranque fiable, el piloto falla cerrado. Un respaldo completo de dispositivo comprometido, una modificación privilegiada de Keystore o del reloj o la manipulación del proceso nativo quedan fuera de la garantía. En un corte durante la sustitución puede perderse la disponibilidad del último anclaje. El usuario deberá autorizarlo en línea de nuevo. El anclaje temporal por sí solo no permite liberar SQLite ni sirve como desbloqueo. El piloto usa un servidor de prueba de loopback y no acredita condiciones de uso institucional.

[SystemClock y suspensión](https://developer.android.com/reference/android/os/SystemClock) · [Settings.Global.BOOT_COUNT](https://developer.android.com/reference/android/provider/Settings.Global#BOOT_COUNT) · [Android Keystore](https://developer.android.com/privacy-and-security/keystore)

## Bloque D · Desbloqueo criptográfico

| Android | Método admitido |
|---|---|
| API 24–27 | Huella fuerte con la compatibilidad de AndroidX, clave por operación e invalidación biométrica cuando Android la indique. Se exige credencial segura configurada. |
| API 28–29 | Biometría fuerte con diálogo del sistema y `CryptoObject`. La credencial del dispositivo sola queda bloqueada. |
| API 30 en adelante | Biometría fuerte o credencial segura del sistema. Se registra un único método por instalación. Si la clave o su método se pierde, cambiar al otro método automáticamente queda bloqueado. |

AndroidX Biometric 1.4.0 requiere compilar las dos variantes de desbloqueo con SDK 36.1 (AGP 8.13), Java 21 y el proyecto Capacitor 8.6.3. El SDK objetivo sigue en 36 y el mínimo en 24. El APK M2.1 conserva su configuración. [AndroidX Biometric](https://developer.android.com/jetpack/androidx/releases/biometric) · [BiometricPrompt y CryptoObject](https://developer.android.com/reference/androidx/biometric/BiometricPrompt) · [KeyGenParameterSpec](https://developer.android.com/reference/android/security/keystore/KeyGenParameterSpec.Builder)

El APK de autenticación autentica el sobre del anclaje con AES-GCM. Comprueba su vigencia, vuelve a verificar el JWS con el emisor fijado y exige la huella de la clave nativa de dispositivo. En la emisión se comparan la identidad, institución, rol, sesión y alcance contra la consulta en línea. La comparación queda ligada al JWS completo que se selló en el sobre. El desbloqueo toma una huella de JTI, usuario, institución y dispositivo. Se comprueba de nuevo al cerrar el diálogo y después de la operación criptográfica. Los anclajes anteriores a D pueden conservar estado temporal, pero necesitan una nueva emisión en línea para desbloquear.

`PilotUnlockKey` genera una clave AES-GCM no exportable que exige autorización por operación. El coordinador nativo entrega la operación al diálogo de Android en un `CryptoObject`. Solo acepta la operación de esa solicitud y un `doFinal` exitoso sobre un desafío sintético aleatorio con el ámbito como dato autenticado. El testigo cifrado se descarta. El puente devuelve un estado de interfaz sin testigos ni claves. Android procesa el PIN, patrón o contraseña. La aplicación no dispone de una vía de PIN propia. Una cancelación, bloqueo o error nunca produce testigo.

La prueba de desbloqueo permanece en memoria por hasta 60 segundos. Requiere la misma actividad en primer plano, el mismo permiso vigente, el mismo ámbito, una pantalla desbloqueada y la clave inscrita. Pausa, apagado de pantalla, bloqueo explícito y fin de proceso retiran el resultado. El diálogo pendiente solo puede completarse con el resultado del sistema y la actividad en primer plano. El cambio de cuenta, cierre de sesión, revocación observada, pérdida o vencimiento del permiso invalidan el resultado. Una clave previamente inscrita que falte o deje de funcionar obliga a una recuperación autorizada. No se regeneran sus claves ni se borran datos por ese motivo.

En la ruta biométrica exclusiva se pide a Keystore invalidación al inscribirse una huella nueva cuando la plataforma lo soporta. La variante de credencial liga la clave al bloqueo seguro del dispositivo. Agregar biometría no revoca necesariamente esa clave, pues la biometría no está autorizada para usarla. Quitar o restablecer la credencial puede invalidarla. Los cambios de credencial que preserven el identificador de seguridad del dispositivo pueden mantener la misma clave, y toda nueva operación sigue exigiendo la credencial vigente. Se necesita validar estos comportamientos y el respaldo de hardware en fabricantes y teléfonos concretos. La garantía excluye un Android o proceso privilegiado comprometido.

### Evidencia física manual del Bloque D

El propietario confirmó el 10 de diciembre de 2026 que el desbloqueo por huella funcionó en su Samsung Galaxy S21 Ultra con el APK autónomo. Esta comprobación es independiente de las 27 ejecuciones instrumentales del emulador. Siguen pendientes los efectos de cambios en el registro biométrico, el reinicio y la suspensión prolongada en ese teléfono. El diagnóstico valida el desbloqueo local. La comprobación física de SQLCipher corresponde a E.

## Preparación para E

La apertura de SQLite debería comprobar nativamente el permiso completo, el ámbito de la base y el desbloqueo vigente en el momento de liberar su clave. Cada combinación usuario e institución necesitará su propia envoltura e identificador de generación. La conexión quedaría ligada al ámbito, al JTI y a la generación que la abrió. Cierre de sesión, pausa, revocación y vencimiento deben invalidarla, cerrar SQLite y liberar las copias de clave que controla el proceso.

Para migrar, conservar la base y el sobre antiguo. En una sesión autorizada, desenvolver la clave existente y escribir un sobre nuevo versionado y autenticado en un archivo separado. Verificarlo abriendo la misma base y comprobando una lectura sintética antes de cambiar el índice activo atómicamente. Tras una interrupción, el lector debe identificar la versión comprometida y requerir autorización para cualquier recuperación. Retirar el sobre anterior solo después de verificar la nueva ruta, la conservación de borradores y la política de reversión. Ejecutar pruebas de caída en cada paso, clave inválida, separación de ámbitos y conexiones obsoletas. D solo cifra un desafío sintético y no modifica SQLCipher.

## Integración de E y límites

- La variante E une el permiso firmado al anclaje monotónico y a la clave del dispositivo. Cada operación verifica identidad, institución, asignación, JTI, generación, conexión y desbloqueo de almacenamiento. Los identificadores de sesión y de matrícula se validan contra el catálogo sintético, incluso cuando se guardan borradores.
- El puente D sigue siendo un testigo criptográfico. La ruta E distingue ese testigo de la autorización del `CryptoObject` que descifra el sobre de SQLCipher. El SDK mínimo y la política de credenciales de Android se conservan. Las generaciones no cambian automáticamente de autenticador.
- El alias de compromiso impide volver al sobre v1 si se interrumpe la limpieza. Se protege contra intentos desde el puente y pérdidas ordinarias del archivo. Un sistema operativo comprometido o la pérdida de las claves del dispositivo quedan fuera de la garantía. La eliminación absoluta de todas las copias internas en memoria no se acredita.
- Las conexiones tienen un plazo nativo de hasta 60 segundos desde el descifrado y se comprueban antes de usar la base y periódicamente mientras están abiertas. La pausa y el apagado de pantalla las cierran. La revocación del servidor solo se conoce al revalidar en línea. Una sesión remota persistente y su recuperación corresponden a F.

## Bloque F · Almacén de sesión y restauración

El sobre versionado de sesión está en `no_backup` y separado del anclaje de permiso y de los sobres SQLCipher. Usa AES-256-GCM y una clave no exportable de Android Keystore que pertenece a la aplicación instalada. El contexto autenticado incluye el entorno de CI y el paquete. La identidad y la institución se conservan dentro del texto cifrado y se cotejan contra las respuestas revalidadas de Auth y PostgREST.

Cada escritura genera una nueva clave vinculada a un identificador autenticado. El archivo temporal se sincroniza antes de retirar la clave anterior y completar el reemplazo atómico. La lectura exige que la generación del archivo corresponda a la única clave viva. Si se interrumpe el reemplazo y no se puede acreditar una generación única y verificable, descarta el almacén y pide autenticación. El cierre retira ambas piezas. Restaurar un archivo antiguo sin su clave activa no reabre la sesión. La garantía cubre restauraciones de archivos ordinarios. Un sistema comprometido que controla el proceso o restaura el estado completo de Keystore queda fuera del modelo aprobado.

Las contraseñas solo se usan para autenticar por el puente. El refresh token no se guarda en los almacenes de la WebView. Las claves SQLCipher siguen sujetas al diálogo criptográfico y no comparten un alias con F. Se conserva `connect-src 'none'`. Los buffers que controla la app se limpian. Las copias internas de Java y del sistema pueden permanecer transitoriamente en memoria. [Android Keystore](https://developer.android.com/privacy-and-security/keystore) · [Exclusiones de Auto Backup](https://developer.android.com/identity/data/autobackup)

## Bloque G · Ciclo de vida en Android

Android verifica la sesión cuando la actividad vuelve al primer plano, cuando el sistema comunica que ha validado una conexión y cada 30 segundos mientras el piloto permanece visible. La revalidación ya no depende de que la WebView ejecute su temporizador. La recuperación de red o la revalidación remota no abren SQLite ni amplían un permiso. Una revocación confirmada o un cambio de ámbito retira el permiso anterior y cierra el acceso. Ante una caída temporal, un permiso previamente emitido conserva su plazo firmado.

El acceso al almacenamiento requiere actividad reanudada, pantalla interactiva, dispositivo sin bloqueo y una prueba criptográfica vigente para el ámbito activo. La pausa y el apagado de pantalla liberan la conexión. Se verifica la autorización antes de cada operación, y un temporizador nativo de hasta 60 segundos retira el desbloqueo aunque la WebView quede inactiva. La expiración se mide con el reloj monotónico, sin reinicio por lectura, escritura o renovación remota. El APK protegido usa `FLAG_SECURE` para reducir la exposición en capturas y vistas del selector de tareas. [Ciclo de vida de Android](https://developer.android.com/guide/components/activities/activity-lifecycle) · [Estado de bloqueo de Android](https://developer.android.com/reference/android/app/KeyguardManager)

El cambio de docente sigue requiriendo el cierre de la sesión anterior, seguido de autenticación y autorización del nuevo ámbito. Las conexiones de la cuenta anterior se anulan. El borrador permanece cifrado bajo su usuario e institución y puede recuperarse con un nuevo permiso y desbloqueo del propietario. Los tokens de sesión, el permiso offline y los sobres SQLCipher conservan sus ciclos y claves independientes.

### Evaluación de una clase de 40 a 80 minutos

Se mantiene el límite de 60 segundos. Pasar lista durante una clase puede requerir varios desbloqueos. Una apertura continua de 40 a 80 minutos alargaría hasta 40 o 80 veces la ventana durante la que una pantalla desbloqueada podría exponer datos. Esa ampliación no se deduce del permiso offline firmado, que autoriza el alcance por un plazo distinto. Para H o M3, evaluar con docentes el guardado frecuente de borradores, la reanudación con el mínimo de pasos después de cada desbloqueo y el efecto de alternativas medibles antes de proponer otro plazo. La evaluación debe incluir abandono del dispositivo desbloqueado, pausas, robos, revocación y retención de datos en pantalla.

La revocación depende de alcanzar el servidor. El temporizador en primer plano es nominal y el servidor puede tardar en responder. Cambios de biometría, multi-ventana, revelado mediante el selector de tareas, reinicio y suspensión prolongada requieren pruebas físicas por dispositivo. La protección de ventana no cubre observación directa ni un sistema comprometido. Los ensayos en el teléfono deben usar un APK y un entorno sintético emparejados.

El emulador Android 36 de 16 KiB confirmó el cierre por revocación al reanudar, la expiración aunque se sigan haciendo lecturas, el cierre al apagar la pantalla y la posterior recuperación del borrador por el propietario. La comprobación de la reanudación usó cuentas sintéticas en Supabase desechable. [Registro de pruebas](mobile-testing.md#m23--bloque-g)

## Bloque H · Datos visibles y estado de acceso

Android determina el estado y los segundos restantes del permiso a partir de su referencia monotónica. JavaScript recibe un resumen para la pantalla. No recibe la firma completa, las claves ni los tokens de Supabase. La UI distingue la expiración del permiso de la expiración de la apertura SQLite. El diálogo criptográfico y el plazo máximo nativo de 60 segundos se conservan. La consulta del estado y las operaciones de lectura o escritura no renuevan ninguno de los plazos.

El puente de SQLite anuncia el cierre de la conexión por su identificador opaco y exige ese identificador vigente para listar, leer o guardar. Al recibir el cierre, pasar a segundo plano, vencer el permiso, revocar la sesión o cerrar la cuenta, React retira la lista, la sesión y el borrador visibles. Una referencia por operación y el descarte de las respuestas de una conexión anterior impiden volver a mostrar datos que lleguen tarde. Los borradores guardados siguen en SQLCipher y solo pueden reabrirse mediante el ámbito de su propietario.

Se conservan las restricciones de CSP, `FLAG_SECURE` y los logs de Capacitor deshabilitados. La contraseña transita por el formulario y el puente para autenticar. Los registros sintéticos se procesan en la memoria de la WebView mientras están visibles. Quitar el contenido del DOM no acredita el borrado inmediato de todas las copias de memoria. Un dispositivo comprometido y un atacante que controle el gateway local de prueba quedan fuera de las garantías. La revocación remota se conoce cuando Android puede consultar el servidor.

El ensayo de vigencia breve lo controla solo el anfitrión de CI mediante un marcador temporal. El emisor de prueba firma un permiso de 22 segundos con el mismo desafío y comprobaciones de identidad. El APK aplica su reloj real y el cliente no puede seleccionar ese plazo. El flujo normal del emisor conserva el máximo de 72 horas.

La ejecución final comprobó que el borrador desaparece del DOM al vencer el desbloqueo, que se recupera tras una reapertura offline y que una corrección del reloj civil no prolonga el permiso. La revisión del teléfono físico queda en el procedimiento de ensayo. [CI 48606403349](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349)
