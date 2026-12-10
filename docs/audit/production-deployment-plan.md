# Plan de actualización web coordinada · Fase 5

**Estado: NO APROBADO para publicar.** Producción web de referencia `main` en `f9e5e8c`. Candidato funcional `9c7124f` de `refactor/pre-mobile-architecture`. `0173eaf` y la actualización de Fase 5 aportan documentación. La [ejecución integral del candidato](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757) usó únicamente datos sintéticos.

## Historial verificado

El 9 de diciembre de 2026 se consultó en modo de solo lectura el registro de migraciones del proyecto productivo. Sus **45 versiones** coinciden en orden con las primeras 45 de las **53** versionadas. Hay ocho versiones pendientes y ninguna versión remota ausente del repertorio local. El cotejo actual es por versión. La comparación de SQL previa conserva sus [dos reconstrucciones con configuración sensible excluida](migration-reconciliation.md). Mantenerlas como excepciones, sin reejecutar el historial ni reparar sus registros para simular paridad.

Las fases 3 y 4 agregan regresión, cambios de consulta y carga web, vigencias de matrícula y una corrección de altas con código automático. No requieren una aplicación móvil. La autorización de DOC-01 y la autorización parcial de ACA-03 se mantienen según [las decisiones académicas](academic-decisions.md).

## Requisitos obligatorios antes de iniciar

| Control | Evidencia mínima que debe quedar en custodia institucional |
|---|---|
| Identidad administrativa verificada | El titular confirma su identidad y contrasta en privado el UUID de una sesión vigente con Auth confirmado, perfil y rol `admin_general` activo, sin bloqueo ni cambio de contraseña obligatorio pendiente. Comprobar un inicio de sesión independiente. Registrar el resultado y el responsable, sin identificadores personales en Git. |
| Vía de recuperación independiente | Un segundo operador o canal autorizado demuestra que puede recuperar el acceso, incluso si falla la sesión principal. Confirmar acceso de custodia a Auth y al Dashboard por separado. |
| Respaldo real recuperable | Punto de corte y copia cifrada de PostgreSQL, Auth, roles, permisos e historial de migraciones, con objetos de Storage exportados por separado y huellas verificables. Inventariar versiones Edge, JWT, ajustes de Auth y configuración necesaria. Custodiar los secretos en su gestor. Registrar responsables, ubicación, alcance y objetivos de recuperación. |
| Restauración comprobada | Restaurar la copia real en un destino separado y autorizado fuera de GitHub, Actions y entornos de IA. Verificar catálogo y datos mediante comprobaciones privadas, acceso y permisos con cuentas controladas, integridad de objetos y compatibilidad Edge y del frontend. Registrar resultados agregados y tiempos. |
| Autorización expresa | El propietario aprueba el candidato exacto, la ventana, las ocho migraciones, las dos Edge Functions, la fusión/publicación coordinada, el alcance de la recuperación y el criterio para reabrir operaciones. |

