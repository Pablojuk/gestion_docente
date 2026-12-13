# Verificación del piloto M1

GitHub Actions completó [la ejecución M1 48434918135](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135) el 9 de diciembre de 2026 sobre el commit `1fa8dd2921567a577e0e1d5c02d599c831e29f43`. Los tres trabajos terminaron correctamente.

| Comprobación | Resultado observado |
|---|---|
| Build web | Pasó. La salida conserva la base `/gestion_docente/`, los recursos CSS y JavaScript y el logotipo institucional. |
| Regresión TypeScript | 38 de 38 pruebas académicas aprobadas, incluida la aplicabilidad de ACA-03. |
| Piloto en Chromium y WebKit | Ambos motores aprobaron navegación, interacción táctil en un viewport de 360 px, regreso, vigencias, marcas explícitas, consulta sin conexión y manejo de una ruta ajena al piloto. |
| APK Android | `assembleDebug` en `ubuntu-24.04` con JDK 21. Pasaron la verificación de la firma de depuración y la comparación de los cinco archivos web del build. [Trabajo Android](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135/job/148771040308) |
| iOS Simulator | Compiló en `macos-26` ARM64 con Xcode 26.6 (17F113). Se comprobó el ejecutable y la coincidencia de los cinco archivos web empaquetados. [Trabajo iOS](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135/job/148771039577) |
| Aislamiento | Los dos paquetes usan el origen local de Capacitor. El escaneo de los archivos web del piloto no encontró los patrones definidos de configuración Supabase, JWT o claves privadas. Chromium y WebKit completaron la consulta sin peticiones externas. |

La evidencia de [Fase 4](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757) cubre 90 pruebas, 24 combinaciones de certificados y la reconstrucción sintética de Supabase con 53 migraciones. M1 conservó íntegros los archivos de backend, el flujo de regresión anterior y el código web de producción. Se reutilizó la evidencia de PostgreSQL y de documentos. La ejecución M1 se concentró en los contratos TypeScript, los builds y el piloto.

## Pruebas pendientes

- La evidencia física posterior cubrió arranque offline, Atrás, pausa y reanudación. Quedan pendientes orientación, legibilidad y áreas seguras, según el ensayo físico registrado abajo.
- Futuros flujos de acceso y recuperación móviles, incluyendo retornos en arranque en frío y en reanudación. En M1 la recuperación sigue exclusivamente en la web.
- Cifrado, aislamiento, migraciones locales, cola y sincronización quedan sujetos a las pruebas de sus etapas y a aprobación expresa.

## Pruebas M2.1

