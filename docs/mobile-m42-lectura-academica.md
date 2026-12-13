# M4.2 · Lectura académica Android

Base exacta: `4780e29e281257feddffeab374c55ac7086a6701`. Rama: `feature/m4-sincronizacion-asistencia`.

## Contrato y alcance

`contexto_asistencia_android(text[])` reúne en una sola lectura estable de PostgreSQL las ocurrencias, nóminas, revisiones y marcas oficiales bajo el JWT docente. Reutiliza `private.clases_horario` (la lógica de `consultar_horario`), `listar_nomina_asistencia`, `aplicabilidad_asistencia` y las dos tablas oficiales. Los contratos y las políticas web quedan intactos. El RPC de lectura verifica al docente activo y cada asignación solicitada dentro de la institución única del proyecto. El gateway desechable vuelve a verificar el ámbito y Java deriva la solicitud del permiso firmado, fuera de la WebView. Los tokens se mantienen en la capa nativa.

PostgreSQL calcula el horizonte de 31 días en America/Guayaquil. Se muestran metadatos de fechas futuras y se restringe el acceso a marcas futuras. La UI distingue vigencia, editabilidad, suspensión y sesión sin marcas. El editor oficial queda pendiente de M4.3. Las sesiones sintéticas M3 y su editor de borradores permanecen como ruta de laboratorio separada. El límite de 160 caracteres se aplicará en el futuro editor de envíos, con preservación del texto anterior. Este bloque no modifica informes, sesiones, marcas ni boletines.

## Caché

SQLCipher v3 agrega una única fila reemplazable por ámbito institucional y cuenta del almacén existente. Cada instantánea contiene sus asignaciones y períodos, el identificador del permiso, el arranque y el tiempo monotónico local. En el piloto el RPC limita la respuesta a 240 KiB y el almacén admite un máximo de 300 KiB. El horizonte es una decisión de servidor del piloto. La descarga se actualiza por acción explícita. La copia puede volver a abrirse sin Internet tras desbloquear, mientras coincidan permiso y arranque. Caduca a las 24 horas monotónicas o antes si el permiso deja de ser válido. La expiración oculta la copia y requiere actualizar; conserva los borradores. Este TTL es un parámetro inicial de laboratorio distinto del plazo de 72 horas del permiso.

## Validación de laboratorio

La migración `20261213010000_contexto_asistencia_android.sql` está destinada exclusivamente a Supabase desechable durante M4.2. El fixture comprueba dos docentes, asignación cruzada rechazada, RLS en sesiones, duraciones, recreo, suspensión, edición, vigencias, revisiones y marcas. La instrumentación comprueba recuperación sin red y preservación de borradores al migrar. Para revisión posterior quedan la entrega con la acción «Guardar asistencia», la protección de la cola y la evaluación biométrica de M4.6. La navegación académica, el gateway y los tokens de este candidato son de laboratorio.
