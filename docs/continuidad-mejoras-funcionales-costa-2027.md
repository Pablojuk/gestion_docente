# Continuidad de Gestión Docente · Mejoras funcionales Costa 2027–2028

## Base y alcance

La web QA servía la revisión `17b080303e63184393bcaa983542a7e297605df3` de `feature/costa-2027-documentos`. El manifiesto HTTPS, el HTML y el activo JavaScript coincidían con la exportación `0639eea3cb63fdecdd9f6c8ea1b88817ca5ea24f` de `qa-public/documentos`. La versión de Sites `dcf618aa44f97455c4e4d69a38615a08fe04746b` corresponde al alojamiento de QA. [Manifiesto de QA](https://gestion-docente-qa.pinkredwood32.chatgpt.site/documentos/version.json)

La rama `feature/costa-2027-mejoras-funcionales-integrales` se deriva de ese código. Las migraciones nuevas son `20261223220000_mejoras_funcionales_integrales.sql` y `20261223221000_textos_documentos_generales.sql`. La base de QA tiene un historial agregado de migraciones. Aplica únicamente los dos scripts nuevos, en orden, una vez verificados sus prerrequisitos. El historial agregado impide usar un `db push` general como sustituto de esa verificación.

El recuento inicial en QA fue 62 estudiantes, 176 matrículas, 469 cuadernos, 15.764 sesiones, cinco cuentas, 525 bloques y 21 tutorías. Verifica los recuentos tras la migración con las mismas tablas y conserva las cuentas sintéticas para las pruebas. El uso ordinario posterior puede incrementar estos valores.

## Operación en QA

| Área | Comprobación |
| --- | --- |
| Perfiles | Rectorado administra estudiantes, matrículas, distributivo y docentes. Los docentes consultan sus asignaciones. Comprueba que Certificados aparece solo para Rectorado y usuarios con tutoría y que la consulta se limita al grupo autorizado. |
| Horario | Usa dos jornadas publicadas en el mismo período con pausas diferentes. Asigna a cada jornada las materias de su grupo. Comprueba la vista semanal, el calendario y los cruces por docente. Finaliza los bloques vigentes antes de desactivar una asignación de la que dependan. |
| Asistencia | Conserva el clic para cambiar estado y el clic derecho para abrir detalle. El botón de detalle de la celda también permite abrirlo con teclado o en pantallas táctiles. El registro de jornada muestra las sesiones existentes, requiere confirmar el reemplazo de marcas y permite una reversión sujeta a la revisión de cada sesión. |
| Rectificaciones | En las correcciones de calificaciones ya registradas y de asistencia, Rectorado ingresa un motivo. El historial privado guarda los valores anterior y nuevo, la matrícula, el contexto y la revisión de la operación. El cierre del período conserva sus restricciones. |
| Importación de docentes | Desde Docentes, descarga la plantilla. Conserva la identificación como texto. Confirma altas, actualizaciones y estados tras revisar la vista previa. El lote se aplica en una transacción y detecta fichas que cambiaron después de la vista previa. |
| Reporte de notas | Elige período, curso, paralelo, asignatura, estudiante, trimestre y parcial. Comprueba el desglose, el corte y el estado pendiente con datos sintéticos. Imprime o guarda el PDF A4 desde el navegador. |
| Representantes | Rectorado verifica y vincula al representante en el módulo documental. Emite un enlace por representante y corte. Comprueba acceso de la cuenta autorizada, revocación, caducidad a siete días y el mensaje para WhatsApp. La instantánea conserva el registro de notas y textos emitido. |

## Fundamento normativo

El sitio oficial publica el Acuerdo MINEDEC-MINEDEC-2026-00082-A, expedido el 4 de octubre de 2026. El artículo 7 establece la escala cualitativa de Elemental. El artículo 8 establece la valoración final cuantitativa de 1,00 a 10,00 para Media, Superior y Bachillerato y el truncamiento a dos decimales. El artículo 9 prevé valoración cualitativa para asignaturas optativas y adicionales. Los artículos 10, 30, 37 y 39 tratan la detección temprana, el comportamiento, los aportes e informes. La transitoria octava mantiene el Acuerdo 2024-00031-A para Costa–Galápagos 2026–2027. La segunda dispone actualizar el instructivo de evaluación. Antes de la activación institucional de Costa–Galápagos 2027–2028, corresponde conciliar el instructivo actualizado y el calendario oficial aplicable. [PDF oficial del Ministerio](https://educacion.gob.ec/wp-content/uploads/downloads/2026/10/MINEDEC-MINEDEC-2026-00082-A.pdf)

Los textos sugeridos son propuestas institucionales. La aplicación usa los resultados de los cálculos existentes, mantiene la redacción personalizada cuando las notas cambian y ofrece consultar o recuperar la sugerencia actual. El certificado, el trimestral, el parcial y el reporte por asignatura conservan sus propios textos personalizados y permiten recuperar la sugerencia vigente. Los datos y las fórmulas de demostración del HTML adjunto se excluyen de la aplicación.

## Aceptación consolidada

- Rectorado. Configurar dos recreos diferenciados y verificar un cruce real entre jornadas. Abrir Distributivo y configurar la carga de un profesor sintético. Probar el aviso al desactivar una asignación con bloques vigentes.
- Rectorado. Importar un XLSX sintético correcto, otro con duplicados y uno que actualice el estado de una ficha tras confirmar la vista previa. Verificar el directorio y la ausencia de altas en Auth.
- Docente no tutor. Verificar menú, asignaciones de solo lectura, horario y asistencia propios. Emitir un reporte de su materia. Comprobar que no aparece Certificados.
- Tutor. Consultar sus grupos de tutoría, imprimir un certificado individual y registrar una ausencia de jornada para un alumno vigente. Revisar marcas anteriores, confirmar, verificar el consolidado diario y revertir.
- Rectorado. Rectificar una marca y una nota de un docente con un motivo. Comprobar que una revisión obsoleta y un período cerrado rechazan el guardado.
- Comparar la regresión trimestral de 8,72 y los dos parciales con sus actividades respectivas. Revisar el PDF A4 en Elemental y Media, Superior o Bachillerato. Modificar una sugerencia y comprobar que una actualización de notas conserva el texto guardado.
- Representantes. Abrir el enlace como la cuenta autorizada. Probar otra cuenta, un enlace caducado y uno revocado. Comparar el contenido emitido antes y después de corregir las notas.
- En escritorio, revisar que los cuatro controles principales de Asistencia queden en una fila cuando el ancho lo permite. En móvil, comprobar que los controles se reagrupan y se conserva el detalle individual.

## Reversión

1. Si es necesario contener la emisión, ejecuta `supabase/rollback/mejoras_funcionales_integrales.sql` únicamente en el proyecto QA. Revoca los enlaces nuevos por asignatura y conserva las instantáneas, las fichas, las notas y el historial. La contención deshabilita los disparadores de rectificación que requieren el nuevo cliente.
2. Restituye los artefactos web de `0639eea3cb63fdecdd9f6c8ea1b88817ca5ea24f` en la rama de publicación de QA, mediante un nuevo commit de restauración. Confirma el manifiesto, la conexión a Supabase QA y el acceso a los documentos anteriores.
3. Conserva tablas y columnas añadidas si ya existen datos de la campaña. Para reactivar, vuelve a habilitar los tres disparadores y restituye los `GRANT EXECUTE` de las funciones revocadas. Emite enlaces nuevos para los reportes por asignatura.
4. La reversión de una ausencia concreta se realiza desde su historial mientras cada sesión conserve la revisión esperada. Con cambios posteriores, rectifica los registros de forma individual y conserva la trazabilidad.

## Android

La fase futura de Android debe conservar el toque simple para alternar estado. La pulsación prolongada de 3 a 4 segundos para el detalle requiere pruebas de accesibilidad, cancelación de gestos y prevención de cambios accidentales. Incorpora la ausencia de jornada con vista previa y confirmación, y comprueba la separación de sesiones web y Android en cuentas con doble rol.
