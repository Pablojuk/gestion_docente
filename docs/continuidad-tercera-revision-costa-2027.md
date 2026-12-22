# Gestión Docente · Tercera revisión de QA Costa

El punto de partida de la revisión fue `54e7929624fb23d8c0a03d324dc564fc43dc852e` en `feature/costa-2027-mejoras-funcionales-integrales`. El nuevo Site usa ese mismo repositorio y el Supabase de QA `fkogpzvwmvgaidgbwgwq`. [Manifiesto de preproducción](https://gestion-docente-qa-costa.alerthoop128.chatgpt.site/version.json)

## Requerimientos

| Requerimiento | Estado | Detalle |
| --- | --- | --- |
| Certificados por enlace | IMPLEMENTADO | Rectorado y el tutor del grupo autorizado pueden emitir y revocar un certificado individual. La lectura funciona por posesión durante 168 horas. El token se transporta por fragmento de URL y POST. El servidor guarda su huella, limita intentos y valida la vigencia y el contexto de la matrícula. Se conserva la ruta anterior autenticada para enlaces ya emitidos. |
| Observaciones y recomendaciones de certificados | IMPLEMENTADO | Retiradas del certificado individual, del lote, de sus copias impresas y del certificado compartido. Los informes pedagógicos conservan sus textos. |
| Firmas del reporte | IMPLEMENTADO | Tres líneas de espacio adicional antes de firmar en pantalla y A4. |
| Nombres personalizados de insumos | VERIFICADO SIN CAMBIOS | El cuaderno guarda el título y el reporte toma `insumos[].titulo` del corte. El título también forma parte de la instantánea del enlace. |
| Horario de Rectorado | IMPLEMENTADO | La agenda solicita un docente por identificador. El servidor devuelve solo sus bloques para el período y el intervalo elegido. |
| Asistencia | VERIFICADO SIN CAMBIOS | Se conservaron los filtros y el flujo existentes. |
| Calificaciones de Rectorado | IMPLEMENTADO | El docente acota los cursos, paralelos y materias a sus asignaciones del período. «Todos los docentes» conserva las plantillas generales. El cuaderno sigue perteneciendo al período, curso, paralelo, asignatura y trimestre. Las asignaciones compartidas abren el mismo cuaderno institucional. |
| Correo docente | IMPLEMENTADO | La ficha guarda el correo normalizado, con unicidad y validación en base. El alta lo precarga y una cuenta vinculada usa el procedimiento de confirmación y reconciliación de Supabase Auth. Las funciones Edge admiten ambos orígenes de QA y conservan el callback registrado de recuperación. |
| Configuración institucional | IMPLEMENTADO | La pantalla coincidía con `main` y las políticas de lectura permitían a Rectorado acceder. En QA existía la institución, mientras faltaba `configuracion_sistema.id = 1`. Se inicializa con los valores de esquema y se preserva cualquier fila existente. |

## Archivos y despliegue

- `src/components` contiene los cambios de Certificados, Docentes, Horario, Calificaciones y Configuración.
- `src/features/certificados`, `src/features/boletines/desarrollo.ts` y `src/features/informes/reporte-asignatura.css` contienen los cambios documentales. `src/features/horario/repository.ts` llama a la consulta acotada de Rectorado.
- `supabase/functions/{provision-teacher,account-management}` y `supabase/functions/_shared/origen-cuentas.ts` contienen los ajustes de origen y cuentas. Conservar la verificación JWT.
- Aplicar individualmente `supabase/migrations/20261223223000_tercera_revision_qa.sql`. Los índices requieren una revisión previa de duplicados normalizados en el directorio y en las solicitudes de correo. En QA se verificaron cero duplicados y cero divergencias entre los correos informados de fichas vinculadas y Auth.
- En QA, habilitar únicamente períodos sintéticos verificados en `private.periodos_certificado_publico_qa`. La lista empieza vacía. Retirar una habilitación suspende la consulta de esos enlaces. Para una reversión permanente, revocar primero los enlaces vigentes del período. Los accesos autenticados anteriores son independientes.
- La consulta de reportes de notas sigue usando la instantánea histórica al abrir un enlace emitido antes de un cambio en el cuaderno. La opción de PDF utiliza el diálogo de impresión del navegador.

## Aceptación manual

1. Como tutor, emitir un certificado individual de un estudiante sintético del grupo. Abrir el enlace en incógnito. Revisar un enlace reemplazado y otro revocado. Probar que un docente ajeno al grupo no puede emitirlo.
2. Revisar el certificado en pantalla y en A4. Confirmar tablas, firmantes y demás secciones. Abrir un informe trimestral con observaciones para comprobar su conservación.
3. Guardar «Tarea de números enteros» en el cuaderno. Abrir el reporte, imprimir y emitir su enlace. Comparar el título y el espacio de firmas en los tres formatos.
4. Como Rectorado, cambiar entre dos docentes en los horarios diario, semanal y mensual. En Calificaciones, combinar docente, curso, paralelo y materia, y regresar a «Todos los docentes».
5. Abrir Configuración. Registrar una ficha con correo sintético, probar el duplicado y editar el correo antes de activar su cuenta. Para una ficha vinculada, abrir Administrar cuenta, solicitar un cambio, confirmarlo desde la sesión del titular y reconciliarlo. Probar la recuperación únicamente con el buzón de pruebas.
