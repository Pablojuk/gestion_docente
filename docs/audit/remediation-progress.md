# Registro de avance · Fase 2

**Base estable** · `f9e5e8c7c71f283bfa546a6bdafefce7d6777022`
**Rama** · `fix/pre-mobile-security`. Los commits y sus hashes se consultan en esta rama.
**Alcance ejecutado** · La fase 2.2 dejó implementados y probados los controles de backend y documentos en aislamiento. La matriz distingue las aprobaciones y configuraciones operativas pendientes. Producción y la publicación web conservan el estado de referencia.

| ID de auditoría | Estado | Evidencia o siguiente comprobación |
|---|---|---|
| DB-01 | Corregido y verificado | 45 migraciones conciliadas, SQL comparado e historial reconstruido. Dos excepciones de instalación documentadas. La sustitución del trigger se verificó en aislamiento. |
| DB-02 | Corregido y verificado | Simulacro de recuperación del stack y catálogo aprobados. RPO/RTO y custodia de producción requieren decisiones operativas. |
| SEC-02 | Corregido y verificado | Fuente de account-management versionada y ambas Edge Functions verificadas con Auth y PostgREST aislados. |
| SEC-01 | Corregido y verificado | Matriz base y posterior aprobadas. Docente autorizado pasa de 2 a 1 matrícula visible, conserva la ficha y puede consultar el contexto histórico que se le haya asignado. |
| SEC-03 | Corregido y verificado en aislamiento | Se probaron exclusión por cuenta, idempotencia, reconciliación de fallos y protección administrativa. Queda el procedimiento de conciliación al perder un identificador. |
| SEC-04 | Corregido y verificado en aislamiento | Se verificó expiración de sesión, renovación y revocación. MFA, redirecciones y parámetros hospedados requieren comprobación y aprobación. |
| SEC-05 | Corregido y verificado | Vite 7.2.2 → 7.3.8. npm audit elimina el hallazgo alto. Los cuatro avisos restantes pertenecen a dependencias Node ausentes del bundle web. La exportación XLSX se verificó. |
| DOC-01 | Corregido y verificado en aislamiento | Autorizado para los tres grados de Elemental. Las nueve combinaciones de grado y corte pasaron la matriz de emisión y lectura. |
| DOC-02 | Corregido y verificado | Emisión estructurada basada en datos autorizados, con pruebas de permisos, contenido y regeneración. El legado conserva la lectura dentro de su vigencia. |
| DOC-03 | Corregido y verificado en aislamiento | Validación en revisión del documento, expiración por traslado, revocación, regeneración y purga acotada. Retención programada en producción pendiente de autorización. |
| ACA-01 | Requiere autorización | Cierre, correcciones posteriores y versión oficial. |
| ACA-02 | Requiere autorización | Proyecto parcial y co-docencia. |
| ACA-03 | Requiere autorización | Asistencia, matrícula y traslados. |
| ACA-04 | Requiere autorización | Prioridad de valoraciones y supletorios por nivel. |
| PERF-01 | Pendiente | Fuera del alcance ejecutado. |
| PERF-02 | Pendiente | Fuera del alcance ejecutado. |
| DB-03 | Pendiente | Asesor de rendimiento consultado, optimización fuera del alcance de A. |
| ARQ-01 | Pendiente | Fuera del alcance ejecutado. |
| QA-01 | En análisis | El runner ejecuta casos de roles, matrículas, certificados y recuperación. La cobertura general seguirá en la etapa de calidad. |
| QA-02 | En análisis | Runner independiente disponible en la rama. Publicación y recuperación productiva siguen fuera del simulacro. |
| MOB-01 | Pendiente | Etapa móvil no iniciada. |
| MOB-02 | Pendiente | Etapa móvil no iniciada. |
| INF-01 | Riesgo aceptado con justificación | Controles de RLS conservados. La matriz aislada verifica los permisos de los escenarios incluidos. |

