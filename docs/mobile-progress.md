# Avance móvil

- Rama `feature/mobile-offline-first` derivada de `6b04b879637e9cbaf77a2e8457c86ddb82cb7058`, cabeza de `refactor/pre-mobile-architecture` al crear el piloto. Los cambios desde el último código probado `9c7124f` hasta la base eran documentación.
- `capacitor.config.ts`, `android/` e `ios/` versionan la configuración y las plantillas nativas. Los bundles copiados se generan mediante `cap sync`.
- `vite.mobile.config.ts`, `mobile/`, `package*.json`, `tsconfig*.json` y `.gitignore` incorporan la entrada separada, la consulta sintética y las dependencias.
- `.github/workflows/mobile-m1.yml` y `tests/mobile/` versionan las comprobaciones web, del piloto y de integridad de paquetes.
- Los resultados de compilación y pruebas se registran en [mobile-testing.md](mobile-testing.md). Las decisiones para esta etapa quedan en [mobile-architecture.md](mobile-architecture.md).
## Cierre de M1 · 9 de diciembre de 2026

| Revisión | Resultado |
|---|---|
| [`1fa8dd2`](https://github.com/Pablojuk/gestion_docente/commit/1fa8dd2921567a577e0e1d5c02d599c831e29f43) | Implementación, proyectos nativos, flujo de Actions, pruebas y documentación inicial. |
| [Actions 48434918135](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135) | Build web, 38 pruebas académicas de TypeScript, Chromium, WebKit, APK de depuración y app iOS Simulator aprobados. |
| Revisión documental de cierre | Registra la evidencia de CI, los artefactos, el alcance de la verificación y la evaluación documental de un candidato SQLite para M2. |

La verificación de ramas confirmó que `main` seguía en `f9e5e8c7c71f283bfa546a6bdafefce7d6777022` y la rama de referencia en `6b04b879637e9cbaf77a2e8457c86ddb82cb7058`. La M1 queda disponible para revisión con datos sintéticos. La validación en dispositivos físicos sigue pendiente. M2.1 se autorizó después del cierre de M1.

## M2.1 · Almacenamiento cifrado Android

- [`65b4763`](https://github.com/Pablojuk/gestion_docente/commit/65b4763dbd90562359b912fef97c8a19ee77e88d) incorporó el almacén SQLCipher, la envoltura de claves con Keystore, el adaptador, las pruebas y el flujo Android.
- [`1e0c156`](https://github.com/Pablojuk/gestion_docente/commit/1e0c156c4d321736bbf18c9c4ba1e02537a558b2) declaró AndroidX SQLite en el classpath. La compilación de la aplicación Android se completó en esta revisión.
- [`c7f1e61`](https://github.com/Pablojuk/gestion_docente/commit/c7f1e6116fb163a9d948453c6108c128a06882a4) corrigió la importación de la excepción SQLite en la instrumentación.
- El alcance se limita a Android y datos sintéticos. El estado comprobado se registra en [mobile-testing.md](mobile-testing.md). La transferencia de sesión está en [mobile-handoff.md](mobile-handoff.md).
- [`2681941`](https://github.com/Pablojuk/gestion_docente/commit/268194125d9115a59fab4eee8a762f7ec2d757f8) limita el comando Gradle al módulo real de la app. El primer intento se detuvo al recibir HTTP 429 de Maven Central.
- El segundo intento de [48438415868](https://github.com/Pablojuk/gestion_docente/actions/runs/48438415868/attempts/2) compiló los dos paquetes Android. Se verificó y guardó el APK de depuración. El lanzador pasó una etiqueta incompatible al crear el dispositivo de 16 KiB.
- `7277d8c` ajustó el flujo para crear el emulador con comandos del SDK y registrar el tamaño de página del dispositivo. `0b28451` añadió caché de Gradle y configuró el endpoint alternativo oficial de Maven Central solo en CI. El código nativo y las versiones de sus dependencias quedaron iguales.
- `492e982` localizó las herramientas del SDK en el runner. `8919cd8` configuró el mismo directorio de AVD para las dos herramientas, exige que el emulador liste el dispositivo antes de arrancar y acota la espera si el proceso termina.
- [48450469904](https://github.com/Pablojuk/gestion_docente/actions/runs/48450469904) confirmó el arranque en 16 KiB y detectó un defecto real de apertura. `5425c59` corrigió únicamente la llamada al PRAGMA de logs de SQLCipher, que devuelve texto. Keystore, los parámetros de cifrado y las cuatro pruebas se conservaron.
- [48451157987](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987) verificó el commit `5425c59` con dos APK compilados, firma, ZIP/ELF de 16 KiB, arranque en Android 36 x86_64 y los cuatro casos instrumentales aprobados. Estado de M2.1 **completada para Android sintético**.

## Prioridad Android · 9 de diciembre de 2026

- Android concentra las implementaciones y pruebas móviles. M2.2 queda aplazada. Se conservan el proyecto iOS, sus configuraciones y la evidencia de M1.
- M2.3 fue autorizada después de esta decisión, exclusivamente para Android con cuentas y datos sintéticos.
- La [hoja de ruta móvil](mobile-roadmap.md) registra la secuencia, las condiciones de aislamiento y las adaptaciones pendientes para iOS.

## M2.3 · Inicio y evidencia física previa

El propietario reportó siete comprobaciones satisfactorias del APK M2.1 en el Samsung Galaxy S21 Ultra. Activó el modo avión y desactivó el Wi-Fi, cerró por completo la app, la abrió sin red, consultó las dos sesiones sintéticas, navegó con Atrás, minimizó y reanudó la app y comprobó que detectó el regreso de la conectividad. Son pruebas manuales reportadas por el propietario. El cifrado físico y la instrumentación no se evaluaron en ese ensayo.

El propietario observó contraste insuficiente en los iconos de las barras de estado y navegación sobre el fondo claro. La corrección queda para M3.

El Bloque A incorpora la autenticación real en línea del APK de depuración, la consulta de roles y asignaciones con el token del docente y su cierre de sesión. Commit de implementación `b2a616d`. Pasaron las comprobaciones locales de TypeScript, los builds web y móvil y las 38 pruebas académicas. La primera ejecución compiló ambos APK. El proceso del emulador terminó durante la prueba del puente de M2.1. La revisión `b985be3` agrega la institución sintética. La ejecución [48455043698](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698) verificó Android 36 a 16 KiB, cuatro pruebas de almacenamiento, un caso sin conexión al backend, tres pruebas de autenticación nativa y la revocación con Auth y PostgREST reales. [Autenticación](mobile-authentication.md) · [Pruebas](mobile-testing.md)

**Dictamen: M2.3 parcialmente completada.** Bloque A verificado en aislamiento. Los bloques B a G y los estados offline de la interfaz quedan pendientes. M3 permanece pendiente de aprobación.

## M2.3 · Bloque B

El commit `40613085a7f57e64e477196cdc517765eb1e3b09` añade la emisión JWS de prueba, el desafío de un solo uso, la prueba nativa de posesión y la validación nativa aislada. TypeScript y los controles estáticos pasaron. La prueba local del emisor verificó firma, alcance, duración y consumo único concurrente. La primera ejecución se detuvo durante la regresión WebView de M2.1. El reintento separa su ejecución del backend desechable. [Pruebas y resultados](mobile-testing.md)

**Bloque B parcial.** La emisión, la prueba de posesión con Keystore y la verificación nativa se aprobaron sobre `058a2e9e9a74c0f7500bc86408480960d4e8b6b2` en [48458413869](https://github.com/Pablojuk/gestion_docente/actions/runs/48458413869). El segundo intento falló al arrancar la WebView para verificar el registro de puentes. La suite global quedó sin aprobación. Se documenta el bloqueo para continuar sin gastar un tercer intento.

**Bloque C no iniciado.** Se concentra el presupuesto de esta sesión en cerrar la verificación del Bloque B. El prototipo no activa ni persiste un permiso offline. La siguiente implementación debe comenzar por el anclaje monotónico, la continuidad tras reapertura, el tratamiento de reinicios y la invalidación de permisos anteriores.

### Cierre del Bloque B

**Completado.** La suite global aprobó `80f226b` en [48468805075](https://github.com/Pablojuk/gestion_docente/actions/runs/48468805075). Se reprodujo el cierre sin Supabase, se aisló la prueba WebView, se añadió una sonda de plataforma y se ejecutó el emulador de 16 KiB con 4 GiB de RAM. Los registros iniciales carecían de señal o excepción que confirmara una causa de bajo nivel. Se conservaron y ampliaron las aserciones del puente; no cambió el código de autenticación del APK. Se habilita el trabajo de C en la rama piloto.

### Cierre del Bloque C

**Completado en CI para Android sintético.** La implementación comenzó tras registrar el cierre de B en `94ffc33`. [48470262892](https://github.com/Pablojuk/gestion_docente/actions/runs/48470262892) verificó `e65694f` con el reloj monotónico, la protección Keystore, el rechazo de referencias anteriores, cambios reales en la fecha y la zona horaria de la VM, reapertura del proceso y nueva validación en línea obligatoria tras reinicio. La autenticación y la consulta de vigencia quedan separadas del acceso a SQLite. La evidencia física y los bloques D a H siguen pendientes. [Transferencia](mobile-handoff.md) · [Pruebas](mobile-testing.md)

## M2.3 · Cierre del Bloque D

**Completado en el piloto Android.** [48475129588](https://github.com/Pablojuk/gestion_docente/actions/runs/48475129588) verificó `ec1d9fa` con el diálogo y una credencial reales del emulador, cifrado AES-GCM por operación y protección de la vigencia. Aprobó 27 ejecuciones instrumentales y 38 pruebas TypeScript. El APK autónomo arrancó y pasó los controles de separación. El 10 de diciembre de 2026 el propietario confirmó manualmente el desbloqueo por huella en el Galaxy S21 Ultra con ese APK autónomo. Siguen pendientes las pruebas físicas de invalidación de claves por cambios biométricos, reinicio y suspensión prolongada. La comprobación no cubrió SQLCipher. [Pruebas](mobile-testing.md) · [Transferencia](mobile-handoff.md)

- `69c4e9d` implementó el desbloqueo nativo y el APK separado.
- `d06e368` corrigió la lectura del fixture Android y añadió el arranque y la comprobación de permiso de red del diagnóstico.
- `392c64a` conservó la reutilización de caché de Gradle y usó un [espejo público de Maven Central](https://docs.cloud.google.com/docs/buildpacks/java#google-cloud-hosted-maven-central-mirror).
- `ec1d9fa` separó el vencimiento y el recorrido de credencial en instrumentaciones independientes. Los controles de B y C se conservaron. E queda pendiente de autorización.

## M2.3 · Bloque E

La variante de almacenamiento autorizado quedó implementada inicialmente en `45666c1`. Se añadió el descifrado autenticado de la clave SQLCipher, la transición de envolturas, la comprobación nativa de alcance por sesión y matrícula y el cierre de conexiones. Las pruebas en el entorno desechable están en [48548720744](https://github.com/Pablojuk/gestion_docente/actions/runs/48548720744).

**Bloque E completado en el piloto Android.** Código probado `5cf2e9b084b688c778e816f9422d3c63b9171532`. [CI 48550040472](https://github.com/Pablojuk/gestion_docente/actions/runs/48550040472) aprobó las dos pruebas de integración de E y las regresiones. El primer intento se detuvo al repetir el diálogo. El segundo reutilizó el coordinador, acotó el tiempo de espera y verificó la reapertura tras detener el proceso y retirar el gateway. Se conserva la versión de diagnóstico D. F queda pendiente de autorización.

## M2.3 · Bloque F

**Bloque F completado en el piloto Android.** El código `84b65cb4760646e443c705c440d0c3ebd14f8473` aprobó 36 ejecuciones instrumentales y 38 pruebas académicas. Se verificaron la rotación con Auth real, recuperación tras cierre del proceso y reinicio, revocación y cierre local sin gateway. El APK de integración conserva sus requisitos de entorno sintético. [CI 48555697613](https://github.com/Pablojuk/gestion_docente/actions/runs/48555697613) · [Registro de pruebas](mobile-testing.md)

## M2.3 · Bloque G

**Bloque G implementado y verificado en el piloto Android emulado.** Incorpora revalidación nativa al reanudar y al detectar conectividad validada, cierre de conexiones al pausar o bloquear la pantalla, y expiración nativa de hasta 60 segundos. El código `a497d007042ba2060bbb4a9f5f1d63be707cecbe` aprobó 37 ejecuciones instrumentales y 38 pruebas académicas. Se verificó con una sesión real aislada que el acceso se cierra tras revocarla y que el propietario recupera su borrador cifrado después de reautenticarse. La validación física de G sigue pendiente. [CI 48559034011](https://github.com/Pablojuk/gestion_docente/actions/runs/48559034011) · [Registro de pruebas](mobile-testing.md#m23--bloque-g)

## M2.3 · Bloque H

**Bloque H completado y M2.3 completada en el piloto Android aislado.** Los bloques A a G conservan sus evidencias. El código `e0f76224d09cf8cc4d9b8a9c60e83cffa4305327` aprobó 41 ejecuciones instrumentales y 38 pruebas académicas. Las cuatro nuevas recorrieron el formulario real, el acceso cifrado, la recuperación sin servidor, la revocación, el cambio de cuenta, el cierre y los vencimientos. La prueba física integral queda pendiente. [CI 48606403349](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349) · [Registro de pruebas](mobile-testing.md#m23--bloque-h)

M3 requiere autorización expresa. El alcance técnico aprobado sigue limitado a Android y datos sintéticos. [Continuación](mobile-handoff.md#bloque-h--punto-de-continuación)

## M2.4 · Cuentas docentes, jornadas y horario

La rama de trabajo independiente contiene el directorio administrativo, el versionado de horarios y la entrada de asistencia por clase. El [registro de M2.4](m24-validacion.md) recoge commits, evidencias y cobertura pendiente por bloque. La prueba física de Android y el despliegue productivo mantienen sus requisitos.

## M3 · Diseño Android y prueba física aprobada

- **Candidato aprobado en CI**: `3158c501488bdfb28faf070a14ecc1c306ca7d05` en `feature/m3-android-diseno` (base `455d0f3c0588cec576f9b5163c1f02a146312fa4`), verificado en [49027371378](https://github.com/Pablojuk/gestion_docente/actions/runs/49027371378) con emulador Android 36 de 16 KiB (`PAGE_SIZE=16384`).
- **Compilación privada local**: APK `ec.gestiondocente.piloto.authorized` (SHA-256 `FBC20A4947862564D9763B8790BDC07FBBD59FB82E60B348C6E6406896F0DBDE`), verificado con `zipalign -c -P 16 4`, `readelf -lW` (16 KiB en `arm64-v8a` y `x86_64`), `apksigner` y correspondencia de DER público.
- **Prueba física confirmada por el propietario (12 de diciembre de 2026)**: Samsung Galaxy S21 Ultra (`SM-G998U`, Android 15 / API 35, `PAGE_SIZE=4096`) con cuentas sintéticas en loopback (`127.0.0.1:54329`). Aprobados inicio de sesión, desbloqueo biométrico/Keystore, navegación inferior, horario/calendario, asistencia a pantalla completa, `X`/`Atrás`, marcación `P/FI/AT/FJ`, observaciones, recuperación del borrador cifrado sin conexión, bloqueo a 60 s y manual, recuperación de conectividad, cambio de cuenta y cierre de sesión.
- **Pendientes declarados**: pruebas físicas de accesibilidad (escala de texto, TalkBack, teclado, gestos/tres botones) e integraciones académicas en servidor (horario real, `Presente` sugerido, vigencias, calificaciones y guardado oficial).
- **Cierre de material efímero**: retirado el firmante privado efímero; un nuevo ensayo exige generar otro firmante y recompilar su APK.
- **Requisito futuro registrado (sin implementar en M3)**: ampliar el desbloqueo biométrico a 30 minutos de inactividad conservando actividad legítima, bloqueo inmediato por cierre de sesión, cambio de cuenta, vencimiento y revocación conocida, protección del borrador ante interrupciones, evaluación en segundo plano y controles nativos. Véanse [mobile-testing.md](mobile-testing.md) y [mobile-m3-android.md](mobile-m3-android.md).

## M4.7 · Ensayo físico aceptado para continuar

El propietario aceptó el ensayo del candidato integral en el Galaxy S21 Ultra, con las salvedades del [registro de cierre físico](mobile-m47-cierre-fisico.md). Los pendientes físicos se incorporan a la única sesión física posterior de M5 y M6.


## M5 y M6 · Candidato validado en CI

La rama `feature/m5-m6-integracion-academica` produjo el candidato `6561a68c623d738d86a5ed9a0ed08e3527e4cd9c`, con 93 pruebas aprobadas y 0 fallidas en la [ejecución 49156249634](https://github.com/Pablojuk/gestion_docente/actions/runs/49156249634). Se verificaron el emulador de 16 KiB y 0 artefactos. El [cierre de M5 y M6](mobile-m56-continuidad.md) registra qué aprobó CI y conserva las incidencias de los intentos anteriores. La [validación física única con Antigravity](mobile-m56-prueba-fisica.md) sigue pendiente.

## Continuidad M7 y M8 · Preproducción Android

La rama `feature/m7-m8-preproduccion-integral` parte del cierre `f1c4cb9332e3d797953be17d4adb5235dacee9a6` y conserva la evidencia base de 95 pruebas de M5 y M6. El [informe consolidado](mobile-m8-informe.md) registra la ejecución integral [49288408374](https://github.com/Pablojuk/gestion_docente/actions/runs/49288408374) de `67c6ad1a3c96dc5083ed7f8c11c8b5a643ab4899`. Aprobaron 114 pruebas contabilizadas, Android 36 de 16 KiB, PDF y Excel, y respaldo y restauración en Docker. Se registraron cero artefactos. La aceptación física se concentra en una sola [campaña de varios días](mobile-m8-aceptacion-fisica.md).
