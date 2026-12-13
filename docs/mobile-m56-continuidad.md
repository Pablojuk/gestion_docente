# M5 y M6 · Arquitectura, pruebas y continuidad

Base exacta `0ad377f62c631a0e2785883aa3268d3279a30b66`. Rama `feature/m5-m6-integracion-academica`. El [cierre documentado de M4.7](mobile-m47-cierre-fisico.md) contiene la distinción entre prueba física, CI y pendientes. Los puntos de control se pueden recuperar con `git log --reverse --oneline 0ad377f..HEAD`.

## M5 · Asistencia

El UUID de operación y la huella de los bytes originales permanecen estables en cada reproceso. Los recibos confirmados conservan las garantías de M4. La migración `20261213014000_resolver_asistencia_android.sql` agrega el RPC v2 y un registro privado de conciliaciones. Ambos endpoints de asistencia respetan los sellos del servidor. Tras siete días, la cola deja de enviar automáticamente la operación. Consultar el comprobante desde la interfaz recupera un recibo si ya se aplicó o sella la operación anterior como no aplicada bajo el mismo bloqueo transaccional que el intento original. Se conserva su captura para consulta y trazabilidad.

El editor y el horario presentan diferencias por estudiante con un contexto base identificable. Cuando existen los tres valores, la combinación conserva los cambios independientes de estado y observación. Si falta el original o ambas partes modificaron el mismo campo, se exige una elección explícita. El guardado sobre la versión oficial actual crea otro UUID en la misma transacción SQLite que archiva el anterior. El RPC repite su control de revisión ante cualquier nuevo cambio. Las propuestas requieren un cuaderno o clase todavía accesibles bajo el ámbito actual.

## M6 · Calificaciones

| Perfil | Fuente de reglas y escritura |
| --- | --- |
| Cuantitativo y elemental por insumos | `cuaderno-insumos`, `guardar_cuaderno_por_insumos`, `guardar_cuaderno_con_mejoras` y `guardar_cuaderno_con_proyecto` |
| Lectura, Cívica, Comportamiento y OVP | Rúbricas y escalas existentes. Comportamiento usa el mismo cuaderno de Cívica si el ámbito permite consultarlo. |
| Valoración directa | Cuaderno autorizado existente. `guardar_borrador_cualitativo` aplica revisión por matrícula. |
| Desarrollo e Inicial | Destrezas, observaciones y escala de `cuaderno-desarrollo` con `guardar_cuaderno_desarrollo`. |

El RPC de lectura entrega el catálogo de una asignación o el cuaderno de un solo trimestre con su nómina activa, columnas, valores, revisiones, mejoras, peso y proyecto consolidado cuando aplica. El límite de respuesta es 240 KiB. El RPC versionado de escritura envía un parche al cuaderno oficial usando la misma frontera de revisión que protege a la web. El comprobante se escribe en la misma transacción de la calificación. Las calificaciones ausentes se representan como nulas o celdas inexistentes. El rango cuantitativo vigente admite 1,00 a 10,00. Los resultados estimados en Android usan las funciones compartidas y se muestran como provisionales.

Los cierres definitivos, supletorios y las ponderaciones globales se mantienen bajo sus procesos y permisos existentes. La edición móvil trabaja con los insumos autorizados del cuaderno. La generación nativa de documentos queda para M7. Los informes web continúan leyendo las mismas tablas oficiales.

## Almacenamiento cifrado y transporte

SQLCipher v5 añade las bases originales de comparación y la marca de conciliación a la cola existente. Su índice conserva una sola operación activa por contexto. V6 añade una caché de hasta 32 instantáneas segmentadas por asignación y trimestre. SQLCipher conserva los borradores y operaciones anteriores. Una copia académica vence a las 24 horas y el permiso offline sigue con un máximo de 72 horas. El coordinador nativo comparte validación, almacén, reintentos y control de respuestas tardías entre asistencia y calificaciones. Las colas independientes esperan según su propio contexto y tiempo de recuperación. No se encola una tarea de envío en WorkManager porque el almacén debe permanecer cerrado durante el bloqueo.

En calificaciones, el docente elige los valores que desea aplicar cuando hay un conflicto. El RPC verifica la revisión actual y conserva cualquier captura anterior al resolverla. Los valores oficiales se mantienen separados de los locales hasta el comprobante. El gateway y las pruebas usan exclusivamente el Supabase desechable.

## Cierre automatizado y alcance de la evidencia

