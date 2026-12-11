# M2.4.3 · Laboratorio físico privado

El APK de M2.4.2 aprobado en Android 36 usa el gateway efímero de su ejecución y el puerto de loopback del teléfono. Una cuenta de esa ejecución no sirve después de que se retira el backend. La prueba física usa un APK y un servidor sintético emparejados. [Evidencia M2.4.2](m242-android.md)

## Preparación sin instalar software en la computadora

1. Instalar Tailscale en el Galaxy S21 Ultra, iniciar sesión en una cuenta personal gratuita y conectar el teléfono a esa red. Verificar en el panel que MagicDNS y certificados HTTPS estén habilitados. Si se comparte la red con otras personas, restringir su acceso al laboratorio o usar una red personal de ensayo. [Android](https://tailscale.com/docs/install/android) · [HTTPS](https://tailscale.com/docs/how-to/set-up-https-certificates)
2. En el navegador, generar una clave de Tailscale efímera, no reutilizable, con la menor caducidad disponible. Guardarla directamente en [Secrets de Actions](https://github.com/Pablojuk/gestion_docente/settings/secrets/actions) como `M243_TAILSCALE_AUTH_KEY`. La clave es para incorporar el runner.
3. En la misma página guardar `M243_TEACHER_PASSWORD` con una contraseña sintética de 20 a 96 caracteres, diferente de las contraseñas reales. La cuenta para la aplicación es `mobile-qa-academic@example.test`. Usar el valor privado introducido en GitHub. GitHub Actions recibe ambos secretos sin incluirlos en commits ni en el artefacto.
4. Confirmar que el teléfono está conectado y que los dos secretos están listos. El lanzamiento se hace desde la rama autorizada con un commit a `tests/mobile/m243-lab-window.txt` que indica la duración acordada en minutos. El flujo acepta 30, 60, 90 o 120 minutos y comienza a contar después de publicar el APK. La configuración inicial del workflow compila en modo de verificación y mantiene cerrada la red.

El lab usa un runner estándar de GitHub Actions, Supabase local con migraciones y fixtures sintéticos, y Tailscale Serve en modo privado. Tailscale utiliza red en espacio de usuario en el runner. Serve publica exclusivamente el gateway loopback por HTTPS dentro de la red privada. El APK acepta ese destino HTTPS fijo con la validación normal de certificados de Android. La WebView conserva su política de conexiones bloqueadas y los tokens y claves siguen en Android. El flujo rechaza Funnel. [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) · [GitHub Actions y costos](https://docs.github.com/en/actions/concepts/billing-and-usage)

## Instalar y conectar el APK

Abrir la ejecución del laboratorio en GitHub desde el Galaxy. Con la ejecución activa, descargar el artefacto `gestion-docente-m243-lab`. Extraer el ZIP, consultar la fecha inicial y la hora de corte en `ENSAYO.txt` y abrir `gestion-docente-m243-lab.apk` con la app de archivos. Android puede pedir permiso para instalar desde esa fuente. El ZIP incluye el SHA-256 y el commit. La aplicación nueva se llama **Gestión Docente Lab** y se instala como `ec.gestiondocente.piloto.physical`, separada de la app de M2.4.2.

Con Tailscale conectado en el Galaxy, iniciar sesión con el correo indicado y la contraseña sintética. Si el lab está disponible, la app muestra **Sesión verificada en el servidor**. Solicitar la autorización sin conexión, tocar **Desbloquear con Android** y completar el diálogo del sistema. Al preparar el almacén por primera vez, Android puede pedir un segundo desbloqueo. Registrar si se usó huella o credencial del dispositivo.

## Prueba manual en el Galaxy

| Caso | Pasos | Resultado esperado |
| --- | --- | --- |
| Acceso | Intentar una vez con contraseña incorrecta y luego con la temporal. | La incorrecta se rechaza. La correcta abre una sesión docente verificada. |
| Huella y bloqueo | Obtener permiso, desbloquear, consultar una clase, bloquear manualmente y volver a desbloquear. | El bloqueo retira los datos visibles. El acceso requiere huella o la credencial segura que Android indique. |
| Horario | Introducir la fecha de `ENSAYO.txt`. Consultar también el día siguiente y dos días después. | Se muestran clases propias y el recreo. Las jornadas del fixture tienen períodos de 45, 40 y 50 minutos. La clase suspendida del cuarto día aparece sin posibilidad de envío. |
| Envío en línea | Abrir la primera clase de la fecha inicial, marcar al estudiante vigente, guardar el borrador y enviarlo. Volver a abrir. | Primero se confirma el borrador local. Solo tras la respuesta aparece la confirmación del servidor. La marca figura en la misma sesión al reabrir. El estudiante con incorporación futura queda fuera de la edición. |
| Borrador, bloqueo y cierre | Abrir la segunda clase y guardar una marca local. Sin cerrar sesión, activar modo avión y apagar Wi-Fi si se mantuvo activo. Forzar la detención de la app desde Ajustes y volver a abrirla. | Con permiso vigente y en el mismo arranque, Android permite desbloquear y recuperar el borrador. La agenda completa queda pendiente de la conexión. |
| Reconexión | Quitar modo avión, comprobar que Tailscale vuelva a conectarse, reabrir y enviar el borrador manualmente. | El servidor revalida la sesión. El guardado confirma una sola sesión oficial. |
| Reinicio offline | Guardar otro borrador, conservar modo avión y reiniciar el Galaxy. Abrir la app antes de reconectar. | Android exige revalidación en línea tras el reinicio para acceder al material protegido. Después de reconectar y volver a autorizar, recuperar el borrador cifrado. |

El teléfono permite comprobar que los datos permanecen protegidos detrás del desbloqueo y que el borrador persiste. La prueba criptográfica y de SQLCipher está en la instrumentación de M2.4.2. Evitar capturas con contraseñas o PIN. Para reportar un caso, anotar el paso, el resultado, si Tailscale estaba conectado y el mensaje visible.

Al terminar, cerrar sesión y avisar para cerrar la ventana. Retirar ambos secretos de GitHub y revocar la clave efímera de Tailscale cuando concluya el ensayo. El workflow retira el gateway y la clave privada y elimina el stack temporal. Si la ventana expira, una nueva sesión requiere un APK emparejado con su nuevo firmante. M2.4.3 queda pendiente del resultado del Galaxy; el registro del laboratorio y el binario por sí solos no certifican la prueba física.


## Estado de preparación

La [verificación 48679522903](https://github.com/Pablojuk/gestion_docente/actions/runs/48679522903) compiló `02594dfb5833830aa99f6a4e376ca38945ca5ba7` y aprobó el paquete `ec.gestiondocente.piloto.physical`, su nombre visible, el destino HTTPS de verificación, el DER público emparejado, la firma y la alineación de 16 KiB. Esta ejecución se hizo con la red cerrada. La activación necesita el Galaxy conectado y la confirmación del propietario de que ambos secretos están preparados. El artefacto de una ventana activa incluye `ENSAYO.txt` para que la fecha y caducidad se puedan consultar antes de que termine el job.
