# M2.4.2 · Integración Android aislada

La rama `feature/mobile-m24-integration` deriva de `99a9ddc102ece74aa6994c0d19a02b04dfca364e`. Contiene los commits aprobados de M2.4.1 web y M2.3 Android. El diff desde `e0f7622` hasta esa base está vacío para `android/`, `mobile/`, el flujo Android y sus fixtures. Las referencias aprobadas se conservan como puntos de recuperación.

## Contratos reutilizados

| Capa | Responsabilidad |
| --- | --- |
| React y TypeScript | Vista provisional diaria, selección de clase, recuperación y envío manual. Usa `ClaseHorario`, `AlumnoAsistencia`, `SesionAsistencia` y la función académica existente de vigencias. La fecha de interfaz se calcula para Ecuador continental. |
| Android y Capacitor | Se usa la variante `.authorized`. La sesión nativa revalida al docente antes de llamar al gateway. El puente solo admite operaciones concretas, vinculadas a la ventana de desbloqueo, permiso firmado, conexión y ciclo de vida. |
| Gateway sintético | Escucha en loopback y admite las tres operaciones académicas específicas. Deriva docente y asignaciones de Auth y RLS. Resuelve bloque y fecha con `consultar_horario`, lee la nómina y la sesión autorizadas y usa `guardar_asistencia_horario` para escribir. |
| PostgreSQL | Conserva la autoridad sobre horario, vigencia, matrícula, restricciones de escritura, identidad de sesión y revisión. Se conservan los contratos y migraciones de M2.4.1. |

La WebView continúa con `connect-src 'none'`. El token, la credencial de renovación, la clave SQLCipher y el permiso firmado se quedan en Android. El APK de ensayo continúa usando el firmante efímero de su ejecución. El origen de la WebView y los parámetros de tiempo y desbloqueo de M2.3 se preservan. El alta administrativa, el cambio de correo y el inicio de la recuperación conservan sus flujos web. La verificación integrada del nuevo frente móvil se registra por separado.

## Estados de asistencia

- **Borrador local.** Un guardado explícito conserva el contexto autorizado, la revisión, el identificador de sesión elegido por Android y las marcas en SQLCipher. El registro se aísla por usuario, institución y clase. La agenda completa se consulta en línea. Para un ensayo sin red se puede reabrir un borrador explícitamente guardado con el permiso y desbloqueo nativos.
- **Pendiente de envío o confirmación.** El toque de envío guarda este estado antes de contactar al servidor. Si la respuesta falta, el borrador permanece cifrado y conserva su revisión original. El ensayo permite volver a consultar de forma expresa para cotejar identificador, revisión y marcas oficiales. Un cambio concurrente incompatible se conserva pendiente para resolución posterior.
- **Confirmado.** La vista vuelve al horario cuando recibe el acuse de la sesión y revisión esperadas. La consulta oficial puede confirmar un guardado ambiguo si coincide exactamente con el registro propuesto. El usuario debe iniciar cada envío.

La protección conserva borradores previamente guardados. Los cambios que queden solo en la pantalla se descartan al bloquear o cerrar. El piloto admite hasta 250 registros de borrador contextual por base y el gateway aplica límites conservadores a agendas y nóminas. La carga institucional, la limpieza de borradores confirmados, la resolución de conflictos y la consulta completa de agenda sin conexión corresponden a una validación posterior.

## Ensayo físico posterior

En M2.4.3, preparar un anfitrión de laboratorio autorizado con el stack desechable, el gateway en loopback y un firmante efímero. Generar un APK emparejado con su clave pública DER y conservar el servidor activo durante el ensayo en línea. Usar USB y el túnel privado `adb reverse tcp:54329 tcp:54329`. Instalar únicamente la variante sintética identificada en el informe de CI. Si el teléfono ya tiene ese paquete con otra firma de depuración, preparar un perfil de ensayo separado o un APK firmado con la clave de laboratorio compatible. Conservar los borradores de la instalación previa. El APK archivado por Actions está ligado al firmante y al backend efímeros que se retiraron al finalizar el job.

1. Verificar la firma, el resumen SHA-256, el paquete y el commit del APK emparejado. Usar cuentas sintéticas de ese stack y una credencial Android.
2. Iniciar sesión, obtener permiso, desbloquear y consultar una fecha de prueba. Abrir una clase, guardar un borrador, enviarlo y contrastar su identificador y revisión desde la entrada tradicional.
3. En otra clase guardar el borrador y retirar el túnel. Cerrar y volver a abrir, desbloquear y comprobar la recuperación. Restaurar el túnel para verificar el acceso y la revocación al revalidar.
4. Registrar bloqueo, suspensión, reinicio y cambios de autenticación del dispositivo. Cerrar sesión, retirar el túnel y eliminar el entorno sintético y el firmante efímero al concluir.

## Evidencia de CI

La nota de cierre o continuidad identifica el commit probado, la ejecución y el estado de cada bloque.

