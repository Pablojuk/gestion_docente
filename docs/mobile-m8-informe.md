# Gestión Docente Android · M7 y M8

## Base y estado

La rama `feature/m7-m8-preproduccion-integral` parte de [f1c4cb9](https://github.com/Pablojuk/gestion_docente/commit/f1c4cb9332e3d797953be17d4adb5235dacee9a6). Respecto de [a552f66](https://github.com/Pablojuk/gestion_docente/commit/a552f66882c604f0b1ae5c636065c946d30504c6), el cierre modifica un único documento. La [CI de base 49186057876](https://github.com/Pablojuk/gestion_docente/actions/runs/49186057876) aprobó 95 pruebas y verificó Android 36 con páginas de 16 KiB, sin publicar artefactos. Esta evidencia corresponde a M5 y M6. Se conservan la caché v7, los borradores, revisiones, comprobantes e independencia de las colas.

El candidato técnico para la campaña de Antigravity es [`67c6ad1a3c96dc5083ed7f8c11c8b5a643ab4899`](https://github.com/Pablojuk/gestion_docente/commit/67c6ad1a3c96dc5083ed7f8c11c8b5a643ab4899), validado integralmente por la [ejecución 49288408374](https://github.com/Pablojuk/gestion_docente/actions/runs/49288408374). La aceptación física y la firma privada del Galaxy siguen pendientes.

| Entrega | Estado y evidencia |
| --- | --- |
| M7 · Funcionalidad | Documentos en Android con el visor compartido, consultas oficiales bajo el perfil docente, detalle de notas, vista provisional offline y exportación explícita. La [matriz documental](mobile-m7-documentos.md) identifica fuentes, permisos y alcances. |
| M7 · Fidelidad | La impresión y el PDF desde el diálogo de impresión usan el HTML y CSS compartidos. El PDF directo ofrece una copia vectorial legible con paginación propia. El diseño visual de esta copia puede diferir de la plantilla. Excel reutiliza el exportador web. |
| M8 · Variante y laboratorio | Paquete release separado, preparación de firma privada, entorno aislado persistente, fixtures sintéticos y scripts de arranque, respaldo, restauración y recuperación de acceso. El arranque y la restauración se verificaron con Docker en un runner aislado. |
| M8 · Regresión Android | El flujo aprobó 50 pruebas instrumentadas e incluye PDF, Excel, aislamiento de archivos y cierre del visor. La firma estable y las pruebas del teléfono corresponden a la campaña física. |
| Producción | Se prepara el [procedimiento futuro](mobile-m8-despliegue-futuro.md). Sigue pendiente la aceptación y autorización expresa del propietario. |

## Resultado local y medidas

- Compilaciones web y móvil con TypeScript. El escaneo del paquete móvil verifica CSP de conexión cerrada y ausencia de URLs y credenciales Supabase de producción.
- Ensayo visual local con 200 matrículas, PDF de cuatro páginas, Excel OOXML con números y texto español, asistencia trimestral y anual, consulta de certificados, detalle de notas y vista provisional offline.
- JavaScript de arranque móvil 305,01 kB y 97,91 kB gzip. La sección de documentos carga bajo demanda (185,05 kB y 49,66 kB gzip). Excel se carga al exportar (75,89 kB y 21,66 kB gzip). En la base, el JavaScript de entrada medía aproximadamente 299 kB antes de gzip. Las cifras corresponden a los archivos generados por Vite, no a memoria ni tiempos del Galaxy.
- Pruebas dirigidas de los contratos del gateway y del laboratorio. La validación real de identidad, RLS, APK, almacenamiento y restauración de volúmenes consta en la sección de resultados de CI.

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

La campaña física incluye permanencia de varios días y casos dirigidos de bloqueo a los 30 minutos, TalkBack, teclado, migración histórica, conflictos deterministas, restauración de selección y verificación de PDF, impresión, Excel y boletines. Falta medir arranque en frío, memoria y tiempos de uso recurrente en el Galaxy. La instrumentación verificó Android emulado. La instalación privada en el Lenovo y la prueba con el Samsung son parte de la campaña posterior.

El trabajo conserva `main` en el SHA productivo declarado y el candidato anterior en su rama. La ejecución utiliza datos sintéticos. Producción, GitHub Pages, distribución Android y el proyecto excluido quedan fuera de esta campaña.

## Resultados de CI y publicación

Antes de enviar el candidato privado se revisaron sus 23 commits, 71 versiones de archivos y 61 archivos del árbol final. La revisión de rutas, contenido y datos de prueba confirmó que el cambio era código, configuración no sensible y documentación. Los dos ajustes posteriores también pasaron el control de publicación. El primer [commit público `bfd9c62`](https://github.com/Pablojuk/gestion_docente/commit/bfd9c626089400cd35f729f2d272ebe7b795b1b1) reproduce exactamente el árbol del candidato privado `6cb0eedabeec989df7994f6f461d16f119f236ea` sobre el cierre aprobado de M5 y M6. El historial del paquete privado se conserva como punto de recuperación.

| Cobertura | Evidencia final |
| --- | --- |
| Regresión automatizada | 114 pruebas contabilizadas. Son 50 instrumentales de Android, 38 académicas, 3 de combinación de versiones, 5 de horario y 18 Python (4 de contratos documentales, 8 de modos del piloto y 6 de aislamiento y operación del laboratorio). [Job Android](https://github.com/Pablojuk/gestion_docente/actions/runs/49288408374/job/151649119770) · [Job Docker](https://github.com/Pablojuk/gestion_docente/actions/runs/49288408374/job/151649120004) |
| M1 complementario | En Chromium, el piloto compilado aprobó navegación táctil, vigencias, consulta sin red y rechazo de una ruta ajena. |
| Plataforma y APK | Android 36 confirmó `PAGE_SIZE=16384`. Pasaron la comprobación ELF de SQLCipher para arm64 y x86_64, la alineación ZIP y la firma del paquete de aceptación. El APK de prueba ocupó 11 705 716 bytes. Se instaló y arrancó en el emulador con `Status: ok`, con un reinicio real verificado mediante `BOOT_COUNT`. |
| M5 y M6 | Se comprobó concurrencia y reconciliación, independencia de colas, migración y reinicio. El segundo conflicto sobre la matrícula sintética dejó 5,75 en R6. La nueva decisión confirmó 9,10 en R7. El gateway documental leyó 9,10 en el cuaderno y en el detalle individual, rechazó el acceso cruzado y rechazó una acción de escritura. |
| M7 · Formatos y seguridad | En Chromium se verificaron la vista trimestral y anual con fuentes externas bloqueadas, el PDF de cuatro páginas y Excel para 200 matrículas, incluyendo notas numéricas y texto con apariencia de fórmula. En Android se verificaron el PDF paginado, el rechazo de contenido activo en Excel, el permiso temporal de solo lectura y el cierre de la vista al bloquear. El diálogo y la impresora física quedan en la campaña. [Job de documentos](https://github.com/Pablojuk/gestion_docente/actions/runs/49288408374/job/151649119349) |
| M8 · Persistencia | Docker inició el servicio en el loopback, creó el respaldo y lo restauró en una campaña separada. Verificó identidades, inicio de sesión, matrículas, asistencia, calificaciones y conservación del firmante. |
| Seguridad de publicación | La auditoría actual de dependencias de ejecución informó cero avisos conocidos. Las tres ejecuciones de M7–M8 registraron cero artefactos. Las claves de prueba y los respaldos permanecieron en los runners desechables. |

La [primera ejecución](https://github.com/Pablojuk/gestion_docente/actions/runs/49286678730) encontró un atributo obligatorio en el lint de red de release. Se declaró `includeSubdomains="false"`, preservando la única excepción de texto claro para `127.0.0.1`. La [segunda ejecución](https://github.com/Pablojuk/gestion_docente/actions/runs/49287580608) compiló el APK y detectó que el runner no tenía el archivo de firma en la ruta supuesta. El flujo ahora genera un firmante efímero exclusivo para la validación y lo retira al terminar. La ejecución final aprobó las comprobaciones completas con el lint activo.

Las tres ejecuciones usaron la rama `feature/m7-m8-preproduccion-integral`. GitHub conserva `main` en `455d0f3c0588cec576f9b5163c1f02a146312fa4` y la rama de corrección M5–M6 en `f1c4cb9332e3d797953be17d4adb5235dacee9a6`. No hubo migraciones nuevas ni operaciones sobre Supabase productivo. La campaña física única se prepara con el SHA técnico indicado arriba.