## Evidencia y archivos

- `supabase/migrations/`: 12 archivos recuperados, 2 reconstrucciones sin datos de instalación, 17 cambios exclusivos de nombre y 14 archivos previos sin cambio.
- `supabase/functions/account-management/index.ts`: fuente recuperada, desplegada como versión 4 en el momento de la lectura.
- `scripts/backend-catalog.sql` y `scripts/check-backend-replay.mjs`: SQL de inventario/fingerprints y prueba aislada de reconstrucción y restauración. Sin dependencias nuevas en `package.json`.
- Cinco documentos en `docs/audit/`: trazabilidad, respaldo, decisiones, seguridad y avance.

## Pruebas y asesores

| Control | Resultado |
|---|---|
| `npm ci` | Aprobado en la rama local. Se mantuvo el lockfile. |
| `npm run typecheck` | Aprobado. |
| `npm run build` | Aprobado con el código web de referencia. No publicado. |
| Pruebas automatizadas anteriores | No existía una suite en el commit de referencia. |
| Prueba nueva de Bloque A | PostgreSQL 17.5, 45 migraciones, restauración local y catálogo idéntico tras restaurar. Frente a producción: 998/999, con la diferencia descrita. |
| Asesores de producción | Sin variación frente a Fase 1: seguridad 3 tablas RLS sin política, 2 advertencias definidor para anon, 4 para authenticated, 1 aviso de contraseñas; rendimiento 40 FK, 7 índices y 1 conjunto de políticas; salud sin avisos. Ningún ajuste aplicado en producción. |
| Pruebas del stack aislado | GitHub Actions verificó Auth, Storage, PostgREST y ambas Edge Functions. Los asesores gestionados se consultaron en producción en modo de lectura. |

Para repetir la prueba del motor sin modificar dependencias del proyecto, instalar PGlite 0.3.15 en un directorio temporal y ejecutar en la raíz de la rama:

```sh
npm install --prefix /tmp/gd-remediacion-pg17 --no-save --ignore-scripts @electric-sql/pglite@0.3.15
node scripts/check-backend-replay.mjs /tmp/gd-remediacion-pg17/node_modules/@electric-sql/pglite/dist/index.js
```


## Continuación del bloque A

- Workflow Ubuntu restringido a `fix/pre-mobile-security`, scripts de simulacro local y pasos para Docker Desktop preparados. El workflow de Pages conserva su configuración original.
- Migración de alta sin roles automáticos preparada para escenarios aislados. Conserva roles registrados y aborta en una base poblada sin administrador general operativo.
- La ejecución de CI y sus artefactos se consultan desde el historial de Actions de la rama. Las primeras ejecuciones y el simulacro completo se registran a continuación. DOC-01 sigue pendiente. Las decisiones académicas y las reglas del sitio permanecen intactas.

### Evidencia local ejecutada

PostgreSQL aislado 17.5 ejecutó las 46 migraciones y restauró la copia. El ensayo comprobó la negativa de la migración ante una instancia poblada sin administrador, la conservación de un rol asignado por UUID y cero roles para un alta con metadata que decía ser administrador. No utiliza la cuenta del propietario.

La matriz sintética previa de SEC-01 obtuvo estas filas visibles: Rectorado 2, docente autorizado 2, docente de otro paralelo 0, usuario sin rol 0 y suspendido 0. Anónimo recibió denegación. Para el docente autorizado, la segunda matrícula era histórica y correspondía a otro grupo. Tras la corrección, la aserción esperada para ese docente será 1. Esta prueba de línea base no modifica la política.

