# Preparación futura de producción

**Publicación pendiente de autorización expresa.** El [plan de producción web](audit/production-deployment-plan.md) conserva las dependencias históricas y el protocolo de restauración. La rama de aceptación utiliza un gateway local y cuentas sintéticas. Para producción se necesita decidir y aprobar su infraestructura y la custodia institucional.

| Etapa | Criterio de avance |
| --- | --- |
| Autorización y corte | Aceptación física aprobada y autorización explícita sobre SHA, migraciones, ventana, responsables, tratamiento de datos y política de retorno. Comprobar titular administrativo y recuperación independiente. |
| Inventario | Cotejar historial remoto de migraciones con el candidato en una sesión privada y previamente autorizada. Revisar compatibilidad de web y móvil con las RPC de asistencia, conciliación y calificaciones. M7–M8 no añaden migraciones. |
| Recuperación previa | Respaldar PostgreSQL, Auth, RLS, objetos de Storage y configuraciones necesarias. Custodiar claves por separado y restaurar la copia bajo control en un destino independiente. Verificar acceso, catálogos, permisos, escritos confirmados y recuperación de servicios. |
| Servicios | Definir gateway definitivo con autenticación, TLS, validación JWT, operaciones idempotentes, auditoría y límites de tráfico. Definir emisor de permisos offline, rotación y revocación y custodia de claves. Verificar SMTP institucional y recuperación de contraseñas con retornos exactos. |
| Despliegue autorizado futuro | Pausar las escrituras afectadas tras aprobar punto de corte y retorno. Aplicar únicamente las migraciones conciliadas, desplegar RPC/Edge requeridas y comprobar la compatibilidad antes de publicar web o habilitar la variante móvil de producción. |
| Distribución | Aprobar el identificador, certificado de distribución y canal. Verificar política de firma, actualización y compatibilidad de esquema antes de distribuir. El APK de aceptación y sus claves constituyen un entorno distinto. |
| Monitorización y retorno | Medir errores de autenticación, revocación, latencia y colas, y vigilar recibos e invariantes sin registrar datos personales. Si falla una precondición, detener el paso siguiente. Favorecer corrección hacia adelante. Una restauración con escrituras posteriores requiere decisión explícita y conciliación del intervalo. |

La reversión de la app exige compatibilidad de firma, código y esquema. La reversión web requiere verificar que no reintroduce formas de escritura incompatibles. La renovación de permisos, el acceso por pérdida del equipo y el tratamiento de exportaciones fuera de la aplicación requieren responsables institucionales.

La política de protección de estudiantes, el plazo de permisos offline, los perfiles de acceso, el plan de restauración real y la distribución deben quedar aprobados por el propietario antes de incorporar datos reales.
