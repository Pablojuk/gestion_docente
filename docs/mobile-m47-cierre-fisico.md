# M4.7 · Cierre físico aceptado para continuar el piloto

El propietario aceptó los resultados comunicados por Antigravity para continuar con el candidato Android `0ad377f62c631a0e2785883aa3268d3279a30b66`. El registro siguiente recoge la evidencia declarada por el propietario.

| Evidencia | Resultado |
| --- | --- |
| Equipo | Samsung Galaxy S21 Ultra SM-G998U, Android 15 (API 35), páginas de memoria de 4 KiB |
| Instalación | Instalación no destructiva del APK integral y recuperación de borradores |
| Reinicio real | La sincronización automática se recuperó después del reinicio físico |
| Asistencia oficial | Cuatro operaciones válidas sin duplicaciones. Se detectó un conflicto entre web y Android |
| Coherencia académica | Comprobada con certificados y cálculos académicos en el laboratorio |
| Cierre del laboratorio | Laboratorio limpiado y firmante privado efímero eliminado |
| Android de 16 KiB | Validado por empaquetado y emulador en [CI del candidato](https://github.com/Pablojuk/gestion_docente/actions/runs/49126492953) |

## Pendientes de la siguiente sesión física

1. Bloqueo tras exactamente 30 minutos de inactividad continua, con la pantalla encendida. El límite temporal pasó la instrumentación con reloj controlado.
2. TalkBack.
3. Teclado físico externo.
4. Migración física SQLCipher v3 a v4 con una misma cuenta y una base previa. El ensayo físico usó nuevas identidades sintéticas. La migración pasó la instrumentación.
5. Repetir la apertura e impresión del reporte de asistencia. Antigravity observó una vista en blanco con impresión deshabilitada aunque el HTML estaba generado.

El archivo de instrucciones adjunto consigna estos resultados. El informe original de Antigravity como archivo separado y sus evidencias no estaban disponibles en el material consultado.

## Diagnóstico dirigido del visor

El componente de vista previa espera la carga del iframe antes de habilitar la impresión. Ambas plantillas de asistencia cargaban una hoja de estilos de Google Fonts. Al mantener esa solicitud sin respuesta en Chromium, el reporte generado quedó con la impresión deshabilitada. Las plantillas usan ahora sus fuentes locales de respaldo. El mismo ensayo comprobó que las vistas trimestral y anual muestran el estudiante sintético y habilitan la impresión con las solicitudes externas bloqueadas. La prueba física del visor en el entorno original sigue pendiente.

Reproducción automatizada desde el repositorio, con Playwright y Chromium disponibles:

```bash
python3 tests/mobile/report_preview.py
```
