# Inicio de la Fase 3 · Pruebas académicas automatizadas

## Punto de partida verificado el 9 de diciembre de 2026

- Producción web de referencia: `main` en `f9e5e8c7c71f283bfa546a6bdafefce7d6777022`. La rama de seguridad estaba 16 commits por delante.
- Rama de origen: `fix/pre-mobile-security` en `22d09c2977e2a5e057f17e084d14cb00043db8c3`. De este commit se creó `test/pre-mobile-regression`.
- Se revisaron los seis documentos de auditoría: [avance](remediation-progress.md), [seguridad](security-remediation.md), [respaldo](backup-recovery.md), [conciliación](migration-reconciliation.md), [decisiones académicas](academic-decisions.md) y [despliegue](production-deployment-plan.md). El directorio de migraciones contiene 51 versiones (45 históricas conciliadas y seis nuevas). Las dos excepciones de reconstrucción histórica se conservan.

## Evidencia heredada

| Evidencia | Comprobación |
|---|---|
| [Reconstrucción y recuperación inicial](https://github.com/Pablojuk/gestion_docente/actions/runs/48326495652), [RLS contextual](https://github.com/Pablojuk/gestion_docente/actions/runs/48327276852), [instantáneas estructuradas](https://github.com/Pablojuk/gestion_docente/actions/runs/48397050452) y [matriz de cuentas](https://github.com/Pablojuk/gestion_docente/actions/runs/48399696565) | Se confirmó en Actions el resultado exitoso del job y de los pasos de compilación y recuperación aislada de cada ejecución. |
| [Elemental](https://github.com/Pablojuk/gestion_docente/actions/runs/48401409782), [stack de 51 migraciones](https://github.com/Pablojuk/gestion_docente/actions/runs/48402646008) y [matriz ampliada y concurrencia](https://github.com/Pablojuk/gestion_docente/actions/runs/48403783565) | Se confirmaron los mismos resultados exitosos en Actions. El alcance de cada matriz está registrado en el avance de Fase 2. |
| [Validación integral final](https://github.com/Pablojuk/gestion_docente/actions/runs/48404111804) en `29f492fd68f31d1efb57512e755bc1800e01cf39` | Actions confirmó el éxito y la publicación del resumen `backend-recovery-evidence`. El avance registra 51 migraciones, Auth, PostgREST, RLS, Storage, ambas Edge Functions, concurrencia y restauración con catálogo idéntico. Registra dos advertencias SQL documentadas y cero errores. |
| [Diferencia hasta la base de Fase 3](https://github.com/Pablojuk/gestion_docente/compare/29f492f...22d09c2) | El commit posterior añade documentación y `scripts/validar-documentos-navegador.py`. La evidencia previa de Chromium, PDF y Excel figura en el avance y en la remediación. El workflow final enlazado ejecutó el simulacro de backend. |

## Condiciones para la Fase 3

- Resulta viable avanzar en aislamiento. La rama hereda las correcciones de seguridad. En el arranque se verificó la evidencia heredada. La implementación autorizada se registra en la cronología de esta rama.
- Las pruebas que requieran Docker, PostgreSQL o Supabase local se ejecutarán exclusivamente en GitHub Actions, con servicios desechables, fixtures sintéticos y sin credenciales ni conexión a producción. Logs y artefactos incluirán únicamente evidencia de la prueba. Se conservarán las comprobaciones de seguridad existentes y se vincularán los casos nuevos con las reglas y la evidencia previa que correspondan.
- ACA-01 a ACA-04 conservan el comportamiento vigente hasta una decisión expresa. DOC-01 conserva su autorización independiente.
- El disparador automático de Pages se limita a `main`. El workflow existente del simulacro está restringido a `fix/pre-mobile-security`. Esta rama de regresión no activa esos disparadores con el commit de apertura. No se abre un PR hacia `main` ni se ejecuta el despliegue manual.
- Toda publicación exige verificar la identidad administrativa, comprobar una vía de recuperación independiente, disponer de un respaldo real recuperable, verificar su restauración y obtener autorización expresa del propietario. El simulacro sintético acredita el procedimiento ensayado. La recuperación de una copia productiva permanece pendiente.

## Alternativas para la recuperación de producción

| Alternativa | Evaluación |
|---|---|
| Equipo o servidor institucional ya disponible, autorizado y ajeno a los entornos de IA y CI | Opción preferente si existe. Ejecutar allí el respaldo lógico siguiendo el procedimiento soportado de Supabase y custodiar una copia cifrada. El CLI utiliza un contenedor para `db dump`, de modo que Docker y el procesamiento se quedarían en ese equipo. |
| Clientes nativos de PostgreSQL en un equipo autorizado que ya disponga de ellos | Alternativa sin un stack local. `pg_dump` y los clientes de restauración trabajan contra servidores remotos. Antes de usar esta vía, comprobar compatibilidad de versión, permisos y cobertura equivalente para roles, Auth e historial respecto del procedimiento de Supabase. |
| Proyecto Supabase separado para verificar una restauración lógica | Viable si existe un cupo Free y caben la base, los objetos y las transferencias. Requiere autorización del propietario, acceso limitado y aislamiento de correos, webhooks e integraciones. El clonado administrado desde un backup físico exige un plan de pago y queda fuera del alcance. |

La copia productiva debe cubrir PostgreSQL, Auth, historial y permisos, y complementarse con una exportación de objetos de Storage con verificación de integridad y un inventario de Edge y configuración. La restauración debe acreditar disponibilidad de esos componentes y los permisos efectivos en un destino aprobado. GitHub, Actions y los entornos de IA quedan fuera de la custodia y la restauración. Registrar allí solo evidencia agregada sin identificadores ni credenciales cuando el propietario autorice el procedimiento. Las opciones quedan evaluadas, con disponibilidad del equipo y del destino aún por confirmar.

[Respaldo de Supabase](https://supabase.com/docs/guides/platform/backups) · [Respaldo lógico y restauración](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) · [CLI y contenedor](https://supabase.com/docs/reference/cli/supabase-config#supabase-db-dump) · [Límites Free](https://supabase.com/docs/guides/platform/billing-faq) · [Clonado administrado](https://supabase.com/docs/guides/platform/clone-project) · [Compatibilidad de pg_dump](https://www.postgresql.org/docs/current/app-pgdump.html)

## Cronología de la implementación

| Commit | Aporte |
|---|---|
| `11a46b2` | Abre la rama desde el cierre de Fase 2 y registra los límites. |
| `29be31c` | Pruebas de referencia de calificaciones, perfiles, asistencia, importación y documentos. |
| `0f1dcbf` | Workflow restringido a la rama, comparación PostgreSQL, 51 migraciones y reutilización de los certificados en Chromium. |
| `82fe8f5` | Matrículas, proyecto, calendario de asistencia, refuerzos, cierre y concurrencia en PostgreSQL. |
| `f331063` | Boletines, asistencia, detalle de notas y componente de cierre en Chromium. |
| `6743b74` | RPC reales del circuito documental, observaciones, traslado y apertura de cierre concurrente. |
| `8c5bdd4` | Corrige el arranque de React en la página de pruebas de navegador. |
| `ace3604` | Contrasta los dos visores con el PostgREST real del runner y amplía el alcance del cierre por nivel. |
| `64d0059` | Corrige el selector de cierre y añade importación XLSX en navegador y recuperación tras perder la respuesta de un guardado. |
| `2ae7196` | Sincroniza el conteo de solicitudes con la respuesta HTTP en la prueba de doble pulsación. |

La ejecución integral de `2ae7196` aprobó las tres suites y el simulacro con 51 migraciones. Los resultados de Actions, casos implementados, brechas y condiciones para Fase 4 se mantienen en [Pruebas académicas de regresión](regression-testing.md). Esta rama entrega evidencia para revisión del propietario antes de comenzar Fase 4.
