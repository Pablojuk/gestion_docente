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

- Arranque en frío sin red, regreso físico de Android, pausa y reanudación, orientación, legibilidad y áreas seguras en ejecución nativa. Los artefactos se compilaron y verificaron. Quedan pendientes su instalación y ejecución en simulador o dispositivos.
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

**Estado de M2.1: parcialmente completada.** El APK y su paquete de pruebas se ensamblaron en CI en `c7f1e61`. Los segmentos ELF del AAR oficial de SQLCipher se comprobaron localmente en la nube para `arm64-v8a` y `x86_64` con alineación `0x4000`. Quedan pendientes la comprobación de alineación del APK final, la publicación del APK como artefacto de CI y la ejecución instrumental en un emulador que reporte `16384` bytes por página. Se detuvieron los intentos ante la recurrencia del límite de Maven Central.

Las pruebas nativas están implementadas y compiladas. Sus resultados permanecen pendientes para creación y lectura de la base cifrada, persistencia al reabrir, rechazo de clave inválida, rechazo por SQLite convencional, separación de ámbitos, conservación de borradores al migrar y observación de logs. La compatibilidad de iOS con esta etapa queda pendiente. No se volvió a ejecutar el simulacro de Supabase ni la regresión integral.
