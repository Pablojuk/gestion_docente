# Respaldo y recuperación

## Alcance y separación

Acordar con Rectorado RPO, RTO, retención, custodios y frecuencia de simulacro. Comprobar en el Dashboard los backups y si existe PITR. Registrar destino, región y versión. Proteger los backups con acceso mínimo, cifrado y control de integridad. Excluirlos de Git y almacenamiento de pruebas compartido.

| Componente | Captura propuesta | Verificación en destino aislado |
|---|---|---|
| PostgreSQL | Backup lógico o administrado según el plan, catálogo de roles/ACL, migraciones y referencia del código. Guardar versión y hora de corte. | Comparar esquema, restricciones, índices, RLS, funciones, conteos permitidos y consistencia de revisiones. |
| Auth | Usar el procedimiento de clonado/restauración compatible con la modalidad del proyecto. Inventariar URLs permitidas, proveedores, SMTP, MFA, límites y recuperación. Los secretos se recrean en el destino. | Probar alta y perfil, inicio y expiración de sesión, reset con buzón de pruebas, roles y suspensión. Usar únicamente cuentas sintéticas para este ensayo. |
| Storage | Exportar objetos por API autorizada junto con manifiesto de nombre, bucket, MIME, tamaño y SHA-256. El respaldo de DB incluye metadata y no copia el archivo. | Restaurar objetos al bucket de pruebas y comprobar hashes, lectura autorizada y ACL. Verificar que las referencias a logos son resolubles. |
| Edge Functions | Guardar fuentes versionadas, metadata de versiones, verificación JWT, configuración y nombres de variables esperadas. Credenciales solo en un gestor autorizado. | Servir ambas funciones contra Auth/PostgREST aislados. Validar invocación autorizada/denegada y reanudación ante fallo parcial. |

## Simulacro obligatorio antes de cerrar A

1. Usar una copia desechable de la rama con Docker local o un proyecto Supabase de pruebas ya autorizado. Verificar que no esté vinculado al proyecto productivo. Desactivar entregas de correo reales y usar buzón de pruebas.
2. Registrar versión de CLI, contenedores y PostgreSQL. Inicializar la configuración de la copia con la CLI. Hacer `supabase start` y `supabase db reset --local --no-seed` exclusivamente en esa copia local desechable. Confirmar las 45 migraciones y comparar la salida de `scripts/backend-catalog.sql`. Revisar la diferencia de `private.handle_new_user()` prevista en la conciliación.
3. Configurar las Edge Functions con verificación JWT habilitada y variables exclusivamente del destino aislado. Incorporar fixtures de institución, roles, logos y flujos académicos sintéticos. Ejecutar salud de Auth, RLS, Storage, PostgREST y Edge.
4. Capturar un respaldo del stack de pruebas y recuperar en una segunda instancia aislada. Comprobar hashes de Storage, autenticación y funciones. Probar recuperar después de una actualización incompatible en staging, sin usar datos de producción. Cronometrar el ejercicio y documentar RPO/RTO observados.
5. Una vez acreditado el simulacro, planificar con Rectorado el procedimiento operativo. Las operaciones sobre producción, incluido cualquier respaldo de datos reales fuera de los mecanismos ya establecidos, restauración o cambio de configuración, requieren autorización.

**Evidencia de esta fase.** Restauración local de PostgreSQL 17.5 aprobada para el esquema y dos fixtures gestionados por la DB. No se acreditó todavía una restauración integral de los servicios gestionados. Este entorno carece de Docker y de un proyecto de staging confirmado. No se contrató infraestructura.

[Respaldo de Supabase](https://supabase.com/docs/guides/platform/backups) · [CLI local](https://supabase.com/docs/reference/cli/supabase-config)

## Ejecución aislada en Actions o Docker Desktop

El workflow `backend-isolated.yml` usa Ubuntu temporal y el stack local. GitHub exige que el archivo esté en la rama por defecto para habilitar el botón manual. Hasta contar con esa autorización, la solicitud manual se registra modificando exclusivamente `.github/backend-validation-request` en `fix/pre-mobile-security`. Ambas rutas están restringidas a esa rama.

Desde una copia sin vincular, con Node, Python 3 y Docker Desktop, ejecutar `bash scripts/backend-isolated.sh`. El script exige el proyecto local de pruebas, rechaza una instancia homónima y elimina su stack al salir. Conserva solo el resumen `backend-recovery-evidence.txt`. Captura filas sintéticas de Auth, roles y estudiantes mediante pg_dump, captura los bytes de Storage por su API y restaura tras inicializar de nuevo el stack. Los archivos temporales con las credenciales generadas en cada ejecución se eliminan al salir.

**Simulacro integral aprobado en GitHub Actions** [48326495652](https://github.com/Pablojuk/gestion_docente/actions/runs/48326495652). Se recreó el mismo stack temporal y se verificaron las identidades y roles sintéticos, la fila de estudiante, los permisos de lectura, las dos Edge Functions y el objeto de Storage. Se cotejó el catálogo con `cmp`. RPO/RTO productivos, frecuencia y custodia son decisiones operativas que aún debe aprobar Rectorado.
