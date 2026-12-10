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
- M2.3 es la siguiente etapa, exclusivamente para Android. Su inicio queda pendiente del prompt específico del propietario.
- La [hoja de ruta móvil](mobile-roadmap.md) registra la secuencia, las condiciones de aislamiento y las adaptaciones pendientes para iOS.
