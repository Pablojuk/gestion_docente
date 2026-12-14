# Gestión Docente Android · M7 y M8

## Base y estado

La rama `feature/m7-m8-preproduccion-integral` parte de [f1c4cb9](https://github.com/Pablojuk/gestion_docente/commit/f1c4cb9332e3d797953be17d4adb5235dacee9a6). Respecto de [a552f66](https://github.com/Pablojuk/gestion_docente/commit/a552f66882c604f0b1ae5c636065c946d30504c6), el cierre modifica un único documento. La [CI de base 49186057876](https://github.com/Pablojuk/gestion_docente/actions/runs/49186057876) aprobó 95 pruebas y verificó Android 36 con páginas de 16 KiB, sin publicar artefactos. Esta evidencia corresponde a M5 y M6. Se conservan la caché v7, los borradores, revisiones, comprobantes e independencia de las colas.

| Entrega | Estado y evidencia |
| --- | --- |
| M7 · Funcionalidad | Documentos en Android con el visor compartido, consultas oficiales bajo el perfil docente, detalle de notas, vista provisional offline y exportación explícita. La [matriz documental](mobile-m7-documentos.md) identifica fuentes, permisos y alcances. |
| M7 · Fidelidad | La impresión y el PDF desde el diálogo de impresión usan el HTML y CSS compartidos. El PDF directo ofrece una copia vectorial legible con paginación propia. El diseño visual de esta copia puede diferir de la plantilla. Excel reutiliza el exportador web. |
| M8 · Variante y laboratorio | Paquete release separado, preparación de firma privada, entorno aislado persistente, fixtures sintéticos y scripts de arranque, respaldo, restauración y recuperación de acceso. La prueba del servicio real y la restauración de volúmenes requiere Docker. |
| M8 · Regresión Android | El flujo reutiliza las pruebas de M4–M6 y añade PDF, Excel, aislamiento de archivos y cierre del visor. La firma estable y las pruebas del teléfono corresponden a la campaña física. |
| Producción | Se prepara el [procedimiento futuro](mobile-m8-despliegue-futuro.md). Sigue pendiente la aceptación y autorización expresa del propietario. |

## Resultado local y medidas

- Compilaciones web y móvil con TypeScript. El escaneo del paquete móvil verifica CSP de conexión cerrada y ausencia de URLs y credenciales Supabase de producción.
- Ensayo visual local con 200 matrículas, PDF de cuatro páginas, Excel OOXML con números y texto español, asistencia trimestral y anual, consulta de certificados, detalle de notas y vista provisional offline.
- JavaScript de arranque móvil 305,01 kB y 97,91 kB gzip. La sección de documentos carga bajo demanda (185,05 kB y 49,66 kB gzip). Excel se carga al exportar (75,89 kB y 21,66 kB gzip). En la base, el JavaScript de entrada medía aproximadamente 299 kB antes de gzip. Las cifras corresponden a los archivos generados por Vite, no a memoria ni tiempos del Galaxy.
- Pruebas dirigidas de los contratos del gateway y del laboratorio. La validación real de identidad, RLS, APK, almacenamiento y restauración de volúmenes se registra aparte como evidencia de CI cuando esté disponible.

## Auditoría de seguridad

| Nivel | Hallazgo o control | Evidencia y límite |
| --- | --- | --- |
| Moderado · corregido | El empaquetador Excel para Node incorporaba `minimatch` dentro del intervalo de dos avisos moderados. | Se fijó `11.0.12` en ese subárbol. La auditoría de dependencias de ejecución pasó de cuatro avisos transitivos a cero en el catálogo consultado. El exportador del navegador usa su entrada específica y pasó el ensayo de Excel. [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249) · [GHSA-c859-jr93-m5j4](https://github.com/advisories/GHSA-c859-jr93-m5j4) |
| Control de acceso | El puente documental requiere la conexión SQLCipher autorizada, permiso vigente y presencia en primer plano. Un resultado tardío se descarta tras el cierre. El gateway verifica la sesión y usa el JWT del docente para las RLS y las RPC existentes. | Proyecciones, filtros y acciones de solo lectura enumerados. No se añadieron migraciones ni concesiones SQL. La vista oficial se construye con datos confirmados por el servidor. El APK carece de rol de servicio. |
| Exposición de documentos | HTML con política restrictiva, recursos remotos bloqueados, sin JavaScript en el visor de impresión. Excel valida las partes del paquete y conserva texto del usuario como texto. | La salida se autoriza de forma explícita por el selector o compartidor de Android. Los permisos URI son de lectura y caducan. El archivo que el docente guarde fuera de la app queda bajo el control de esa aplicación o destino. [Android FileProvider](https://developer.android.com/training/secure-file-sharing) |
| Entorno | El servidor de pruebas escucha en loopback y el APK solo conoce el extremo local reenviado por USB. La compilación verifica la clave pública esperada, el entorno y el identificador. | La aceptación release tiene un paquete separado. Producción exige infraestructura y custodia aprobadas. Un dispositivo comprometido y sus servicios de impresión o aplicaciones externas quedan fuera del aislamiento de SQLCipher. |
| Riesgo residual · nativo | El SIGSEGV histórico ocurrió en la reapertura del emulador. La traza previa no identifica el llamador de `libc.so`. | Se conservan el [registro M5–M6](mobile-m56-auditoria-conflictos-offline.md), las rutas de proceso y el primer fallo en CI. El Galaxy registrará cada caso de cierre una sola vez antes de cualquier investigación adicional. |

La revisión cubre el cambio documental y de empaquetado, y conserva los controles de JWT, revocación, Keystore, bloqueo de 30 minutos e idempotencia del candidato de base. Las pruebas dirigidas representan los contratos descritos y dejan abiertos los casos físicos y la evaluación productiva.

## Continuidad y entregables

- [Matriz de documentos y checkpoint M7](mobile-m7-documentos.md)
- [Compilación, firma, actualización y reversión](mobile-m8-compilacion.md)
- [Laboratorio, scripts y restauración](mobile-m8-laboratorio.md)
- [Manual del docente](mobile-m8-manual.md)
- [Plantilla CSV de incidencias](mobile-m8-incidencias.csv)
- [Campaña física única](mobile-m8-aceptacion-fisica.md)
- [Producción futura](mobile-m8-despliegue-futuro.md)
- [Hoja de ruta](mobile-roadmap.md) y [registro de continuidad](mobile-progress.md)

La campaña física incluye permanencia de varios días y casos dirigidos de bloqueo a los 30 minutos, TalkBack, teclado, migración histórica, conflictos deterministas, restauración de selección y verificación de PDF, impresión, Excel y boletines. Falta medir arranque en frío, memoria y tiempos de uso recurrente en el Galaxy. La instrumentación verifica Android emulado cuando se ejecuta. El Lenovo y el Samsung son destinos de aceptación posteriores.

El trabajo conserva `main` en el SHA productivo declarado y el candidato anterior en su rama. La ejecución utiliza datos sintéticos. Producción, GitHub Pages, distribución Android y el proyecto excluido quedan fuera de esta campaña.

### Registro de validación y publicación

En la revisión local pasaron 46 pruebas JavaScript (38 académicas, 3 de combinación y 5 de horario), 12 pruebas Python de los contratos del piloto y 6 del laboratorio persistente. Pasaron la regresión visual de asistencia con fuentes externas bloqueadas, el recorrido documental de Chromium, la apertura del OOXML y la generación de Excel por la entrada Node. El informe M7 registra los límites de equivalencia gráfica. El entorno local carece de Docker, SDK de Android y acceso al Galaxy.

Se verificó en GitHub que `main` apunta a `455d0f3c0588cec576f9b5163c1f02a146312fa4` y que la rama M5–M6 apunta a `f1c4cb9332e3d797953be17d4adb5235dacee9a6`. Se creó la rama M7–M8 desde ese cierre. Durante el desarrollo, el mantenimiento eliminó un checkout transitorio y se reconstruyó el candidato. La revisión automática detuvo la subida de sus cambios de código y configuración al repositorio público y solicitó autorización directa. Los resultados de GitHub Actions, la restauración real con Docker y la instalación privada no figuran como aprobados en este punto de control.
