# Transferencia de M2.1

## Punto de partida

Trabajar sobre `feature/mobile-offline-first`. El último código nativo validado de M2.1 es `5425c5975c60e205b5524e30aa5abb7486c811c0`, probado en [48451157987](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987). El ajuste final del workflow está en `8919cd8`. La revisión documental posterior registra el cierre. La base de M2.1 fue `619548265f0361edf0e76189577d287676b3cd74`. La evidencia y los resultados completos se conservan en [mobile-testing.md](mobile-testing.md).

## Archivos y dependencias

| Ubicación | Finalidad |
|---|---|
| `android/app/src/main/java/ec/gestiondocente/piloto/{AttendanceStore,DatabaseKeys,AttendanceLocalPlugin,MainActivity}.java` | Conexiones, alcance sintético, migración, clave envuelta por Keystore y puente Android. |
| `android/app/src/androidTest/java/ec/gestiondocente/piloto/AttendanceStoreTest.java` | Instrumentación de persistencia, rechazo de claves, aislamiento, migración y logs del puente. |
| `mobile/src/localAttendance.ts` | Interfaz tipada y adaptador Android, fuera de React. |
| `android/app/build.gradle`, `capacitor.config.ts` | SQLCipher Android Community 4.21.0, AndroidX SQLite 2.7.0 y configuración de diagnóstico Android en Capacitor 8.6.3. |
| `.github/workflows/mobile-m21-android.yml`, `tests/mobile/check_sqlcipher_apk.py` | Compilación web y Android, APK, ELF y emulador de 16 KiB con SDK 36 y Java 21. |
| `.github/workflows/mobile-m1.yml`, `docs/mobile-deployment.md` | M1 manual para evitar ejecutar iOS durante el piloto Android. |

El [diseño de almacenamiento](mobile-local-storage.md) incluye el motivo de descartar la API de secretos de SQLite Community para este alcance, las fuentes de compatibilidad y el modelo de claves.

## Continuación

**M2.1 completada en Android.** GitHub Actions verificó firma y ZIP/ELF a 16 KiB, instaló ambos APK en Android 36 y registró `PAGE_SIZE=16384` y `OK (4 tests)`. La prueba cubrió SQLCipher, Keystore, persistencia tras reapertura, aislamiento, migración y el log del puente con datos sintéticos. El [artefacto de depuración](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987/artifacts/16355919082) corresponde al commit validado.

**M2.2 aplazada.** Se conserva el proyecto iOS de M1. Las adaptaciones y pruebas pendientes quedan en la [hoja de ruta móvil](mobile-roadmap.md).

**M2.3 autorizada en Android.** El Bloque A parte de `300c519` y añade un APK de depuración para autenticación en línea, separado del piloto de almacenamiento. El código verificado está en `b985be35a1311aa809bc449916581adb75494650` y la ejecución [48455043698](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698) aprobó los dos APK y el ensayo integrado. El [flujo de autenticación](mobile-authentication.md) documenta el alcance. El avance posterior de autorización offline se registra abajo. Desbloqueo, reloj, almacenamiento seguro de sesión y apertura de bases reales quedan fuera del Bloque A.

### Continuación de los bloques B y C

