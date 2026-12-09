# Pruebas académicas de regresión · Fase 3

La referencia funcional es `22d09c2`, con la apertura documental en `11a46b2`. La ejecución se limita a [test/pre-mobile-regression](https://github.com/Pablojuk/gestion_docente/tree/test/pre-mobile-regression). La suite caracteriza el comportamiento de los casos ACA pendientes y verifica los contratos técnicos y los alcances institucionales con evidencia previa.

## Inventario

| Clase | Evidencia y casos |
|---|---|
| Cálculo y validación | `CAL-01…23`, `PON-01`. Límites, ausencia frente a cero, insumos, ponderación histórica y explícita, precisión, evaluaciones, refuerzos, reemplazo y revocación. Las entradas compartidas de paridad fijan los resultados en centésimas. |
| Caracterización | `CIE-02` para ACA-01, `PRO-01/02` y `CON-01` para ACA-02, `ASI-01` y `MAT-04` para ACA-03, `CUAL-08` y `CIE-01` para ACA-04. [Evidencia y decisiones](academic-decisions.md). |
| Integración académica | `MAT-02…04`, `ASI-03`, `CUAL-10`, `CIE-01/02`. RPC de aplicación, observaciones, importación, nómina, expediente histórico, sesiones y cierre. `CON-01/02` comprueban carreras con dos conexiones reales y la versión que queda guardada. |
| Requisito aprobado | DOC-01 de Fase 2.2 autoriza 2.º a 4.º de EGB. Se conserva la matriz de emisión para esos grados y se lleva a Chromium junto con los otros niveles autorizados. |
| Seguridad y recuperación | Simulacro heredado de Auth, RLS contextual de SEC-01, PostgREST, Storage, Edge, sesiones, cuentas, certificados, detalle de notas y restauración con catálogo idéntico. `API-01` enlaza datos sintéticos persistidos, lectura pública y revocación. |
| Documentos e interfaz | `DOC-01`, más certificados y seis pruebas de Chromium para boletines/PDF/Excel, asistencia, vista compartida, importación y componente de cierre. Los casos de interfaz usan respuestas controladas para reproducir el orden de lecturas y los fallos de transporte. `UI-API-01` comprueba ambos visores con PostgREST real. |

## Cobertura por nivel y módulo

| Nivel | Calificaciones y especialidades | Documentos y cierre |
|---|---|---|
| Inicial | Perfiles de ambos niveles, destrezas, escalas A/EP/I/NE, observaciones válidas e inválidas y registros parciales. | Consolidado cualitativo y certificados trimestrales/anuales de desarrollo. |
| Preparatoria | Currículo Integrado, rutas para ECA y Educación Física, destrezas y observaciones. | Consolidado cualitativo y certificados trimestrales/anuales. |
| Elemental | Valoración directa, precedencia cuando el cuaderno está completo y reemplazo por valoración directa si faltan datos. Perfiles de Cívica, Comportamiento y Lectura. | Certificados de 2.º, 3.º y 4.º por los tres cortes, incluidos resultados por insumos y valoración directa cuando faltan. |
| Media | Cálculo regular, Lectura, Cívica y Comportamiento. Matrícula, Excel, proyecto, asistencia, refuerzos, cierre y supletorios con estados y Junta. | Boletín trimestral vigente y anual de revisión cerrada, reporte de asistencia, detalle, certificados, PDF y Excel numérico. |
| Superior | Perfil regular, Cívica, Comportamiento, Lectura y OVP. Se comparan puntajes especiales en TypeScript/PostgreSQL. | Certificados, cobertura compartida del motor cuantitativo y configuración admitida para cierre. |
| BGU | Perfil regular, Cívica, Comportamiento, materias adicionales y exclusión de Lectura/OVP de la ruta ordinaria. | Certificados, configuración de cierre, evidencia heredada de T3 y Excel. |

## Resultados de referencia

| Escenario sintético | Resultado esperado y observado en la ejecución final |
|---|---|
| Aporte 8,00, proyecto 8,00, evaluación 9,00 | 8,15 con la suma ponderada. |
| Aporte 7,99, proyecto 7,99, evaluación 8,07 | Total 8,00, aunque los parciales visibles truncados sean 5,59 y 2,40. |
| Cero en el cálculo interno, con restantes valores de 1,00 | Resultado 0,30 y registro completo. Si falta el aporte, resultado pendiente. El guardado ordinario rechaza cero. La entrada de supletorio sí admite valores desde cero. |
| Proyecto con 7,01 y una materia pendiente, luego segunda entrega de 9,00 | 7,01 con una entrega y 8,00 con dos. Una corrección a 9,00 deja 9,00. |
| Media: promedios anuales 4,00, 4,01, 6,99 y 7,00 | 4,00 fuera de elegibilidad, 4,01 y 6,99 habilitados, 7,00 aprobado directamente. NR conserva el anual y un supletorio aprobado deja 7,00 como definitiva. |
| Una falta y un presente en la misma fecha | Una falta en dos sesiones de materia y presente en la consolidación diaria. |
| Cuaderno con revisión obsoleta y apertura simultánea | Conflicto `40001`, una escritura válida y un único asiento para la apertura. |
| Cierre capturado, cambio posterior en T1 y recálculo autorizado | La captura conserva 7,00 hasta recalcular. El nuevo T1 queda 8,00 y el anual 7,33. |

## Ejecución y evidencia

Acciones instaladas en el runner: Ubuntu 24.04, Node.js 22, `npm ci`, compilación y chequeo de tipos, CLI Supabase fijada por el simulacro, PostgreSQL y servicios aislados en Docker. Node Test y Vite prueban los módulos reales. Las aserciones PostgreSQL usan `psql` y el stack existente. Playwright Python y openpyxl, fijados en el workflow, comprueban la interfaz y el tipo de celda de XLSX. No se agregaron paquetes npm ni se requiere cambiar el lockfile. Los artefactos contienen TAP, salida de verificaciones de navegador e informe de recuperación. Sus entradas, cuentas y enlaces se generan en el runner con datos sintéticos.

| Commit | Ejecución | Resultado |
|---|---|---|
| `0f1dcbf` | [48413305834](https://github.com/Pablojuk/gestion_docente/actions/runs/48413305834) | TypeScript, comparación PostgreSQL, backend aislado y 24 certificados Chromium aprobados. |
| `82fe8f5` | [48413950836](https://github.com/Pablojuk/gestion_docente/actions/runs/48413950836) | 37 de TypeScript y 36 de PostgreSQL aprobadas, 0 fallidas, 0 omitidas por el runner. Los 24 certificados, PDF, Excel y el simulacro también aprobaron. |
| `f331063` | [48414500733](https://github.com/Pablojuk/gestion_docente/actions/runs/48414500733) | El simulacro aprobó. La suite de interfaz tuvo 1 caso aprobado y 3 errores del fixture de React. |
| `6743b74` | [48414841501](https://github.com/Pablojuk/gestion_docente/actions/runs/48414841501) | 39 PostgreSQL y la verificación PostgREST académica aprobadas. Persistieron los tres errores del fixture. |
| `8c5bdd4` | [48415292130](https://github.com/Pablojuk/gestion_docente/actions/runs/48415292130) | El arranque de React quedó corregido. Pasaron 3 de 4 casos de interfaz. El selector del cierre falló al buscar el nombre sin el código de su celda. |
| `ace3604` | [48415529035](https://github.com/Pablojuk/gestion_docente/actions/runs/48415529035) | 37 TypeScript, 40 PostgreSQL, los 24 certificados y ambas verificaciones reales de PostgREST y Chromium pasaron. El caso del selector de cierre seguía pendiente en ese commit. |
| `64d0059` | [48416086295](https://github.com/Pablojuk/gestion_docente/actions/runs/48416086295) | PostgreSQL, API, visores reales y 24 certificados aprobados. Pasaron 5 de 6 casos de interfaz, incluida la importación y el reintento. El conteo de guardado se hizo antes de recibir la solicitud. |
| `2ae7196` | [48416980861](https://github.com/Pablojuk/gestion_docente/actions/runs/48416980861) | Ambos jobs y sus artefactos aprobaron. El caso de doble pulsación observó una sola escritura con la revisión y nota esperadas. |

| Verificación final | Ejecutadas | Aprobadas | Fallidas | Omitidas |
|---|---:|---:|---:|---:|
| TypeScript | 37 | 37 | 0 | 0 |
| PostgreSQL | 40 | 40 | 0 | 0 |
| Interfaz y documentos en Chromium | 6 | 6 | 0 | 0 |
| **Total de las tres suites** | **83** | **83** | **0** | **0** |

En la misma ejecución pasaron las 24 combinaciones reaprovechadas de certificados, el simulacro de recuperación y las verificaciones `API-01` y `UI-API-01`. El detalle y el certificado mostraron 7,73 para la misma matrícula sintética. El resumen incluye la revocación de ambos enlaces, los PDF, los logos, el Excel y el cierre entre pestañas. [Evidencia de Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48416980861).

Los números TAP cuentan cada caso registrado por Node, aunque cada caso incluya varias aserciones. El informe de Chromium para certificados registra 24 combinaciones y otras comprobaciones como resumen separado. Los escenarios sin implementación se enumeran abajo y no se incluyen en los conteos del runner.

## Hallazgos técnicos de la ejecución

| Severidad y alcance | Causa, reproducción y corrección |
|---|---|
| Bloqueante para la prueba de navegador | Tres casos importaban componentes React desde un HTML interceptado que carecía del preámbulo de Vite. `8c5bdd4` sirve el HTML de prueba desde Vite. El run siguiente ejecutó los cuatro casos. |
| Bloqueante para una aserción de cierre | El nombre y el código se muestran en el mismo encabezado de fila. La búsqueda de texto exacta por nombre no encontraba esa celda. `64d0059` usa el rol de encabezado de fila y el prefijo del nombre, preservando la comprobación de que una respuesta antigua no reemplaza el curso vigente. |
| Sincronización de la prueba de doble pulsación | La aserción leía el contador al deshabilitarse el botón, antes de que Playwright registrara la solicitud. `2ae7196` espera la respuesta de guardado, verifica el resultado y cuenta las solicitudes de ese doble clic. |
| Diagnóstico del entorno | El lint PostgreSQL mantiene dos advertencias heredadas y cero errores. Openpyxl advierte que el XLSX carece de estilo predeterminado y aplica uno al abrirlo. Los valores numéricos y las filas esperadas se validan de forma independiente. |

## Alcance pendiente y criterios para la Fase 4

| Brecha residual | Alcance y motivo |
|---|---|
| Variantes documentales de materias especiales | Se cubren perfiles, puntajes y certificados en los niveles correspondientes. Falta automatizar cada variante de boletín, confirmar todas sus páginas y contrastar su diseño con referencias visuales institucionales. |
| Alta masiva a reapertura en una única sesión de usuario | Los pasos críticos están verificados mediante RPC y SQL, junto a pruebas de componentes y visores. Falta un único recorrido autenticado de todos los formularios sobre la misma cohorte. |
| Interrupciones de otros módulos y navegador adicional | Se prueban pérdida de respuesta en cierre, recuperación de lectura, cambios de contexto y revisiones concurrentes. Falta expandir cortes de red y conciliación de cada tipo de escritura y repetir en otros motores de navegador. |
| Casos institucionales sin regla aprobada | El comportamiento actual está caracterizado. Los resultados oficialmente exigibles para rectificaciones, proyectos parciales, vigencias y Junta esperan decisiones de Rectorado. |

- Mantener ACA-01 a ACA-04 pendientes. La revisión pasa por identificar la regla aprobada, registrar la decisión y fijar los ejemplos esperados antes de cambiar fórmulas, cierres, asistencia o formatos.
- Obtener una ejecución integral aprobada sobre el último commit que afecte el producto o la suite. Todo cambio técnico posterior requiere su propia evidencia en la capa afectada.
- Revisar las brechas pendientes con Rectorado antes de autorizar el inicio de Fase 4. Cualquier trabajo de sincronización móvil deberá conservar explícitamente resultados, versiones, permisos y el tratamiento de conflictos de esta base.
- Toda publicación requiere identidad administrativa verificada, vía de recuperación independiente, respaldo real recuperable, restauración verificada y autorización expresa del propietario.

## Continuidad en Fase 4

La expectativa histórica de `MAT-04` corresponde a la línea de referencia de Fase 3. Tras la autorización de Rectorado, el caso pasa a exigir N/A antes de incorporarse y a partir del retiro. El día de traslado debe aplicar en destino y quedar fuera del origen. Las marcas y notas anteriores permanecen vinculadas al grupo donde se guardaron. `ASI-04` contrasta los mismos límites en el cálculo que usan las vistas y los documentos.

| Extensión | Verificación |
|---|---|
| Recorrido autenticado | Alta individual de estudiante con código automático, matrícula fechada, asignación, tres cuadernos, asistencia, cierre, certificado compartido y reapertura con la misma matrícula. El recorrido ejecuta Auth y PostgREST reales y comprueba PostgreSQL. |
| Caso de asistencia | La matriz identifica el día previo como N/A, distingue fechas heredadas sin verificar y conserva la lectura de la falta del grupo de origen. La acción «Todos» envía únicamente la matrícula vigente y editable. |
| Documentos | Pruebas de boletín en Elemental, Media, Superior y BGU, y de Lectura y OVP. Se conservan las 24 combinaciones de certificados, PDF, notas compartidas y Excel. |
| Compatibilidad | Chromium para la suite de interfaz y los PDF. WebKit para inicio de sesión, detalle de notas y reporte de asistencia. Las pruebas de iPhone físico siguen pendientes. |
| Rendimiento | Planes PostgreSQL en el clúster aislado, peso de compilaciones y medianas de navegación controlada. [Resultados](performance-baseline.md). |

El inventario de cobertura pendiente conserva el recorrido completo de formularios en una sola sesión de navegador, las variantes documentales aún sin un caso directo y la interrupción de escrituras de todos los módulos. [Arquitectura y criterios de paso](architecture-optimization.md).

### Ejecución integral de Fase 4

| Suite | Ejecutadas | Aprobadas | Fallidas | Omitidas |
|---|---:|---:|---:|---:|
| TypeScript | 38 | 38 | 0 | 0 |
| PostgreSQL | 40 | 40 | 0 | 0 |
| Chromium | 9 | 9 | 0 | 0 |
| WebKit | 3 | 3 | 0 | 0 |
| **Total** | **90** | **90** | **0** | **0** |

La ejecución de `9c7124f` aprobó también el recorrido autenticado, los dos visores con servicios reales, las 24 combinaciones de certificados, las descargas y la reconstrucción y recuperación sintética con 53 migraciones. [Logs y artefactos](https://github.com/Pablojuk/gestion_docente/actions/runs/48429369757).