El simulacro con 53 migraciones acredita el procedimiento con datos sintéticos. La restauración de datos de producción sigue pendiente. El plan anterior documentó una sola cuenta administrativa general operativa y ausencia de TOTP verificado en esa cuenta. La Fase 5 cotejó el historial de migraciones y dejó esas observaciones de Auth pendientes de confirmación privada. [Custodia y recuperación](backup-recovery.md) · [Backups de Supabase](https://supabase.com/docs/guides/platform/backups)

Antes de programar la ventana, acordar el tratamiento de los grupos con matrícula activa sin fecha efectiva verificada. Esas matrículas conservarán sus marcas históricas explícitas y no generarán marcas nuevas hasta confirmar una vigencia. Identificar y priorizar los grupos en un entorno autorizado, registrar solo resultados agregados y decidir quién verifica cada fecha. Mantener aparte cualquier revisión retrospectiva de marcas previas.

Verificar ajustes hospedados de expiración, redirecciones, SMTP y origen exacto de Edge. Resolver cambios de contraseña obligatorios pendientes e inventariar enlaces vigentes sin guardar tokens. MFA administrativo, protección contra contraseñas comprometidas, duración de sesión hospedada y cron de depuración se gestionan con verificación de capacidad del plan y aprobación separada. [Sesiones de Supabase](https://supabase.com/docs/guides/auth/sessions)

## Orden y dependencias

| Orden | Versión pendiente | Dependencia | Riesgo y control |
|---|---|---|---|
| 1 | `20261209143037_evitar_roles_automaticos_en_alta` | 45 históricas y administrador general operativo | La precondición puede abortar. Verificar titular y recuperación antes de activar este cambio de alta. |
| 2 | `20261209144142_limitar_lectura_matriculas_contexto` | Contexto de matrícula y roles vigentes | Cambia visibilidad por grupo y período. Contrastar docente, administrador y acceso histórico autorizado. |
| 3 | `20261209144612_certificados_instantanea_servidor` | Lectura de matrícula y datos documentales | Cambia de emisión HTML a instantánea estructurada. Pausar emisión mientras coexistan versiones. |
| 4 | `20261209204351_certificados_elemental` | Instantáneas del paso 3 | Amplía certificados a 2.º–4.º de EGB según DOC-01. Comprobar resultados y plantilla aprobada. |
| 5 | `20261209204513_vigencia_enlaces_temporales` | Contratos de enlaces y certificados de los pasos 3–4 | Extiende vigencia y revocación. Programar limpieza automática solo con aprobación separada. |
| 6 | `20261209204521_operaciones_administrativas_y_sesiones` | Identidad, Auth y roles de los pasos anteriores | Introduce operaciones y verificación de sesión. Coordinar ambas Edge Functions, frontend y recuperación. |
| 7 | `20261209225556_vigencias_asistencia_matricula` | Matrículas, sesiones de asistencia, permisos y enlaces de los pasos 2–6 | Crea vigencias y cambia las firmas de escritura de matrícula. Conserva datos y deja las fechas históricas desconocidas. Cerrar escrituras de clientes antiguos. |
| 8 | `20261209231228_acotar_actualizacion_contador_estudiante` | Contador singleton de códigos del historial previo | Acota la escritura del contador bajo safeupdate. Aplicarla antes de reabrir altas individuales, grupales y Excel. |

## Ventana futura

1. Congelar el candidato exacto. Usar, solo en la ventana autorizada, un checkout separado a cargo del operador. Con la versión de CLI aprobada, comprobar el historial y su vista previa de cambios, incluidos `supabase migration list --linked` y `supabase db push --dry-run` si la versión instalada admite esas opciones. La vista previa debe listar exactamente estas ocho versiones y ningún cambio histórico. [Referencia de CLI](https://supabase.com/docs/reference/cli/supabase-config)
2. Avisar y pausar altas, importaciones, retiros, traslados, marcas de asistencia, cierres, emisiones y operaciones administrativas afectadas. Controlar también consumidores API y sesiones abiertas de revisiones antiguas. Confirmar punto de corte, ausencia de escrituras en vuelo, copia recuperable y criterios de retorno.
3. Aplicar las ocho pendientes en el orden indicado y registrar individualmente el resultado. Tras las versiones administrativas, verificar acceso del titular, preservación de roles y visibilidad por contexto. Tras la de vigencias, comprobar disponibilidad de RPC y plan de confirmación de fechas activas. Verificar la versión del contador antes de probar altas con código automático.
4. Coordinar `account-management` y `provision-teacher` del mismo candidato con JWT y variables hospedadas aprobadas. Publicar el frontend aprobado solo después de validar el contrato y recibir autorización de publicación. El frontend anterior pierde la emisión HTML en el paso 3 y los contratos de matrícula sin fecha en el paso 7. Las copias de navegador antiguas no deben retomar esas escrituras.
5. Verificar en una sesión nueva y otra docente el acceso, permisos, escritura fechada, traslado con historial, certificados de niveles autorizados, vencimiento y revocación de enlaces, PDF, Excel y compilación servida sin caché. Usar fixtures productivos solamente con autorización expresa y un procedimiento de custodia acordado. Reabrir operaciones por alcance una vez acepte el propietario.

## Aborto, corrección y reversión

- Cancelar antes de aplicar si falla identidad, recuperación, respaldo, restauración, autorización, inventario, compatibilidad o vista previa. Si el historial remoto cambia, volver a conciliar. Tras comenzar, detener el paso siguiente ante fallos de acceso, permisos, migración, cálculo o escritura fechada.
- Conservar el historial aplicado. Favorecer una corrección hacia adelante que retenga controles de identidad, RLS, instantáneas y fechas confirmadas. El ajuste del contador no requiere reescribir códigos existentes. Mantener preservadas las vigencias nuevas y su vínculo con asistencia. Una reversión de frontend o Edge requiere una combinación probada compatible con las RPC y las instantáneas existentes. `f9e5e8c` sirve como referencia previa, con incompatibilidades después de los pasos 3 y 7.
- Una restauración real exige aprobación explícita del punto de corte. Primero verificarla en el destino de recuperación. Si hubo escrituras posteriores, detener cambios de tráfico hasta identificar, custodiar y conciliar altas, vigencias, marcas, cierres y documentos del intervalo. El propietario debe aceptar cualquier pérdida inevitable. El plan evita borrar vigencias, volver a permisos históricos, reactivar el emisor HTML o modificar el libro de migraciones como atajo.
- Si falla el acceso administrativo, usar el canal de recuperación verificado. Cotejar identidad fuera de banda y verificar el acceso recuperado en una sesión independiente antes de retomar operaciones.

## Candidato futuro M2.4

Este apartado extiende el inventario de la rama de desarrollo. La última observación de producción sigue siendo el cotejo histórico de 45 versiones del 9 de diciembre de 2026. La rama candidata de M2.4 contiene 57 migraciones. Si una nueva lectura autorizada confirma aquellas 45, la diferencia sería de 12, con ocho de la Fase 5 y estas cuatro, en orden.

| Orden | Versión | Dependencia y comprobación |
| --- | --- | --- |
| 9 | `20261210151000_directorio_cuentas_docentes` | Auth, roles y sesiones previas. Coordinar la función `account-management`, correo SMTP, doble confirmación de cambios y el retorno de recuperación. |
| 10 | `20261210152000_jornadas_versionadas` | Períodos lectivos, permisos administrativos y fechas institucionales. Revisar configuraciones, validación e historial. |
| 11 | `20261210153000_horarios_docentes` | Jornadas, asignaciones y sesiones previas. Revisar conflictos, codocencia e historial con fixtures sintéticos. |
| 12 | `20261210154000_asistencia_desde_horario` | Horarios, vigencias de matrícula, sesión única y revisión canónica. Verificar las dos entradas y documentos. |

En caso de fallo posterior al despliegue del candidato, suspender las escrituras afectadas y evaluar qué cambios se confirmaron. La reversión coordinada del frontend y las Edge Functions devuelve los puntos de entrada disponibles si se verificó compatibilidad. Evitar borrar tablas, marcas, jornadas históricas o migraciones registradas como reacción automática. Una restauración integral requiere un respaldo verificado y evaluar las operaciones que se registraron desde que se generó. El estado de Auth y el correo enviado requieren conciliación independiente cuando una operación cruza servicios.

Se conservan como bloqueantes la identidad administrativa verificada, una vía independiente de recuperación, un respaldo real recuperable, una restauración comprobada y la autorización expresa sobre el candidato exacto. Véase el [registro de validación M2.4](../m24-validacion.md).