**Primer intento Actions** [48325181025](https://github.com/Pablojuk/gestion_docente/actions/runs/48325181025). Compilación aprobada. El levantamiento del stack encontró un bloqueo de tabla histórico fuera de una transacción explícita para el CLI 3.5.0. El motor aislado del primer bloque ejecutaba el archivo completo en una llamada. El runner ahora envuelve ese archivo en una transacción solo en la copia temporal, conservando el SQL original en Git. Se solicita una segunda ejecución.

**Segundo intento Actions** [48325808236](https://github.com/Pablojuk/gestion_docente/actions/runs/48325808236). La compilación, el levantamiento del stack, las 46 migraciones, Auth con continuidad del rol, PostgREST y ambas Edge Functions pasaron. Se cargó y descargó el objeto de prueba. El intento se detuvo antes de respaldar/restaurar por HTTP 400 al eliminar el objeto sintético con la ruta individual. Se usa la ruta de eliminación por lote del bucket, con el prefijo exacto del único objeto de prueba.

**Tercer intento Actions** [48326495652](https://github.com/Pablojuk/gestion_docente/actions/runs/48326495652). Aprobado. Se aplicaron las 46 migraciones en Supabase local con Docker. Antes y después de reconstruir el destino, pasaron inicio de sesión, continuidad de un administrador sintético, alcances PostgREST y ambas Edge Functions. El objeto de Storage restaurado coincidió byte por byte y el catálogo PostgreSQL fue idéntico. Con esto se verificó el simulacro aislado de A. La protección contra la asignación automática y la continuidad de la cuenta real siguen pendientes de aprobación y comprobación de identidad antes de cualquier despliegue.

### Bloques B y C

La línea base de B se registró antes del cambio. La migración `20261209144142_limitar_lectura_matriculas_contexto.sql` limita SELECT del docente a una asignación activa del período, curso y paralelo de la fila. La lectura de la ficha del estudiante, los permisos de Rectorado, personal y consulta, y las políticas de escritura quedan tal como estaban. El estado de acceso docente sigue verificándose con el helper institucional existente. Un docente con una asignación histórica activa en el contexto correcto puede leer esa matrícula histórica.

**Ejecutado en PostgreSQL aislado 17.5:** 47 migraciones, restitución de catálogo y prueba contextual de matrículas aprobadas. El docente autorizado pasó de 2 a 1 fila en la misma prueba; Rectorado mantuvo 2. Docente de otro paralelo, usuario sin rol, suspendido y anónimo quedaron sin lectura. También se verificó que la ficha legítima permanece accesible, que una asignación histórica explícita permite leer la fila histórica correspondiente y que al desactivarla se retira el acceso. Se solicitó una ejecución con el stack Docker completo para esta revisión.

**Cuarto intento Actions** [48327276852](https://github.com/Pablojuk/gestion_docente/actions/runs/48327276852). Aprobado con 47 migraciones, matriz contextual de matrículas, restauración, Auth, Edge Functions y Storage. B se acreditó antes/después para SEC-01 y C quedó verificado en el stack aislado.

### Bloque D · Certificados estructurados

La emisión nueva guarda un documento estructurado a partir de datos del servidor, asociado a la identidad y al contexto de la matrícula. El token se guarda como hash, y la revisión del contenido se identifica con SHA-256. La lectura pública mantiene el vencimiento, la revocación y la invalidación del token anterior cuando se regenera. La interfaz sigue usando las plantillas institucionales. El cuerpo HTML del navegador dejó de ser aceptado al emitir. Se retiene lectura compatible de certificados anteriores dentro de su vigencia. Elemental conserva la decisión DOC-01 pendiente.

En PostgreSQL 17.5 aislado pasaron 48 migraciones y pruebas sintéticas de rechazo por rol y grado, supresión de HTML de cliente y campos de identificación, calificación autorizada, consulta de cierre T3, regeneración tras corrección, vencimiento, traslado y revocación. Las pruebas completas del runner y de presentación quedan registradas conforme se ejecuten.


**Quinto intento Actions** [48397050452](https://github.com/Pablojuk/gestion_docente/actions/runs/48397050452), commit `9cc224c`. Aprobado. TypeScript y compilación, 48 migraciones, Auth, PostgREST, Storage y Edge antes y después de restaurar, catálogo idéntico y pruebas C/D aprobados. La comprobación local de HTML con JSDOM verificó el nombre sintético, 8,15 y los dos logos de la plantilla BGU.

### Bloque E · Cuentas, configuración y dependencias

- Commit `d2f3659`. Se endureció `account-management`, se añadió `no-referrer` en la página base y se actualizó Vite. `npm ci`, comprobación de TypeScript, compilación y validación de sintaxis del simulacro aprobadas localmente.
- [Sexto intento de Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48397953966). Compilación y servicios base aprobados. La aserción de cabecera exacta del preflight falló detrás del gateway del CLI. El siguiente intento verifica CORS del gateway y rechazo HTTP de un origen ajeno en la petición POST efectiva.
- Auditoría npm. Antes 1 alto y 4 moderados. Después 0 altos y 4 moderados correspondientes a la cadena Node de Excel. El punto de entrada de la aplicación es `write-excel-file/browser`.
- Prueba local en Chromium. El certificado sintético de BGU se renderizó con dos logos y un PDF con nota 8,15. El exportador de boletines descargó un XLSX y se verificó la celda como número. La prueba también comprobó la política de referencia.
- El grafo de módulos generado por Vite confirmó que `minimatch`, `readdir-glob` y `archiver-node` están ausentes del bundle. Siguen en el lockfile de las rutas Node y se deben reevaluar si se incorporan a un servicio.
- Reconsulta de Supabase en solo lectura. Producción registra 45 migraciones. Los asesores mantienen cuatro categorías de seguridad, tres de rendimiento y cero de salud, incluido el aviso de protección de contraseñas comprometidas.
- [Séptimo intento de Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48398719638). Compilación y servicios base aprobados. El gateway respondió HTTP 200 al preflight. El siguiente ensayo acepta las respuestas 200 y 204 y sigue comprobando el rechazo de un origen ajeno en POST.
- [Octavo intento de Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48399196360), commit `c21bc0a`. Aprobó la compilación, la restauración y las pruebas de C, D y E. Las pruebas de E verificaron CORS en la petición efectiva, alta idempotente, recuperación Auth, suspensión, reactivación y un fallo inducido en Auth con reintento satisfactorio. El job salió con error al interpretar la forma JSON del diagnóstico SQL. Se ajustó el lector de resultados.

**Noveno intento de Actions** [48399696565](https://github.com/Pablojuk/gestion_docente/actions/runs/48399696565), commit `e6d381a`. Aprobó todo el workflow, incluida compilación, restauración integral aislada con 48 migraciones, matriz de cuentas y diagnóstico SQL. PostgreSQL registró dos advertencias de lint de nivel `warning` y cero de nivel `error`; el artefacto conserva el resumen. El catálogo anterior y posterior fue idéntico. Sigue abierta la Fase 2 por la idempotencia y sesiones pendientes, los criterios de retención y las aprobaciones explícitas. La rama de publicación y la conexión de producción se usaron únicamente como referencia de lectura.

## Fase 2.2 · matriz de preparación

| Área | Implementación y evidencia aislada | Pendiente de publicación o decisión |
|---|---|---|
| DB-01, DB-02, SEC-02 | Reconstrucción y recuperación probadas con 51 migraciones, Auth, PostgREST, Storage, Edge y catálogo idéntico en el [runner](https://github.com/Pablojuk/gestion_docente/actions/runs/48402646008). | Validar respaldo operativo del plan Free, confirmar cuenta titular y recuperación alternativa, aprobar ventana y las seis versiones nuevas. |
| SEC-01 | La matriz de matrículas y el acceso por contexto siguieron aprobados tras añadir sesiones efectivas. | Publicar con el resto de la rama. |
| DOC-01 y DOC-02 | Autorización institucional recibida. Los tres grados de Elemental y sus nueve combinaciones de trimestre pasaron la [matriz SQL](https://github.com/Pablojuk/gestion_docente/actions/runs/48401409782). Emisión de Rectorado, consulta anónima por token y valoración autorizada verificadas. | Publicación coordinada. |
| SEC-03 | El registro por operación, exclusión por cuenta, recuperación tras error de Auth/auditoría y ausencia de asientos duplicados pasaron las pruebas de Edge. Se protege al último administrador y se valida la recuperación sin guardar contraseñas. | Preparar consumidores de operaciones administrativas, revisar operaciones incompletas y conservar un canal de conciliación. |
| SEC-04 | Sesión activa comprobada en RLS y Edge. Renovación, revocación, cierre, suspensión y recuperación vencida verificadas en aislamiento. | Aprobación de configuración Auth, comprobación de redirecciones hospedadas, MFA administrativo y decisión sobre controles disponibles en Free. |
| DOC-03 | Hash, vigencia, expirar tras cambios de contexto, limpieza acotada y no reapertura de una matrícula retirada verificadas en PostgreSQL aislado. | Aprobar retención de 24 horas después del vencimiento y habilitación separada de cron. Una copia PDF descargada permanece disponible fuera del sistema. |
| SEC-05 | La compilación con Vite corregido conserva Excel. Los cuatro avisos moderados pertenecen a la cadena Node ausente del bundle web. | Revisar esos avisos si hay futura exportación desde servidor. |
| ACA-01 a ACA-04 | Criterios académicos preservados. DOC-01 tiene autorización independiente. | Decisiones institucionales de [academic-decisions.md](academic-decisions.md). |
| Despliegue | Procedimiento preparado en [production-deployment-plan.md](production-deployment-plan.md). | Autorización expresa para respaldo operativo, trigger, migraciones, Edge Functions, fusión y publicación. |

La consulta de solo lectura confirmó 45 versiones históricas, un administrador general operativo con rol ya guardado y coincidencia con la identidad histórica del trigger. La comprobación privada del titular, la segunda vía de recuperación y la aplicación de cambios siguen reservadas a la ventana autorizada.

### Ejecuciones adicionales

- [Matriz ampliada y concurrencia administrativa](https://github.com/Pablojuk/gestion_docente/actions/runs/48403783565). Aprobada con catálogo idéntico, emisión por grados, retiro simultáneo de roles y dos advertencias SQL. Se conservó un administrador operativo.
- Replay PostgreSQL 17.5 con 51 migraciones. Aprobó permisos, certificados y ciclo de enlaces. Chromium verificó 24 combinaciones autorizadas, el contenido, los dos logos, el PDF, la revocación al volver al visor, el Excel numérico y el cierre entre pestañas. El script reproducible es `scripts/validar-documentos-navegador.py`.
- La consulta agregada de producción confirma una cuenta administrativa general operativa, rol guardado y coincidencia con la identidad histórica del trigger. Auth reportó cero administradores generales con TOTP verificado. La comprobación de titularidad desde una sesión activa permanece en el procedimiento de ventana.
- [Validación integral de la versión técnica final](https://github.com/Pablojuk/gestion_docente/actions/runs/48404111804), commit `29f492f`. Aprobó la instalación de dependencias, TypeScript, compilación, las 51 migraciones, Auth, PostgREST, RLS, Storage, Edge, recuperación, concurrencia y catálogo idéntico. Conservó dos advertencias SQL explicadas y cero errores. El artefacto de evidencia es `backend-recovery-evidence`.

La rama está preparada para revisar y aprobar el despliegue coordinado. Producción, publicación y configuración hospedada quedan sujetos a los controles y autorizaciones del plan. La retención automatizada de temporales y el enrolamiento MFA son decisiones separadas.

## Continuidad de Fase 3

La rama `test/pre-mobile-regression` parte de `22d09c2` y ejecuta la suite académica en Ubuntu y Node 22 con Supabase local en el runner. [Registro de avance de Fase 3](phase-3-regression.md) y [matriz de regresión](regression-testing.md).

| Control | Evidencia de continuidad |
|---|---|
| QA-01 | Funciones TypeScript reales, matriz de paridad con PostgreSQL, RPC académicas, documentos, navegador y casos de revisión concurrente. La [ejecución integral](https://github.com/Pablojuk/gestion_docente/actions/runs/48416980861) aprobó 83 pruebas y los casos reutilizados. El informe registra la cobertura pendiente. |
| QA-02, SEC-01 a SEC-04, DOC-01 a DOC-03 | Se conserva el simulacro de las 51 migraciones con Auth, Storage, PostgREST, RLS, Edge y restauración. Las pruebas de navegador reutilizan las 24 combinaciones de certificados y el flujo de enlaces temporales. |
| ACA-01 a ACA-04 | Los escenarios de caracterización fijan el comportamiento observado. La aprobación de reglas académicas corresponde a Rectorado. |
| Producción | Continúan pendientes la identidad administrativa, la vía de recuperación, el respaldo real recuperable, su restauración verificada y la autorización expresa de publicación. |

## Continuidad de Fase 4

La rama `refactor/pre-mobile-architecture` conserva la referencia funcional de Fase 3. Rectorado autorizó ACA-03 únicamente respecto a vigencias efectivas. Se preserva la decisión pendiente de consolidar por día o materia. La validación de fechas se añade a matrícula, asistencia y consultas documentales sin atribuir fechas a datos históricos. [Decisión](academic-decisions.md) · [Arquitectura y cronología](architecture-optimization.md).

El recorrido autenticado identificó una incompatibilidad con safeupdate en el contador de códigos de estudiantes. La migración técnica posterior acota la actualización a la fila única. Los cambios y el ensayo permanecen en la rama aislada. Las condiciones previas de producción siguen vigentes.

La [regresión final del commit 9c7124f](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757) ejecutó 90 casos y reconstruyó 53 migraciones. Pasaron la suite de vigencias, el recorrido autenticado, las pruebas de documentos y recuperación. Las [mediciones](performance-baseline.md) conservan el candidato de índice en evaluación. La aprobación de Fase 5 corresponde al propietario.

## Cierre de auditoría · Fase 5

Se cotejó la rama `refactor/pre-mobile-architecture` en `0173eaf` con el código probado `9c7124f`. La diferencia es documental. `main` sigue en `f9e5e8c`. La [ejecución integral](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757) aprobó ambos jobs con 90 casos, 24 combinaciones de certificados y reconstrucción y recuperación sintética de 53 migraciones. Se reutilizó la evidencia por identidad del código y del workflow.

La consulta actual de solo lectura confirmó las primeras 45 versiones en el historial productivo y ocho pendientes en la rama. El plan contempla el cambio de contratos de matrícula, el alta con código automático y la ventana coordinada de base, Edge y frontend. [Plan actualizado](production-deployment-plan.md)

| Evaluación | Estado | Próximo criterio |
|---|---|---|
| Piloto móvil en aislamiento | APROBADO CON CONDICIONES | Aprobación del propietario. Pilotar lectura y borradores de asistencia con datos sintéticos. Definir acceso local, custodia de claves, cola y conflictos antes de habilitar sincronización confirmada. |
| Publicación web | NO APROBADO | Verificar identidad administrativa y recuperación independiente, acreditar respaldo y restauración reales, planificar el tratamiento de fechas no verificadas y obtener autorización expresa de la ventana y del candidato. |
| ACA-03 y demás decisiones | Vigencias verificadas, agregación pendiente | Mantener sesión/marca como unidad de sincronización inicial y aplicar la secuencia de decisión por funcionalidad. [Matriz académica](academic-decisions.md) |

El [informe final](mobile-readiness-report.md) distingue hallazgos observados, controles pendientes y oportunidades. La auditoría no cambió código, datos ni despliegues.
