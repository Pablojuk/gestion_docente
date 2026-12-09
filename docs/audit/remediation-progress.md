# Registro de avance · Fase 2

**Base estable** · `f9e5e8c7c71f283bfa546a6bdafefce7d6777022`
**Rama** · `fix/pre-mobile-security`. Los commits y sus hashes se consultan en esta rama.
**Alcance ejecutado** · Bloque A. Sin despliegue web, fusión ni cambios en Supabase de producción.

| ID de auditoría | Estado | Evidencia o siguiente comprobación |
|---|---|---|
| DB-01 | Corregido, pendiente de pruebas | 45 versiones recuperadas/conciliadas, replay y restauración PostgreSQL aprobados; falta paridad integral y decisión sobre la diferencia del trigger. |
| DB-02 | En análisis | Procedimiento redactado y simulacro de motor aprobado. Falta restaurar servicios completos y acordar RPO/RTO. |
| SEC-02 | Corregido, pendiente de pruebas | Fuente Edge v4 versionada. Falta verificación del runtime con JWT, configuración y permisos de una instancia completa. |
| SEC-01 | Pendiente | Después de A y medición de B. |
| SEC-03 | Pendiente | Fallos parciales en E. |
| SEC-04 | Pendiente | Cookies/tokens, recuperación y endurecimiento del navegador en E. |
| SEC-05 | Pendiente | Revisión dirigida de avisos npm en E. |
| DOC-01 | Requiere autorización | Propuesta de compartición de Elemental, sin cambio en servidor o pantalla. |
| DOC-02 | Pendiente | Contrato estructurado y pruebas después de C. |
| DOC-03 | Pendiente | Revisar expiración/revocación junto a D. |
| ACA-01 | Requiere autorización | Cierre, correcciones posteriores y versión oficial. |
| ACA-02 | Requiere autorización | Proyecto parcial y co-docencia. |
| ACA-03 | Requiere autorización | Asistencia, matrícula y traslados. |
| ACA-04 | Requiere autorización | Prioridad de valoraciones y supletorios por nivel. |
| PERF-01 | Pendiente | Fuera del alcance ejecutado. |
| PERF-02 | Pendiente | Fuera del alcance ejecutado. |
| DB-03 | Pendiente | Asesor de rendimiento consultado, optimización fuera del alcance de A. |
| ARQ-01 | Pendiente | Fuera del alcance ejecutado. |
| QA-01 | Pendiente | Escenarios propuestos para B; el verificador de replay cubre solo A. |
| QA-02 | Pendiente | No hay cambios en los workflows ni en publicación. |
| MOB-01 | Pendiente | Etapa móvil no iniciada. |
| MOB-02 | Pendiente | Etapa móvil no iniciada. |
| INF-01 | Riesgo aceptado con justificación | Registro informativo de controles presentes. Se conserva RLS y se mantienen pendientes las pruebas de matriz de B. |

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
| Pruebas de seguridad y asesores del stack aislado | Pendientes de un runtime completo; PGlite no incluye Auth, Storage ni Edge. |

Para repetir la prueba del motor sin modificar dependencias del proyecto, instalar PGlite 0.3.15 en un directorio temporal y ejecutar en la raíz de la rama:

```sh
npm install --prefix /tmp/gd-remediacion-pg17 --no-save --ignore-scripts @electric-sql/pglite@0.3.15
node scripts/check-backend-replay.mjs /tmp/gd-remediacion-pg17/node_modules/@electric-sql/pglite/dist/index.js
```

**Punto de reanudación.** Completar el simulacro del stack aislado en `backup-recovery.md`, revisar continuidad administrativa antes de tomar una decisión sobre el trigger y cerrar A. Solo entonces comenzar las pruebas de seguridad de B. No hay reversión de producción que ejecutar. Una reversión de archivos se limita a esta rama.

## Continuación del bloque A

- Workflow Ubuntu restringido a `fix/pre-mobile-security`, scripts de simulacro local y pasos para Docker Desktop preparados. El workflow de Pages conserva su configuración original.
- Migración de alta sin roles automáticos preparada para escenarios aislados. Conserva roles registrados y aborta en una base poblada sin administrador general operativo.
- La ejecución de CI y sus artefactos se consultan desde el historial de Actions de la rama. A se considera abierto hasta verificar el simulacro completo. DOC-01 sigue pendiente. Las decisiones académicas y las reglas del sitio permanecen intactas.

### Evidencia local ejecutada

PostgreSQL aislado 17.5 ejecutó las 46 migraciones y restauró la copia. El ensayo comprobó la negativa de la migración ante una instancia poblada sin administrador, la conservación de un rol asignado por UUID y cero roles para un alta con metadata que decía ser administrador. No utiliza la cuenta del propietario.

