# M2.4 · Registro de implementación y verificación

Rama de desarrollo `feature/admin-accounts-timetable`, desde `3737ba0f71f6b22b0346acedd1a80e000ec55124`. Se comprobó que `main` continuaba en `f9e5e8c7c71f283bfa546a6bdafefce7d6777022`. Se usó Supabase desechable con cuentas y datos sintéticos. La evidencia Android previa corresponde a M2.3, código `e0f76224`, y se consulta en [Actions 48606403349](https://github.com/Pablojuk/gestion_docente/actions/runs/48606403349).

## Cambios publicados

| Alcance | Commit de implementación | Elementos principales |
| --- | --- | --- |
| A · Directorio de docentes | `5ec76b3`, `10d921c` | `DocentesPage`, `CuentaDocenteDialog`, `CambioCorreoDocente`, función `account-management`, migración `20261210151000` y confirmaciones Auth locales |
| B.1 · Jornadas | `613cd31` | `JornadasPanel`, cálculo dinámico de intervalos, migración `20261210152000`, regresiones TypeScript |
| B.2 · Horarios | `e7177d9` | `HorariosAdminPanel`, bloques versionados, excepciones, validación de conflictos, migración `20261210153000` |
| B.3 · Asistencia contextual | `e06cfba`, `b80d786` | `HorarioAgenda`, repositorios y `MatrizAsistencia`, migración `20261210154000` |
| Recorrido integrado | `a972eac`, `b80d786`, `f08f6ff` | `m24-academic.yml`, `backend-isolated.py`, `browser_live.py` y regresión PostgreSQL `postgres-horario.test.mjs` |

[Comparación completa de cambios](https://github.com/Pablojuk/gestion_docente/compare/3737ba0...feature/admin-accounts-timetable) · [Diseño del horario y flujo académico](m24-jornadas-horario-asistencia.md) · [Controles del directorio](m24-cuentas-docentes.md) · [Plan de despliegue](audit/production-deployment-plan.md)

## Evidencia de integración continua

| Ejecución | Resultado observado |
| --- | --- |
| [48614658275](https://github.com/Pablojuk/gestion_docente/actions/runs/48614658275) | Primer ensayo de correo. El Auth desechable confirmaba automáticamente el correo nuevo. Se ajustaron confirmaciones en la configuración local. |
| [48615516462](https://github.com/Pablojuk/gestion_docente/actions/runs/48615516462) y [48615714291](https://github.com/Pablojuk/gestion_docente/actions/runs/48615714291) | Pasaron recuperación por correo sintético, validación de uso único, reconciliación, revocación y baja segura. La ejecución global falló por el recuento de migraciones fijado en 53. Se sustituyó el número fijo por la comparación exacta del inventario ordenado. |
| [48616965747](https://github.com/Pablojuk/gestion_docente/actions/runs/48616965747) | Ejecución exitosa de `e7177d9`. Pasaron 40 pruebas TypeScript, 42 PostgreSQL, 9 recorridos Chromium, 3 WebKit y la matriz previa de 24 certificados. Incluye jornadas de 45/40/50 min, copia controlada, historial, conflictos, PDF y Excel. |
| [48617833208](https://github.com/Pablojuk/gestion_docente/actions/runs/48617833208) y [48618175685](https://github.com/Pablojuk/gestion_docente/actions/runs/48618175685) | TypeScript, web y pruebas unitarias aprobadas. En HOR-03 se esperaba un rechazo de vigencia para una matrícula retirada, que el contrato canónico había rechazado previamente por estado. El nuevo caso mantiene una matrícula activa con incorporación futura para ejercer específicamente el control de vigencia. |
| [48618702227](https://github.com/Pablojuk/gestion_docente/actions/runs/48618702227) | `b80d786` aprobó TypeScript, web y 43 pruebas PostgreSQL, incluida la equivalencia del certificado estructurado entre las dos vías en HOR-03. El recorrido visual se detuvo porque el selector no distinguía la vista previa del configurador de la vista previa de asignación. |
| [48619510634](https://github.com/Pablojuk/gestion_docente/actions/runs/48619510634) | `f08f6ff` acota el selector a la vista previa correcta y añade alta, edición y pérdida de conexión en el navegador. Pasaron el job unitario y 43 pruebas PostgreSQL. Chromium se detuvo en el diálogo de cuentas. El artefacto conserva las tres capturas de jornadas y el registro del correo sintético. |

## Diagnóstico del diálogo y prueba de cierre

La función de cuentas exige que el encabezado `Origin` coincida con `APP_ORIGIN`. En el ensayo anterior, Chromium usaba `http://127.0.0.1:4190` y la función conservaba el origen de Pages que aplica por defecto. El diálogo depende de dos llamadas a esa función para mostrar correo e historial. El navegador no recibía datos utilizables y la comprobación de correo confirmado expiraba. El artefacto de aquel intento muestra las tres vistas previas y la aprobación de recuperación y reconciliación por API. [Artefacto 16438044804](https://github.com/Pablojuk/gestion_docente/actions/runs/48619510634/artifacts/16438044804)

El commit `5732f41c635e73aa9b93d4d6cd2520accda86895` fija el origen exacto en el stack desechable del ensayo. Verifica la confirmación en Auth, el rechazo de otro origen, el correo devuelto por la función y su presentación en el diálogo. También añade altas y edición en Chromium, dos períodos consecutivos, fallos antes y después de la confirmación del servidor, comparación del boletín, persistencia de certificados, concurrencia entre las entradas, cierre, traslado y una agenda paginada con 966 clases sintéticas. La comprobación mantiene el plazo original del selector. [Ejecución 48625036634](https://github.com/Pablojuk/gestion_docente/actions/runs/48625036634)

El primer candidato aprobó TypeScript, 40 pruebas unitarias y 43 PostgreSQL. Chromium mostró el correo como confirmado, comprobó alta y edición y avanzó por ambas clases y el primer boletín. El recorrido se detuvo al localizar el filtro de curso de Asistencia. El [artefacto 16444367701](https://github.com/Pablojuk/gestion_docente/actions/runs/48625036634/artifacts/16444367701) contiene el diálogo y la asistencia sintética.

La revisión `2b0e136ce4d7cead213f132b595b3766179701dd` añade nombres accesibles a los filtros y sincroniza de nuevo la agenda al recargar una sesión tras perder la respuesta. También comprueba que la escritura competidora causa exactamente `40001`, devuelto por PostgREST como HTTP 500 para errores de reversión transaccional. [Ejecución 48625958712](https://github.com/Pablojuk/gestion_docente/actions/runs/48625958712) · [Referencia de PostgREST](https://docs.postgrest.org/en/stable/references/errors.html)

## Dictamen y continuidad

**M2.4 completada en web aislada.** Los dos jobs de la ejecución [48625958712](https://github.com/Pablojuk/gestion_docente/actions/runs/48625958712) aprobaron el código `2b0e136ce4d7cead213f132b595b3766179701dd`. Aprobaron TypeScript, la compilación web, 40 pruebas unitarias, 43 pruebas PostgreSQL, nueve pruebas Chromium, tres WebKit y la matriz de 24 certificados con PDF y Excel. El stack desechable reconstruyó su catálogo, restauró los fixtures y ejercitó Auth, RLS, PostgREST y Edge. [Artefacto con capturas, resultados y mediciones](https://github.com/Pablojuk/gestion_docente/actions/runs/48625958712/artifacts/16446285425)

| Alcance | Dictamen en web aislada | Evidencia |
| --- | --- | --- |
| A · Cuentas docentes | Aprobado | Alta y edición en Chromium. Auth real desechable confirmó el correo. Se verificaron doble confirmación, reconciliación, recuperación de un solo uso, revocación, baja segura, último administrador y rechazo de actores ajenos. |
| B.1 · Jornadas | Aprobado | Salidas de 12:45, 12:10 y 13:20 para clases de 45, 40 y 50 minutos con recreo de 30 minutos. Vista previa, versionado, publicación y conservación de la versión anterior. |
| B.2 · Horarios | Aprobado | Creación, versión, vigencia, excepciones, cruces y accesos. Se consultaron 210 bloques como 966 clases de seis grupos en 31 días, en páginas de 500 y 466 sin duplicados. |
| B.3 · Asistencia contextual | Aprobado | Dos clases consecutivas e identidad de las sesiones entre la agenda y la entrada tradicional. Fallo de red previo al guardado, respuesta perdida tras confirmarse la escritura, reintento con rechazo de revisión y recarga de la matriz y la agenda. |
| Validación transversal | Aprobada | Mismas celdas del boletín al guardar por las dos vías. Puntajes y certificado previamente emitido conservados. Tras el traslado se preservaron marca y sesión de origen e instantánea histórica. Ambas entradas respetaron el cierre. En el guardado concurrente se aceptó una revisión y se rechazó la otra. |

GitHub confirmó `main` en `f9e5e8c7c71f283bfa546a6bdafefce7d6777022`. El trabajo quedó en `feature/admin-accounts-timetable`.

La validación de M2.4 se circunscribe a web y Supabase desechable. El APK de M2.3 y su prueba emulada conservan su evidencia independiente. La integración de M2.4 con Android y su ensayo físico requieren verificaciones propias. El modelo mantiene una institución por proyecto. El volumen sintético comprueba paginación para seis docentes y 31 días. Una ampliación institucional requiere contrastar su volumen y latencia mediante pruebas sintéticas representativas. El diagnóstico SQL registró ocho advertencias y dos advertencias adicionales. Se conservaron como observaciones del candidato y quedaron en el registro de CI.

Los requisitos de identidad, recuperación, respaldo, restauración y autorización del [plan de producción](audit/production-deployment-plan.md) conservan su condición bloqueante. M3 exige autorización expresa.
