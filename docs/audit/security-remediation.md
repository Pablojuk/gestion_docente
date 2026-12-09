# Remediación de seguridad e integridad

## Bloque A

- **DB-01.** Se conciliaron versiones y se comprobó el SQL. El replay y la restauración PostgreSQL fueron exitosos. El catálogo de producción contiene una diferencia sustantiva en `private.handle_new_user()`, registrada sin el dato personal asociado.
- **DB-02.** Se documentó el procedimiento por componente. La restauración en PostgreSQL aislado se verificó con una cuenta sintética y una referencia de objeto sintética. El ensayo integral aprobó en GitHub Actions. Los requisitos operativos de respaldo en producción permanecen separados.
- **SEC-02.** Se recuperó `supabase/functions/account-management/index.ts` del despliegue v4. La versión reporta `verify_jwt=true`, como `provision-teacher` v1. Se conservó la fuente y sus imports de runtime JSR y `@supabase/supabase-js@2`, sin resolver o cambiar el rango en este bloque. Lee la configuración desde el entorno y usa un cliente privilegiado solo en el servidor. Comprueba identidad del llamante y autoridad en RPC antes de acciones administrativas. Las operaciones de Auth y auditoría tienen pasos separados que requieren pruebas en E. El valor de `APP_ORIGIN` y las variables del despliegue no se copiaron. El simulacro aislado ejercitó las dos funciones bajo JWT y permisos sintéticos.
- **Salida de la etapa.** No se modificó Supabase de producción. A aprobó el ensayo integral antes de aplicar cambios de autorización en C.

## Bloque B · Plan de medición previo al cambio

En el stack aislado, conservar dos estados identificados por commit. Medir primero el estado base y volver a ejecutar exactamente los mismos casos tras cada corrección. Usar Rectorado, dos docentes de asignaciones distintas, usuario sin rol, suspendido y anónimo. Un estudiante sintético debe tener matrículas en períodos distintos, con cambios de curso/paralelo y un retiro. Conservar conteos y códigos de resultado sin tokens, correos ni filas personales en el log.

| Bloque | Aserciones que deben incorporarse antes de cambiar código |
|---|---|
| C | Un docente conserva ficha y filas de los grupos vigentes que le corresponden. Las filas de un grupo ajeno quedan fuera, incluso cuando corresponden al mismo estudiante. Probar retiro, históricos, asignación inactiva, lectura de Rectorado y consumidor de boletines/certificados. |
| D | Emisión vincula matrícula, corte y revisión con datos estructurados del servidor. Acepta publicación familiar anónima solo por enlace vigente. Regenerar, revocar, corregir nota, cambiar matrícula y verificar que una sesión pública no obtiene datos innecesarios. Validar impresión y logos contra plantilla base. |
| E | Inicio, expiración, suspensión, rotación, recuperación y fallos parciales sin repetir efectos. Comprobar logos, impresión, certificados y exportación Excel en fixture. Revisar avisos npm por alcance real, sin actualizaciones forzadas. |

## Propuesta que requiere decisión · DOC-01

Permitir compartir certificados individuales de 2.º, 3.º y 4.º de EGB bajo la misma política que otros niveles. Solo Rectorado emitiría el documento con matrícula activa, corte válido del mismo período y revisión académica autorizada. La vista pública seguiría admitiendo a familias sin cuenta mediante token aleatorio, almacenado como hash, con vigencia, revocación y sustitución. Excluir identificación personal innecesaria y conservar la plantilla institucional. Aplicar esta decisión después de establecer la integridad de emisión de DOC-02 y ejecutar pruebas por nivel y corte.

**Confirmación pendiente del propietario:** ¿autoriza habilitar la compartición de certificados individuales en 2.º, 3.º y 4.º de EGB bajo estas condiciones? No se cambió la regla.

## Continuidad de acceso administrativo

La migración `20261209143037_evitar_roles_automaticos_en_alta.sql` conserva los roles existentes y hace que el trigger de Auth cree únicamente la ficha. En una base con usuarios exige que exista un administrador general confirmado, activo, sin bloqueo y sin restricción institucional. Si la condición no se cumple, el cambio aborta antes de sustituir el trigger. En una base vacía se permite instalar el esquema; el primer rol se concede fuera del registro público.

