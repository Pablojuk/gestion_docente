# Gestión Docente · Sincronización de asistencia M4

La rama `feature/m4-sincronizacion-integral` parte de `0b527ef133ff6e7677a64d99b1b1cc9aa83201da`. La prueba física de M4.2 se incluye en M4.7. Los commits de captura, RPC, reconexión y bloqueo se pueden localizar con `git log --reverse --oneline 0b527ef..HEAD`.

## Captura y sincronización

1. El horario usa el contexto autorizado de M4.2 con fecha institucional, vigencia por matrícula, alcance docente, jornada, período, trimestre, sesión y revisión oficial. La caché dura 24 h, con autorización firmada de hasta 72 h. Su fecha institucional limita la edición offline.
2. **Guardar solo como borrador** persiste un objeto editable. **Guardar asistencia** persiste en una transacción SQLCipher el borrador y una captura inmutable con su UUID de operación propio. La captura lleva la identidad y la institución nativas, el contexto, el UUID de sesión oficial o provisional, la revisión esperada y las marcas explícitas. Guarda su SHA-256 sobre los bytes UTF-8 exactos. Las observaciones históricas largas permanecen en el borrador hasta corregirlas expresamente.
3. El coordinador nativo toma una operación pendiente mientras el almacén está legítimamente abierto, la app permanece activa y la sesión online revalida la identidad. El sondeo está unido al control de acceso nativo en primer plano. Puede reanudarse al encolar, reconectar, volver a abrir el almacén o solicitar un reintento. Usar WorkManager para esta versión añadiría trabajos que despertarían con la base cerrada, por lo que se difirió. Las renovaciones válidas conservan el UUID de cualquier envío no conciliado.
4. El gateway aislado usa el token docente. `sincronizar_asistencia_android_v1` verifica sesión vigente, docente activo, asignación, bloque, calendario, ámbito y huella. Comparte la serialización del horario con la web y delega las validaciones de escritura a `guardar_asistencia_horario` y `private.cambiar_asistencia`. La revisión y las marcas se escriben en las tablas oficiales. El comprobante se guarda en la misma transacción.
5. Al repetirse una solicitud ya aplicada, el RPC devuelve el comprobante original al mismo docente autorizado. El UUID con una huella diferente se rechaza. Una revisión diferente o una creación competidora de la ocurrencia produce un conflicto. La app comprueba el UUID, huella, sesión, revisión y fecha de confirmación antes de persistir el comprobante. Una respuesta tardía queda fuera de una conexión cerrada o reemplazada.

## Persistencia y estados

| Almacén | Datos |
| --- | --- |
| `academic_snapshot` v3 | Contexto, sello monotónico y referencia a la autorización |
| `academic_drafts` v4 | Ocurrencia, contexto base, sesión y marcas editables |
| `attendance_outbox` v4 | UUID, ocurrencia, captura, huella, fecha anclada al permiso, estado, intentos, próxima fecha y comprobante |
| `private.asistencia_android_operaciones` | Docente, UUID de la operación, huella, sesión, revisión y fecha de escritura |

La migración local es aditiva y conserva sesiones, borradores y snapshot. El índice único de ocurrencia asegura una sola operación sin resolver por cuenta. Cambios posteriores quedan en el borrador. Al reabrir, una operación que quedó en envío se recupera con su mismo UUID y sus mismos bytes. Los reintentos automáticos aplican una espera exponencial con variación y duran hasta 7 días desde la captura. Los reintentos manuales respetan la espera en curso. El ledger privado conserva comprobantes completos y deduplicación mientras puedan reaparecer operaciones, sin purgas automáticas.

La interfaz distingue los cambios sin guardar, borrador, pendiente, sincronizando, confirmada, autenticación pendiente, error recuperable, conflicto y rechazo. La conectividad y el desbloqueo condicionan el envío. Las sugerencias de presente quedan en la vista local hasta que exista una sesión oficial. Los cálculos institucionales conservan sus lecturas de `sesiones_asistencia` y `marcas_asistencia`. Los conflictos y rechazos se mantienen cifrados para la resolución posterior.

El bloqueo por inactividad usa 30 minutos monotónicos del almacén abierto en primer plano. La interacción nativa renueva el plazo después de comprobar que el acceso aún sigue vigente. Las llamadas de JavaScript, el tráfico y los temporizadores solo consumen el plazo. El bloqueo manual, pantalla apagada, segundo plano, cambio de cuenta, cierre, claves invalidadas y revocación conocida cierran SQLCipher. El tiempo disponible para probar el cifrado con Keystore y la vigencia de los permisos son independientes.

## Evidencia automatizada

