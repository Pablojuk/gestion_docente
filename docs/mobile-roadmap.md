# Hoja de ruta móvil

El 9 de diciembre de 2026, el propietario priorizó Android porque el personal docente actualmente no usa iPhone. Las implementaciones y pruebas de las próximas etapas se concentran en Android. El proyecto iOS de M1, su configuración de Capacitor, sus recursos y la evidencia de compilación para Simulator se conservan.

| Etapa | Alcance | Estado |
|---|---|---|
| M1 | Piloto multiplataforma sintético | Verificado para Android e iOS Simulator. Véase el [registro de pruebas](mobile-testing.md). |
| M2.1 | Almacenamiento cifrado en Android | Completada en Android con datos sintéticos. Véase el [diseño de almacenamiento](mobile-local-storage.md). |
| M2.2 | Almacenamiento cifrado en iOS | Aplazada. Deja de ser un requisito para avanzar con Android. |
| M2.3 | Autenticación y autorización offline en Android | Completada en el piloto Android aislado. Bloques A a H verificados en el emulador. Huella del Bloque D confirmada manualmente en el Galaxy S21 Ultra. Validación física de SQLite y del ciclo de vida pendiente. |
| M2.4 | Cuentas docentes, jornadas y horario con asistencia contextual | Rama web independiente con Supabase desechable. Véanse [evidencias y cobertura pendiente](m24-validacion.md). |
| M3 | Interfaz y experiencia de usuario móvil | Completada en el piloto Android sintético (`3158c501488bdfb28faf070a14ecc1c306ca7d05`, [CI 49027371378](https://github.com/Pablojuk/gestion_docente/actions/runs/49027371378)) y aprobada en prueba física (Galaxy S21 Ultra, 4 KiB). Quedan pendientes accesibilidad física, integraciones académicas y ampliar el desbloqueo biométrico a 30 min de inactividad en etapa posterior. Véanse [diseño M3](mobile-m3-android.md) y [pruebas](mobile-testing.md). |
| M4 | Sincronización automática de asistencia | CI aprobada y ensayo físico aceptado para continuar. Véanse las [comprobaciones físicas pendientes](mobile-m47-cierre-fisico.md). |
| M5 | Concurrencia, idempotencia y resolución de conflictos | Implementada y validada en CI. [Validación física pendiente](mobile-m56-prueba-fisica.md). |
| M6 | Calificaciones offline | Implementada y validada en CI. [Validación física pendiente](mobile-m56-prueba-fisica.md). |
| M7 | Documentos y funcionalidades nativas | Implementación Android y verificación automatizada de documentos. [Matriz documental](mobile-m7-documentos.md) |
| M8 | Preproducción Android y campaña física | Candidato Android y restauración Docker validados en CI. Campaña física pendiente. [Informe consolidado](mobile-m8-informe.md) |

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
