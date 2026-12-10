# Almacenamiento local Android · M2.1

El prototipo guarda sesiones y borradores sintéticos de asistencia. El piloto visual de M1 sigue sin cambios. La instrumentación usa tanto la capa Java como el puente real de Capacitor. El adaptador TypeScript queda disponible para una integración posterior.

## Contrato y datos

- `mobile/src/localAttendance.ts` expone `LocalAttendanceStorage` y `LocalAttendanceConnection`. Usa `SesionAsistencia` y `MarcaAsistencia` existentes. Permite abrir, consultar la versión del esquema, guardar, leer y cerrar. En web e iOS devuelve un error de plataforma.
- `AttendanceLocalPlugin` registró un puente Android con una conexión activa. Las llamadas se serializan. La lectura, escritura y cierre exigen el identificador de esa conexión. El identificador anterior deja de funcionar tras cerrarla. La destrucción del plugin cierra el almacenamiento.
- `AttendanceStore` separa una base por cada par de instituciones y usuarios ficticios admitidos. Usa sentencias con parámetros para IDs y valores. M2.1 solo admite los identificadores de prueba. La separación local no sustituye la futura autorización por usuario. La sustitución de un borrador local identificado por sesión es un comportamiento del prototipo, sin efectos en registros oficiales.
- La versión 1 contiene borradores. La versión 2 añade sesiones. El cambio y `PRAGMA user_version` quedan en la misma transacción. Un intento de bajar de versión falla y conserva la base.

## Motor y claves

Se comprobó el paquete publicado de `@capacitor-community/sqlite` 8.1.1. Declara compatibilidad con Capacitor Core 8 o posterior y depende de SQLCipher Android 4.17.0. Su Android usa `EncryptedSharedPreferences`, pero la API pública `setEncryptionSecret` recibe la contraseña como texto por el puente. M2.1 usa directamente `net.zetetic:sqlcipher-android:4.21.0` Community (BSD de tres cláusulas) mediante un plugin propio para Capacitor 8.6.3. Así la contraseña no sale del código nativo. El AAR oficial de Maven declara SDK de compilación mínimo 36 y trae las bibliotecas para ARM y x86 de 32 y 64 bits. El proyecto usa SDK 36, Java 21 y AndroidX SQLite 2.7.0 declarado también para compilación. El POM de SQLCipher lo expone como dependencia de ejecución.

`DatabaseKeys` genera 32 bytes aleatorios por base con `SecureRandom`. Android Keystore genera una clave AES-256 no exportable para proteger esas claves. Cada envoltura usa AES-GCM, un IV generado por el proveedor y el nombre de la base como dato autenticado. El archivo de envoltura contiene IV, texto cifrado y etiqueta. Se escribe atómicamente. La clave utilizable se mantiene en bytes durante la conexión porque el binding de SQLCipher conserva esa referencia. El código intenta limpiarla al cerrar o si la apertura falla. Esto no garantiza el borrado de todas las copias internas en memoria.

El archivo de base y su envoltura se guardan en `noBackupFilesDir`. El manifiesto mantiene `allowBackup=false`. Si existe una base sin su envoltura o falla la apertura, el prototipo rechaza la operación sin recrear la base ni destruirla. Se desactivaron los logs del puente Android y la depuración de WebView, y se silencian los logs del binding de SQLCipher. El puente solo devuelve un error genérico. Las pruebas buscan un canario y dos representaciones de la clave en el log del proceso sin imprimirlos. Esto no cubre volcados de memoria o un dispositivo comprometido. El hardware que respalda Keystore depende del equipo. Borrar datos, desinstalar o perder la clave de Keystore puede impedir la recuperación del almacenamiento local. La recuperación de borradores tras pérdida del dispositivo queda fuera de M2.1.

[SQLCipher Android](https://github.com/sqlcipher/sqlcipher-android/tree/v4.21.0) · [SQLCipher Community y licencia](https://github.com/sqlcipher/sqlcipher/tree/v4.21.0) · [Candidato SQLite Community](https://github.com/capacitor-community/sqlite/tree/v8.1.1) · [Android Keystore](https://developer.android.com/privacy-and-security/keystore) · [Páginas de 16 KiB](https://developer.android.com/guide/practices/page-sizes)


## Verificación en ejecución

En [48450469904](https://github.com/Pablojuk/gestion_docente/actions/runs/48450469904) el emulador confirmó 16 KiB y detectó que el PRAGMA `cipher_log_level` devuelve texto. Se pasó a usar `executeForString` antes de la clave, conservando el nivel `NONE` y el destino Java silencioso. [48451157987](https://github.com/Pablojuk/gestion_docente/actions/runs/48451157987) aprobó las cuatro pruebas sin cambios en sus aserciones. El ensayo cubre el almacenamiento y el puente en el emulador, incluidos los indicadores definidos del log. El respaldo físico de Keystore, la pérdida del dispositivo y el almacenamiento iOS requieren verificaciones separadas.
