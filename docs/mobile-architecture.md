# Arquitectura móvil · M1

El piloto usa React 19.2.0, TypeScript 5.9.3 y Vite 7.3.8. La aplicación web conserva su entrada, su base `/gestion_docente/` y su integración con Supabase Auth, PostgreSQL y Storage. El piloto tiene una entrada HTML propia en `mobile/`, una base relativa y una salida `dist-mobile/`. Vite toma recursos únicamente de esa entrada y de `mobile/public/`. La configuración deshabilita la lectura de archivos de entorno para el build móvil. Los paquetes cargan la carpeta compilada a través del servidor local de Capacitor.

| Componente | Decisión M1 |
|---|---|
| Capacitor | Core, CLI, Android e iOS 8.6.3, fijados en el lockfile. Se eligió la línea 8 por compatibilidad con Xcode 26 y el runner estándar. La línea 9 exige Xcode 27. |
| Ciclo de vida | Complemento oficial App 8.1.2. Al reanudar se vuelve a leer el estado de red del sistema. Se retiran los listeners al desmontar React. El estado de red indica conectividad aparente, sin consultar un servidor. |
| Android | `ec.gestiondocente.piloto`, mínimo API 24, SDK objetivo y de compilación 36, Java 21, Gradle 8.14.3 mediante el wrapper y AGP 8.13.0. El backup de la aplicación está deshabilitado en el manifiesto. |
| iOS | Mismo identificador provisional, iOS 15+, Xcode 26+, Swift Package Manager. El proyecto usa WKWebView. |
| Navegación | Dos vistas enlazadas por fragmentos locales de URL. El detalle usa el historial de la WebView y ofrece regreso visible. Se incluyen áreas seguras, ajuste táctil y foco de teclado. |
| Asistencia | `syntheticAttendance.ts` usa únicamente fixtures serializables, los tipos de sesión, matrícula y marca del repositorio existente y la función pura de aplicabilidad. El import del repositorio es solo de tipos. La interfaz consulta marcas explícitas por sesión y distingue sin marca, fuera de vigencia y vigencia sin verificar. |
| Seguridad del piloto | `connect-src 'none'`, sin cliente de Supabase, sesión ni archivos con datos académicos. El build comprueba el contenido correspondiente al bundle y la configuración de origen local. |

