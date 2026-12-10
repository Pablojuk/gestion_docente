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
| [48619510634](https://github.com/Pablojuk/gestion_docente/actions/runs/48619510634) | `f08f6ff` acota el selector a la vista previa correcta y añade alta, edición y pérdida de conexión en el navegador. Resultado global pendiente. |

## Cobertura por completar antes del cierre

Revisar de forma independiente la aceptación administrativa de alta y edición completa, el volumen de horarios y la contención concurrente entre planificación y guardado tradicional. Quedan por comprobar todos los escenarios cruzados desde las dos vías de entrada, incluidos pérdida de respuesta durante el guardado, cierres, traslados, horarios consecutivos y equivalencia de boletín y certificado con documentos ya emitidos. El modelo de una institución por proyecto aísla con instancias separadas. Una plataforma que aloje varias instituciones por proyecto necesita un diseño y una validación específicos.

Las capturas se generan con Playwright sobre datos sintéticos y se consultan, cuando el recorrido genera el archivo, en el artefacto `academic-supabase-and-browser` de la ejecución. El repositorio conserva el test y el enlace a Actions. El APK de M2.3 tiene su evidencia separada. En M2.4 quedan pendientes la integración Android y la prueba en dispositivo físico.

Mantener los requisitos de producción del plan aprobado. La decisión operativa inmediata consiste en cerrar los escenarios transversales anotados en esta rama. M3, cualquier fusión y cualquier cambio a producción requieren autorización expresa.
