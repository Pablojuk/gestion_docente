# M8 · Entorno persistente de aceptación Android

El Lenovo ejecuta la campaña en Ubuntu de WSL2 con Docker Engine, Node.js 22, Python 3 con `cryptography`, OpenSSL y ADB. Supabase CLI 3.5.0 se invoca con `npx`. PostgreSQL, Auth, API y almacenamiento funcionan en Docker. Se excluyen Studio, Realtime, analítica y funciones de borde. El entorno se diseñó para los 16 GB actuales y funciona sin GPU.

Se requiere Docker Engine 28 o posterior para aplicar el aislamiento de puertos en loopback. El script exige un Docker local por socket Unix, crea una red con `host_binding_ipv4=127.0.0.1` y verifica que los contenedores y publicaciones respeten ese alcance. [Supabase local](https://supabase.com/docs/guides/local-development#local-development-and-the-cli) · [Publicación segura en Docker](https://docs.docker.com/engine/network/port-publishing/)

## Inicio y uso diario

Abre un checkout completo de la rama de preproducción sin proyecto Supabase enlazado ni `SUPABASE_ACCESS_TOKEN`. Usa una carpeta nueva en el sistema de archivos Linux fuera del checkout. Ajusta `PYTHON` al intérprete con `cryptography`.

```bash
PYTHON=python3
lab="$HOME/gd-aceptacion"
"$PYTHON" scripts/acceptance/lab.py --root "$lab" init
"$PYTHON" scripts/acceptance/lab.py --root "$lab" start
"$PYTHON" scripts/acceptance/lab.py --root "$lab" status
```

El emisor privado de permisos queda en `keys/permit-private.pem`. Gradle usa solo `keys/trust/pilot-permit-signer.der`. La clave de firma del APK y la clave de permisos son distintas. [Instalación privada y aceptación](mobile-m8-aceptacion-fisica.md)

Conecta por USB. ADB debe mostrar el dispositivo autorizado desde WSL2. El paquete `ec.gestiondocente.piloto.aceptacion` consulta el puerto `54329` de su propio loopback. ADB lo dirige a `127.0.0.1:55329` en el Lenovo. La API Supabase escucha en `127.0.0.1:55321`; PostgreSQL usa `55322`. El APK solo necesita el gateway.

```bash
adb devices
"$PYTHON" scripts/acceptance/lab.py --root "$lab" usb
"$PYTHON" scripts/acceptance/lab.py --root "$lab" disconnect
"$PYTHON" scripts/acceptance/lab.py --root "$lab" stop
"$PYTHON" scripts/acceptance/lab.py --root "$lab" start
"$PYTHON" scripts/acceptance/lab.py --root "$lab" restart
```

`disconnect` retira el túnel de aceptación y deja Supabase operativo. `usb` rehace el enlace sin afectar otros puertos. Si el puerto está ocupado por el laboratorio histórico, cierra ese ensayo y retira su mapeo. `stop` termina el gateway y conserva los volúmenes de la campaña. `start` recupera el mismo proyecto, cuentas, firmante y datos. Ante un volumen perdido se exige restaurar el respaldo. Para seleccionar un dispositivo entre varios usa `--device` antes del subcomando y especifica su identificador ADB USB.

## Datos de práctica

La campaña usa tres trimestres, dos cuentas docentes y una autoridad sintética para el flujo web. Incluye 200 matrículas del fixture M6 más casos históricos M4, horarios, jornadas, asistencia histórica, valoraciones, cuadernos, notas, mejoras, proyectos y tutorías. El trimestre en curso y las vigencias se fijan con la fecha institucional del primer arranque. La emisión formal depende de las reglas institucionales. El APK conserva las facultades docentes. [Manual de usuario](mobile-m8-manual.md)

Las credenciales y UUID se conservan en `accounts.json` dentro de la carpeta privada. Para restablecer una cuenta sin cambiar su UUID:

```bash
"$PYTHON" scripts/acceptance/lab.py --root "$lab" reset-access two
```

Se admiten `one`, `two` y `rector`. Se revocan las sesiones remotas de esa cuenta. Los permisos offline emitidos conservan su vigencia firmada. El laboratorio funciona sin SMTP.

### Conflicto de calificaciones

Usa `m6-assignment`, trimestre `m42-trim`, Aporte 1 de `m6-student-2`, inicialmente sin nota. Con el gateway en marcha, retira el túnel USB y guarda una nota en Android. Desde WSL2 consulta la revisión y escribe otro valor mediante el RPC de la web, pasando la revisión esperada.

```bash
"$PYTHON" scripts/acceptance/lab.py --root "$lab" grade-scenario
# Ejemplo si la revisión oficial actual es 1.
"$PYTHON" scripts/acceptance/lab.py --root "$lab" grade-scenario --revision 1 --value 525
"$PYTHON" scripts/acceptance/lab.py --root "$lab" usb
```

Para verificar un segundo conflicto, consulta y escribe una segunda nota oficial mientras Android muestra la comparación previa. Confirma desde Android y revisa las tres versiones. Las escrituras de prueba solo cambian la celda elegida y rechazan revisiones inesperadas.

## Respaldo, verificación y recuperación

Pausa las ediciones web y móvil durante el respaldo. El proceso cierra el gateway y detiene la campaña antes de copiar volúmenes. El respaldo conserva las cuentas, identidades, datos académicos, archivos, migraciones, configuración local y firmante. Se verifica SHA-256 antes de restaurar. Conserva las imágenes Docker originales. El formato físico requiere la misma imagen del motor PostgreSQL.

```bash
"$PYTHON" scripts/acceptance/lab.py --root "$lab" backup
"$PYTHON" scripts/acceptance/lab.py --root "$lab" verify-restore "$HOME/gd-aceptacion-verificacion"
```

El primer comando imprime la ruta en `backups/` y vuelve a iniciar la campaña. La verificación crea una réplica nueva, compara huellas de usuarios, matrículas, asistencias y cuadernos y comprueba ambos inicios de sesión y el firmante. Detiene la réplica y vuelve a iniciar el origen. Conserva la réplica como evidencia privada.

Para recuperar una campaña, detén la campaña activa y apunta a un directorio nuevo. Usa la ruta impresa por `backup`.

```bash
"$PYTHON" scripts/acceptance/lab.py --root "$lab" stop
"$PYTHON" scripts/acceptance/lab.py --root "$HOME/gd-aceptacion-recup" restore /ruta/privada/al/respaldo
"$PYTHON" scripts/acceptance/lab.py --root "$HOME/gd-aceptacion-recup" start
```

Guarda respaldos en un destino privado y cifrado. Una copia del laboratorio no reemplaza la custodia privada de la clave de firma del APK ni las claves del dispositivo.

Si se solicita recrear los datos, `reseed "$HOME/gd-aceptacion-nueva"` prepara otro proyecto conservando la campaña anterior. Al iniciar el nuevo se crean UUID distintos. El emisor se conserva para permitir que el mismo APK confíe en la campaña nueva. Inicia solo una campaña a la vez.

El esquema queda fijado con una huella. Las actualizaciones compatibles del APK pueden usar la misma campaña. Antes de aplicar cambios de esquema, respalda y prueba la migración en una restauración independiente.

## Retiro y evidencia

Desconecta USB y detén el laboratorio. Conserva respaldos y el firmante bajo custodia durante el período autorizado. Retira el material privado de forma controlada al finalizar la campaña y su retención. Los respaldos y claves se excluyen del APK, del repositorio y de los artefactos de CI.

`python3 -m unittest discover -s scripts/acceptance -v` comprueba configuración de aislamiento, permisos, rechazo de rutas de archivo inseguras, persistencia del firmante y rechazo del arranque tras la pérdida de un volumen. Registra aparte la restauración con Docker y la prueba por USB.
