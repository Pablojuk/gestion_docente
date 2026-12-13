# Antigravity · Validación física de M5 y M6

## Preparación del laboratorio

- Compilar el SHA `6561a68c623d738d86a5ed9a0ed08e3527e4cd9c`, aprobado en [CI 49156249634](https://github.com/Pablojuk/gestion_docente/actions/runs/49156249634). Si la rama incluye documentación posterior, compilar el SHA indicado aquí.
- Usar el Lenovo con Docker local, Node.js 22, JDK 21, Android SDK 36.1, Build Tools 36.0.0 y ADB. Galaxy S21 Ultra SM-G998U con depuración USB. Registrar la versión real de Android, el parche, WebView, la ABI y el tamaño de página antes de empezar.
- Usar el gateway y Supabase desechables con las cuentas sintéticas del laboratorio. Mantener el APK, el firmante y los datos de prueba en un directorio privado fuera del checkout. El cliente del ADB debe alcanzar el gateway por loopback en el puerto 54329.
- Si ya hay una instalación, comprobar la firma y el respaldo antes de actualizar. Si la firma no coincide o el equipo tiene datos que se deben preservar, conservar la instalación y registrar el caso como pendiente.

## Compilación, instalación y arranque

Desde un checkout privado del candidato, verificar el SHA con `git rev-parse HEAD`. En Bash, con el SDK y JDK anteriores configurados:

```bash
umask 077
m56_lab="$(mktemp -d)"
mkdir "$m56_lab/public" "$m56_lab/stack-run"
openssl genpkey -quiet -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$m56_lab/signer.pem"
openssl pkey -in "$m56_lab/signer.pem" -pubout -outform DER -out "$m56_lab/public/pilot-permit-signer.der"
python3 -m venv "$m56_lab/venv"
"$m56_lab/venv/bin/pip" install 'cryptography==50.0.2'

npm ci
npm run mobile:sync -- android
(cd android && ./gradlew -PmobileAuthorizedStorage=true -PmobilePermitTrustDir="$m56_lab/public" :app:assembleDebug)
cp android/app/build/outputs/apk/debug/app-debug.apk "$m56_lab/gestion-docente-m56-authorized.apk"
sha256sum "$m56_lab/gestion-docente-m56-authorized.apk"
"$ANDROID_HOME/build-tools/36.0.0/zipalign" -c -P 16 4 "$m56_lab/gestion-docente-m56-authorized.apk"
"$ANDROID_HOME/build-tools/36.0.0/apksigner" verify --print-certs "$m56_lab/gestion-docente-m56-authorized.apk"
```

En el anfitrión con Docker, iniciar el stack pasando el mismo directorio privado y mantenerlo activo durante la sesión:

```bash
PILOT_AUTH_PYTHON="$m56_lab/venv/bin/python" PILOT_SIGNING_KEY="$m56_lab/signer.pem" \
  bash tests/mobile/pilot-auth-stack.sh --physical "$m56_lab/stack-run"
```

Esperar la señal de servicio del laboratorio. Consultar sus cuentas de forma privada en `stack-run/accounts.json`. Con el único dispositivo físico identificado por ADB:

```bash
adb devices
adb -d install -r "$m56_lab/gestion-docente-m56-authorized.apk"
adb -d reverse tcp:54329 tcp:54329
adb -d shell getconf PAGE_SIZE
adb -d shell getprop ro.build.version.release
adb -d shell getprop ro.build.version.security_patch
adb -d shell getprop ro.product.cpu.abi
adb -d shell dumpsys webviewupdate | sed -n '/Current WebView package/p'
```

El paquete es `ec.gestiondocente.piloto.authorized`. Guardar el SHA del código y el SHA-256 del APK junto con el resultado de cada caso.

## Casos de aceptación

| Caso | Pasos y resultado esperado |
| --- | --- |
| M4.7 · Inactividad y bloqueo | Con la pantalla encendida y el temporizador del sistema por encima de 30 minutos, desbloquear y medir desde la última interacción. A 29:59 la sesión conserva el acceso y al llegar al límite vuelve a bloquearse. En una prueba separada, apagar la pantalla o enviar la aplicación a segundo plano y verificar el bloqueo previsto por el ciclo de vida. |
| M4.7 · TalkBack y teclado físico | Recorrer Horario, Notas y el diálogo de conflicto. Verificar que TalkBack identifica los controles y que el foco, la activación, Atrás y la introducción de notas funcionan con teclado físico. |
| M4.7 · Migración sobre la misma cuenta | Usar un respaldo de laboratorio v3 o prepararlo en un entorno de prueba limpio con M4.2 `0b527ef133ff6e7677a64d99b1b1cc9aa83201da`. Guardar borradores sintéticos reconocibles. Actualizar al M4 aprobado `0ad377f62c631a0e2785883aa3268d3279a30b66` (v4) y luego al candidato M5–M6 (v6). Abrir cada versión conservando el mismo paquete, firma APK, firmante de permisos del ensayo, cuenta e instalación. Verificar borradores y cola en cada salto. Si solo se verifica el salto directo v3 → v6, mantener el salto físico v3 → v4 como pendiente. |
| M4.7 · Visor web | Abrir el reporte anual y trimestral del laboratorio, comprobar que se muestran los totales esperados y que se habilita la impresión. Repetir la apertura con las fuentes remotas bloqueadas para comprobar el escenario observado originalmente. |
| M5 · Conflicto de asistencia | Crear una operación pendiente desde el Galaxy, modificar la misma asistencia desde la web y reconectar. Comparar original, local y oficial. Comprobar una fusión de cambios independientes y una elección explícita para cambios superpuestos. Confirmar una nueva operación sobre la revisión vigente y verificar que la captura anterior queda disponible para trazabilidad. Ejercitar también una segunda edición web antes de confirmar y comprobar que el borrador se conserva. |
| M6 · Ciclo offline y cuenta | Descargar un cuaderno autorizado. Retirar el túnel con `adb -d reverse --remove tcp:54329`. Guardar un borrador y encolar otra nota. Cerrar y reabrir, comprobar que se conservan ambos estados, reiniciar el Galaxy, restablecer el túnel y renovar la autorización si corresponde. Verificar una única escritura oficial de la nota encolada y que el borrador sigue local. Cambiar de cuenta y comprobar el aislamiento. |
| M6 · Concurrencia y documentos | Editar el mismo valor en la web y en Android, comprobar el conflicto y resolver la selección. Verificar valor y revisión en el cuaderno oficial. Contrastar detalle de notas, boletines y certificados con los valores esperados. Incluir un caso numérico con decimal y uno de valoración directa o desarrollo. |

La simulación determinista de pérdida de comprobantes tras el commit conserva su evidencia de CI. En el teléfono se comprueba la reconexión, la persistencia y el estado oficial del laboratorio.

## Registro de fallos y cierre

Anotar el **resultado del primer intento** de cada caso con hora, SHA, dispositivo y condiciones. Si se produce un cierre, registrar el caso como fallido o bloqueado según la evidencia. Conservar cualquier repetición diagnóstica como intento independiente y mantener visible el resultado inicial. Distinguir el reenvío de una operación del reintento de una prueba.

Obtener el nombre y la versión de WebView y el registro de salida del paquete. Si hay un `SIGSEGV`, preservar en privado la traza nativa disponible, con el instante, proceso, hilo, ABI y módulos. Compartir solo la firma saneada:

```bash
adb -d logcat -b crash -d -v brief | python3 tests/mobile/webview_crash_summary.py
adb -d shell dumpsys activity exit-info ec.gestiondocente.piloto.authorized | python3 tests/mobile/webview_crash_summary.py
```

Si el resumen solo identifica `libc.so`, registrar la causa como indeterminada. Un cierre en el dispositivo físico se mantiene abierto para diagnóstico aunque CI haya pasado. Al terminar, cerrar sesión, retirar el túnel, detener el stack desechable y retirar el firmante efímero según el procedimiento del laboratorio. La aceptación física queda condicionada al registro de los casos y a la confirmación del propietario.
