# M7 · Documentos académicos en Android

En **Inicio → Documentos** se conservan las cuatro pestañas principales. Los filtros del documento se recuperan al volver a la sección durante el mismo desbloqueo. La última selección cifrada de Notas sirve para abrir la consulta offline. Al bloquearse el almacén, Android retira el documento y los filtros de la memoria web.

## Inventario de la web y alcance Android

| Documento existente | Perfil habilitado en Android | Fuente y regla reutilizada | Salida |
| --- | --- | --- | --- |
| Boletín trimestral y anual, completo y variantes simplificadas | Docente para sus asignaciones | Nómina, cuaderno por insumos, valoraciones directas de Elemental, cierre anual y proyecto interdisciplinar. Usa `generarReporte`, `datosTrimestrales`, reglas vigentes de mejora, promedios y cierre. | Visor, impresión con la plantilla, PDF de lectura, Excel |
| Asistencia por trimestre y anual | Docente de la asignación | Sesiones y marcas confirmadas, vigencia de matrícula, fechas del calendario, estados y totales de la web. Se pagina en grupos de 30 sesiones. | Visor, impresión con la plantilla, PDF de lectura, Excel |
| Elemental y sus variantes anuales | Docente para sus asignaciones | Cuaderno común, letras y equivalencias académicas, registro directo donde corresponde. Conserva la selección del formato anual disponible en la web. | Visor, impresión con la plantilla, PDF de lectura, Excel |
| Cívica, Comportamiento, Animación a la Lectura y Orientación Vocacional Profesional | Docente para las asignaciones o espejo autorizado | Perfil vigente, destrezas y frecuencias de las funciones de cálculo compartidas. Comportamiento usa el cuaderno compartido con Cívica. | Visor, impresión con la plantilla, PDF de lectura, Excel |
| Desarrollo e Inicial, individual y consolidado | Docente según el distributivo y los ámbitos autorizados | `generarBoletinDesarrollo` y `generarConsolidadoDesarrollo`. Bandas, destrezas y valoraciones de las plantillas existentes. | Visor, impresión con la plantilla, PDF de lectura, Excel |
| Detalle de notas por estudiante | Docente de la asignación | `gestionar_detalle_notas` en acción de consulta y renderer común `InformeDetalleNotas`. | Consulta en pantalla, con la variante offline descrita abajo |
| Consulta de calificaciones del área de certificados | Docente para sus asignaciones | `CertificadosPage` en el modo docente de la web, con el mismo corte, datos guardados y plantillas para consultar. Se omiten identificación oficial y firmas de emisión según la regla web. | Consulta en pantalla |
| Emisión y enlaces de certificados oficiales, certificado en lote e historial documental | Personal autorizado en la web, según los contratos existentes | Las instantáneas y emisión permanecen en la superficie institucional original. Android admite exclusivamente el rol docente del piloto. El puente documental de Android es de solo lectura. | Emisión institucional en la web autorizada |

## Datos, formatos y seguridad

El bundle Android ejecuta los componentes y cálculos documentales de la web mediante una sustitución del cliente de transporte. Cada consulta viaja por el puente nativo abierto y el gateway verifica sesión, rol y consulta permitida. Las proyecciones están acotadas y PostgREST aplica RLS con la identidad docente. El puente de documentos carece de variables de conexión de Supabase y de un token transferible a JavaScript.

La copia offline de **Datos descargados** obtiene su selección y sus datos a partir del cuaderno oficial descargado en SQLCipher. Tiene la etiqueta **Vista provisional** y respeta el permiso y el vencimiento de la copia. Las observaciones de desarrollo privadas, propuestas locales, borradores y conflictos quedan fuera de la visualización. El informe de asistencia histórico y la consulta de certificados requieren conexión porque el caché de edición carece de la historia y de los datos de emisión necesarios.

- **Imprimir / Guardar PDF** abre la impresión nativa con las tablas, márgenes y formatos de la plantilla. Android permite seleccionar una impresora o guardar un PDF.
- **Guardar PDF de lectura** y **Compartir PDF de lectura** producen una copia A4 paginada, con orientación de la plantilla, texto local y tablas. La copia de lectura simplifica aspectos visuales como las gráficas. La impresión nativa conserva la presentación de la plantilla.
- Excel reutiliza las hojas y el formato del generador web. Los valores numéricos se mantienen como números y el texto se escribe como texto, sin fórmulas aportadas por estudiantes o docentes.
- Elegir una carpeta, imprimir o compartir entrega una copia fuera del almacén cifrado. Guardar usa el selector del sistema. Compartir emplea una URI temporal de la aplicación con lectura explícita.
- El visor de Android carga HTML sin scripts, navegación remota ni fuentes externas. La aceptación local utiliza el nombre de la institución sintética y omite los logos y sellos de la institución real.

## Ejecución dirigida

La prueba visual carga la interfaz y los generadores reales con un puente sintético controlado. Se ejecuta con Node, Playwright y Chromium.

```sh
npm ci
python3 -m pip install playwright
python3 -m playwright install chromium
python3 tests/mobile/m7-document-visual.py
```

La prueba comprueba el visor móvil, la preparación de un PDF largo desde el HTML de impresión, la estructura de Excel, el límite de paginación de asistencia, la ausencia de solicitudes remotas, la consulta de certificados sin acciones de emisión y la lectura offline. Las comprobaciones en el dispositivo físico con los mecanismos reales de Android se realizan en la campaña integral.