Para la futura puesta en producción, identificar la cuenta por el UUID obtenido desde una sesión vigente y contrastarlo en Auth y `private.user_roles`, sin copiarlo a Git. Comprobar el inicio de sesión y el rol desde el cliente antes de autorizar el cambio. Mantener abierto un segundo canal de recuperación de confianza. Para dar otro rol usar la RPC administrativa ya existente con un administrador general autenticado. Cuando se trate del primer administrador o exista un bloqueo total, el operador con acceso de confianza debe verificar la identidad fuera de banda, seleccionar el UUID exacto, confirmar su estado y asignar explícitamente el rol mediante una transacción auditada. Probar inmediatamente el acceso desde otra sesión. Conservar los roles del titular durante todo el procedimiento. El rollback evita reinstalar la asignación dependiente del correo y se basa en restaurar el acceso explícito.

La migración se prepara exclusivamente para pruebas aisladas. La verificación de la cuenta productiva y la aplicación del procedimiento están pendientes de aprobación expresa.

La prueba local de continuidad registra tres aserciones: la migración falla si existen usuarios y falta un administrador general operativo; la cuenta sintética cuyo rol ya existe conserva ese rol; una cuenta sintética nueva no obtiene roles aunque su metadata incluya una supuesta autoridad. La prueba de matrícula de línea base está en `scripts/matriculas-fixture.sql` y `scripts/check-backend-replay.mjs`.

## SEC-01 · Corrección de C

La política `matriculas_select_authorized` contrasta curso, paralelo y período de la fila con una asignación docente activa. El helper existente mantiene las comprobaciones de rol, docente activo y restricción institucional. La política de `estudiantes` conserva su autorización separada para la ficha. Rectorado, personal y consulta conservan sus condiciones de acceso. La verificación sintética compara la línea base con el resultado posterior, incluye expediente histórico legítimo con asignación expresa y registra el retiro de acceso al desactivar esa asignación. No se alteraron componentes de reportes ni contenidos de documentos.

## Contrato implementado en D

1. Emitir en una única operación de servidor. Aceptar matrícula, corte y opciones de firma verificables. Leer nómina, malla, revisiones, calificaciones, cierre cuando aplique y asistencia bajo el mismo contexto. Guardar una instantánea estructurada y su huella. El navegador no debe proporcionar notas, asistencia ni HTML para emitir el enlace.
2. Conservar las plantillas institucionales actuales en la ruta pública. Proyectar solo lo que necesita el documento de ese estudiante. Omitir identificación y otras filas del cuaderno. Resolver el aspecto y los logos con los mecanismos actuales, sin duplicar fórmulas en SQL.
3. Mantener hash de token, plazo, revocación y regeneración. La vista de lectura debe invalidar la publicación si la matrícula ya no satisface las condiciones. Diferenciar revisar notas en vivo de emitir una nueva revisión. Conservar las instantáneas existentes durante su vigencia bajo la política aprobada y eliminar la emisión nueva con HTML libre cuando el reemplazo esté verificado.
4. Agregar pruebas de casos frontera antes de migrar el contrato. Matriz mínima: cuenta anónima no emite pero puede leer con token vigente; docente no emite certificados institucionales; corte ajeno se rechaza; un cambio de estudiante o tabla no se puede incorporar desde el cliente; vigencia y revocación; regeneración invalida el token anterior; reapertura o corrección generan una revisión distinguible; certificado de Inicial, Media, Superior y BGU conserva el formato y el cálculo actual. Elemental permanece sujeto a DOC-01.

Esta propuesta no modifica las reglas de cierre, ponderación ni contenido por nivel. La validación de formato debe usar plantillas y datos sintéticos en el mismo runner.


### Verificación de D y alcance de DOC-03

