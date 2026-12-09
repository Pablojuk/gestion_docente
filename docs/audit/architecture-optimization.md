# Fase 4 · Optimización y preparación arquitectónica

Rama `refactor/pre-mobile-architecture`, basada en `301cdc4`. El estado ejecutable de esa referencia coincide con `2ae7196`, verificado en la Fase 3. La diferencia entre ambas referencias solo comprende documentación de auditoría.

## Implementación y motivo

| Área | Cambio | Evidencia |
|---|---|---|
| Regresión crítica | Se amplía la prueba autenticada para recorrer alta, matrícula, asignación, notas, asistencia, cierre, certificado y reapertura con una misma matrícula sintética. Se añaden variantes de boletines, matriz de asistencia y comprobaciones básicas en WebKit. | Se conservan Chromium, los 24 certificados y el stack real. WebKit cubre pantallas básicas de navegador. |
| Fechas de matrícula | `20261209225556_vigencias_asistencia_matricula.sql` registra fechas efectivas en una tabla privada. La incorporación se incluye, la fecha de salida se excluye y el día del traslado pertenece al destino. | La matrícula conserva el ID, las marcas y notas conservan su contexto. Las altas y la vigencia se confirman en una misma transacción. |
| Asistencia | La matriz, los boletines, los certificados y la RPC usan las fechas. La matriz identifica las fechas fuera de vigencia con N/A. | La escritura vuelve a comprobar vigencia, permisos y revisión. El recuento diario y el de asignatura conservan sus criterios respectivos. |
| Acceso a datos | Piloto en `src/features/asistencia/repository.ts`. Lecturas paginadas con orden estable, cancelación de carga y RPC tipadas. | Se reutiliza en la matriz, los boletines y la consulta de certificados. Las validaciones se mantienen en PostgreSQL. |
| Carga inicial | La pantalla institucional queda separada en código. Configuración y recuperación se difieren. El acceso principal se conserva en el arranque tras medir el piloto. | Medidas de tamaño, solicitudes y tiempo de carga controlada. [Rendimiento](performance-baseline.md). |
| Soporte web | La descarga Blob de asistencia usa un adaptador web. Se inventariaron impresión, portapapeles, archivos, credenciales de sesión, URLs públicas y almacenamiento. | El adaptador conserva el nombre y los datos del CSV. [Acceso a datos](data-access-architecture.md). |

## Tratamiento histórico

La nueva tabla empieza vacía. El sistema no obtiene fechas de `created_at`, cambios administrativos u otros indicios. Una marca histórica explícita se conserva aunque no se conozca la vigencia. Al confirmar una fecha, las fechas comprobadas como no aplicables quedan fuera de los totales nuevos. El equipo podrá revisar las discrepancias caso por caso. Para los cambios de matrícula heredados se admite una salida comprobada con fecha de inicio desconocida.

Las fechas se tratan como fechas lectivas de Ecuador continental. El piloto exige fecha explícita para altas, retiro, reincorporación y traslado. Un retiro o traslado se registra cuando ya es efectivo. La vigencia del origen permanece consultable al transferir. Los cambios de grupo mantienen las protecciones existentes de enlaces y permisos.

## Cronología de la rama

| Commit | Pruebas o implementación |
|---|---|
| `7a7e393` | Recorrido autenticado y comprobaciones básicas iniciales en WebKit. El primer intento expuso un error HTTP en el alta automática. El diagnóstico posterior identificó una actualización del contador sin condición. |
| `c92661d` | Migración de vigencias, reglas de asistencia, interfaces de fechas y pruebas de incorporación y traslado. |
| `97cd015` | Registro explícito de vigencias dentro de las operaciones de alta. Se eliminó la dependencia de un parámetro de sesión restringido en el stack. |
| `8e1a7fc` | Medición de SQL y navegador, separación de carga institucional, variantes documentales y adaptador web de descargas. |
| `3a941b9` | Corrige el alta autenticada con código automático. El guardado identifica la fila única del contador y conserva la protección contra actualizaciones masivas. |
| `9f74ec0` | Conserva los valores predeterminados de la tabla temporal de medición. La ejecución integral pasó y reveló que diferir el módulo institucional completo retrasaba el inicio. |
| `9c7124f` | Mantiene el inicio en la entrada y difiere pantallas opcionales. La medición de las dos versiones espera el encabezado en el navegador. |

## Resultado final

[GitHub Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757) aprobó el commit `9c7124f` con 90 casos de las suites, el recorrido autenticado y 24 combinaciones de certificados. Las 53 migraciones se reconstruyeron en Supabase local. Auth, RLS, PostgREST, Storage, Edge Functions y recuperación se verificaron con datos sintéticos. Las dos advertencias SQL documentadas en Fase 2.2 se mantienen.

Se probaron dos migraciones nuevas. La de vigencias solo instala estructuras, contratos y reglas de consulta. La del contador acota la actualización necesaria al alta automática. Ninguna ejecuta una revisión masiva de datos de asistencia. La versión final conserva el peso y la latencia medidos en [Rendimiento](performance-baseline.md).

## Condiciones antes de la Fase 5

- La regresión integral debe acreditar las vigencias, las sesiones y la recuperación sintética en el último código de la rama.
- Rectorado conserva la decisión de consolidar por día o por asignatura, así como ACA-01, ACA-02 y ACA-04. Antes de replicar estos procesos localmente se requiere un contrato explícito de fechas verificadas y de estados sin confirmar.
- Completar el recorrido autenticado de todos los formularios en un solo navegador y ampliar las variantes de documentos e interrupciones de escritura. Comprobar en dispositivos físicos navegación, descargas, autenticación y reanudación de sesiones.
- Definir identificación de intentos, reconciliación por entidad, custodia de datos cifrados y revocación local. El piloto ofrece un punto de partida para separar la presentación del tráfico de red. La integración con Capacitor y la elección de SQLite cifrado se decidirán en la fase correspondiente.
- Mantener los requisitos de producción del [plan de publicación](production-deployment-plan.md).