Capacitor y su complemento App son MIT y cuentan con repositorios y documentación oficiales. Los avisos de Capacitor, App y React se incluyen en el paquete. [Setup de Capacitor 8](https://capacitorjs.com/docs/v8/getting-started/environment-setup) · [Requisitos de Capacitor 9](https://capacitorjs.com/docs/updating/9-0) · [Complemento App](https://capacitorjs.com/docs/v8/apis/app) · [Código de Capacitor](https://github.com/ionic-team/capacitor) · [Complemento oficial App](https://github.com/ionic-team/capacitor-plugins/tree/main/app)

## Autenticación y enlaces

La web construye su retorno con `BASE_URL` y `?auth=reset-password`. `AuthProvider` reconoce `PASSWORD_RECOVERY` y usa `updateUser` para el cambio de contraseña. Se conservan los enlaces web de notas y certificados. El piloto ignora rutas ajenas a las sesiones de prueba y no registra un callback de autenticación.

La futura integración requiere definir un dominio autorizado para App Links y Universal Links, validar origen y ruta, configurar retornos exactos en un Supabase aislado y probar CSRF/PKCE, enlaces expirados, arranque en frío/caliente y almacenamiento seguro de sesión. El origen interno de la WebView se reserva para archivos locales. [Enlaces nativos de Supabase](https://supabase.com/docs/guides/auth/native-mobile-deep-linking)

## Política para etapas siguientes

- Primera autenticación en línea y acceso offline de hasta 72 horas desde la última validación autorizada. Revisar la duración antes de usar información real.
- Desbloqueo con PIN o biometría. Evaluar SQLCipher o una implementación de cifrado equivalente verificable. Proteger las claves con Android Keystore e iOS Keychain y aislar datos por institución y usuario.
- Guardar operaciones pendientes de forma durable y cifrada antes de confirmar su recepción local. Preservarlas al cerrar, reiniciar o actualizar. Las migraciones locales deben respetar las versiones instaladas y la recuperación tras interrupciones.
- Sincronizar al recuperar la conexión con la app activa y al reanudar. Revalidar permisos antes del envío. Si se revocan, bloquear acceso y envío y conservar los pendientes rechazados cifrados y aislados para resolución autorizada.
- Aplicar idempotencia y revisiones en el servidor. Mostrar datos pendientes, confirmados y en conflicto. Preservar vigencias históricas y evitar sobrescrituras silenciosas. No hay garantía de sincronización con la app cerrada ni de borrado remoto inmediato.

ACA-01, ACA-02, la consolidación de ACA-03 y ACA-04 quedan pendientes. Los cierres, reaperturas, supletorios oficiales, proyectos colaborativos, certificados definitivos, matrículas, usuarios y permisos siguen en línea. Ionic React queda como opción si surge una necesidad concreta de interfaz.

La incorporación de autenticación offline, cola académica y sincronización sigue la [hoja de ruta móvil](mobile-roadmap.md). Android es la plataforma activa. M2.3 está autorizada para Android con cuentas sintéticas. M2.2 queda aplazada.

`@capacitor-community/sqlite` 8.1.1 es un candidato para M2. Declara Capacitor Core 8 o posterior y licencia MIT. El repositorio del complemento documenta cifrado nativo mediante SQLCipher, cuyo código Community se distribuye con BSD de tres cláusulas. Esta revisión documental no valida integración binaria. Antes de elegirlo se debe comprobar SPM, Android con páginas de memoria de 16 KB, procedencia y actualización de las bibliotecas nativas, gestión de claves por usuario, prueba de cifrado efectivo y migración entre dos versiones instaladas. El complemento de claves se decidirá según su capacidad de aplicar las políticas de Keychain y Keystore.
[Versiones de SQLite Community](https://github.com/capacitor-community/sqlite/releases) · [Configuración y cifrado](https://github.com/capacitor-community/sqlite/blob/master/docs/DatabaseEncryption.md) · [SQLCipher Community](https://github.com/sqlcipher/sqlcipher)

## Implementación M2.1 en Android

La evaluación de SQLite Community 8.1.1 se verificó contra el paquete publicado. M2.1 usa el binding nativo SQLCipher 4.21.0 por medio de un plugin Capacitor local. La clave de cada base queda dentro de Android, protegida en reposo con Android Keystore y aislada por usuario e institución sintéticos. La interfaz TypeScript de persistencia se mantiene independiente de React y de la plataforma. El puente Capacitor, SQLCipher y Keystore quedan detrás del adaptador Android. El futuro adaptador iOS deberá respetar la misma interfaz. [Diseño de almacenamiento M2.1](mobile-local-storage.md)

## M2.3 · Autenticación Android

El APK de depuración de autenticación registra un adaptador nativo separado. Consulta Supabase local a través de un gateway limitado al loopback del runner. El contrato TypeScript recibe estado e identidad simplificada. El token queda en memoria nativa y la WebView conserva su política de conexiones. El APK no registra el puente de almacenamiento legado mientras se prepara su autorización nativa. [Autenticación](mobile-authentication.md) · [Seguridad offline](mobile-offline-security.md)

## M2.3 · Variante Android de almacenamiento autorizado

El APK `.authorized` incorpora el piloto de autenticación, el anclaje de vigencia, el coordinador criptográfico compartido y un puente de asistencia que recibe únicamente un identificador de sesión o un borrador. La variante `.auth` conserva el puente de autenticación sin registrar el de almacenamiento autorizado. El APK de M2.1 y el diagnóstico `.unlock` ocupan sus propios espacios y claves. El diseño de [almacenamiento](mobile-local-storage.md) describe la transición versionada dentro de una aplicación.

## M2.3 · Sesión remota persistente en Android

`PilotAuthSession` serializa los intercambios hacia el gateway sintético y es la única autoridad de la sesión remota del piloto. `PilotSessionVault` conserva la credencial de renovación autenticada en el sandbox. El anclaje firmado, el desbloqueo local y las claves de SQLCipher mantienen sus propios controles. El contrato TypeScript solo recibe estados e identidad autorizada y distingue ausencia de red de indisponibilidad. [Arquitectura de autenticación](mobile-authentication.md)