| Ejecución | Resultado |
|---|---|
| [48436754621](https://github.com/Pablojuk/gestion_docente/actions/runs/48436754621) | Build web y regresión TypeScript correctos. Faltaba AndroidX SQLite en el classpath de compilación Java. |
| [48437126623](https://github.com/Pablojuk/gestion_docente/actions/runs/48437126623) | APK Android ensamblado. La instrumentación usaba un nombre de paquete incorrecto para la excepción SQLite. |
| [48437594895 · intento 1](https://github.com/Pablojuk/gestion_docente/actions/runs/48437594895/attempts/1) | Maven Central devolvió HTTP 429 durante la resolución de dependencias. Se reintentó el mismo commit sin cambiar dependencias. |
| [48437594895 · intento 2](https://github.com/Pablojuk/gestion_docente/actions/runs/48437594895/attempts/2) | `:app:assembleDebug` y `:app:assembleDebugAndroidTest` completados sobre `c7f1e61`. El comando sin ruta ejecutó también pruebas de un módulo generado de Cordova, cuyo classpath preexistente contiene clases Kotlin duplicadas. El job terminó antes de verificar o subir el APK. |
| [48438415868](https://github.com/Pablojuk/gestion_docente/actions/runs/48438415868) | Build web, 38 pruebas TypeScript y copia del bundle Android aprobados sobre `2681941`. El comando quedó limitado a `:app`. Maven Central volvió a devolver HTTP 429, esta vez al resolver el classpath raíz. El job terminó antes de arrancar el emulador. |
| [48438415868 · intento 2](https://github.com/Pablojuk/gestion_docente/actions/runs/48438415868/attempts/2) | Pasaron la compilación de ambos APK, la verificación del paquete, ZIP de 16 KiB y ELF de SQLCipher en ARM64 y x86_64. Se archivó el APK. El SDK instaló la imagen de 16 KiB. La creación del dispositivo se detuvo porque la etiqueta interna del paquete era distinta a la que pasaba el lanzador. |
| [48448618515](https://github.com/Pablojuk/gestion_docente/actions/runs/48448618515) | Se ajustó la creación del AVD para usar directamente el identificador oficial del paquete. Maven Central devolvió HTTP 429 antes de comprobar el ajuste en el emulador. |
| [48449027536](https://github.com/Pablojuk/gestion_docente/actions/runs/48449027536) | El endpoint HTTPS alternativo permitió compilar y verificar el APK, incluida la firma. El paso del emulador se detuvo porque sdkmanager no estaba en el PATH. |
| [48449409473](https://github.com/Pablojuk/gestion_docente/actions/runs/48449409473) | Pasaron compilación, firma, paquete, ZIP/ELF e instalación de la imagen del SDK. El emulador no encontró el AVD donde lo esperaba. El job alcanzó el límite de espera de arranque. |
| [48450469904](https://github.com/Pablojuk/gestion_docente/actions/runs/48450469904) | El emulador arrancó, informó `PAGE_SIZE=16384` e instaló ambos APK. Los cuatro casos se ejecutaron y fallaron. El diagnóstico localizó la causa inicial en la apertura de SQLCipher, al ejecutar un PRAGMA con retorno como sentencia sin resultados. |
| [48451157987](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987) | Aprobada en `5425c5975c60e205b5524e30aa5abb7486c811c0`. Se corrigió la llamada al PRAGMA de logs y se ejecutaron las cuatro pruebas originales. El emulador informó `PAGE_SIZE=16384` y la instrumentación terminó con `OK (4 tests)`. |

**Estado de M2.1: completada para el piloto Android.** El [trabajo Android](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987/job/148827413711) compiló el APK y el paquete de instrumentación. Pasaron la comprobación del bundle local, la firma de depuración, ZIP de 16 KiB y la alineación ELF de SQLCipher para ARM64 y x86_64. Ambos APK se instalaron en el emulador Android 36 x86_64. El [APK de depuración verificado](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987/artifacts/16355919082) queda archivado.

| Prueba aprobada | Evidencia de ejecución |
|---|---|
| `encryptedSessionAndDraftSurviveClosing` | Escritura y lectura de una sesión ficticia, persistencia del borrador tras cerrar y reabrir, ausencia del encabezado y del canario en los bytes inspeccionados, y rechazo de la clave incorrecta y de SQLite convencional. |
| `scopesHaveSeparateFilesAndKeys` | Archivos y claves distintos por usuario e institución. Keystore entregó una clave de protección sin bytes exportables. |
| `migratesDraftWithoutDowngradeOrKeyReplacement` | Migración v1 → v2 con borrador conservado, rechazo de retroceso y de la apertura sin envoltura, y recuperación del borrador al restituir la envoltura original. |
| `capacitorBridgeDoesNotLogPayloadOrKey` | Escritura y lectura tras reabrir desde Capacitor. El log del proceso no contenía el canario ni las dos representaciones comprobadas de su clave. |

La evidencia de ejecución corresponde al emulador x86_64 y a datos sintéticos. ARM64 se verificó en el APK mediante ELF. Dispositivos físicos y otras condiciones de almacenamiento o de logs quedan para las etapas posteriores. Las verificaciones de iOS, autenticación offline y sincronización tienen su propia autorización y alcance.

## Prueba física manual reportada · Samsung Galaxy S21 Ultra

El propietario instaló el APK de M2.1 y reportó los siete resultados satisfactorios siguientes.

1. Activación del modo avión y desactivación del Wi-Fi.
2. Cierre completo de la aplicación.
3. Arranque sin conexión a Internet.
4. Consulta offline de las dos sesiones sintéticas.
5. Navegación con el botón Atrás de Android.
6. Minimización y reanudación.
7. Detección del retorno de la conectividad.

El ensayo cubre navegación y conectividad observadas por el propietario. La verificación del cifrado en teléfono físico sigue pendiente. Los iconos de las barras de estado y navegación tuvieron contraste insuficiente sobre el fondo claro. La corrección visual queda para M3.

## M2.3 · Bloque A

| Comprobación | Estado |
|---|---|
| `npm ci`, TypeScript, compilaciones web y móvil y comprobación del build web | Ejecutadas localmente. Aprobadas. |
| Pruebas académicas TypeScript | Ejecutadas localmente. 38 de 38 aprobadas. |
| Piloto web de asistencia | Regresión local en Chromium aprobada. Navegación, vigencia, modo offline y ausencia de solicitudes externas. |
| Interfaz de autenticación | Chromium con puente simulado. Pasaron bloqueo sin red, contraseña rechazada, limpieza del campo, ocultación de identidad y reconexión. Este ensayo verifica la interfaz. |
| Compilación y escaneo de los dos APK Android | Aprobados en [48454599284](https://github.com/Pablojuk/gestion_docente/actions/runs/48454599284) sobre `b2a616d`. Firma, ZIP/ELF de 16 KiB, bundle y escaneo de DEX y assets. |
| Intento inicial de instrumentación | El emulador informó `PAGE_SIZE=16384`. Los tres primeros casos de almacenamiento pasaron y el proceso terminó al probar el puente WebView. Ese intento no llegó a la instrumentación de Auth. |
| Auth real, PostgREST y revocación en Supabase local | Aprobada en [48455043698](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698) sobre `b985be35a1311aa809bc449916581adb75494650`. El servidor confirmó una sesión real y rechazó la misma sesión tras revocarla. |
| Primer ingreso sin ruta al backend | Android 36, `OK (1 test)`. El cliente nativo devolvió que no podía validar y no entregó identidad. |
| Autenticación nativa con Supabase real | Android 36, `OK (3 tests)`. Abarca contraseña incorrecta, cuenta sin rol, acceso válido, cierre y cambio entre dos cuentas con asignaciones aisladas. Verificó también que el APK de autenticación registra `PilotAuth` y carece de puente `AttendanceLocal` registrado. |
| Regresión SQLCipher y Keystore | Android 36, `PAGE_SIZE=16384` y `OK (4 tests)`, incluidos el puente del APK de almacenamiento y el escaneo de su log definido en M2.1. |
| APK de autenticación | Bundle, firma, alineación ZIP/ELF y escaneo de los patrones definidos en DEX y assets aprobados. [Descargar APK](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698/artifacts/16357799147). |
| Evidencia física de autenticación | Pendiente. La comprobación del Galaxy S21 Ultra corresponde a M2.1. |
| Autorización offline, reloj, biometría, gestión persistente de tokens y transición de claves | Pendientes. |

La prueba con backend real invoca la sesión nativa y comprueba el registro del plugin. Las interacciones con el formulario se verificaron por separado en Chromium con un puente simulado. Quedan pendientes el recorrido completo formulario–WebView–plugin con Auth real, la expiración forzada de la sesión remota, la revocación visible al reconectar y el escaneo específico de logs de autenticación.

## M2.3 · Bloque B

| Comprobación | Evidencia |
|---|---|
| TypeScript, sintaxis Python y shell, YAML de CI | Aprobados localmente. |
| Emisor con claves y perfil sintéticos | Prueba local de firma, alcance, duración de 72 horas y consumo único ante dos solicitudes concurrentes. Aprobada. |
| Primer intento de CI | [48457392479](https://github.com/Pablojuk/gestion_docente/actions/runs/48457392479) compiló y verificó los APK. El emulador confirmó 16 KiB y aprobó los tres primeros casos de SQLCipher. El proceso se cerró durante la regresión del puente WebView de M2.1, antes de ejecutar B. |
| Suite del emisor con Supabase real y verificador nativo Android | Reintento [48458413869](https://github.com/Pablojuk/gestion_docente/actions/runs/48458413869) sobre `058a2e9e9a74c0f7500bc86408480960d4e8b6b2`. Se ejecutan primero las pruebas de B. La emisión con Supabase real aprobó. Android confirmó `PAGE_SIZE=16384`, `OK (3 tests)` del verificador y `INSTRUMENTATION_STATUS_CODE: 0` para `issuesAndVerifiesPermitWithKeystoreAndRealSupabase`. La ejecución global falló al cerrarse el proceso en `doesNotRegisterTheStorageBridgeInTheAuthApk`. La regresión de almacenamiento final quedó sin ejecutar en el reintento. |
| Matriz del emisor | Con Supabase real, aprobó emisión autorizada, rechazo anónimo, sin rol, inactivo, revocado, desafío de otra sesión, firma de prueba de otro dispositivo, prueba repetida e inyección de alcance o vencimiento. |
| Matriz del verificador | Las tres pruebas instrumentales con vectores sintéticos cubrieron firma válida sin red, firma y alcance alterados, algoritmo y clave desconocidos, otro emisor, audiencia y entorno, otro usuario, institución, sesión, dispositivo y desafío, versión inválida, plazo excesivo y permiso vencido al recibirlo. |
| Empaquetado | Aprobados compilación, firma, bundle, ZIP/ELF de 16 KiB y escaneo de los dos APK. CI comparó la clave pública empaquetada con la del emisor para el APK de autenticación. El artefacto de autenticación no se archivó porque no terminó la suite que incluye el arranque de la WebView. |
| Control temporal offline y verificación física | Pendientes. Las pruebas de duración firmada y de vencimiento al recibir el permiso pertenecen al Bloque B. |

### Cierre del Bloque B · Android 36 y 16 KiB

| Verificación | Resultado |
|---|---|
| [48468109885](https://github.com/Pablojuk/gestion_docente/actions/runs/48468109885), `d49173b` | `PilotAuthBridgeTest#doesNotRegisterTheStorageBridgeInTheAuthApk` se cerró con WebView 133.0.6943.137 sin credenciales, sin Docker y antes de las otras instrumentaciones. Android registró `am_proc_died`; el búfer de crash no dio una firma utilizable. |
| [48468805075](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075), `80f226b` | Suite global aprobada, `PAGE_SIZE=16384`, mismo proveedor de WebView y emulador con 4 GiB. Constructor de plataforma 1/1. Aislamiento del puente de autenticación 1/1. Primer ingreso sin red 1/1. Vectores JWS 3/3. Sesión y permiso con Supabase real 3/3. Almacenamiento 3/3 más puente WebView 1/1. Pasaron también el ensayo del emisor, 38 pruebas TypeScript y los controles de ambos APK. |

La prueba de aislamiento confirma con Capacitor que `PilotAuth` está disponible, `AttendanceLocal` está ausente y una invocación nativa desde JavaScript de ese último puente se rechaza. La ejecución separada y el ajuste de memoria resuelven la regresión de CI observada. Los registros anteriores no permiten atribuirla a una excepción concreta, al proveedor ni a un OOM. Se conservan los extractos de `logcat -b crash` filtrados y el motivo de salida para fallos futuros. Queda pendiente repetir el ensayo en un equipo físico. [APK verificado](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075/artifacts/16365152274).

## M2.3 · Bloque C

**Completado en CI para el piloto Android sintético.** [48470262892](https://github.com/Pablojuk/gestion_docente/actions/runs/48470262892) aprobó `e65694f572968fac9856aa7f69c33d778c8d2bf0` con Android 36, x86-64 y `PAGE_SIZE=16384`. Aprobó 24 casos instrumentales contabilizados por ejecución, incluidos los cuatro casos de C con reloj simulado y Keystore real. La simulación vive en `authPilotTest`. El APK usa la fuente de tiempo nativa, sin inyección de reloj desde JavaScript.

| Prueba obligatoria | Tipo y resultado |
|---|---|
| 1. Permiso vigente | Instrumentación con Supabase desechable, desafío, firma y Android Keystore reales. Vigencia confirmada. |
| 2. Expiración en el límite | Reloj monotónico simulado, Keystore real. Válido un milisegundo antes y expirado al alcanzar el límite, también al abrir una instancia nueva. |
| 3. Límite de 72 horas | Rechazo de JWS sobredimensionado y del mismo intervalo en el controlador temporal con reloj simulado. También rechazó el intercambio agotado. |
| 4 y 5. Fecha hacia el pasado y el futuro | Cambios reales de −5 y +5 días en el emulador mediante ADB. La instrumentación leyó el nuevo reloj de pared y confirmó el anclaje sin cambios. |
| 6. Zona horaria | Cambio real a `Pacific/Kiritimati`. La instrumentación confirmó la zona y que el permiso seguía vigente. |
| 7. Minimización y reanudación | Transición de `ActivityScenario` a `CREATED` y de regreso a `RESUMED` con WebView real. La consulta devolvió el mismo estado. |
| 8. Cierre y reapertura | `am force-stop` y nueva instrumentación sin ruta al gateway. La vigencia sobrevivió al proceso en el mismo arranque y el token de Auth no se conservó. |
| 9. Reinicio | Reinicio real del emulador con incremento de `BOOT_COUNT` y verificación de 16 KiB. El archivo permanecía presente y la autorización anterior quedó bloqueada. |
| 10. Pérdida de referencia | Contador de arranque ausente y retroceso monotónico simulados, más una eliminación real del archivo en la instrumentación. Requirieron nueva validación. |
| 11. Renovación exclusivamente en línea | Sin conexión al gateway y en un proceso nuevo, la solicitud fue bloqueada. El anclaje se comparó byte a byte y no cambió. |
| 12. Permisos anteriores | Rechazo de una emisión anterior y de archivos copiados tras sustitución, invalidación local y detección de pérdida. Keystore y archivos reales con muestras monotónicas simuladas. |
| 13. Renovación válida | Nueva emisión con autenticación y validación reales en el Supabase desechable. La sesión en línea obtuvo una vigencia posterior y su cierre retiró el permiso. |
| 14. Regresión criptográfica y de puentes | Aprobaron los vectores JWS, el ensayo del emisor, el recorrido con dispositivo y sesión, y la separación del puente de almacenamiento en WebView. |
| 15. Parámetros desde JavaScript | WebView real, `Date.now()` alterado y parámetros de tiempo falsos en la consulta. El estado se calculó en Android y el archivo no cambió. |

Pasaron también TypeScript, el build web, 38 pruebas de regresión y los controles de firma, assets y alineación APK en CI. Se reusó el stack sintético necesario para Auth; no se volvió a ejecutar la batería académica completa. [Descargar APK de autenticación de ensayo](https://github.com/Pablojuk/gestion_docente/actions/runs/48470262892/artifacts/16366390238). La reinstalación, el arranque de diferentes OEM, la suspensión prolongada y el comportamiento de Keystore en dispositivos físicos quedan pendientes de verificación. El APK depende del gateway local y del firmante efímero de su ejecución.

## M2.3 · Bloque D

**Completado en el piloto Android.** [48475129588](https://github.com/Pablojuk/gestion_docente/actions/runs/48475129588) aprobó `ec1d9faa9118654d4a4ff3fb4e407d7435410269` con Android 36, x86-64 y `PAGE_SIZE=16384`. Se aprobaron 27 ejecuciones instrumentales, TypeScript, el build web y 38 pruebas académicas de regresión. También se aprobaron los APK de almacenamiento y autenticación, el ensayo del emisor y la regresión de los bloques B y C con el Supabase local desechable.

| Caso | Comprobación y alcance |
|---|---|
| 1, 5, 6, 7 · Disponibilidad, contraseña incorrecta y dispositivos sin modalidad | Android real en el emulador indicó ausencia de credencial antes de configurar un PIN. Se confirmó falta de biometría fuerte inscrita, disponibilidad de credencial y rechazo de un PIN incorrecto. |
| 2, 3, 4 · Desbloqueo, operación sin autenticación y cancelación | Una operación AES-GCM de Keystore fue rechazada antes del diálogo. El diálogo real permitió cancelar sin desbloquear y la credencial correcta permitió completar esa operación. Una operación nueva se rechazó sin una autorización nueva. Se utilizó un PIN aleatorio del emulador. Su fixture privado se eliminó al leerlo y la credencial se retiró al terminar. |
| 8, 9, 10 · Vigencia, invalidación y expiración durante el diálogo | La prueba aislada partió de un JWS real del emisor de ensayo y un diálogo real de Android. Se adelantó solo el reloj monotónico **simulado del test** hasta el vencimiento. Android aceptó la credencial y el guardián negó el desbloqueo. La regresión de C rechazó anclajes anteriores invalidados y autorizaciones tras un reinicio real. |
| 11 y 12 · Cambio de usuario y cierre de sesión | La regresión usó dos cuentas sintéticas reales, verificó sus ámbitos distintos, cerró la sesión y comprobó que el anclaje dejó de estar vigente. D verifica el ámbito y el anclaje al consultar el desbloqueo. Queda pendiente un recorrido físico de interfaz con cambio de cuenta inmediatamente tras desbloquear. |
| 13 · Segundo plano y estado bloqueado | Se comprobó un resultado válido seguido de transiciones reales a `CREATED` y `RESUMED` en una actividad Android. La consulta devolvió bloqueado. Verificar en teléfono con Inicio y con apagado de pantalla. |
| 14 · Pérdida de clave | Se eliminó la clave de prueba de Keystore, conservando temporalmente la marca de inscripción. La solicitud falló y el alias siguió ausente. La invalidación por nueva huella o por cambios de bloqueo requiere pruebas físicas. |
| 15 y 16 · JavaScript y renovación | En WebView real se ignoraron los parámetros de autenticación y vencimiento falsos. El puente devolvió estado sin permiso. La prueba con credencial correcta y permiso vencido conservó el bloqueo. La única vía de renovación comprobada sigue siendo un nuevo permiso en línea. |
| 17 a 19 · Controles anteriores, SQLite y logs | Aprobaron firma, dispositivo, alcance, revocación y reloj. `AttendanceLocal` quedó ausente del registro del APK de autenticación y su invocación desde WebView fue rechazada. El log del proceso no contenía el PIN de prueba ni la huella sintética del ámbito. |

El [APK autónomo de diagnóstico](https://github.com/Pablojuk/gestion_docente/actions/runs/48475129588/artifacts/16367204155) se firmó en depuración y arrancó con `Status: ok` en el emulador. El APK carece de permiso INTERNET, SQLCipher y WebView del piloto. El propietario reportó el 10 de diciembre de 2026 que instaló el APK autónomo en su Samsung Galaxy S21 Ultra y que el desbloqueo con huella funcionó. Es una validación física manual separada de las 27 ejecuciones instrumentales del emulador. Quedan pendientes la invalidación al cambiar la configuración biométrica, el reinicio y la suspensión prolongada. Esta prueba solo cubre el desbloqueo del diagnóstico. El [APK integrado de autenticación](https://github.com/Pablojuk/gestion_docente/actions/runs/48475129588/artifacts/16367684413) requiere el entorno efímero de su CI.

Evidencia de diagnóstico. [48472659874](https://github.com/Pablojuk/gestion_docente/actions/runs/48472659874) detectó `Files.readString` ausente en el ART de instrumentación. [48473591497](https://github.com/Pablojuk/gestion_docente/actions/runs/48473591497) quedó limitado por HTTP 429 de Maven Central. [48473949587](https://github.com/Pablojuk/gestion_docente/actions/runs/48473949587) verificó el APK autónomo y alcanzó el desbloqueo protegido antes de que un segundo diálogo de la misma prueba agotara el tiempo de espera. Separar el caso de expiración y el caso de credencial en procesos instrumentales distintos resolvió el bloqueo de ejecución.

## M2.3 · Bloque E

El ensayo [48548720744](https://github.com/Pablojuk/gestion_docente/actions/runs/48548720744) verifica la variante `.authorized` con un permiso firmado y una credencial real del emulador. Usa bases y cuentas sintéticas. La apertura de SQLite en el Galaxy sigue pendiente de una comprobación física específica.

El primer intento, [48548720744](https://github.com/Pablojuk/gestion_docente/actions/runs/48548720744), compiló y verificó el paquete y llegó a abrir la base migrada, recuperar y guardar el borrador, rechazar el acceso fuera de ámbito, rechazar la clave incorrecta y bloquear una conexión al pausar. Se detuvo al repetir el diálogo tras restaurar la envoltura de prueba. El segundo ensayo, [48550040472](https://github.com/Pablojuk/gestion_docente/actions/runs/48550040472), reutiliza el coordinador del diálogo y añade la reapertura tras salida del proceso sin acceso al gateway.

**Bloque E completado en el piloto Android.** La ejecución [48550040472](https://github.com/Pablojuk/gestion_docente/actions/runs/48550040472) aprobó `5cf2e9b084b688c778e816f9422d3c63b9171532`: 29 ejecuciones instrumentales en Android 36 a 16 KiB, 38 pruebas académicas TypeScript, compilación, firma, escaneo y comprobación del APK.

| Comprobación | Resultado |
|---|---|
| Permiso y desbloqueo efectivos | Supabase real aislado y credencial real del emulador. Una llamada JavaScript sin permiso, con identidad arbitraria o con conexión falsa fue rechazada. El descifrado sin aprobar el diálogo falló. |
| SQLCipher y migración | La cancelación antes de escribir conservó v1. Se recreó la actividad con v2 pendiente. Tras verificar v2 se conservó el borrador y se retiró v1. Una copia de v1 con v2 temporalmente ausente no abrió la base. Restaurar el v2 exacto recuperó el borrador y limpió el sobre anterior. |
| Autorización y ciclo de vida | Se rechazaron otra sesión, matrícula ajena, conexiones obsoletas, un permiso manipulado y una clave eliminada. Se verificaron cambio de cuenta, pausa, cierre de sesión e invalidación sin borrar borradores. Se comprobaron la expiración con reloj simulado y el rechazo de otra institución en el control nativo. |
| Proceso nuevo sin gateway | Se retiró el túnel del backend y se detuvo el proceso. La apertura con una nueva credencial recuperó el borrador de la cuenta autorizada, usando su permiso persistido y su sobre. |
| Cifrado y logs | La base no contenía el indicador de texto de prueba y rechazó una clave SQLCipher incorrecta. Los logs examinados carecían del canario, del PIN de prueba y del valor de vinculación. Se conservaron las regresiones de A–D y M2.1. |
| Teléfono físico | D tiene validación manual de huella. SQLCipher en E, reinicio, cambios biométricos y suspensión prolongada en el Galaxy quedan pendientes. |

Artefacto [`gestion-docente-m23-authorized-storage-android-debug`](https://github.com/Pablojuk/gestion_docente/actions/runs/48550040472/artifacts/16407443383) con `authorized.apk`. Caduca el 17 de diciembre de 2026 a las 07:59:24 de Ecuador continental. Huella SHA-256 del ZIP: `fe1b68bd4e655369e0a074dbdf1a5e76d0216d01df12eab366623a1159852395`.

## M2.3 · Bloque F

| Prueba | Estado |
|---|---|
| TypeScript, build web y móvil, 38 pruebas académicas, sintaxis Java, Python y Bash | Ejecutadas en Work. Aprobadas. La revisión Java comprueba la sintaxis, sin compilar contra el SDK Android. |
| Gateway HTTP en local | Aprobó con Auth simulado el formato de sesión, el cierre HTTP y la distinción de caída antes del intercambio y tras una rotación. |
| Renovación y rotación con Auth real | Aprobadas. La sesión mantuvo su identificador y cambió el refresh token. Dos validaciones concurrentes realizaron un solo intercambio. Se verificaron reconexión, nuevo proceso, reinicio y rechazo de la renovación tras revocar la sesión en el servidor. |
| Recorrido con fallos simulados | Aprobado con reloj de sesión adelantado, respuesta real descartada después del intercambio, respuesta real tardía, error upstream antes de enviar, sustitución de archivos, pérdida de clave y ámbito incorrecto. El reintento del padre inmediato se verificó contra Supabase real. |
| Cierre local y remoto | Aprobado. El cierre sin gateway suprimió la sesión y rechazó la restauración de su archivo cifrado. Con gateway, Auth confirmó el cierre y la respuesta tardía quedó descartada. |
| Puente, respaldo y SQLite | Aprobados los controles del bridge y del directorio sin respaldo en Android. Se comprobó que la revocación real cierra el acceso autorizado de SQLite y conserva el borrador. También se comprobó que la reconexión mantiene el permiso vigente y que tras reiniciar hace falta un permiso nuevo emitido por el servidor. |
| APK F y regresiones de A a E | Aprobadas 36 ejecuciones instrumentales, 38 pruebas académicas, compilaciones web y móvil, y los controles de firma, 16 KiB, DEX y assets. |

La validación física del Galaxy se limita por ahora a la huella de D. Para una etapa posterior, usar un anfitrión de pruebas ya autorizado con un Supabase desechable y un emisor efímero. Emparejar el APK de integración con su clave pública y transportar el tráfico por un túnel local controlado. Sembrar exclusivamente cuentas y borradores sintéticos. Probar cuenta, huella y reapertura al retirar el túnel, luego repetir tras reinicio, cambio biométrico y suspensión prolongada. Retirar el túnel, el firmante y la base de prueba al finalizar. El APK de CI que se conserva como evidencia depende de su propio firmante y gateway; una prueba física reproducible requiere un entorno equivalente y su APK correspondiente.

F quedó verificado sobre `84b65cb4760646e443c705c440d0c3ebd14f8473` en la [ejecución 48555697613](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613). El artefacto contiene `authorized.apk`. Caduca el 17 de diciembre de 2026 a las 08:30:14 de Ecuador continental. SHA-256 del ZIP `da70a399b44f787d3db6b46b030b5144792d64f8c5359edb09d905f1b2898a8e`. [Artefacto del APK](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613/artifacts/16408869956)

## M2.3 · Bloque G

| Comprobación | Evidencia |
|---|---|
| Cierre de F | La ejecución [48555697613](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613) concluyó satisfactoriamente. Se conserva ese punto de partida. |
| Compilación y regresión A–F | Aprobadas 37 ejecuciones instrumentales y 38 pruebas académicas con cero fallos. Pasaron TypeScript, compilación, firma del APK, alineación nativa de 16 KiB y revisión de DEX y assets. |
| Revalidación en primer plano | Aprobada con una sesión real revocada en Supabase desechable mientras la actividad estaba en segundo plano. La reanudación hizo que Android cerrara el acceso sin invocar la validación desde JavaScript. F conserva su cobertura de reconexión. La comprobación dedicada de G ejercitó la reanudación. |
| Desbloqueo y pantalla | Aprobadas la expiración tras 60 segundos monotónicos pese a las lecturas, el cierre al apagar la pantalla del emulador con el permiso aún vigente y la comprobación de `FLAG_SECURE`. |
| Aislamiento y borradores | Aprobada la regresión de cuentas separadas. El propietario volvió a abrir el mismo borrador cifrado tras reautenticarse y después de vencer el desbloqueo. |
| Dispositivo físico | Pendientes la prueba integral de SQLite, el cambio biométrico, el reinicio y la suspensión prolongada, y el comportamiento con multi-ventana, pantalla bloqueada y cambios de red en un teléfono real. La huella física previa corresponde a D. |

Código probado `a497d007042ba2060bbb4a9f5f1d63be707cecbe`. [Ejecución 48559034011](https://github.com/Pablojuk/gestion_docente/actions/runs/48559034011) · [Trabajo Android](https://github.com/Pablojuk/gestion_docente/actions/runs/48559034011/job/149196021819)

El ZIP contiene `authorized.apk` y caduca en GitHub el 17 de diciembre de 2026 a las 08:49:28 de Ecuador continental. SHA-256 del ZIP `e23e498070bc5afca0614f6ab7cfee6741535e303af29d52e02999468f11b370`. Requiere coincidir con el gateway y el firmante sintéticos de la prueba. [APK de integración](https://github.com/Pablojuk/gestion_docente/actions/runs/48559034011/artifacts/16412756366)

## M2.3 · Bloque H

La ampliación de CI usa el APK autorizado y pruebas de instrumentación que operan el DOM del formulario real de React dentro de la WebView. Capacitor y Android ejecutan las operaciones con Supabase Auth y SQLite de integración. El diálogo de credencial pertenece al sistema. La prueba de reapertura retira el túnel ADB al gateway y fuerza el cierre del proceso antes de iniciar una instrumentación nueva. Una tercera instrumentación recupera Auth con el túnel restaurado y revoca la sesión en Supabase.

| Comprobación | Evidencia y alcance |
|---|---|
| Formulario y almacenamiento | Aprobada en el emulador. Contraseña incorrecta, cuenta sin rol, acceso válido, permiso firmado, cancelación y credencial, consulta, guardado y pausa. |
| Reapertura offline y bloqueo | Aprobada en el emulador. Recuperación del borrador tras detener el proceso y retirar el gateway, seguida de retirada del DOM al vencer el desbloqueo nativo. |
| Reconexión, revocación y cuentas | Aprobada en el emulador. Revalidación tras restituir el túnel, revocación real, acceso del propietario, cambio entre dos docentes sintéticos, cierre y retirada del DOM. La separación criptográfica de ámbitos conserva la instrumentación de E. |
| Vigencia del permiso | Aprobada en el emulador. Aviso de vencimiento y expiración de un permiso de 22 segundos emitido y firmado por el mismo gateway de pruebas. El reloj Android de H es real. C conserva sus pruebas separadas con reloj simulado y reinicio del emulador. |
| Exposición | Controles aprobados. Inspección de DOM, almacenamiento web y logs del proceso, más controles de CSP, DEX y assets ya existentes. |
| Teléfono físico | Pendiente la integración de SQLite, cambios de biometría, reinicio, suspensión prolongada, conectividad, multiventana y bloqueo de pantalla. La huella física previa corresponde a D. [Procedimiento de ensayo](mobile-handoff.md#ensayo-físico-de-integración-pendiente) |

**Resultado consolidado.** Aprobaron 41 ejecuciones instrumentales, incluidas las cuatro de H, y las 38 pruebas académicas de TypeScript. También se aprobaron la compilación, la firma de depuración, la alineación de 16 KiB y los controles de empaquetado. El recorrido de H usó el formulario y la WebView reales, la credencial del sistema, SQLCipher y Supabase Auth desechable. [Ejecución 48606403349](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349) · [Trabajo Android](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349/job/149366429933)

La [primera ejecución 48563326109](https://github.com/Pablojuk/gestion_docente/actions/runs/48563326109), sobre `fdfb63d`, aprobó la compilación y 38 pruebas académicas. La instrumentación de migración de E agotó la espera del puente al volver a abrir el diálogo después de cancelarlo, antes de ejecutar H. La revisión `6549715` excluye el formulario de la WebView al identificar la ventana del PIN y recrea la actividad tras cancelar. Las comprobaciones de seguridad se conservan.

La [segunda ejecución 48564986820](https://github.com/Pablojuk/gestion_docente/actions/runs/48564986820) aprobó 23 ejecuciones instrumentales, incluidas las regresiones de SQLite y ciclo de vida de E y G, y las 38 pruebas académicas. La primera prueba de interfaz se detuvo al preparar la cuenta sintética porque Android no implementa `Files.readString`. La revisión `633d1c7f4182566eb2b2a3837fc3f7d30f454780` usa un lector compatible con el emulador y permite archivar el APK tras pasar las verificaciones de empaquetado.

La [tercera ejecución 48566823216](https://github.com/Pablojuk/gestion_docente/actions/runs/48566823216) aprobó 18 ejecuciones instrumentales y las 38 académicas. Terminó antes de H por una desconexión de ADB tras reiniciar el emulador. La revisión `e0f76224d09cf8cc4d9b8a9c60e83cffa4305327` añadió un reintento acotado de ADB y verificó los permisos del proceso antes de continuar. La ejecución final aprobó sin pruebas fallidas.

El [APK autorizado](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349/artifacts/16433614312) corresponde a `e0f76224d09cf8cc4d9b8a9c60e83cffa4305327` y caduca en GitHub el 17 de diciembre de 2026 a las 12:49:21 de Ecuador continental. SHA-256 del ZIP `46b6c9e36e92f444b0e3744439cc15c84748ffa5b666f963d559c3f2ee732339`. Su clave pública corresponde al firmante temporal de CI. El stack y el gateway se retiraron al terminar la prueba. Para repetirla fuera de CI se debe compilar un APK emparejado con un entorno sintético nuevo. [Preparación del ensayo físico](mobile-handoff.md#ensayo-físico-de-integración-pendiente)

## M2.4 · Compatibilidad y pruebas web

Las pruebas de M2.4 utilizan cuentas y datos sintéticos en Supabase desechable y conservan la evidencia nativa separada de M2.3. El [registro de M2.4](m24-validacion.md) enlaza cada ejecución, sus resultados y el artefacto de capturas. La aplicación web reutiliza la matriz y el guardado de asistencia. La validación física del Galaxy S21 Ultra y la futura integración del horario con Android se mantienen pendientes.

## M3 · Evidencia consolidada y prueba física aprobada

### Pruebas automatizadas aprobadas en CI

El candidato `3158c501488bdfb28faf070a14ecc1c306ca7d05` (`feature/m3-android-diseno`, base `455d0f3c0588cec576f9b5163c1f02a146312fa4`) fue aprobado en [la ejecución 49027371378](https://github.com/Pablojuk/gestion_docente/actions/runs/49027371378) sobre emulador Android 36 `x86_64` con páginas de 16 KiB (`PAGE_SIZE=16384`): verificación de alcance frente a `main`, TypeScript, build web y móvil, 38 pruebas académicas, compilación del APK `.authorized`, empaquetado, firma, alineación ZIP/ELF de 16 KiB (`arm64-v8a` y `x86_64`), escaneo de DEX/assets y suite instrumental (`PilotIntegratedUiTest` y regresiones contra Supabase desechable).

### Pruebas físicas confirmadas por el propietario (Samsung Galaxy S21 Ultra)

El 12 de diciembre de 2026 el propietario completó y aceptó la prueba física sobre la compilación privada reproducible de `3158c501488bdfb28faf070a14ecc1c306ca7d05` (`ec.gestiondocente.piloto.authorized`, APK SHA-256 `FBC20A4947862564D9763B8790BDC07FBBD59FB82E60B348C6E6406896F0DBDE`) en su Samsung Galaxy S21 Ultra (`SM-G998U`, Android 15 / API 35, páginas de memoria de **4 KiB**: `PAGE_SIZE=4096`), conectado por USB con `adb -d reverse tcp:54329 tcp:54329` al entorno Supabase desechable local en loopback con cuentas sintéticas (`mobile-qa-one@example.test` y `mobile-qa-two@example.test`).

| Caso verificado en dispositivo físico (4 KiB) | Resultado confirmado por el propietario |
|---|---|
| Inicio de sesión sintético y autorización offline | Aprobado con `mobile-qa-one@example.test` y firmante RSA efímero verificado contra su DER empaquetado. |
| Desbloqueo biométrico y Keystore | Aprobado con la credencial biométrica/dispositivo y apertura del almacén SQLCipher. |
| Navegación inferior, horario y calendario | Aprobados Inicio, Horario (agenda y calendario), Notas (consulta deshabilitada explicada) y Perfil. |
| Asistencia a pantalla completa y navegación `X` / `Atrás` | Aprobados apertura desde el detalle, cierre con `X` y `Atrás` y restauración de contexto. |
| Marcación `P`, `FI`, `AT`, `FJ`, observaciones y borrador cifrado | Aprobados ciclo de marcas, selector directo, observación y guardado en SQLCipher. |
| Recuperación sin conexión | Tras `adb -d reverse --remove tcp:54329` y `am force-stop`, el borrador cifrado se recuperó al desbloquear sin servidor. |
| Bloqueo automático (60 s) y manual | Confirmado el bloqueo automático a los 60 s y el bloqueo manual desde Configuración. |
| Recuperación de conectividad, cambio de cuenta y cierre de sesión | Tras restaurar el túnel, se revalidó la sesión, se probó `mobile-qa-two@example.test` con aislamiento de borradores y se cerró sesión limpiamente. |

### Verificaciones de 16 KiB, alcances pendientes y cierre del ensayo

- **Compatibilidad de 16 KiB**: verificada en la compilación local del APK mediante `zipalign -c -P 16 4` y `readelf -lW` sobre `libsqlcipher.so` (`arm64-v8a` y `x86_64`), además de la ejecución en emulador con `PAGE_SIZE=16384` en CI. La prueba física se realizó en un dispositivo con `PAGE_SIZE=4096`.
- **Pruebas de accesibilidad física pendientes**: quedan pendientes de verificación expresa en dispositivo físico la escala de texto, TalkBack, navegación por teclado y navegación por gestos frente a tres botones (su cobertura previa corresponde al diseño e instrumentación automatizada).
- **Funcionalidades académicas aún no integradas**: horario institucional conectado, clase actual y próxima, `Presente` sugerido, vigencias y nóminas reales, consulta académica de calificaciones en Notas y guardado oficial en el servidor.
- **Material criptográfico efímero**: al cierre del ensayo se retiraron el túnel ADB, los contenedores desechables y el firmante privado efímero. Para cualquier nuevo ensayo será necesario generar un nuevo firmante efímero y recompilar el APK correspondiente con su DER público.

### Requisito de desbloqueo biométrico para etapa posterior (no implementado en M3)

- Bloqueo después de 30 minutos de inactividad.
- Mantener el acceso mientras exista actividad legítima y autorización vigente.
- Bloqueo inmediato por cierre de sesión, cambio de cuenta o vencimiento de la autorización.
- Aplicar el bloqueo por revocación tan pronto como sea conocida por la aplicación.
- Protección del borrador cifrado ante interrupciones.
- Evaluar la política de bloqueo cuando la aplicación pasa a segundo plano.
- Mantener las restricciones de seguridad nativa.
