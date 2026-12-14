# Compilación e instalación privada de Android

Usar el SHA de código del [informe consolidado](mobile-m8-informe.md) y el [laboratorio persistente](mobile-m8-laboratorio.md). El Galaxy se incorpora durante la [campaña de aceptación](mobile-m8-aceptacion-fisica.md).

| Destino | Paquete | Firma |
| --- | --- | --- |
| Regresión Android | `ec.gestiondocente.piloto.authorized` | Firma temporal del runner y permiso de laboratorio desechable. |
| Aceptación | `ec.gestiondocente.piloto.aceptacion` | APK release y firma de aceptación privada estable. Gateway confinado al loopback del Galaxy en 54329 y reenviado por USB. |
| Migración histórica | `ec.gestiondocente.piloto.authorized` | Misma firma Android, emisor de permisos y cuenta sintética del ensayo histórico. |
| Producción futura | Pendiente de autorización | Identidad y custodia propias. `mobileProduction` falla hasta que se habilite una configuración aprobada. |

## Construcción en el Lenovo

Usar Node.js 22, JDK 21, Android SDK 36.1, Build Tools 36.0.0 y el Gradle Wrapper. El mínimo Android es API 24. El script exige un checkout limpio y una raíz Linux 0700 fuera del repositorio. Inicializar antes el laboratorio para generar la clave de verificación pública en `keys/trust`.

```bash
git rev-parse HEAD
scripts/acceptance/build-apk.sh /ruta/linux/privada/gd-aceptacion 8001 0.8.0-pre.1
```

El script pide la contraseña al terminar de compilar. Genera `android-acceptance.p12` si falta y reutiliza la misma clave para las actualizaciones. En `apk/` deja el APK, SHA-256, datos del certificado y SHA de Git. Verifica paquete, ausencia de depuración, clave pública de permisos y alineación de 16 KiB. Guardar separadamente las claves de firma APK y de permisos. [Firma Android](https://developer.android.com/studio/publish/app-signing) · [Páginas de 16 KiB](https://developer.android.com/guide/practices/page-sizes)

## Instalación y actualización

1. Conservar el APK anterior y sus metadatos. Terminar las ediciones y registrar o resolver los pendientes.
2. Comprobar SHA-256 y certificado con `apksigner verify --print-certs <APK>`. Para comparar con la instalación, localizar el APK base instalado con `adb -d shell pm path ec.gestiondocente.piloto.aceptacion` y copiarlo en privado. Confirmar identificador idéntico, certificado idéntico y `versionCode` creciente.
3. Iniciar el laboratorio y aplicar su comando `usb`. Instalar con `adb -d install <APK>` o actualizar con `adb -d install -r <APK>`.
4. Confirmar **Gestión Docente — Preproducción**, versión, cuenta sintética, acceso autorizado y persistencia de un borrador.

Ante incompatibilidad conservar la instalación. Para revertir, recompilar una revisión compatible de comportamiento anterior con código creciente o verificar una restauración separada. Evitar desinstalar o forzar un descenso de esquema. Los borradores que solo están en el equipo dependen de sus claves Android Keystore.

Para migraciones, compilar la variante histórica con `-PmobileAuthorizedStorage=true` y `-PmobilePermitTrustDir=<directorio público histórico>`. Comprobar firma y versión previas, conservar la misma aplicación y verificar la recuperación cifrada antes de continuar. La instalación de aceptación utiliza otro sandbox. [Evidencia M4.7](mobile-m47-cierre-fisico.md) · [Evidencia M5 y M6](mobile-m56-auditoria-conflictos-offline.md)
