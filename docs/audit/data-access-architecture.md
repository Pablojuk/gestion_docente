# Acceso a datos · piloto de asistencia

El piloto mantiene los componentes y las plantillas institucionales. La matriz consume los resultados tipados de [repository.ts](../../src/features/asistencia/repository.ts). La decisión sobre si una marca aplica se confirma en PostgreSQL. TypeScript reproduce la clasificación para la presentación, los archivos y las vistas previas.

| Contrato | Contexto y resultado | Comportamiento |
|---|---|---|
| `cargarNominaAsistencia` | Período, curso, paralelo y materia. Devuelve identificador de matrícula, nombre, posibilidad de edición y vigencias conocidas. | Consulta paginada de 500 con orden estable. El grupo de origen conserva la consulta de su propio historial. La consulta sin materia requiere administración académica. |
| `cargarMatrizAsistencia` | Contexto del cuaderno, trimestre y señal de cancelación. Devuelve nómina, sesiones y marcas. | Carga nómina y sesiones en paralelo. Cada sesión conserva UUID, fecha, hora y revisión. Los filtros descartan solicitudes anteriores mediante AbortController. |
| `cambiarAsistencia` | Contexto, acción, identificador, revisión y marcas. | Supabase aplica RLS y PostgreSQL confirma permiso, estado, vigencia y revisión. Una marca inválida revierte el guardado completo. |
| `prepararMesAsistencia` | Contexto, mes, fechas y hora. | Reutiliza la RPC de asistencia mensual. La unicidad existente conserva un solo registro por contexto, fecha y hora. |
| `gestionar_vigencia_matricula` | Matrícula y contexto esperado, acción, fecha efectiva y destino para traslados. | Solo administración académica. El traslado conserva la misma matrícula y el contexto de los registros previos. |

La consulta de certificados oficiales reutiliza la nómina fechada. El servidor aplica la misma elegibilidad a la instantánea pública y conserva la prioridad diaria existente. La aplicación conserva los permisos de emisión. El almacén y los servicios actuales siguen en Supabase.

## Preparación para otros módulos

- Calificaciones, Distributivo, estudiantes y autenticación conservan los contratos actuales. Conviene extraer primero los contratos de operaciones de alto riesgo y comprobarlos antes de migrar componentes completos.
- La capa de datos debe representar errores de validación, conflictos de revisión, autorizaciones revocadas y resultado desconocido tras un corte de red. El detalle de cada entidad está en [concurrency-readiness.md](concurrency-readiness.md).
- Para un cliente local, un repositorio de lectura debe conservar el contexto, los intervalos confirmados y el carácter desconocido de los registros anteriores. Las operaciones que cambian vigencia requieren autoridad y confirmación del servidor.
- Dependencias web que siguen por aislar incluyen impresión con iframe en PanelDocumento, exportación Blob y CSV, portapapeles, rutas públicas, importación de archivos y almacenamiento de sesión del SDK. Chromium y WebKit pueden comprobar compatibilidad básica. Las pruebas físicas siguen pendientes para teclado, descargas, impresión, áreas seguras y gestión del regreso desde segundo plano.
