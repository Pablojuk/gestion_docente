# Compilación y distribución del piloto M1

| Destino | Comandos y alcance |
|---|---|
| Web | `npm ci` y `npm run build` producen `dist/` para la base actual de GitHub Pages. El flujo existente de producción permanece en su rama. |
| Piloto web | `npm run build:mobile` produce `dist-mobile/`. Se puede servir en HTTP local para revisión funcional. |
| Android | Runner `ubuntu-24.04`, Node 22, JDK 21 y SDK Android 36. `npm run mobile:sync -- android` seguido de `./gradlew --no-daemon assembleDebug` en `android/`. El APK se firma con la clave de depuración de cada runner. |
| iOS | Runner `macos-26`, Node 22, Xcode 26+ y SPM. `npm run mobile:sync -- ios` seguido de `xcodebuild` para `iphonesimulator` con firma desactivada. Produce `App.app` comprimida. |

El flujo M1 queda disponible en ejecución manual en `feature/mobile-offline-first`. M2.1 usa un flujo propio limitado a Android. El workflow valida el paquete local antes de archivar y conserva los artefactos siete días. Los resultados se registran en [mobile-testing.md](mobile-testing.md).

Las verificaciones móviles de las próximas etapas se centran en Android. Se conserva el flujo manual de M1 y su configuración para iOS. Las compilaciones iOS se reservan para cuando se retome esa plataforma o se autorice una comprobación específica. [Hoja de ruta móvil](mobile-roadmap.md)

El repositorio es público y los runners estándar Linux y macOS están cubiertos por GitHub Actions para repositorios públicos. `macos-26` es el runner estándar ARM64. Se evita activar runners grandes, cuentas comerciales, firma de distribución o publicación en tiendas. [Runners y condiciones](https://docs.github.com/en/actions/how-tos/write-workflows/choose-where-workflows-run/choose-the-runner-for-a-job) · [Disponibilidad de macOS 26](https://github.blog/changelog/2026-02-26-macos-26-is-now-generally-available-for-github-hosted-runners/)

El identificador provisional requerirá confirmación antes de registrar aplicaciones. El APK es de depuración y las actualizaciones entre APK de runners distintos pueden requerir desinstalación por diferencias de firma. El ZIP de iOS solo sirve para simulador. La firma de pruebas en dispositivos iOS y la distribución son trámites posteriores.

Toda publicación web sigue condicionada a verificar la identidad administrativa, contar con recuperación independiente, disponer de un respaldo real recuperable, comprobar la restauración y recibir autorización expresa. El procedimiento y las ocho migraciones pendientes están en el [plan de producción](audit/production-deployment-plan.md).

## Artefactos verificados

Disponibles desde [la ejecución 48434918135](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135) hasta el 16 de diciembre de 2026 a las 18:56 de Ecuador continental. La descarga puede requerir iniciar sesión en GitHub. La ejecución puede repetirse sobre el commit de código para regenerarlos.

| GitHub Actions | Contenido |
|---|---|
| [gestion-docente-m1-android-debug](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135/artifacts/16348619713) | ZIP con `app-debug.apk`. |
| [gestion-docente-m1-ios-simulator](https://github.com/Pablojuk/gestion_docente/actions/runs/48434918135/artifacts/16348223171) | ZIP de `App.app` para iOS Simulator ARM64, sin firma de dispositivo. |


## Artefactos de M2.1

| Ejecución | APK Android de depuración | Verificación |
|---|---|---|
| [48451157987](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987) | [Descargar APK verificado](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987/artifacts/16355919082) | Firma, bundle y ZIP/ELF de 16 KiB aprobados. Android 36 informó `PAGE_SIZE=16384`. Instrumentación `OK (4 tests)`. |
| [48438415868 · intento 2](https://github.com/Pablojuk/gestion_docente/actions/runs/48438415868/attempts/2) | [Descargar APK](https://github.com/Pablojuk/gestion_docente/actions/runs/48438415868/artifacts/16354384031) | Compilación y verificación ZIP/ELF del APK. El emulador se detuvo al crear el AVD. |

Los artefactos se generan con datos sintéticos y firma de depuración. El último artefacto vence el 17 de diciembre de 2026 a las 01:48 UTC. El resultado del emulador se registra en [mobile-testing.md](mobile-testing.md).

## APK de autenticación M2.3

El workflow Android genera la variante de depuración con `-PmobileAuthPilot=true` y el identificador `ec.gestiondocente.piloto.auth`. La conexión se limita al loopback con `adb reverse tcp:54329 tcp:54329` dentro del runner. El entorno Supabase local y las cuentas se crean por ejecución. El [APK de autenticación verificado](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698/artifacts/16357799147) corresponde a `b985be3`. Está disponible hasta el 16 de diciembre de 2026 a las 21:20 de Ecuador continental y requiere un entorno aislado equivalente para iniciar sesión. [Flujo y límites](mobile-authentication.md)
