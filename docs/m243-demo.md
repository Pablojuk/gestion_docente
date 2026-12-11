# M2.4.3 · Demostración Android autónoma

La rama `feature/mobile-m243-demo` deriva de `c2934d6`, cierre de M2.4.2. La compilación DEMO usa una entrada web dedicada, identificador `ec.gestiondocente.piloto.demo`, manifest sin permiso de Internet y el almacenamiento SQLCipher sintético ya implementado. La cuenta de demostración no concede permisos de servidor. La aplicación real mantiene sus controles nativos.

## Acceso y prueba

* Correo: `docente.demo@example.test`
* Contraseña pública de demostración: `DemoDocente2026!`
* Abrir la variante **Gestión Docente DEMO**, ingresar y pulsar **Consultar horario**.
* Abrir una clase, seleccionar las marcas y pulsar **Guardar asistencia**. Volver al horario académico, abrir la clase y comprobar las marcas. Cerrar la app, volver a ingresar y consultar la misma fecha y clase. Repetir en modo avión.

Se presentan tres períodos sintéticos de 45, 40 y 50 minutos, un recreo de 20 minutos y estudiantes ficticios. El horario reutiliza el componente del piloto y el cálculo académico existente. Los registros se guardan localmente mediante las claves aleatorias del piloto SQLCipher y Android Keystore.

La demostración permite evaluar navegación, experiencia táctil y persistencia local. M2.4.3 sigue parcialmente pendiente en autenticación y autorización reales, biometría del flujo autorizado, sincronización e integración física con el servidor. Se suspendió el laboratorio Tailscale a petición del propietario. No se ejecutan las regresiones completas ni se inicia M3.
