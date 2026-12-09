# Plan de actualización de producción · Fase 2.2

**Estado:** propuesta de despliegue coordinado. Base publicada `f9e5e8c`. Rama de validación `fix/pre-mobile-security`. Las operaciones remotas realizadas hasta esta edición fueron consultas de solo lectura.

## Autorizaciones y responsables

1. Rectorado confirma la ventana y quién verifica las dos sesiones administrativas. El titular coteja en privado el UUID de su sesión actual con el administrador general operativo. El operador secundario confirma que puede recuperar la cuenta desde un canal independiente.
2. Rectorado autoriza expresamente la sustitución del trigger, las seis migraciones, el despliegue de las dos Edge Functions y la publicación coordinada en GitHub Pages. Una aprobación previa de DOC-01 cubre la regla para Elemental.
3. Rectorado decide por separado si autoriza instalar el horario de depuración de copias temporales y cuándo habilitar MFA o ajustar la política de recuperación y sesión. Las decisiones ACA-01 a ACA-04 se gobiernan en [academic-decisions.md](academic-decisions.md).

## Antes de ejecutar

- Comprobar acceso de Rectorado en una sesión vigente y en una sesión nueva independiente. Contrastar en una consulta administrada y de solo lectura el UUID obtenido desde la sesión de la aplicación. Verificar Auth confirmado, perfil activo, rol `admin_general` vigente, ausencia de suspensión y cambio de contraseña pendiente. Registrar solo resultados booleanos y responsable, sin copiar identificadores a Git.
- El inventario del 9 de diciembre confirmó un único administrador general operativo, con rol docente adicional. El trigger de alta de producción escribe roles. La consulta confirmó que el único administrador operativo coincide con la identidad histórica del trigger y que su rol ya está guardado en `private.user_roles`. Sustituir la función no actualiza ni elimina esos registros. La consulta agregada no autentica por sí sola la identidad del titular ni acredita otra vía de recuperación.
- Capturar en un destino seguro el respaldo PostgreSQL, los usuarios Auth y roles necesarios, los objetos Storage con sus huellas y las versiones de Edge Functions. Verificar que el respaldo y el procedimiento sean compatibles con el plan Free. Registrar hora, alcance, custodia, acceso y recuperación aceptada. No usar copias con datos reales en el runner de prueba.
- Revisar cambios de contraseña obligatorios activos. El recuento observado fue cero. Si aparecen casos heredados, documentar cómo completar o reemitir su recuperación antes de aplicar el nuevo comprobante de cambio. Inventariar enlaces vigentes de ambos tipos sin guardar tokens.
- Comparar versiones, catálogo y migraciones mediante el [registro de conciliación](migration-reconciliation.md). Producción registró 45 versiones. Verificar que sus identificadores y las excepciones documentadas coinciden con el respaldo de referencia. Detenerse ante una versión nueva no revisada, un SQL distinto sin explicación o una sugerencia de reparación de historial.
- En un checkout de publicación, conservar el archivo de entorno local sin vincular para pruebas. Solo un operador autorizado crea un checkout separado vinculado a producción. Revisar el plan de CLI con `supabase migration list --linked` y `supabase db push --dry-run` allí, tras recibir autorización operativa. Contrastar exactamente con la lista siguiente. Conservar un registro de hashes, versiones y hora de corte.

## Orden de la ventana

| Paso | Acción |
|---|---|
| 1 | Avisar la ventana y pausar emisión de certificados, operaciones administrativas y escrituras académicas afectadas mientras se cambia el contrato. Cerrar consumidores de la Edge legacy y confirmar que no hay solicitudes a medio ejecutar. |
| 2 | Aplicar exclusivamente las seis versiones nuevas de la tabla, en orden, tras comprobar el plan. Registrar el resultado individual de cada versión. |
| 3 | Probar en una sesión administrativa autenticada autorización, flag de estado y presencia de la cuenta. Verificar que una sesión docente conserva sus grupos, que el rol de otras cuentas coincide y que los enlaces vigentes legítimos abren. |
| 4 | Desplegar `account-management` y `provision-teacher` del mismo commit aprobado con verificación JWT. Confirmar `APP_ORIGIN` como origen exacto, lista de redirecciones de Auth y variables administradas de Edge. Probar mediante sesión sintética autorizada solo si el dueño permite crear fixtures productivos. |
| 5 | Publicar el frontend del mismo commit mediante el mecanismo vigente de GitHub Pages tras aprobación de fusión. Probar inicio y salida, datos propios y permisos de Rectorado, certificados Inicial, Preparatoria, Elemental, Media, Superior y BGU, impresión, Excel y lectura pública. Comprobar caché o versión en dos navegadores. |
| 6 | Reabrir operaciones tras confirmar autorización y alcance. Conservar logs y responsable de monitoreo. Gestionar cron, configuración Auth y MFA mediante una autorización separada. |

