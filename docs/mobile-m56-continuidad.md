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

## Evidencia dirigida

En Supabase desechable, el contexto de calificaciones de 199 matrículas del cuaderno cuantitativo ocupó 17 555 bytes. La institución sintética tiene una matrícula adicional de desarrollo con otro docente. El ensayo separó revisión web, solicitud duplicada, rechazo de valores inválidos, aislamiento y conservación del comprobante. En PostgreSQL local se ejercitaron también elemental, lectura, OVP, Cívica, el espejo de Comportamiento y Bachillerato, con las columnas de las funciones compartidas. La vista de Notas se probó en Chromium con un puente simulado para rango, decimal, separación de borrador y envío y retiro de datos al bloquearse. La prueba nativa usa el APK y el gateway reales.

## Antigravity · Validación física única

1. Recuperar el SHA candidato de la rama M5–M6 y preparar un checkout privado en el Lenovo. Seguir la [compilación privada y el túnel USB](mobile-m4-integral.md#m47--prueba-física-privada-con-antigravity) con un firmante nuevo, Docker local y las cuentas sintéticas provisionadas. Registrar el código, SHA-256, modelo y Android. Conservar la instalación previa y sus borradores si la firma difiere.
2. En el Galaxy S21 Ultra, completar los pendientes físicos de M4.7. Mantener pantalla encendida para la prueba de inactividad de 30 minutos y verificar por separado el bloqueo al apagarla. Probar TalkBack, teclado físico y, con respaldo y cuenta sintética reutilizada, migración física v3 a v4.
3. En asistencia, provocar un conflicto entre dos escritores autorizados. Comparar original, propuesta y oficial. Confirmar la elección, provocar un segundo cambio concurrente y comprobar la conservación del borrador. Confirmar que los reportes muestran los registros oficiales y se pueden imprimir.
4. En Notas, abrir una asignación autorizada y un trimestre. Guardar un borrador y una operación sin conexión. Forzar cierre, reabrir, reconciliar al reconectar y repetir con edición web simultánea. Comparar el cuaderno oficial, boletines, detalle de notas y certificados. Repetir con valoración directa y desarrollo y comprobar el aislamiento tras cambiar de cuenta.
5. Terminar la sesión, retirar el túnel, detener el stack desechable y cerrar el acceso al firmante. Mantener APK, credenciales y claves en privado. La aprobación física se registra con la confirmación del propietario.
