# Transferencia de M2.1

## Punto de partida

Trabajar sobre `feature/mobile-offline-first`. El último código nativo ensamblado es `c7f1e6116fb163a9d948453c6108c128a06882a4`. La revisión `268194125d9115a59fab4eee8a762f7ec2d757f8` modifica solo el flujo de CI y aprobó la compilación web y las 38 pruebas TypeScript. El commit documental posterior queda como cabeza de la rama. La base de M2.1 fue `619548265f0361edf0e76189577d287676b3cd74`. El código M1 se verificó en `1fa8dd2`. Los resultados comprobados y el último código probado están en [mobile-testing.md](mobile-testing.md).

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

Una futura sesión puede verificar primero el último run y usar el mismo workflow Android. La rama solo admite datos sintéticos. No activar M2.2, el backend de producción, los cambios en `main`, la publicación o la sincronización sin una autorización nueva.

**Resultado actual**. M2.1 parcial. El diseño mantiene las claves nativas y se ensamblaron el APK y la instrumentación en el intento 2 de [48437594895](https://github.com/Pablojuk/gestion_docente/actions/runs/48437594895/attempts/2). No se alcanzó la verificación del APK ni el arranque del emulador. [48438415868](https://github.com/Pablojuk/gestion_docente/actions/runs/48438415868) es la ejecución adecuada para reintentar. Se detuvo tras respuestas HTTP 429 de Maven Central.

**Próxima tarea concreta**. Una vez disponible Maven Central, reejecutar el trabajo de Android sobre `2681941`. Confirmar primero el artefacto y la alineación ZIP/ELF. Confirmar luego `PAGE_SIZE=16384` y `OK (4 tests)` en la instrumentación. Si el límite de Maven persiste en otra sesión autorizada, valorar cachear Gradle o usar la URL alternativa oficial de Maven Central con las mismas coordenadas, sin cambiar las versiones del producto. Registrar las comprobaciones nativas reales antes de cerrar M2.1.