La matriz sintética previa de SEC-01 obtuvo estas filas visibles: Rectorado 2, docente autorizado 2, docente de otro paralelo 0, usuario sin rol 0 y suspendido 0. Anónimo recibió denegación. Para el docente autorizado, la segunda matrícula era histórica y correspondía a otro grupo. Tras la corrección, la aserción esperada para ese docente será 1. Esta prueba de línea base no modifica la política.

**Primer intento Actions** [48325181025](https://github.com/Pablojuk/gestion_docente/actions/runs/48325181025). Compilación aprobada. El levantamiento del stack encontró un bloqueo de tabla histórico fuera de una transacción explícita para el CLI 3.5.0. El motor aislado del primer bloque ejecutaba el archivo completo en una llamada. El runner ahora envuelve ese archivo en una transacción solo en la copia temporal, conservando el SQL original en Git. Se solicita una segunda ejecución.

**Segundo intento Actions** [48325808236](https://github.com/Pablojuk/gestion_docente/actions/runs/48325808236). La compilación, el levantamiento del stack, las 46 migraciones, Auth con continuidad del rol, PostgREST y ambas Edge Functions pasaron. Se cargó y descargó el objeto de prueba. El intento se detuvo antes de respaldar/restaurar por HTTP 400 al eliminar el objeto sintético con la ruta individual. Se usa la ruta de eliminación por lote del bucket, con el prefijo exacto del único objeto de prueba.

**Tercer intento Actions** [48326495652](https://github.com/Pablojuk/gestion_docente/actions/runs/48326495652). Aprobado. Se aplicaron las 46 migraciones en Supabase local con Docker. Antes y después de reconstruir el destino, pasaron inicio de sesión, continuidad de un administrador sintético, alcances PostgREST y ambas Edge Functions. El objeto de Storage restaurado coincidió byte por byte y el catálogo PostgreSQL fue idéntico. Con esto se verificó el simulacro aislado de A. La protección contra la asignación automática y la continuidad de la cuenta real siguen pendientes de aprobación y comprobación de identidad antes de cualquier despliegue.

### Bloques B y C

La línea base de B se registró antes del cambio. La migración `20261209144142_limitar_lectura_matriculas_contexto.sql` limita SELECT del docente a una asignación activa del período, curso y paralelo de la fila. La lectura de la ficha del estudiante, los permisos de Rectorado, personal y consulta, y las políticas de escritura quedan tal como estaban. El estado de acceso docente sigue verificándose con el helper institucional existente. Un docente con una asignación histórica activa en el contexto correcto puede leer esa matrícula histórica.

**Ejecutado en PostgreSQL aislado 17.5:** 47 migraciones, restitución de catálogo y prueba contextual de matrículas aprobadas. El docente autorizado pasó de 2 a 1 fila en la misma prueba; Rectorado mantuvo 2. Docente de otro paralelo, usuario sin rol, suspendido y anónimo quedaron sin lectura. También se verificó que la ficha legítima permanece accesible, que una asignación histórica explícita permite leer la fila histórica correspondiente y que al desactivarla se retira el acceso. Se solicitó una ejecución con el stack Docker completo para esta revisión.

**D y E:** por ejecutar. DOC-01 y las decisiones académicas mantienen la aprobación institucional pendiente. No se modificaron los enlaces, las fórmulas ni las dependencias de la aplicación.

**Cuarto intento Actions** [48327276852](https://github.com/Pablojuk/gestion_docente/actions/runs/48327276852). Aprobado con 47 migraciones, matriz contextual de matrículas, restauración, Auth, Edge Functions y Storage. B se acreditó antes/después para SEC-01 y C quedó verificado en el stack aislado.

### Bloque D · Certificados estructurados

La emisión nueva guarda un documento estructurado a partir de datos del servidor, asociado a la identidad y al contexto de la matrícula. El token se guarda como hash, y la revisión del contenido se identifica con SHA-256. La lectura pública mantiene el vencimiento, la revocación y la invalidación del token anterior cuando se regenera. La interfaz sigue usando las plantillas institucionales. El cuerpo HTML del navegador dejó de ser aceptado al emitir. Se retiene lectura compatible de certificados anteriores dentro de su vigencia. Elemental conserva la decisión DOC-01 pendiente.

En PostgreSQL 17.5 aislado pasaron 48 migraciones y pruebas sintéticas de rechazo por rol y grado, supresión de HTML de cliente y campos de identificación, calificación autorizada, consulta de cierre T3, regeneración tras corrección, vencimiento, traslado y revocación. Las pruebas completas del runner y de presentación quedan registradas conforme se ejecuten.
