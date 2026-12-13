# M3 · Diseño Android de Gestión Docente

Base aprobada: `455d0f3c0588cec576f9b5163c1f02a146312fa4`. Rama: `feature/m3-android-diseno`.

La aplicación mantiene la entrada móvil de Vite, Capacitor, los puentes Java, SQLCipher, Android Keystore y el ciclo de vida de autorización del piloto. Los controles de Inicio, Horario, Notas y Perfil se encuentran en la navegación inferior. Horario cambia entre agenda diaria y calendario y muestra las sesiones que el puente autoriza tras desbloquear. El detalle abre la asistencia a pantalla completa. X y Atrás cierran el editor y devuelven fecha, vista, foco y desplazamiento. Atrás cierra primero el selector o el aviso de cambios pendientes.

La primera pulsación sin marca registra P en el borrador. Las siguientes recorren P, FI, AT, FJ y P. El selector permite elegir directamente el estado, retirar la marca y editar la observación. El guardado manual mantiene el borrador cifrado en el dispositivo. Salir sin guardar descarta los cambios de la edición abierta. El bloqueo, la revocación y el cambio de cuenta retiran de memoria visible el listado y el editor. La conexión de red se informa por separado de la autorización nativa.

## Contratos revisados

| Dato | Contrato ya disponible | Situación en el piloto Android |
|---|---|---|
| Jornadas y horario institucional | Repositorio `src/features/horario/repository.ts`. `consultar_horario` devuelve bloques, ordinal, inicio, fin, pausas, asignación y estado de asistencia. La configuración de jornadas permanece en el repositorio web. | Agenda y calendario limitados a sesiones sintéticas autorizadas. Clase actual o próxima y metadatos institucionales pendientes de conectar a un lector autorizado. |
| Asignaciones | `PilotIdentity.assignments` contiene identificadores del ámbito. `asignaciones_docente` participa en el acceso de la web y en la identidad del gateway aislado. | Perfil muestra la cantidad devuelta por el puente. El listado y la escritura local se limitan al alcance del permiso firmado. |
| Matrículas y sesiones | `listar_nomina_asistencia`, `sesiones_asistencia`, `aplicabilidadAsistencia` y `fechaLocal`. En la web el P sugerido requiere una clase provisional editable y una vigencia confirmada. | El catálogo cerrado del piloto contiene identificadores sintéticos cuya pertenencia el puente verifica. El puente no entrega vigencias académicas ni confirmaciones del servidor. La app muestra «Sin marca» hasta la primera pulsación y bloquea la edición de fechas futuras. |
| Calificaciones | Lecturas de `cuadernos_por_insumos` y `calificaciones_cualitativas`, con contexto de asignación, período, trimestre y nómina, en `CuadernoPorInsumos.tsx` y `RegistroCualitativo.tsx`. | La consulta académica queda deshabilitada y explicada en Notas. |
| Registro oficial | `guardar_asistencia_horario` y revisiones de las sesiones existentes. | El borrador cifrado conserva su estado local. La app puede mostrar una confirmación oficial cuando exista una respuesta verificable de esa integración futura. |

El gateway actual del piloto trabaja en `127.0.0.1:54329` y mantiene los tokens en el lado nativo. Para conectar lecturas académicas se requiere acordar una vía de consulta autenticada y revisar el alcance de cada contrato con el token docente, sin transferir credenciales a la WebView. La interfaz identifica las fuentes pendientes. Cualquier cambio de seguridad o backend se somete a autorización por separado.

## Validación del candidato

El workflow Android aislado admite la rama M3 y conserva los controles del piloto anterior. En M3 comprueba el alcance del cambio contra el SHA base, compila el bundle y el APK `.authorized`, valida firma y 16 KiB y ejecuta instrumentación contra Supabase desechable. Los APK de M3 quedan fuera de los artefactos del repositorio público. La prueba web se limita a compilación y a verificar su aislamiento frente al bundle Android.

`PilotIntegratedUiTest` usa el formulario real y el puente Android para validar el selector, observaciones, ciclo de marcación, X y Atrás, fecha y foco restaurados, texto ampliado, persistencia, desbloqueo, revocación y cambio de cuenta. Las pruebas del sistema de navegación, TalkBack y accesibilidad del teléfono se completan en la evaluación física.

## Ensayo físico privado en Galaxy S21 Ultra

