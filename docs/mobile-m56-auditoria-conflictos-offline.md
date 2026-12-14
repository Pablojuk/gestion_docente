# M5 y M6 · Auditoría de conflictos de calificaciones y recuperación sin conexión

Repositorio [Gestión Docente](https://github.com/Pablojuk/gestion_docente). Corrección aislada en `fix/m56-conflictos-calificaciones-offline`, basada en el [cierre documental 5342318](https://github.com/Pablojuk/gestion_docente/commit/5342318414a1584d9813ee619475ad009eb2feb6). El cierre añade un commit con cuatro archivos de documentación sobre el [candidato 6561a68](https://github.com/Pablojuk/gestion_docente/commit/6561a68c623d738d86a5ed9a0ed08e3527e4cd9c). [CI histórica 49156249634](https://github.com/Pablojuk/gestion_docente/actions/runs/49156249634) pasó, incluida la instrumentación Android con página de 16 KiB y la precedencia web del contrato SQL. Su resultado corresponde a ese candidato.

## Diagnóstico

| Incidencia | Evidencia y alcance |
| --- | --- |
| Las escrituras de los tres intentos físicos terminaron confirmadas | El procedimiento permitió que el cliente siguiera conectado sin registrar la revisión de la operación ni el primer cambio local. Abrir un cuaderno usa primero la caché autorizada. Una copia ausente, una actualización explícita y la actualización posterior a un comprobante pueden consultar el servidor. Una operación iniciada sobre la revisión oficial vigente se puede confirmar legítimamente. Las revisiones vistas en pantalla antes del guardado no permiten atribuir cada intento a una causa concreta. |
| Un borrador podía perder su revisión original | En el candidato aprobado, `saveGrades` construía cualquier borrador desde la base oficial de la caché actual. Guardar solo como borrador tras una actualización sustituía su base aun cuando los cambios se hubieran hecho sobre la anterior. En Insumos y Desarrollo, la casilla genérica de revisión también permitía encolar sobre la copia nueva sin mostrar la diferencia por calificación. |
| El selector podía quedar vacío al recuperar acceso sin red | `PilotAttendance` cierra SQLCipher al enviar la aplicación a segundo plano o al bloquearla. Al reabrir, `PilotDashboard` montaba un cuaderno con selección vacía. La lista dependía de una identidad obtenida en línea, que `PilotSignIn` omite cuando el servidor está inaccesible. Así, una copia válida podía seguir cifrada y disponible sin que la interfaz permitiera seleccionarla. Cambiar la identidad en línea también podía remontar el cuaderno durante una reconexión. |
| La interfaz podía ocultar el conflicto | `PilotGradebook` daba prioridad al aviso local de encolado. El sondeo actualizaba el estado y habilitaba el botón, pero el aviso podía seguir indicando que la operación estaba pendiente. |
| Un comprobante o una resolución podían borrar un borrador posterior con las mismas notas | `AttendanceStore` identificaba el borrador vinculado a una operación por coincidencia textual de las notas. Los registros nuevos distinguen el UUID de su operación de un borrador guardado por separado. El esquema v7 añade una tabla pequeña para la última selección y conserva los datos v6. |
| Concurrencia en el servidor | La migración `20261213015000_calificaciones_android.sql` exige la revisión del cuaderno en Insumos y Desarrollo y revisiones por estudiante en Valoración directa. Usa el contrato académico existente, registra por UUID y huella y devuelve un comprobante sellado. Los desfases producen un conflicto sin aplicar la propuesta. La verificación histórica incluye cambios web seguidos de un envoltorio Android con revisión obsoleta. |
| Cierres nativos | La reapertura histórica sin gateway en [CI 49155142515](https://github.com/Pablojuk/gestion_docente/actions/runs/49155142515/job/151210830042) mostró `SIGSEGV`, salida `APP CRASH(NATIVE)`, WebView 133.0.6943.137 y marcos de `libc.so`. La traza no identifica al llamador. La atribución al emulador, a WebView o al código nativo de la aplicación sigue indeterminada. La CI aprobada de base y la CI final de la corrección carecen de un SIGSEGV registrado. La rama de corrección conserva el primer fallo de instrumentación como fallo de la ejecución. |

## Ciclo de vida y precondiciones

| Estado | Comportamiento |
| --- | --- |
| Cuaderno limpio | La aplicación puede recuperar la copia cifrada y actualizarla bajo autorización. Seleccionar un estudiante guarda su posición dentro del ámbito permitido. |
| Edición abierta | La captura usa la instantánea del editor. Se bloquea la actualización manual mientras hay cambios sin guardar. El puente rechaza un identificador de instantánea que ya no coincide. El bloqueo de Android cierra la vista y SQLCipher. Usa **Guardar solo como borrador** para hacer persistente una edición antes de cerrar o bloquear. |
| Borrador persistente | El primer guardado fija la revisión y los valores de origen. Volver a guardar conserva ambos. En Valoración directa se conservan las revisiones por estudiante. Una diferencia entre la revisión de Insumos o Desarrollo y la copia oficial se muestra antes de encolar. |
| Operación encolada | SQLCipher conserva UUID, huella, propuesta y base. El coordinador puede reintentar el mismo UUID después de una pérdida de conexión o de un comprobante. En Insumos y Desarrollo, una revisión de cuaderno distinta puede elevar a revisión incluso un cambio en otro estudiante. La comparación de campos distingue qué valores pueden aplicarse y cuáles se superponen. |
| Conflicto | El aviso y **Revisar sincronización** muestran el estado de la operación. La comparación presenta original, propuesta y versión oficial. Se requiere una lectura autorizada del servidor para confirmar desde la comparación. La selección explícita crea una operación nueva sobre la revisión mostrada. Si la web escribe otra vez, la segunda operación se somete a la misma comprobación y puede volver a entrar en conflicto. |
| Confirmación | Se requiere un comprobante oficial con UUID, huella, sesión, revisión, hora y sello. Una confirmación retira únicamente el borrador asociado. Los borradores guardados por separado siguen disponibles. |
| Desbloqueo y reapertura | SQLCipher recupera catálogo, trimestre, nómina, insumos, notas, borrador, cola y selección cuando la instantánea y el permiso siguen vigentes. El selector usa las asignaciones del permiso firmado y los nombres de caché disponibles. Una actualización fallida puede conservar la última copia vigente. |
| Vencimiento, renovación y reinicio | Continúa el límite de 24 horas de las copias y el límite firmado del permiso. Una copia de otro permiso o arranque requiere una consulta autorizada. Vuelta a obtener una copia bajo el permiso vigente, el borrador recupera su base anterior. Los datos guardados permanecen cifrados durante el bloqueo. |
| Colas y cuentas | Asistencia y calificaciones comparten un coordinador nativo serial. La cola reclama por contexto y fecha de reintento, omite conflictos y aplica el ámbito del permiso. Un conflicto en una cola no bloquea una operación elegible de la otra. El almacenamiento está ligado a institución y cuenta. |

Los borradores creados con una versión que ya sustituyó su base conservan el historial disponible en SQLCipher. La aplicación no puede reconstruir de forma fiable los valores originales que ya se perdieron.

## Archivos y pruebas

| Archivos | Cobertura |
| --- | --- |
| `PilotGradebook.tsx`, `PilotDashboard.tsx`, `PilotSignIn.tsx`, `gradesContext.ts`, `localAttendance.ts` | Restauración del selector y edición, estado prioritario del conflicto, comparación de tres versiones y envío explícito. |
| `PilotAuthorizedStoragePlugin.java`, `AttendanceStore.java` | Revisión fija de borradores, comprobante sellado, migración v6 → v7, ámbito cifrado y preservación de borradores separados. |
| `PilotIntegratedUiTest.java`, `m56-grade-web.py` | Barreras entre Android y el contrato web aislado. Comprueba el borrador de R7 tras R8 y el ciclo de conflicto R4 → R5 → R6 → R7. En el primer conflicto se comparan sin registro, 9,10 y 5,25. En el segundo se comparan 5,25, 9,10 y 5,75. |
| `PilotOutboxTest.java` | Verificación de revisión y cuerpo persistidos, aislamiento por asignación, conflicto de asistencia y de calificaciones, recuperación v6 → v7, duplicados y borrador separado tras comprobante. |
| `mobile-m21-android.yml`, `pilot-auth-stack.sh`, `pilot_auth_server.py` | Reutiliza la regresión aprobada y ejecuta la prueba dirigida solo en la rama de corrección, con el mismo stack sintético y la imagen de 16 KiB. |

La CI histórica es evidencia previa sobre contratos, boletines, almacenamiento y empaquetado. La instrumentación nueva recrea la actividad con el gateway retirado. La suite previa cubre además el cierre de proceso y el bloqueo del almacén autorizado. La reapertura del cuaderno tras muerte de proceso o bloqueo en el Galaxy queda en el procedimiento físico.

## Procedimiento determinista para Antigravity

Preparar el laboratorio con [la guía de prueba física](mobile-m56-prueba-fisica.md) y [la referencia de M4.7](mobile-m47-cierre-fisico.md). Compilar y registrar el SHA de la rama de corrección. Mantener en el Galaxy el mismo paquete, firma de instalación y firmante de permisos del ensayo si se comprueba la migración. Trabajar solo con la cuenta y el cuaderno sintéticos. Si hay datos de prueba de un intento anterior, usar una matrícula sin nota o registrar el valor original real antes de empezar.

1. Con el túnel activo, abrir **Notas**, asignación `m6-assignment` (ASIG-001, CUR-001, m6-notas), trimestre `m42-trim`, **Insumos**, **Aporte 1**. Seleccionar una matrícula sintética, por ejemplo `m6-student-2`. En la web del laboratorio comprobar el valor inicial y anotar la revisión R.
2. Ejecutar `adb -d reverse --remove tcp:54329`. Confirmar con `adb -d reverse --list` que el túnel no aparece. La web aislada sigue operativa en el anfitrión.
3. Introducir **9,10** en Android y pulsar **Guardar calificaciones**. Registrar la hora y el estado pendiente o recuperable. Con el túnel todavía retirado, bloquear y desbloquear. También se puede ejecutar `adb -d shell am force-stop ec.gestiondocente.piloto.authorized`, abrir la aplicación y desbloquear el almacén. Volver a **Notas** y comprobar la selección, la propuesta y la operación pendiente.
4. Desde la web, cambiar la misma matrícula y el mismo aporte a **5,25**. Verificar R+1 y ese valor. Restablecer el túnel con `adb -d reverse tcp:54329 tcp:54329`. Mantener Android desbloqueado en primer plano y esperar el estado **Conflicto de revisión**. En la web, comprobar que siguen **5,25** y R+1.
5. Pulsar **Revisar sincronización** y, si se solicita, **Consultar comprobante**. Capturar las tres versiones visibles. Con la comparación abierta, escribir **5,75** desde la web y verificar R+2. En Android seleccionar **9,10** y pulsar **Confirmar nueva operación**. Comprobar el segundo conflicto, la terna **5,25 / 9,10 / 5,75** y que R+2 sigue intacta.
6. Refrescar la comparación y tomar una decisión explícita. Si se aplica **9,10**, verificar el comprobante y R+3 en web, así como la nota del boletín aplicable. Si se conserva la versión oficial, comprobar que **5,75** y R+2 permanecen. Registrar el primer resultado de cada caso.
7. Para el caso de borrador, guardar una segunda propuesta con **Guardar solo como borrador** en una matrícula sin nota. Escribir en web sobre ese aporte, actualizar el cuaderno en Android y volver a guardar el borrador. Verificar que conserva la revisión original, encolar y comprobar el conflicto. Repetir con una modificación web en otra matrícula o insumo para comprobar la indicación de cambios independientes.
8. Dejar una calificación en conflicto y encolar una asistencia de otro contexto. Verificar el comprobante de asistencia y la persistencia del conflicto. Repetir en orden inverso. Cambiar de docente sintético y comprobar que el otro cuaderno, la selección y la cola no aparecen. Verificar permisos y caché vencidos con su vigencia real o una autorización corta del laboratorio. Los borradores se revisan tras recuperar acceso autorizado.

| Variante física | Evidencia requerida |
| --- | --- |
| Sin acceso al gateway con Wi-Fi activo | Retirar el túnel. Registrar el estado de la cola antes y después de recuperarlo. |
| Sin red en Android | Deshabilitar Wi-Fi y datos móviles. Con copia y permiso vigentes, comprobar el catálogo y la edición de Notas. Registrar por separado el estado de la red y del túnel. |
| Pantalla apagada, segundo plano y proceso detenido | Ejecutar cada transición con una nota guardada, desbloquear y confirmar la misma matrícula, revisión base y propuesta. |
| Permiso vencido o renovado | Usar el permiso de corta duración del laboratorio si se requiere una espera breve. En Notas se debe indicar el vencimiento. Tras renovar y actualizar en línea, el borrador debe seguir disponible con su revisión original. |
| Caché vencida | Verificar el aviso que solicita actualización y volver a descargar con acceso vigente. El umbral de 24 horas, la vinculación a un permiso y la separación por arranque se verifican en la instrumentación con reloj controlado. |

Cambiar la conectividad solo después de comprobar el estado de cada paso evita depender de la velocidad de interacción. Guardar capturas y trazas saneadas junto con los SHA del código y APK. Producción, `main`, las ramas y los proyectos excluidos quedan fuera del ensayo. La prueba termina en M6.

## Registro de ejecuciones de la corrección

[CI 49184195356](https://github.com/Pablojuk/gestion_docente/actions/runs/49184195356) compiló los APK, verificó firma y alineación, aprobó la prueba nueva de independencia de colas y se detuvo en la regresión de recuperación de asistencia. Al reemplazar una operación, la primera versión de la corrección comparaba también el contenido anterior de asistencia, incluso cuando esa comparación solo correspondía a calificaciones o a la elección de conservar la versión oficial. Se restringió la comparación a esos casos. La ejecución fallida se conserva como evidencia. El caso de concurrencia del formulario se encontraba después del paso que se detuvo.

[CI 49185107647](https://github.com/Pablojuk/gestion_docente/actions/runs/49185107647) aprobó el reemplazo de operaciones de asistencia, la independencia de colas y la recuperación del comprobante de notas. La instrumentación nueva llegó a abrir la nota original. Se detuvo antes de retirar el túnel porque la función `Files.writeString` usada para señalizar al anfitrión no está disponible en la biblioteca Java de Android. La prueba pasó a usar la API de bytes empleada por la suite existente. Ese fallo de instrumentación se conserva en el historial de CI.


[CI 49185932573](https://github.com/Pablojuk/gestion_docente/actions/runs/49185932573), iniciada antes de publicar la corrección del marcador, aprobó la migración y las comprobaciones de vigencia y de colas. La nueva prueba agotó el plazo esperando el selector habilitado del trimestre `m42-trim`, antes de la fase `downloaded`. El registro identifica la aserción y carece de señales suficientes para atribuirla a una causa concreta. El candidato final ejecutó la misma selección y completó las barreras.

## Resultado final automatizado

El candidato [a552f66882c604f0b1ae5c636065c946d30504c6](https://github.com/Pablojuk/gestion_docente/commit/a552f66882c604f0b1ae5c636065c946d30504c6) aprobó la [CI 49186057876](https://github.com/Pablojuk/gestion_docente/actions/runs/49186057876/job/151309870839). El registro suma **95 pruebas aprobadas**. Son 46 instrumentales Android, 38 regresiones académicas, 3 pruebas de combinación y 8 de modos del laboratorio. Pasaron la verificación de firma y alineación y la instrumentación en Android 36 con `PAGE_SIZE=16384`. La ejecución mantuvo privados los APK y las claves.

| Punto de control del ensayo | Resultado observado |
| --- | --- |
| Antes de desconectar Android | En R4 el Aporte 1 de la matrícula 2 estaba sin registro. |
| Operación pendiente y reapertura | Android guardó 9,10, recreó la actividad sin gateway y recuperó el borrador, la operación pendiente y la selección del estudiante. |
| Primer conflicto | La web escribió 5,25 en R5. Android presentó sin registro / 9,10 / 5,25. La consulta independiente confirmó que R5 y 5,25 se mantuvieron. |
| Segundo conflicto | La web escribió 5,75 en R6 mientras estaba abierta la comparación. Android presentó 5,25 / 9,10 / 5,75. La consulta independiente confirmó que R6 y 5,75 se mantuvieron. |
| Confirmación posterior | La nueva decisión explícita obtuvo comprobante. La web confirmó 9,10 en R7. |
| Borrador con copia actualizada | Android conservó R7 tras actualizar a R8 y volver a guardar el borrador de 8,25 de la matrícula 3. Mostró sin registro / 8,25 / 4,25. Al conservar la versión oficial, la web siguió en R8 con 4,25. |
| Colas, ámbito y vencimiento | SQLCipher conservó la propuesta, revisión y selección en la migración de v6 a v7. La instrumentación reclamó asistencia con una nota en conflicto y luego reclamó calificaciones con la asistencia en conflicto. Verificó la exclusión por ámbito, la deduplicación y el límite de 24 horas de la caché. |
| Cambios en otra calificación | Una prueba local de React con puente simulado presentó, en la misma comparación, una nota superpuesta y otra con cambio independiente. La interfaz distinguió ambos casos. El contrato global del cuaderno conserva su comprobación de revisión. |

El Galaxy S21 Ultra y los documentos del laboratorio físico quedan pendientes de comprobación con Antigravity. Para seguir la incidencia de la tercera ejecución, incluir en el primer resultado físico la selección del trimestre y su restauración tras bloquear o cerrar el proceso. La validación y las escrituras de CI se hicieron contra cuentas y bases desechables. `main`, el candidato original, Supabase productivo y el proyecto excluido quedaron intactos.