El código de B está en `40613085a7f57e64e477196cdc517765eb1e3b09`. El emisor vive en `tests/mobile/pilot_permits.py` y reutiliza las verificaciones reales de `pilot_auth_server.py`. El APK de autenticación invoca `PilotDeviceKey` y `PilotOfflinePermit`. La ejecución [48458413869](https://github.com/Pablojuk/gestion_docente/actions/runs/48458413869) ejecuta el ensayo del emisor con Auth real, la prueba Android integrada y los vectores del verificador. El reintento cambia el orden de CI en `058a2e9`. La clave privada del emisor se genera en cada ejecución y solo se empaqueta su SPKI público.

B queda parcial por la regresión global de WebView. El último código ejercitado es `058a2e9e9a74c0f7500bc86408480960d4e8b6b2`. En el reintento aprobaron el emisor con Auth y PostgREST reales, el permiso integrado con Android Keystore y los vectores del verificador. El proceso se cerró al arrancar la prueba de registro de puentes del APK de autenticación. Se consumieron dos intentos. Para continuar, separar esa prueba de interfaz en una ejecución de instrumentación propia y obtener un diagnóstico de `logcat -b crash` en el emulador con datos sintéticos, sin registrar credenciales. Mantener la prueba y volver a verificar que el APK de autenticación no registra `AttendanceLocal`.

Cuando se retome C, diseñar continuidad monotónica, política de cierre del proceso, reinicio e invalidación antes de activar permisos reutilizables. Probar con referencias de tiempo normales y simuladas. El APK de autenticación debe conservar la separación de SQLite hasta las etapas posteriores.

## Cierre verificado del Bloque B

La ejecución global [48468805075](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075) aprobó el código `80f226b2bc7453709ce3057676a6f5b94320025b`. El fallo previo quedó reproducido en [48468109885](https://github.com/Pablojuk/gestion_docente/actions/runs/48468109885) con el backend apagado. Se estabilizó la ejecución con instrumentaciones aisladas, una prueba independiente del constructor de WebView y 4 GiB de RAM en la VM del emulador. Se desconocen la excepción o señal exactas del fallo anterior. [APK de autenticación de ensayo](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075/artifacts/16365152274).

C comienza desde esta revisión aprobada. Debe fijar una vigencia temporal nativa en el mismo arranque, verificar pérdida de continuidad y revocación y conservar cerrado el almacén del APK de autenticación.

## Cierre verificado del Bloque C

El código nativo y el flujo probados están en `e65694f572968fac9856aa7f69c33d778c8d2bf0`. [CI global de C](https://github.com/Pablojuk/gestion_docente/actions/runs/48470262892) · [APK de ensayo](https://github.com/Pablojuk/gestion_docente/actions/runs/48470262892/artifacts/16366390238). El commit de cierre de B, anterior a la implementación de C, es `94ffc33b175ce559a7c45a7e7d5231b2b8973d04`. La cabeza documental posterior en `feature/mobile-offline-first` contiene la evidencia completa.

- `PilotPermitTime.java` contiene el reloj nativo y el anclaje cifrado. `PilotOfflinePermit.java` valida el contrato firmado. `PilotAuthSession.java` acepta un anclaje solo tras una emisión en línea y gestiona su invalidación.
- `PilotPermitTimeTest.java` usa muestras de reloj simuladas con Keystore real. `PilotPermitLifecycleTest.java` prueba el ciclo real de Android desde el workflow. El resultado incluye cierre de proceso, cambio real de fecha y zona y reinicio de la VM. [Pruebas](mobile-testing.md) · [Diseño](mobile-offline-security.md)
- B y C están completados en el entorno desechable. Todavía no se autoriza abrir datos offline. El APK de autenticación mantiene el puente de almacenamiento fuera de la aplicación operativa. Requiere validaciones físicas y un diseño de servidor institucional antes de un uso real.

**Próxima decisión del propietario.** Autorizar en otra solicitud el Bloque D o priorizar primero un ensayo Android físico para contrastar el ciclo de vida y el acceso a Keystore. No se comenzó D.

## Cierre verificado del Bloque D

La rama `feature/mobile-offline-first` conserva el código probado `ec1d9faa9118654d4a4ff3fb4e407d7435410269` y esta documentación de cierre. [CI global](https://github.com/Pablojuk/gestion_docente/actions/runs/48475129588) · [APK autónomo](https://github.com/Pablojuk/gestion_docente/actions/runs/48475129588/artifacts/16367204155).

- `android/app/src/unlockShared/` contiene el coordinador del diálogo AndroidX y la clave Keystore por operación. `authPilot/` comprueba el permiso firmado, el ámbito y la vigencia. `unlockDiagnostic/` contiene la actividad autónoma. `PilotUnlockTest.java` usa la credencial real del emulador, con reloj simulado exclusivamente para acelerar el vencimiento.
- `mobile/src/pilotAuthentication.ts` y `PilotSignIn.tsx` ofrecen al piloto la consulta y el diálogo, sin conceder acceso académico. `android/app/build.gradle` fija Biometric 1.4.0, compilación 36.1, SDK objetivo 36 y mínimo 24. El [workflow Android](../.github/workflows/mobile-m21-android.yml) construye y verifica ambos APK nuevos.
- En emulador pasaron el rechazo criptográfico sin autenticar, la credencial válida, cancelación, credencial incorrecta, vencimiento durante el diálogo, bloqueo por pausa, pérdida de clave, logs y regresión B/C. El propietario confirmó el desbloqueo por huella el 10 de diciembre de 2026 con el APK autónomo instalado en el Galaxy S21 Ultra. El ensayo fue físico y manual. Siguen pendientes invalidación de claves por cambios biométricos, reinicio y suspensión prolongada. El diagnóstico no incluye SQLite.
- El APK integrado sigue separado de las claves y conexiones de SQLite. El diseño para ese enlace está en [Preparación para E](mobile-offline-security.md#preparación-para-e). E requiere autorización expresa.

## Bloque E · Integración y continuación

La implementación inicial está en `45666c1`. Reutiliza Auth, el permiso y el diálogo criptográfico del piloto. La variante `.authorized` contiene el puente `PilotAuthorizedAttendance` y captura su propia base y sus claves. El workflow [48548720744](https://github.com/Pablojuk/gestion_docente/actions/runs/48548720744) compila y prueba la variante con el emulador de 16 KiB y el stack desechable.

Para F, después de la autorización del propietario, proponer la persistencia nativa de la sesión remota, la rotación segura del refresh token y la reconciliación de sesiones revocadas sin mezclar sus secretos con los sobres de SQLite. El permiso y la sesión remota conservarán ciclos de vida separados.

La variante E depende del firmante y de las cuentas del entorno desechable de la ejecución. Un APK compilado en CI no constituye un diagnóstico autónomo equivalente al APK del Bloque D ni habilita una prueba física de E por sí solo. La huella confirmada en el Galaxy corresponde al diagnóstico D.

Último código probado de E `5cf2e9b084b688c778e816f9422d3c63b9171532`. La ejecución [48550040472](https://github.com/Pablojuk/gestion_docente/actions/runs/48550040472) queda como referencia para la migración, el guardado protegido y la reapertura sin gateway. [APK autorizado](https://github.com/Pablojuk/gestion_docente/actions/runs/48550040472/artifacts/16407443383) con vigencia hasta el 17 de diciembre a las 07:59:24 de Ecuador continental. El punto de continuación es la autorización de F y la definición de una prueba física reproducible de E con un entorno sintético. El alcance y las decisiones están en [Almacenamiento local](mobile-local-storage.md) y [Pruebas](mobile-testing.md).

## Bloque F · Continuación

El almacén `PilotSessionVault` y el flujo `PilotAuthSession` implementan la persistencia de la sesión y el cierre local. El código de F probado es `84b65cb4760646e443c705c440d0c3ebd14f8473`. La ejecución [48555697613](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613) aprobó la validación con Auth real, reconexión, reinicio y revocación del almacenamiento. El [APK de integración](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613/artifacts/16408869956) caduca el 17 de diciembre de 2026 a las 08:30:14 de Ecuador continental. Para una prueba física se necesita un emisor y un gateway sintéticos compatibles con el APK de esa prueba.

G continúa la verificación del ciclo de vida y el cambio de cuenta a partir de este cierre de F. [Modelo de seguridad](mobile-offline-security.md) · [Pruebas](mobile-testing.md)

## Bloque G · Continuidad Android

El alcance comprende revalidación de la sesión al volver al primer plano, al recuperar conectividad validada y periódicamente mientras la actividad está visible, cierre de la conexión al perder el permiso o la vigencia del desbloqueo, y traspaso de cuenta con autorización separada. Se mantiene el plazo de 60 segundos. La separación de las credenciales de F, del permiso offline y del material SQLCipher de E se conserva. [Modelo y evaluación de duración](mobile-offline-security.md#bloque-g--ciclo-de-vida-en-android)

G quedó verificado en el emulador Android 36 de 16 KiB. La prueba física sigue pendiente. Para retomar desde otra cuenta de ChatGPT Work, conectar GitHub a `Pablojuk/gestion_docente`, seleccionar `feature/mobile-offline-first` y leer esta sección, [Pruebas](mobile-testing.md#m23--bloque-g) y la [hoja de ruta](mobile-roadmap.md). Verificar que el historial contiene `a497d007042ba2060bbb4a9f5f1d63be707cecbe` y revisar la evidencia antes de repetir pruebas. Usar Supabase desechable y cuentas sintéticas. Para el teléfono, preparar un firmante y un gateway sintéticos emparejados con el APK. [CI 48559034011](https://github.com/Pablojuk/gestion_docente/actions/runs/48559034011)

## Bloque H · Punto de continuación

Trabajar desde `feature/mobile-offline-first` con el código verificado `e0f76224d09cf8cc4d9b8a9c60e83cffa4305327` y revisar el [registro de pruebas de H](mobile-testing.md#m23--bloque-h) y la [ejecución consolidada](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349). El flujo React se encuentra en `mobile/src/PilotSignIn.tsx` y `mobile/src/PilotAttendance.tsx`. La instrumentación `PilotIntegratedUiTest` recorre el formulario, la WebView, el puente y Android en Supabase desechable. El resultado nativo gobierna la autorización y la UI elimina el borrador visible al cerrar la conexión.

**Punto de cierre.** A a H completados en el piloto Android. Aprobaron 41 ejecuciones instrumentales y 38 pruebas académicas. El [APK](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349/artifacts/16433614312) corresponde al entorno temporal de CI.

Antes de iniciar M3 se requiere autorización expresa y acordar el plan de prueba física. Para la planificación de M3 usar las observaciones de H sobre el guardado frecuente y la reanudación tras cada bloqueo. El piloto aprobado sigue usando 60 segundos. El uso con datos reales o la distribución requieren aprobación y una vía de autenticación de servidor apta para producción, junto con pruebas físicas pertinentes.

### Ensayo físico de integración pendiente

1. En un anfitrión de laboratorio aislado, usar la revisión probada y los pasos del [workflow Android](../.github/workflows/mobile-m21-android.yml) para generar un firmante RSA temporal y preparar el stack Supabase desechable. Usar solo los fixtures sintéticos y las variables de la ejecución aislada. Mantener la clave pública DER en el directorio que se pasa como `mobilePermitTrustDir` y la clave privada en el anfitrión. Conservar el stack y el firmante durante la prueba.
2. Compilar la variante `-PmobileAuthorizedStorage=true` con ese DER. La prueba de empaquetado del workflow debe confirmar que el DER del APK coincide y que el destino es `ec.gestiondocente.piloto.authorized`. Instalar ese APK con ADB y abrir el túnel con `adb reverse tcp:54329 tcp:54329` en el teléfono conectado por USB. El APK de CI requiere su propio entorno emparejado. Para un ensayo nuevo generar otro APK con el firmante de ese ensayo.
3. Con una cuenta sintética, comprobar sesión, permiso, desbloqueo con Android, consulta y guardado. Retirar únicamente el túnel con `adb reverse --remove tcp:54329`, forzar el cierre con `adb shell am force-stop ec.gestiondocente.piloto.authorized`, volver a abrir, desbloquear y verificar el borrador. Restaurar el túnel y comprobar la revalidación. Repetir con bloqueo de pantalla, multiventana, suspensión prolongada, reinicio y cambio biométrico. Registrar el resultado de cada caso y la versión de Android. El reinicio y la pérdida de una referencia temporal exigen volver a emitir el permiso. Si una clave deja de ser utilizable, registrar el mensaje de recuperación y preservar el borrador cifrado.
4. Al terminar, cerrar sesión, retirar el túnel y detener el stack con el mecanismo de limpieza del workflow. Retirar el firmante efímero. Mantener cualquier evidencia privada sin contraseñas, tokens ni material de Keystore.

## Continuación de M2.4

Trabajar en `feature/admin-accounts-timetable`, derivada de `3737ba0f71f6b22b0346acedd1a80e000ec55124`. El último candidato Android de M2.3 sigue siendo `e0f76224d09cf8cc4d9b8a9c60e83cffa4305327`. M2.4 tiene una validación propia en la web y en Supabase desechable. Consultar el [registro de M2.4](m24-validacion.md), los [controles de cuentas](m24-cuentas-docentes.md) y el [flujo de jornadas y asistencia](m24-jornadas-horario-asistencia.md). Antes de continuar, verificar el HEAD de la rama, su ejecución y las validaciones pendientes. La integración con Android, la prueba física, la fusión, producción y M3 tienen autorizaciones separadas.

### Diagnóstico y continuación web

El fallo de Chromium en el correo confirmado se remonta a la discrepancia entre el origen web del ensayo y la lista de orígenes de la función de cuentas. La corrección de CI usa el origen local exacto y contrasta Auth, respuesta de la función y diálogo. Consultar el [registro de M2.4](m24-validacion.md) para el commit probado, la regresión final y cualquier validación pendiente. El punto de continuación de Android sigue siendo el piloto M2.3 descrito arriba.

**Cierre web de M2.4.** Código probado `2b0e136ce4d7cead213f132b595b3766179701dd`. [Regresión final aprobada](https://github.com/Pablojuk/gestion_docente/actions/runs/48625958712) · [Evidencia web](https://github.com/Pablojuk/gestion_docente/actions/runs/48625958712/artifacts/16446285425) · [Dictámenes y alcance](m24-validacion.md). La integración Android y su prueba física quedan pendientes. El piloto Android anterior conserva su propia evidencia. Cualquier avance a M3 o despliegue exige autorización expresa.

## Integración Android de M2.4.2

La continuidad está en `feature/mobile-m24-integration`, derivada de `99a9ddc`. El [diseño y registro de M2.4.2](m242-android.md) documenta el puente, la reconciliación y la futura prueba física. M2.4.1 conserva su aprobación en la web aislada. M2.4.3 y M3 requieren autorización expresa.

**M2.4.2 aprobada en Android aislado.** Código probado `410ae59d50a3b84d6ab59a43cc67d995fb33f332`. [GitHub Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48672780087) · [APK](https://github.com/Pablojuk/gestion_docente/actions/runs/48672780087/artifacts/16468983709) · [Dictamen y SHA-256](m242-android.md#cierre-de-la-integración-aislada). Para M2.4.3 obtener autorización y preparar un entorno sintético y un APK con firmante emparejado para el Galaxy S21 Ultra. La integración Android ya cuenta con evidencia aislada. La validación física y el despliegue conservan sus autorizaciones separadas.

## Preparación de la prueba física M2.4.3

La [guía para el Galaxy](m243-pruebas-fisicas.md) contiene el procedimiento sin software en la computadora, con Supabase desechable en Actions y Tailscale privado en el teléfono. Se aprobó la [compilación de verificación](https://github.com/Pablojuk/gestion_docente/actions/runs/48679522903). El punto de continuación es confirmar que el Galaxy está conectado y que los dos secretos del laboratorio están preparados en GitHub. Abrir la ventana mediante el archivo de activación en la rama autorizada. El APK funcional corresponde solo a una ejecución activa con su propio firmante.
