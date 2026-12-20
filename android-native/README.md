# Gestión Docente para Android

Aplicación nativa Kotlin y Compose. El código web se consulta en `main` y el proyecto Android se compila desde esta carpeta. El APK de pruebas usa el identificador `ec.edu.ueeh.gestiondocente.pruebas`. El identificador preparado para distribución es `ec.edu.ueeh.gestiondocente`.

## Compilar la versión de pruebas

Se requieren JDK 21, Android SDK Platform 37.0 y Build Tools 37.0.0. En Android Studio abre `android-native` como proyecto independiente. Desde esta carpeta ejecuta:

```sh
./gradlew :app:assembleDebug :app:testDebugUnitTest
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

El cliente incluye la clave publicable de la API. Se puede sustituir con `GESTION_SUPABASE_PUBLISHABLE_KEY` mediante una clave `sb_publishable_`. Las cuentas deben estar vinculadas a un docente activo con rol `docente`. La contraseña se entrega a Supabase Auth por HTTPS. La recuperación de contraseña se realiza en la web existente. Las cuentas con roles adicionales requieren una sesión docente acotada validada en el servidor.

## Distribución institucional

Conserva una clave institucional y su copia protegida fuera del proyecto. Si la institución todavía debe emitir una, se puede crear desde **Build → Generate Signed Bundle / APK** en Android Studio o con el JDK, que pide la contraseña de forma interactiva:

```sh
keytool -genkeypair -keystore /ruta/privada/gestion-docente.jks \
  -alias gestion-docente -keyalg RSA -keysize 3072 -validity 10000
```

Selecciona `release`, aplica la firma institucional desde Android Studio y verifica el binario con `apksigner verify --print-certs`. Incrementa `versionCode` para cada actualización. La firma de depuración pertenece a otro identificador.

## Arquitectura

- `auth/` gestiona la autenticación, la comprobación de rol y el cierre de sesión.
- `data/remote` utiliza Auth, PostgREST y RPC existentes de Supabase.
- `data/local` almacena instantáneas cifradas, operaciones pendientes y preferencias de la cuenta. Keystore protege las claves y WorkManager reintenta con red disponible.
- `ui/` conserva el tema, las pantallas y la navegación del prototipo Compose. El modelo de vista transforma el estado en pantallas y acciones docentes.
- `security-lab/` contiene una prueba SQL reversible con datos ficticios para el caso de cuentas con doble rol. Se ejecuta en PostgreSQL desechable.

[Auditoría y alcance comprobado](AUDITORIA.md)