- `PilotOutboxTest` abre en v3, migra a v4 y verifica borrador conservado, deduplicación, ámbito de la toma, recuperación de un envío interrumpido, comprobante y cifrado.
- `PilotIntegratedUiTest` añade una escritura a través del formulario y del gateway, con un fallo antes de la transacción y una respuesta perdida después del commit. La prueba espera confirmación automática.
- `PilotAuthorizedStorageTest` verifica 29:59, prórroga por interacción, cierre a 30:00 y restauración del borrador. Conserva las pruebas del ciclo de vida, revocación y apagado de pantalla.
- El fixture Supabase comprueba la transacción con una matrícula inválida, el replay simultáneo, el UUID con diferente contenido, revisiones, creación desde web, revocación y aislamiento. Un fixture que se revierte mide la capacidad con 200 matrículas, 5 asignaciones y marcas históricas. El límite permanece en 245 760 bytes. El caso representativo probado en PostgreSQL embebido ocupa alrededor de 63 kB.
- GitHub Actions verifica el alcance de la rama, la firma y alineación de 16 KiB, y ejecuta la instrumentación en Android de 16 KiB. Los pasos que publican artefactos están reservados a la rama histórica, fuera de M4.

## M4.7 · Prueba física privada con Antigravity

1. Obtener el SHA de la ejecución verde de la rama M4 y abrir un checkout separado en el Lenovo. Comprobar `git rev-parse HEAD` y que la carpeta carezca de vínculo de Supabase. Usar Docker Engine local en WSL2, Node.js 22, JDK 21 y el SDK de Android 36.1. Conservar claves, cuentas y APK en un directorio privado fuera del repositorio.
2. Generar el firmante efímero del permiso y usar exclusivamente su DER público para compilar el APK. El ejemplo presupone una terminal Bash con las rutas del SDK y el JDK preparadas y una terminal de WSL2 con Docker para el stack.

   ```bash
   umask 077
   m47="$(mktemp -d)"
   mkdir "$m47/public" "$m47/stack-run"
   openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$m47/signer.pem"
   openssl pkey -in "$m47/signer.pem" -pubout -outform DER -out "$m47/public/pilot-permit-signer.der"
   python3 -m venv "$m47/venv"
   "$m47/venv/bin/pip" install 'cryptography==50.0.2'
   npm ci
   npm run mobile:sync -- android
   (cd android && ./gradlew -PmobileAuthorizedStorage=true -PmobilePermitTrustDir="$m47/public" :app:assembleDebug)
   cp android/app/build/outputs/apk/debug/app-debug.apk "$m47/gestion-docente-m4-authorized.apk"
   sha256sum "$m47/gestion-docente-m4-authorized.apk"
   "$ANDROID_HOME/build-tools/36.0.0/zipalign" -c -P 16 4 "$m47/gestion-docente-m4-authorized.apk"
   "$ANDROID_HOME/build-tools/36.0.0/apksigner" verify "$m47/gestion-docente-m4-authorized.apk"
   PILOT_AUTH_PYTHON="$m47/venv/bin/python" PILOT_SIGNING_KEY="$m47/signer.pem" \
     bash tests/mobile/pilot-auth-stack.sh --physical "$m47/stack-run"
   ```

3. Esperar el mensaje de autenticación y revocación verificadas. Usar las cuentas sintéticas de `stack-run/accounts.json` fuera de capturas y logs. Ejecutar ADB en un anfitrión que alcance el gateway en loopback por el puerto 54329. Con USB autorizado, verificar `adb devices`, instalar con `adb -d install -r <APK-privado>` y ejecutar `adb -d reverse tcp:54329 tcp:54329`. Si la firma de una instalación previa es incompatible, conservar esa instalación y sus borradores hasta acordar con el propietario cómo proceder. El paquete es `ec.gestiondocente.piloto.authorized`.
4. Abrir el horario y revisar jornada, duración, recreo, matrículas y límites futuros. Probar PIN y huella del Galaxy, escala de texto, TalkBack, gestos, tres botones, X y Atrás. Probar 30 minutos de inactividad real, actividad humana antes del límite, apagado de pantalla y bloqueo en segundo plano.
5. Retirar el túnel para simular pérdida del gateway. Guardar una clase como borrador y otra como pendiente con P, FI, AT, FJ y observaciones. Forzar cierre y reabrir, verificar que ambas capturas sobreviven y restaurar el túnel. Confirmar el envío automático de la pendiente y que el borrador sigue local. Reiniciar el equipo y obtener una autorización renovada antes de reabrir.
6. En el stack desechable, validar el mismo estado oficial, nómina y revisión en vista web, registro institucional, reportes, justificaciones, boletines y certificados. Repetir con dos docentes sintéticos y con una edición web posterior a la revisión móvil. Verificar el estado de conflicto, la conservación del borrador y la ausencia de sobrescritura.
7. Registrar SHA, SHA-256, modelo, versión del SO, `adb -d shell getconf PAGE_SIZE` y resultado por caso. Cerrar sesión, retirar el túnel y detener el stack. Mantener APK, claves y credenciales en privado. La aprobación física corresponde al propietario.
