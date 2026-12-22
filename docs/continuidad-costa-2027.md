# Continuidad de Gestión Docente · Costa 2027–2028

## Estado recuperado

| Referencia | Estado |
| --- | --- |
| Calificaciones por parciales | Aprobación manual del usuario sobre `5140344294316494f7063d9431051fd75102fc70`. |
| Cívica y Comportamiento | Rama publicada en `87c3305be2ed4a58246f791f55e7907f4e65cd0d`. La consolidación automática posterior forma parte del candidato integral. |
| Candidato integral | `678172efd3c2e197a34918b6a74bf46ee4f623da`. Incluye las plantillas individuales aprobadas, ubicadas originalmente en Boletines PDF. |
| Reorganización | Rama derivada `feature/costa-2027-documentos`. No aparecieron commits posteriores al candidato integral en las referencias publicadas consultadas. |
| Producción web al iniciar | `18718492740529425a7423789b297f0a5f399539`, desplegado con éxito por GitHub Pages. Es ancestro directo de la rama integradora a través de los cambios Costa. |
| Supabase productivo al iniciar | 57 migraciones registradas hasta `20261210154000`, sin la columna del modelo Costa ni el RPC del informe individual por parcial. Se consultó el catálogo y el historial de versiones en modo de lectura. |
| Android 0.1.3 | Referencia `1a53cc45cb2a62767edfe4808ec261d669ea2352` de `android/release-0.1.3`. Se verificaron el rol OAuth, la identificación escolar, la lectura y escritura histórica y el contrato de Detalle de notas con el SQL del cliente publicado y datos sintéticos. La comprobación física en el Samsung Galaxy S21 Ultra permanece pendiente. |

