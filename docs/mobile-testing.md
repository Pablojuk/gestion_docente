# Verificación del piloto M1

La evidencia de [Fase 4](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757) cubre 90 pruebas, 24 combinaciones de certificados y la reconstrucción sintética de Supabase con 53 migraciones. M1 verifica la compilación y los contratos de TypeScript afectados. Los cambios se limitan a la entrada móvil, las plantillas, las dependencias de Capacitor, la compilación y las pruebas del piloto.

| Comprobación | Evidencia |
|---|---|
| Web | Build Vite y comprobación de base, JavaScript, estilos y logotipo. |
| Piloto web | Chromium y WebKit verifican el bundle compilado, los gestos, la navegación, la vigencia, las marcas explícitas, la consulta tras una desconexión y las rutas ajenas. |
| APK Android y app iOS | Los jobs compilan y comparan los archivos web empaquetados con el build, verifican que Capacitor use su origen local y buscan indicadores conocidos de credenciales o configuración Supabase. |
| Dispositivos | Pendiente validar arranque en frío sin red, pausa y retorno, atrás nativo, orientación, áreas seguras y legibilidad física. |
| Auth móvil y persistencia | Fuera de M1. Pendientes los retornos de acceso y recuperación, el cifrado, las migraciones locales y la sincronización. |

Los resultados de CI se añadirán una vez completada la ejecución.