1. Verificar el SHA de código y el SHA-256 del APK entregado. Conservar el APK y el material efímero de su entorno en una carpeta privada. El teléfono solo recibe el APK. Si se recompila, usar el mismo DER público del firmante de ese ensayo y registrar el nuevo SHA-256.
2. En un anfitrión de laboratorio con Docker, Node.js 22, Python 3 con `cryptography==50.0.2` y ADB, situarse en un checkout exacto del candidato. Crear un directorio vacío y privado para el stack y arrancar el gateway con el firmante de ese ensayo. En Windows, Docker Desktop y WSL pueden alojar el stack. Comprobar que el host donde corre ADB alcanza `127.0.0.1:54329`, sin exponer el gateway a la red.
3. Ejecutar desde el checkout. Usar rutas absolutas para el intérprete, el material efímero y el directorio del stack.

   ```bash
   umask 077
   pilot_stack_dir="$(mktemp -d)"
   PILOT_AUTH_PYTHON=/ruta/privada/venv/bin/python \
     PILOT_SIGNING_KEY=/ruta/privada/pilot-signer.pem \
     bash tests/mobile/pilot-auth-stack.sh --physical "$pilot_stack_dir"
   ```

4. Esperar a que el gateway indique que la sesión aislada fue validada. La cuenta sintética se provisiona en `accounts.json` del directorio privado del ensayo. Mantener el terminal del gateway abierto y las cuentas y claves fuera del registro de pruebas.
5. Con depuración USB habilitada en el Galaxy, verificar el dispositivo con `adb devices`, instalar el APK con `adb -d install /ruta/privada/gestion-docente-m3-authorized.apk` y abrir `adb -d reverse tcp:54329 tcp:54329`. Paquete: `ec.gestiondocente.piloto.authorized`. Si ya hay una instalación con otra firma, consultar al propietario antes de quitarla, ya que la desinstalación elimina borradores.
6. Verificar inicio de sesión con la cuenta sintética, permiso, huella o credencial, agenda mensual y detalle. Abrir asistencia, probar P/FI/AT/FJ, agregar una observación, guardar, volver con X y con Atrás. Probar escala de texto, TalkBack, teclado y navegación por gestos y tres botones. Retirar el túnel y reabrir la app para recuperar el borrador con autorización vigente. Restaurar el túnel y verificar la revalidación. Probar bloqueo, cambio de cuenta y cierre. El tiempo de apertura del almacén del piloto se mantiene en 60 segundos.
7. Al finalizar, cerrar sesión, retirar el túnel con `adb -d reverse --remove tcp:54329` y detener el proceso del gateway con Ctrl+C. El script elimina el stack desechable. Retirar el firmante efímero al cerrar el ensayo.

**Resultado físico aprobado (12 de diciembre de 2026).** El propietario completó y aceptó la prueba física del candidato `3158c501488bdfb28faf070a14ecc1c306ca7d05` (`ec.gestiondocente.piloto.authorized`, SHA-256 `FBC20A4947862564D9763B8790BDC07FBBD59FB82E60B348C6E6406896F0DBDE`) en Samsung Galaxy S21 Ultra (`SM-G998U`, Android 15 / API 35, páginas de memoria de 4 KiB: `PAGE_SIZE=4096`), conectado por USB mediante `adb -d reverse tcp:54329 tcp:54329` al entorno Supabase desechable en loopback con cuentas sintéticas (`mobile-qa-one@example.test` y `mobile-qa-two@example.test`). La compatibilidad de 16 KiB del mismo candidato se verificó mediante empaquetado (`zipalign -c -P 16 4`), alineación ELF (`readelf -lW` en `arm64-v8a` y `x86_64`) y CI ([49027371378](https://github.com/Pablojuk/gestion_docente/actions/runs/49027371378), Android 36 `PAGE_SIZE=16384`). Quedan pendientes de evaluación física las pruebas de accesibilidad (escala de texto, TalkBack, teclado y navegación por gestos/tres botones) y las integraciones académicas aún no conectadas (horario institucional, clase actual/próxima, `Presente` sugerido, vigencias/matrículas reales, calificaciones en Notas y registro oficial). Al cierre del ensayo se retiró el firmante privado efímero; para cualquier nuevo ensayo será necesario generar otro firmante y recompilar el APK con su DER público. Véase el detalle y el requisito futuro de desbloqueo biométrico (30 minutos de inactividad) en [mobile-testing.md](mobile-testing.md#m3--prueba-física-aprobada-en-samsung-galaxy-s21-ultra).