La migración `20261209144612_certificados_instantanea_servidor.sql` comprobó emisión exclusiva de Rectorado, validación del corte de la matrícula, omisión de datos innecesarios, lectura de 8,15 y regeneración a 8,85 tras corregir la nota. Las pruebas también verifican bloqueo del emisor HTML anterior, caducidad, revocación y rechazo tras el traslado. La plantilla queda en el cliente y consume la instantánea autorizada. El ensayo completo pasó con [48 migraciones](https://github.com/Pablojuk/gestion_docente/actions/runs/48397050452).

Los certificados HTML existentes pueden consultarse durante su vigencia, con el saneamiento de la plantilla de la ruta pública. La corrección posterior de una nota se refleja al regenerar la instantánea y el enlace anterior pierde acceso en la siguiente consulta. La fecha de vencimiento también retira la vista si permanece abierta. Retención programada, tratamiento del detalle de notas y revocación en pestañas que ya muestran una copia quedan por verificar o decidir. Una copia descargada ya está fuera del control del enlace. DOC-01 sigue pendiente de decisión.

## Bloque E

- **SEC-03.** La función registra la restricción académica antes de reemplazar una contraseña, sin crear un bloqueo de Auth que el mismo restablecimiento deba levantar. La suspensión restringe primero en PostgreSQL; la reactivación retira la restricción de PostgreSQL después de habilitar Auth. El cambio obligatorio solo se completa si el estado sigue vigente y la cuenta sigue habilitada. Las llamadas a Auth, estado y auditoría son operaciones separadas. Para un cierre completo faltan un identificador de operación persistente, pruebas de concurrencia y de fallo entre cada paso, verificación de sesiones anteriores y una decisión sobre el flujo legacy de contraseñas temporales, cuyo consumidor web no se encontró en la rama. El fixture del runner cubre la recuperación del directorio y un fallo real inducido exclusivamente sobre una cuenta ficticia.
- **SEC-04.** Se limitó el origen de `account-management` al configurado o al origen institucional, las respuestas deshabilitan caché y la verificación del llamante exige una clave pública. La clave con privilegios queda en el servidor y se evita exponer mensajes internos o credenciales a través de logs. Se añadió `no-referrer` para toda la aplicación. Las políticas hospedadas de sesión, la protección contra contraseñas comprometidas, MFA administrativo y la política de cabeceras restante requieren validación y autorización antes de cambios productivos.
- **SEC-05.** Vite pasa de 7.2.2 a 7.3.8 en la rama 7. El resultado de `npm audit` pasó de un aviso alto y cuatro moderados a cuatro moderados. Los moderados proceden de dos avisos de `minimatch` en la rama Node de `write-excel-file`. El bundle de producción excluye los tres módulos Node de esa cadena. Chromium descargó un XLSX de prueba con la nota en una celda numérica. La resolución automática implicaba cambiar la versión de Excel y se conservó la versión actual. Revisar antes de usar esa cadena con patrones aportados por usuarios en un backend. [Aviso sobre globparts](https://github.com/advisories/GHSA-g3hv-75wg-m249) · [Aviso sobre escape](https://github.com/advisories/GHSA-c859-jr93-m5j4)

La reversión predespliegue consiste en revertir los commits afectados en la rama y repetir el simulacro. Si se autoriza desplegar D en el futuro, el rollback de interfaz debe mantener la API estructurada para enlaces vigentes y atender los registros publicados. Restaurar la emisión de HTML requeriría una decisión de seguridad separada.

La comprobación en Chromium generó un PDF de certificado BGU con la nota y ambos logos. La comparación usa datos sintéticos y las plantillas de la aplicación. La prueba cubre ese formato y la descarga de un boletín Excel. Safari, impresión física y revisión visual de cada nivel quedan para el aseguramiento de calidad.

## Criterios para cerrar lo pendiente

| Control | Evidencia requerida |
|---|---|
| Continuidad del administrador real | El titular inicia sesión, se contrasta su UUID con el rol activo y se dispone de un operador de recuperación autorizado. Aplicación del trigger únicamente después de autorización expresa. |
| SEC-03 | Pruebas con respuestas perdidas, órdenes concurrentes, enlaces de recuperación expirados y operaciones Auth ya aceptadas. Verificar el estado final y el asiento de auditoría. Decidir si se mantiene la ruta legacy de contraseñas temporales o se retira tras verificar consumidores. |
| SEC-04 | Acordar duración, revocación y recuperación de sesiones, protección de contraseñas comprometidas y MFA de administración. Probar logout en varias pestañas, expiración de JWT, caducidad del enlace de recuperación y compatibilidad de cabeceras con impresión, logos y documentos públicos. |
| DOC-01 | Confirmación institucional de Rectorado para 2.º, 3.º y 4.º de EGB. Después, probar cada grado y corte bajo los permisos de los demás niveles. |
| DOC-03 | Decidir cuánto tiempo conservar instantáneas vencidas, cuándo regenerar tras correcciones y cuándo revalidar las vistas abiertas. Incluir tanto certificados como detalle de notas en la prueba. |

**Evidencia de cuentas.** El [runner de la rama](https://github.com/Pablojuk/gestion_docente/actions/runs/48399196360) verificó que un segundo alta no genera un asiento adicional, que una recuperación puede cambiar la contraseña, que la sesión existente conserva la restricción institucional durante la suspensión y que el inicio de sesión vuelve a estar disponible al reactivar. El caso de error inducido en Auth mantuvo la restricción académica y el reintento completó el cambio. La salida fallida de ese job correspondió únicamente a la lectura del diagnóstico SQL posterior a las pruebas.