| Orden | Versión | Alcance |
|---|---|---|
| 1 | `20261209143037_evitar_roles_automaticos_en_alta` | Verifica administrador operativo y crea perfiles sin conceder roles. |
| 2 | `20261209144142_limitar_lectura_matriculas_contexto` | Acota la lectura de cada matrícula. |
| 3 | `20261209144612_certificados_instantanea_servidor` | Instala emisión estructurada y cierra el antiguo emisor HTML. |
| 4 | `20261209204351_certificados_elemental` | Añade 2.º a 4.º de EGB, con valoración por insumos y fallback directo existentes. |
| 5 | `20261209204513_vigencia_enlaces_temporales` | Expira enlaces al cambiar contexto y prepara la depuración interna. |
| 6 | `20261209204521_operaciones_administrativas_y_sesiones` | Registro de operaciones, sesiones activas, privilegios y protección del último administrador. |

La aplicación publicada consulta `my_roles` y las lecturas anteriores continúan disponibles bajo RLS. La versión nueva consulta `roles_de_sesion`, requiere las RPC de la rama y espera Edge Functions coordinadas. Durante la ventana el frontend anterior pierde temporalmente la emisión de HTML cuando se aplica la tercera migración. Los enlaces HTML preexistentes pueden seguir leyéndose mientras correspondan a una copia vigente. La ruta antigua no puede mostrar las nuevas instantáneas. Reabrir la emisión cuando la versión nueva cargue en un navegador sin caché y estén confirmados ambos contratos.

## Cancelación y recuperación

Cancelar antes de aplicar una migración si la cuenta titular no coincide con la sesión comprobada, si aparece restringida, si el respaldo no se puede validar, si falta acceso de recuperación, si el historial difiere, si el plan incluye versiones históricas o si la validación de aislamiento tiene fallos de seguridad sin resolver. Después de iniciar, congelar el siguiente paso ante cualquier error de migración, pérdida de acceso, exposición de datos, fallo de API o incompatibilidad visible.

El operador con acceso de confianza puede recuperar una cuenta confirmada mediante un procedimiento supervisado y asignar el rol explícitamente por UUID, en una transacción auditada, después de cotejar identidad fuera de banda. Verificar desde otra sesión. El mecanismo normal y cada cambio de roles están protegidos contra quitar el último administrador operativo. El acceso administrativo directo a Dashboard y Auth queda sujeto a los custodios del proyecto.

Preferir una corrección hacia adelante en una versión nueva, conservando las versiones ya registradas. Una reversión de frontend se limita a revisiones compatibles con las nuevas RPC y las instantáneas emitidas. Si no hay una revisión compatible, mantener temporalmente en pausa la emisión mientras se corrige. Evitar reactivar el emisor HTML o la asignación automática por correo. Si se necesita restaurar el backend, aprobar antes el punto de corte y el impacto en los datos posteriores. Hacer el primer intento en un destino de recuperación, verificar Auth, roles, Storage y compatibilidad, y aprobar el cambio de tráfico. No reejecutar las 45 versiones ni alterar el libro de migraciones para simular una reversión.

## Controles hospedados pendientes

La organización usa Free. La protección contra contraseñas filtradas y la duración/inactividad administrada de sesiones requieren un plan compatible. La consulta no encontró factor TOTP verificado para el administrador general. El enrolamiento TOTP administrativo en la aplicación es viable técnicamente, pero exigirlo requiere probar recuperación y una segunda cuenta operativa antes de establecer AAL2. Verificar también MFA de acceso al Dashboard como control independiente. La consulta no comprobó los parámetros exactos de expiración y redirecciones hospedadas.
[Seguridad de contraseñas](https://supabase.com/docs/guides/auth/password-security) · [Sesiones](https://supabase.com/docs/guides/auth/sessions) · [MFA TOTP](https://supabase.com/docs/guides/auth/auth-mfa/totp)

La extensión `pg_cron` no estaba instalada al consultar producción. Tras aprobar la retención, el operador puede registrar una tarea de PostgreSQL con propietario autorizado que ejecute `select private.depurar_enlaces_temporales()` cada hora. Probar primero el horario en aislamiento, revisar las ejecuciones y confirmar que las tablas oficiales permanecen intactas. Si la plataforma no habilita Cron, mantener expiración en consultas y aprobar un responsable para la depuración manual.