El candidato integral anterior pasó la compilación, la regresión web y la validación PostgreSQL aislada. [GitHub Actions 50937829794](https://github.com/Pablojuk/gestion_docente/actions/runs/50937829794)

## Documentos

En **Certificados**, seleccionar período lectivo, curso, paralelo, tipo y estudiante. Para un parcial, seleccionar además trimestre y parcial. Para el informe trimestral se usa solo el trimestre elegido. **Informe individual anual** incluye los tres trimestres y conserva las columnas académicas del formato anual. **Certificado de calificaciones** conserva el flujo institucional y la emisión por curso. **Detalle de notas por asignatura** queda dentro del mismo módulo. Los reportes de grupo, las plantillas de boletines, PDF, impresión y Excel permanecen en **Boletines PDF**. **Historial documental** registra las solicitudes de impresión y las emisiones y revocaciones de enlaces de informes.

Los informes definitivos permiten **Imprimir / Guardar PDF** mediante el diálogo del navegador. El informe parcial usa los resultados formativos y las observaciones de ese parcial. Los informes en preparación o con componentes pendientes se muestran como provisionales. En Costa, el trimestral exige Cívica y Comportamiento completos, las materias evaluadas y un trimestre concluido según su calendario o un período cerrado. El anual requiere los tres trimestres y el cierre del período y de las asignaturas sujetas a cierre anual. Las notas ausentes permanecen vacías o pendientes. Los períodos históricos conservan sus valoraciones directas y reglas de cálculo. El cliente Android 0.1.3 conserva sus contratos históricos. La escritura de cuadernos Costa desde Android se mantiene fuera de esta fase.

## Representantes legales

Rectorado comprueba la identidad y la representación legal por el canal institucional y confirma el correo de una cuenta existente de Supabase Auth. En el informe individual, abre **Compartir enlace del informe**, escribe el correo y pulsa **Vincular representante verificado**. La cuenta debe tener el correo confirmado. El sistema registra el operador y la fecha de vinculación.

El tutor o Rectorado selecciona al representante y genera el enlace del documento definitivo. Puede copiarlo o abrir WhatsApp con el enlace preparado. El representante ingresa desde su navegador con esa misma cuenta y puede consultar el informe o usar **Imprimir / Guardar PDF**. El enlace caduca en siete días. **Revocar enlace** desactiva ese corte para el representante seleccionado. Rectorado puede retirar su vinculación desde el mismo panel. Los enlaces anteriores `#notas=` y `#certificado=` conservan la dirección y el vencimiento original y ahora exigen una cuenta verificada y vinculada. Al retirar un permiso, caducan también los enlaces históricos de esa matrícula, que pueden volver a emitirse para los representantes aún autorizados.

El servidor emite y verifica una instantánea acotada a matrícula, período y corte. Guarda una huella del token, valida la sesión en cada lectura, impide el acceso anónimo y comprueba el destinatario. Una baja o un cambio de matrícula caduca los informes. El navegador vuelve a comprobar acceso al solicitar impresión. Una copia PDF guardada por su destinatario queda bajo su custodia.

## Migraciones y pruebas

Aplicar las versiones en orden después de conciliar las 57 anteriores.

1. `20261222120000` separa los aportes del modelo Costa. Los períodos existentes conservan el modelo vigente por defecto.
2. `20261223120000` guarda Cívica y Comportamiento por parcial.
3. `20261223121000` delimita el acceso de tutoría al cuaderno.
4. `20261223200000` incorpora consulta y textos de informes por parcial.
5. `20261223210000` crea instantáneas y autorización de representantes, integra los cortes y endurece la lectura de enlaces heredados.

El workflow **Costa 2027 · Validación de preproducción** compila web y prueba el stack desechable con los fixtures del repositorio. La regresión documental comprueba el 8,72, la descripción de las ocho frecuencias, el aislamiento de los cortes, la vista provisional, las cuentas autorizadas, el vencimiento, la revocación, los enlaces históricos y el historial. Los resultados y artefactos corresponden a la ejecución del SHA candidato. [Ejecuciones de la rama](https://github.com/Pablojuk/gestion_docente/actions?query=branch%3Afeature%2Fcosta-2027-documentos)

## Publicación y recuperación

- Antes de aplicar las migraciones, el operador institucional verifica el punto de respaldo productivo y su restauración aislada, incluyendo PostgreSQL y Auth, permisos, objetos de Storage y configuración relevante. El simulacro sintético no acredita ese respaldo.
- Conciliar `main`, la rama candidata y el historial remoto justo antes de la ventana. Revisar el PR y los resultados sobre su SHA exacto. Conservar `1871849` o el SHA productivo que lo haya reemplazado como referencia de retorno.
- Coordinar la publicación del frontend con el endurecimiento de los enlaces antiguos para que las rutas compartidas tengan pantalla de acceso al empezar a exigir sesión. Mantener el indicador Costa limitado al período autorizado y comprobar web e Android 0.1.3 antes de reabrir operaciones.
- Ante un fallo, detener publicación o escrituras afectadas. El script `supabase/rollback/documentos_individuales.sql` suspende emisión y revoca enlaces nuevos activos conservando instantáneas, autorizaciones, historial y RLS. Si se vuelve a la interfaz anterior, mantener la pantalla de acceso a las rutas de documentos como corrección compatible. No retirar columnas ni reescribir el historial de migraciones una vez registradas notas Costa. Para reactivar emisión después de corregir el incidente, restituir los dos permisos `EXECUTE` de la última migración y generar enlaces nuevos.
- Una restauración de producción requiere comprobar el punto de corte y conciliar las escrituras posteriores antes de reabrir operaciones. [Plan de continuidad operativa](audit/production-deployment-plan.md) · [Respaldo y recuperación](audit/backup-recovery.md)

## Decisiones pendientes

La tercera valoración independiente de Comportamiento para Básica Elemental permanece pendiente de confirmación normativa. El equipo institucional debe verificar las cuentas de representantes antes del primer envío y conservar evidencia de custodia del respaldo productivo. La activación del período Costa y la adaptación de Android corresponden a la ventana y fase autorizadas.