El candidato `b215262187d57b781114df808e052a445bd796af` aprobó localmente TypeScript, la compilación del bundle móvil y la comprobación sintáctica de los fixtures. La primera compilación e instrumentación están en [Actions 48629707426](https://github.com/Pablojuk/gestion_docente/actions/runs/48629707426). Para continuar, revisar el paso de integración del emulador Android 36 de 16 KiB y contrastar los resultados con la regresión base. Si la ejecución falla, conservar el último resultado demostrado y localizar la primera aserción fallida antes de reintentar.

La ampliación `bd9dcb6b20d60fec7f05abc95eeb4859a24d8510` prepara el escenario de doble confirmación y recuperación por Mailpit, el inicio de sesión Android con las credenciales resultantes y un contraste de aislamiento del índice de borradores. Añade comprobaciones de cambio de versión de jornada y de la matrícula trasladada en el contrato de lectura del APK. [Regresión ampliada 48630982459](https://github.com/Pablojuk/gestion_docente/actions/runs/48630982459)

Las modificaciones remotas de permiso se aplican cuando la sesión se revalida en línea. Un permiso aún vigente conserva su ventana offline aprobada y la revocación posterior retira el acceso al detectar su estado. Los borradores afectados quedan cifrados bajo su usuario e institución.

Las ejecuciones [48629707426](https://github.com/Pablojuk/gestion_docente/actions/runs/48629707426) y [48630982459](https://github.com/Pablojuk/gestion_docente/actions/runs/48630982459) aprobaron la compilación, firma y empaquetado y llegaron a los recorridos nuevos de Android 36 con páginas de 16 KiB. El primer recorrido nuevo reutilizaba la cuenta cuya clave había eliminado deliberadamente la regresión de recuperación de M2.3. Por diseño, un almacén con esa clave ausente queda cerrado y no presenta un diálogo para abrirlo. El fixture de M2.4.2 usa ahora una cuenta académica sintética independiente con su propia base y su propia clave, y conserva intacta la aserción de M2.3 sobre pérdida de clave.

El candidato `cbe6ace` llegó al ensayo de reapertura offline de M2.3. El emulador registró `SIGSEGV` y salida nativa del proceso durante esa prueba, antes del recorrido académico. El búfer no identificó la biblioteca causante. La siguiente ejecución coloca las pruebas nuevas con cuentas propias antes de las regresiones de almacenamiento M2.3, conserva ambas baterías y amplía el filtro de diagnóstico nativo. [Ejecución 48671154036](https://github.com/Pablojuk/gestion_docente/actions/runs/48671154036)

## Cierre de la integración aislada

**M2.4.2 aprobada en el emulador Android.** La [ejecución 48672780087](https://github.com/Pablojuk/gestion_docente/actions/runs/48672780087) validó `410ae59d50a3b84d6ab59a43cc67d995fb33f332` con Android 36 y `PAGE_SIZE=16384`. El registro contiene 44 pruebas instrumentales aprobadas en 35 invocaciones, y 38 pruebas académicas TypeScript aprobadas. TypeScript, web, compilación Android, firma y alineación pasaron. El bundle móvil y las 40 pruebas TypeScript del inventario ampliado se comprobaron también en el desarrollo local aislado.

| Bloque | Dictamen | Evidencia |
| --- | --- | --- |
| A · Compatibilidad | Aprobado en el piloto | WebView de Capacitor, contrato compartido y compilación web conservados. Las migraciones de M2.4.1 se aplicaron al Supabase desechable. |
| B · Cuentas y seguridad | Aprobado en el piloto | Auth y Mailpit completaron doble confirmación y recuperación. La cuenta inició sesión desde Android con las credenciales nuevas. Pasaron la revocación, revalidación, aislamiento y regresiones del permiso firmado, reloj monotónico, Keystore, credencial y bloqueo. |
| C · Jornadas y horarios | Aprobado en el piloto | Agenda Android y lecturas autorizadas confirmaron 40, 45 y 50 minutos, recreo, dos clases consecutivas, suspensión, vigencia de una nueva versión y cambio de asignación. |
| D · Asistencia | Aprobado en el piloto | Una marca se confirmó en la sesión oficial y apareció en la lectura tradicional. Se conservó el borrador de la segunda clase tras terminar el proceso y retirar el gateway. El backend rechazó revisión obsoleta, clase ajena y período cerrado. Tras el traslado, el historial permaneció en el grupo de origen. La cobertura del retiro se conserva en los contratos PostgreSQL probados en M2.4.1. |
| E · Regresión | Aprobado | 44 pruebas instrumentales, restauración offline, controles nativos de M2.3, verificación de aislamiento del paquete y páginas de 16 KiB. |
| F · APK y preparación | Aprobado para el laboratorio aislado | ZIP con APK, revisión del código y SHA-256. La prueba en el Galaxy S21 Ultra corresponde a M2.4.3. |

### APK de diagnóstico e integración

- Archivo `gestion-docente-m242-android-debug.apk`. Paquete `ec.gestiondocente.piloto.authorized`. Android mínimo API 24. APK de depuración para datos sintéticos.
- Código compilado `410ae59d50a3b84d6ab59a43cc67d995fb33f332`.
- SHA-256 `249ce0db28ace013cbb53ce0ec82c497ee05df6602dd6f0297ba4946a89f6f80`.
- Caducidad del artefacto el 17 de diciembre de 2026 a las 18:40:19 de Ecuador continental.
- [Descarga en GitHub Actions](https://github.com/Pablojuk/gestion_docente/actions/runs/48672780087/artifacts/16468983709).

Para comprobar el acceso, la agenda o el guardado oficial en el teléfono, hace falta un stack sintético activo y un APK compilado con el firmante de ese ensayo. La reapertura offline requiere haber obtenido previamente el permiso y guardado un borrador dentro de ese mismo entorno. Los pasos de laboratorio están en [Ensayo físico posterior](#ensayo-físico-posterior). M2.4.3, M3 y el despliegue tienen autorizaciones distintas.

GitHub confirmó que `main` sigue en `f9e5e8c`, `feature/mobile-offline-first` en `3737ba0` y `feature/admin-accounts-timetable` en `99a9ddc`. Las cuatro ejecuciones de integración solo se lanzaron desde `feature/mobile-m24-integration`.
