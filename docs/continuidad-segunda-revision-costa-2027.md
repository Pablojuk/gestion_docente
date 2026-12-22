# Gestión Docente · Segunda revisión de QA Costa 2027–2028

## Punto de partida

El manifiesto HTTPS del Site anterior y la rama de desarrollo coincidían en `68fbe83e38b279bb29b9c33b70fffa7736025fa4`. El historial de Supabase QA `fkogpzvwmvgaidgbwgwq` contiene las migraciones base agregadas y las dos revisiones de mejoras y textos generales. [Manifiesto anterior](https://gestion-docente-qa.pinkredwood32.chatgpt.site/documentos/version.json)

El Site de esta campaña se publica desde `feature/costa-2027-mejoras-funcionales-integrales` en la cuenta con acceso de edición. Su `/version.json` identifica el SHA de GitHub utilizado para generar el artefacto. [Preproducción de segunda revisión](https://gestion-docente-qa-costa.alerthoop128.chatgpt.site/)

## Correcciones

- La cuenta de docente no tutor estaba vinculada a `costa-qa-otro`, con tres tutorías de Quinto EGB, paralelo `qa-anual-b`. Se reasignaron a `costa-qa-doc` en los períodos `costa-qa`, `qa-anual-costa` y `qa-anual-sierra`. Supabase verificó 0 tutorías y 10 asignaciones para el primer docente, y 21 tutorías para el segundo. El total siguió en 21.
- El menú comprueba las tutorías registradas al volver a la pestaña, al abrir Certificados y cada 15 segundos mientras la pestaña está visible. Las consultas a Supabase se autorizan por grupo en cada operación.
- La preparación, creación y eliminación de sesiones requieren Rectorado en el backend, incluida la creación iniciada desde Horario. La edición de marcas en sesiones existentes conserva el distributivo, el cierre y las revisiones. La vista previa de ausencia de jornada indica explícitamente el alcance de la operación.
- El HTML adjunto sirvió como referencia de diseño. Los modelos A y B comparten el renderizador del reporte individual, las notas del cuaderno y las escalas vigentes. Se conservan la cabecera académica, los indicadores, las siete columnas del desglose, el gráfico, las escalas y los textos pedagógicos. El cuaderno por insumos carece de modalidad y observación por actividad. El comportamiento institucional de grupo no es una observación específica por asignatura.
- «Descargar PDF» abre el diálogo nativo del navegador con el mismo documento A4 que usa «Imprimir». Las sugerencias permanecen en la aplicación y el PDF y la compartición usan los textos guardados.
- La compartición nueva usa una instantánea con campos permitidos, un token de 32 bytes cuya huella SHA‑256 se guarda en el servidor y vigencia de 168 horas. El enlace usa un fragmento de URL y la lectura envía el token por POST sin sesión Auth. La RPC aplica un límite de 60 intentos por minuto en cada una de 16 franjas, valida el vencimiento y la revocación y devuelve `no-store`, `no-referrer` y `noindex`. La revocación tiene efecto en la siguiente petición. La vista abierta comprueba el estado al regresar, al imprimir y cada minuto.
- Las llamadas de compartición con cuenta del representante mantienen sus contratos anteriores. El cambio de permisos de sesiones también rige en el Site anterior porque ambos usan el mismo backend. Un docente que intente preparar fechas desde esa interfaz recibirá el rechazo de Rectorado.

## Aplicación y reversión

1. Comprobar el historial agregado, las funciones actuales y el proyecto de destino. Aplicar solamente `20261223222000_segunda_revision_qa.sql` al Supabase QA. La migración crea una lista de períodos habilitados que empieza vacía.
2. Habilitar la compartición por posesión únicamente en los períodos sintéticos verificados `costa-qa` y `qa-anual-costa` con una inserción explícita en `private.periodos_enlace_reporte_qa`. Verificar las cuentas y contar tutorías y asignaciones.
3. Para contener la compartición, revocar los enlaces con `revocado_en = statement_timestamp()` en `private.enlaces_reporte_asignatura` donde todavía estén vigentes. Retirar de `private.periodos_enlace_reporte_qa` las dos habilitaciones de QA en la misma transacción. Se conservan instantáneas e historial. La interfaz anterior y los enlaces vinculados a un representante conservan su flujo.
4. Para revertir también la política de preparación de asistencia, quitar el disparador `proteger_administracion_sesiones` de `public.sesiones_asistencia` en QA, tras verificar que el frontend activo corresponde a la versión que se va a restaurar. Para revertir una versión de Sites, republicar su artefacto previo o inhabilitar el nuevo Site y conservar la dirección anterior.
5. Si hubiera que revertir los datos del laboratorio, reasignar a `costa-qa-otro` esas tres filas exactas solo tras verificar que siguen asignadas a `costa-qa-doc`. No hay cambios de credenciales que revertir.

## Aceptación manual

- Entrar como Rectorado, tutor y docente no tutor. Verificar el menú, la consulta de certificados por grupo y la actualización tras asignar o retirar una tutoría.
- Preparar una sesión como Rectorado. Registrar después asistencia individual con clic, abrir el detalle con clic derecho o teclado, registrar una justificación y revisar el consolidado por mes y trimestre.
- Comparar la vista previa de ausencia de jornada para los tres perfiles. Registrar y revertir en una fecha con sesiones sintéticas. Confirmar las revisiones concurrentes y el conteo diario de la asistencia consolidada.
- Abrir el reporte en los cuatro subniveles y ambos parciales. Guardar un texto extenso, imprimir en A4 y revisar la misma información en móvil. Comprobar la regresión trimestral de 8,72 en el boletín existente.
- Emitir un enlace sin representante vinculado. Abrirlo en incógnito, verificar el vencimiento, cambiar los textos del original y comprobar que el enlace conserva los datos emitidos. Revocar y repetir la consulta. Probar un enlace inválido.
- Confirmar que un certificado general continúa exigiendo su flujo habitual de autorización.

Antes de cualquier activación con datos reales, la institución debe evaluar el riesgo de reenvío de los enlaces y la conservación de instantáneas, validar la base de legitimación, el plazo de conservación, el acceso y el tratamiento de datos de menores conforme a la legislación ecuatoriana, y autorizar expresamente la activación. El enlace por posesión permite consultar el documento y no verifica la identidad del representante.
