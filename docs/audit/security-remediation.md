# Remediación de seguridad e integridad

## Bloque A

- **DB-01.** Se conciliaron versiones y se comprobó el SQL. El replay y la restauración PostgreSQL fueron exitosos. El catálogo de producción contiene una diferencia sustantiva en `private.handle_new_user()`, registrada sin el dato personal asociado.
- **DB-02.** Se documentó el procedimiento por componente. La restauración en PostgreSQL aislado se verificó con una cuenta sintética y una referencia de objeto sintética. El ensayo integral continúa pendiente.
- **SEC-02.** Se recuperó `supabase/functions/account-management/index.ts` del despliegue v4. La versión reporta `verify_jwt=true`, como `provision-teacher` v1. Se conservó la fuente y sus imports de runtime JSR y `@supabase/supabase-js@2`, sin resolver o cambiar el rango en este bloque. Lee la configuración desde el entorno y usa un cliente privilegiado solo en el servidor. Comprueba identidad del llamante y autoridad en RPC antes de acciones administrativas. Las operaciones de Auth y auditoría tienen pasos separados que requieren pruebas en E. El valor de `APP_ORIGIN` y las variables del despliegue no se copiaron. Validar configuración y ejecución en el simulacro aislado.
- **Salida de la etapa.** No se modificó Supabase de producción. A queda abierto hasta el ensayo integral. Los bloques B–E conservan el orden de ejecución y están pendientes.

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

## Contrato propuesto para D

1. Emitir en una única operación de servidor. Aceptar matrícula, corte y opciones de firma verificables. Leer nómina, malla, revisiones, calificaciones, cierre cuando aplique y asistencia bajo el mismo contexto. Guardar una instantánea estructurada y su huella. El navegador no debe proporcionar notas, asistencia ni HTML para emitir el enlace.
2. Conservar las plantillas institucionales actuales en la ruta pública. Proyectar solo lo que necesita el documento de ese estudiante. Omitir identificación y otras filas del cuaderno. Resolver el aspecto y los logos con los mecanismos actuales, sin duplicar fórmulas en SQL.
3. Mantener hash de token, plazo, revocación y regeneración. La vista de lectura debe invalidar la publicación si la matrícula ya no satisface las condiciones. Diferenciar revisar notas en vivo de emitir una nueva revisión. Conservar las instantáneas existentes durante su vigencia bajo la política aprobada y eliminar la emisión nueva con HTML libre cuando el reemplazo esté verificado.
4. Agregar pruebas de casos frontera antes de migrar el contrato. Matriz mínima: cuenta anónima no emite pero puede leer con token vigente; docente no emite certificados institucionales; corte ajeno se rechaza; un cambio de estudiante o tabla no se puede incorporar desde el cliente; vigencia y revocación; regeneración invalida el token anterior; reapertura o corrección generan una revisión distinguible; certificado de Inicial, Media, Superior y BGU conserva el formato y el cálculo actual. Elemental permanece sujeto a DOC-01.

Esta propuesta no modifica las reglas de cierre, ponderación ni contenido por nivel. La validación de formato debe usar plantillas y datos sintéticos en el mismo runner.