Candidato de código `6561a68c623d738d86a5ed9a0ed08e3527e4cd9c`. La ejecución [49156249634](https://github.com/Pablojuk/gestion_docente/actions/runs/49156249634/job/151214374573) corresponde a este SHA y terminó con 44 pruebas instrumentales Android, 38 regresiones académicas, 3 pruebas de comparación y 8 pruebas del laboratorio aprobadas. Total de 93 aprobadas y 0 fallidas en esa ejecución. Se verificaron la firma, la alineación de 16 KiB y Android 36 con `PAGE_SIZE=16384`. La ejecución registró 0 artefactos.

| Criterio | Evidencia disponible | Comprobación física pendiente |
| --- | --- | --- |
| M5 · Idempotencia, concurrencia y conciliación | Supabase desechable verificó deduplicación, precedencia de una escritura web y sellado de operaciones. Android recuperó el comprobante aun con una interrupción del envío y repitió la consulta sobre la misma operación. | Conciliar desde la interfaz una operación en disputa entre web y el Galaxy. Confirmar la revisión, el resultado y la ausencia de escritura duplicada. |
| M6 · Borrador y sincronización | La prueba nativa guardó un borrador, encoló la nota, perdió el comprobante tras el commit y lo recuperó. El SQL del laboratorio comprobó una sola revisión oficial con la nota esperada. | Editar sin acceso al gateway, cerrar el proceso, reiniciar, reabrir con autorización y comprobar el envío de la cola. |
| M6 · Reglas y documentos | Las regresiones y el laboratorio verificaron reglas compartidas, valores inválidos, cambios web, aislamiento y persistencia oficial. Los informes web conservan sus fuentes de datos. | Contrastar los datos sincronizados con cuaderno, detalle de notas, boletines y certificados en el laboratorio web. |
| Almacenamiento, permisos y capacidad | La instrumentación cubrió migración, recuperación de borradores, reinicio, revocación y bloqueo. Se midieron 17 555 bytes para el cuaderno cuantitativo de 199 matrículas y se incluyó una matrícula adicional de desarrollo con otro docente. | Completar la migración v3 → v4 sobre la misma cuenta sintética y comprobar la actualización al esquema v6 en el Galaxy. Los demás pendientes están en el registro de M4.7. |

Las pruebas dirigidas que se registraron durante el desarrollo incluyeron Elemental, Lectura, OVP, Cívica, el espejo de Comportamiento y Bachillerato en PostgreSQL local con las columnas compartidas. El ejercicio de Chromium para Notas usó un puente simulado. Estas evidencias complementan el APK y el gateway reales de CI. La aceptación física depende de los casos que detalla el procedimiento.

Puntos de control [M4.7](https://github.com/Pablojuk/gestion_docente/commit/370865e792ad873c5f12d15d4370956909f1b0c2), [visor](https://github.com/Pablojuk/gestion_docente/commit/7e49db68c7cc77586ab24783d644f6c035017ed0), [M5](https://github.com/Pablojuk/gestion_docente/commit/5f5bde416fa155a8606da000095a9c8427584d0a), [M6](https://github.com/Pablojuk/gestion_docente/commit/453dc15f264150be4bf5c8580e8ac68a985b6fe6) e [integración](https://github.com/Pablojuk/gestion_docente/commit/250fa5239bc3082781d9f00efc90c659776dc1bf). La [comparación desde M4](https://github.com/Pablojuk/gestion_docente/compare/0ad377f62c631a0e2785883aa3268d3279a30b66...6561a68c623d738d86a5ed9a0ed08e3527e4cd9c) contiene los 33 archivos del candidato de código y las dos migraciones. El cierre documental es posterior a ese candidato. La ejecución citada valida exclusivamente el SHA aprobado de código.

## Diagnóstico de los cierres nativos

| Evidencia | Hallazgo |
| --- | --- |
| [M4 · Formulario](https://github.com/Pablojuk/gestion_docente/actions/runs/49121613776/job/151103982799) | `SIGSEGV` al ejecutar `loginCancelSaveAndBackgroundFromTheForm`. |
| [M4 · Borrador tras cierre](https://github.com/Pablojuk/gestion_docente/actions/runs/49123690171/job/151110517839) | `SIGSEGV` en `recoversDraftInNewProcessWithoutServerAndHidesItAtTimeout`. |
| [M5–M6 · Reapertura sin gateway](https://github.com/Pablojuk/gestion_docente/actions/runs/49155142515/job/151210830042) | `SIGSEGV` en `reopensAfterProcessExitWithoutTheGateway` y estado de salida `APP CRASH(NATIVE)`. El registro contiene además un corte previo de ADB del que el emulador se recuperó para continuar con la instrumentación. |
| [M5–M6 · Primera consulta de Notas](https://github.com/Pablojuk/gestion_docente/actions/runs/49154130490/job/151207582090) | Fallo de aserción en la consulta de los trimestres tras abrir Notas. Se ajustó la coordinación de lecturas nativas y el caso pasó en la ejecución final. |
| [M5–M6 · Candidato aprobado](https://github.com/Pablojuk/gestion_docente/actions/runs/49156249634/job/151214374573) | La reapertura sin gateway, la recuperación tras cierre y los flujos de comprobantes terminaron en su primer intento de instrumentación. El registro de ejecución carece de `SIGSEGV` y de activaciones del reintento de lectura. |

Los tres cierres se observaron en el emulador Android 36 x86_64 de 16 KiB con `com.google.android.webview` 133.0.6943.137, en escenarios distribuidos entre M4 y M5–M6. El resumen registra la muerte del proceso instrumentado y marcos de `libc.so`, con información insuficiente para identificar a su llamador. El patrón es compatible con un fallo intermitente del entorno de ejecución. La atribución al emulador, a WebView o a código nativo de la aplicación sigue **indeterminada**.

El flujo aprobado permite un único intento adicional solo en dos lecturas, cuando la instrumentación registra `Process crashed` junto con `SIGSEGV`. El primer fallo se imprime en el log y el intento adicional se escribe por separado. Las escrituras y los fallos de aserción siguen la ruta de fallo normal. Esta revisión mantiene visibles las ejecuciones fallidas y conserva la ejecución verde tal como se produjo, sin volver a ejecutar casos. La validación física registrará cualquier cierre al primer intento como incidencia abierta, incluso si un intento de diagnóstico posterior concluye.

## Antigravity · Validación física única

Seguir el [procedimiento de validación física](mobile-m56-prueba-fisica.md) con el SHA aprobado de código, datos sintéticos y el gateway desechable. El procedimiento reúne los pendientes de M4.7, la prueba de conciliación M5, el ciclo offline M6 y las comprobaciones de los documentos web. La evidencia de CI y la aceptación en dispositivo se registran por separado.
