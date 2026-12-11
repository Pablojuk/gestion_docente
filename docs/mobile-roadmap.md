# Hoja de ruta móvil

El 9 de diciembre de 2026, el propietario priorizó Android porque el personal docente actualmente no usa iPhone. Las implementaciones y pruebas de las próximas etapas se concentran en Android. El proyecto iOS de M1, su configuración de Capacitor, sus recursos y la evidencia de compilación para Simulator se conservan.

| Etapa | Alcance | Estado |
|---|---|---|
| M1 | Piloto multiplataforma sintético | Verificado para Android e iOS Simulator. Véase el [registro de pruebas](mobile-testing.md). |
| M2.1 | Almacenamiento cifrado en Android | Completada en Android con datos sintéticos. Véase el [diseño de almacenamiento](mobile-local-storage.md). |
| M2.2 | Almacenamiento cifrado en iOS | Aplazada. Deja de ser un requisito para avanzar con Android. |
| M2.3 | Autenticación y autorización offline en Android | Completada en el piloto Android aislado. Bloques A a H verificados en el emulador. Huella del Bloque D confirmada manualmente en el Galaxy S21 Ultra. Validación física de SQLite y del ciclo de vida pendiente. |
| M2.4.1 | Cuentas docentes, jornadas y horario en web | Completada con Supabase desechable. [Evidencia](m24-validacion.md). |
| M2.4.2 | Integración técnica de M2.4 con Android | Aprobada en el emulador Android con datos sintéticos. [Diseño, evidencia y APK](m242-android.md). |
| M2.4.3 | Validación física de la integración | Preparación del laboratorio autorizada. Compilación de verificación aprobada. El ensayo físico queda pendiente. [Laboratorio privado y guía](m243-pruebas-fisicas.md). |
| M3 | Interfaz y experiencia de usuario móvil | Prevista para Android. Requiere autorización expresa, revisión de la evidencia de H y planificación de la prueba física. |
| M4 | Sincronización automática de asistencia | Prevista para Android. |
| M5 | Concurrencia, idempotencia y resolución de conflictos | Prevista para Android y sus integraciones con el servidor. |
| M6 | Calificaciones offline | Prevista para Android. |
| M7 | Documentos y funcionalidades nativas | Prevista para Android. |
| M8 | Pruebas físicas y distribución | Prevista para Android. |

## Límites de la arquitectura

- Los contratos TypeScript, las reglas de negocio y los modelos compartidos deben poder usarse desde cualquiera de las plataformas. El código que usa APIs de Android queda en adaptadores y plugins nativos, detrás de esos contratos.
- El piloto sigue aislado y utiliza datos sintéticos. Se conservan las restricciones de seguridad y los permisos institucionales previamente aprobados. La incorporación de datos reales, los cambios a producción y la publicación requieren las autorizaciones correspondientes.
- Las verificaciones móviles ordinarias se ejecutan en Android. El flujo iOS de M1 queda disponible con su configuración histórica. Véase la [guía de compilación](mobile-deployment.md).

## Adaptaciones pendientes para iOS

- Implementar un adaptador para los contratos de persistencia y un almacén cifrado con claves bajo control nativo de iOS, protegidas mediante Keychain y aisladas por institución y usuario.
- Validar persistencia tras reapertura, migraciones, rechazo de claves incorrectas, aislamiento y ausencia de claves en los logs y en el puente JavaScript.
- Adaptar los servicios de autenticación, desbloqueo, ciclo de vida y conectividad que surjan de las etapas Android. Reutilizar los contratos y las reglas compartidas y validar los mecanismos específicos de iOS.
- Verificar la implementación en Simulator y en un dispositivo físico antes de considerar su distribución.

El estado y las evidencias se registran en [Avance móvil](mobile-progress.md).
