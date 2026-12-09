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
