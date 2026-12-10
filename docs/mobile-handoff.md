# Transferencia de M2.1

## Punto de partida

Trabajar sobre `feature/mobile-offline-first`. El último código nativo validado es `5425c5975c60e205b5524e30aa5abb7486c811c0`, probado en [48451157987](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987). El ajuste final del workflow está en `8919cd8`. La revisión documental posterior registra el cierre. La base de M2.1 fue `619548265f0361edf0e76189577d287676b3cd74`. La evidencia y los resultados completos se conservan en [mobile-testing.md](mobile-testing.md).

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

**M2.3 autorizada en Android.** El Bloque A parte de `300c519` y añade un APK de depuración para autenticación en línea, separado del piloto de almacenamiento. El código verificado está en `b985be35a1311aa809bc449916581adb75494650` y la ejecución [48455043698](https://github.com/Pablojuk/gestion_docente/actions/runs/48455043698) aprobó los dos APK y el ensayo integrado. El [flujo de autenticación](mobile-authentication.md) documenta el alcance. El siguiente punto es el Bloque B, emisión y validación de una autorización offline firmada. Desbloqueo, reloj, almacenamiento seguro de sesión y apertura de bases reales quedan fuera del Bloque A.
