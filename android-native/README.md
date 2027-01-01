# Gestión Docente para Android

Aplicación nativa Kotlin y Compose. El código web se consulta en `main` y el proyecto Android se compila desde esta carpeta. El APK de pruebas usa el identificador `ec.edu.ueeh.gestiondocente.pruebas`. El identificador preparado para distribución es `ec.edu.ueeh.gestiondocente`.

## Compilar la versión de pruebas

Se requieren JDK 21, Android SDK Platform 36 y Build Tools 36.0.0. En Android Studio abre `android-native` como proyecto independiente. Desde esta carpeta ejecuta:

```sh
./gradlew :app:assembleDebug :app:testDebugUnitTest
adb install -r app/build/outputs/apk/debug/app-debug.apk
```

La APK que compila GitHub Actions por defecto conserva el acceso de las cuentas que ya tienen únicamente el rol docente en producción. El acceso de cuentas con doble rol se valida en un Supabase desechable. La APK distribuye el escudo institucional dentro de sus recursos y lo utiliza también sin conexión.

## Acceso docente de cuentas con doble rol

Android abre el portal de consentimiento en el navegador. El portal utiliza Supabase Auth para comprobar la cuenta institucional y devuelve un código OAuth 2.1 con PKCE. La aplicación canjea el código por una sesión docente. Antes de guardar sus credenciales, comprueba su identidad mediante el RPC de sesión docente. El hook de Auth y PostgREST separan esa sesión de la sesión web que concede los roles completos. Las credenciales de renovación se cifran con Android Keystore.

El SQL y el portal están bajo [security-lab](security-lab/). El flujo de GitHub Actions aplica el SQL únicamente a una copia desechable del esquema y registra un cliente público en ella. El ensayo crea sus propios usuarios, publica el portal sobre loopback y prueba el intercambio OAuth y los permisos por HTTP. La configuración de la web se toma como referencia y el ensayo no requiere tocar el sitio publicado.

Para una instalación aislada accesible desde un teléfono se requiere un origen HTTPS para el portal, un proyecto Supabase de pruebas y su cliente OAuth público. Configura OAuth Server con registro dinámico desactivado, una ruta de autorización dedicada y el hook `pg-functions://postgres/public/android_access_token_hook`. Registra la URI exacta `ec.edu.ueeh.gestiondocente.pruebas://auth/callback` para la APK de pruebas. En distribución institucional, registra `ec.edu.ueeh.gestiondocente://auth/callback`. Asocia el ID del cliente aprobado en `private.android_oauth_client`. La migración espera una instancia que utilice OAuth Server para este cliente docente exclusivamente.

Ejecuta `node android-native/security-lab/portal/server.mjs` con Node.js 22 y un proxy HTTPS que preserve el origen público. El proceso escucha en loopback. Conserva el árbol de archivos del portal y su recurso de escudo. Configura `GD_AUTH_PUBLIC_ORIGIN`, `GD_SUPABASE_URL`, `GD_SUPABASE_PUBLIC_KEY`, `GD_ANDROID_CLIENT_ID` y `GD_ANDROID_REDIRECT_URI`. Se usa una clave publicable y las credenciales de cada cuenta se comprueban contra Supabase Auth. Mantén la limitación de intentos de Supabase y del proxy de entrada. El portal solicita autorización explícita y cierra únicamente su sesión temporal.

Configura `GESTION_SUPABASE_URL`, `GESTION_SUPABASE_PUBLISHABLE_KEY`, `GESTION_ANDROID_OAUTH_CLIENT_ID` y `GESTION_ANDROID_AUTH_ORIGIN` al compilar Android para ese entorno. OAuth se activa cuando ambos valores específicos de Android están presentes. La aplicación utiliza exclusivamente OAuth cuando está configurado.

La activación institucional requiere una autorización aparte para Supabase de producción y un origen HTTPS para el portal. La identidad académica actual corresponde a una sola institución por proyecto. El escudo distribuido proviene de `public/assets/ueeh-logo.webp`, con márgenes transparentes y escalados proporcionales. Los documentos oficiales se mantienen en sus plantillas de origen y el PDF de consulta nativo incorpora el mismo escudo.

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
- `security-lab/` contiene el alcance docente, el portal OAuth y las regresiones con Supabase desechable y cuentas ficticias.

[Auditoría y alcance comprobado](AUDITORIA.md)
