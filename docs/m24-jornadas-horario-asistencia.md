# M2.4 · Jornadas, horarios y asistencia

## Modelo académico y alcance

Cada proyecto Supabase corresponde a una institución. Cada jornada publicada pertenece a un período lectivo y a una serie de versiones. Los límites de vigencia son fechas locales en `America/Guayaquil`. El inicio es inclusivo y el fin es exclusivo. El servidor impide publicar retroactivamente y evita versiones publicadas superpuestas de la misma serie. Copiar una configuración crea un borrador editable. La publicación muestra los bloques afectados y ajusta la vigencia anterior y los bloques compatibles dentro de una transacción. Si la copia estructural es incompatible o afectaría sesiones oficiales ya creadas, se rechaza.

El plan habitual tiene hora de ingreso, días activos, cantidad de períodos, duración general, ajustes individuales y pausas ordenadas. Un día de semana puede tener su propio plan completo. Una excepción fechada puede sustituir ese plan o suspender las clases. `private.bloques_jornada` genera los intervalos en minutos y valida los límites en PostgreSQL. `src/features/horario/jornadas.ts` genera la vista previa inmediata. Los datos, y por tanto la duración de lecciones y recreos, se editan desde la aplicación.

Los bloques de `horarios_docentes` referencian `asignaciones_docente`. Los cambios quedan acotados por fecha, período y jornada. Los RPC de planificación serializan sus escrituras con un bloqueo de transacción, comprueban el solapamiento de docente o grupo, preservan sesiones existentes y permiten codocencia únicamente mediante asignaciones existentes para un mismo grupo, materia, período y franja coincidente. Las excepciones quedan en `excepciones_horario`. El acceso directo a las tablas de planificación está restringido a administradores. `consultar_horario` ofrece la agenda al docente autenticado con su asignación activa y a los administradores autorizados.

## Flujo y fuente oficial

```mermaid
flowchart TD
  J["Jornada publicada"] --> P["Períodos y recreos"]
  P --> H["Horario docente vigente"]
  H --> A["Sesión oficial de asistencia"]
  A --> V["Vigencia de matrícula"]
  V --> M["Marcas individuales"]
  M --> C["Consolidación vigente"]
  C --> D["Boletines, reportes y certificados"]
```

| Paso | Implementación |
| --- | --- |
| Configuración y períodos | `jornadas_horario`, `guardar_jornada_horario`, `activar_jornada_horario`, `private.bloques_jornada`, `JornadasPanel` |
| Horario y excepcionalidad | `horarios_docentes`, `excepciones_horario`, `asignaciones_docente`, `HorariosAdminPanel`, `HorarioAgenda`, `consultar_horario` |
| Sesión y contexto | `guardar_asistencia_horario` resuelve la asignación, fecha, ordinal y trimestre bajo el usuario autenticado. Se utiliza `MatrizAsistencia` en ambas entradas. |
| Vigencias y marcas | `private.vigencias_asistencia_matricula`, `listar_nomina_asistencia`, `private.aplicabilidad_asistencia`, `private.cambiar_asistencia`, `sesiones_asistencia` y `marcas_asistencia` |
| Consolidados y documentos | `src/features/documentos/asistencia.ts`, `src/features/boletines/reporte.ts`, `private.instantanea_certificado` y `private.certificados_compartidos`. Se conservan las reglas de cálculo y los contratos documentales. |

Abrir una clase consulta la nómina y la sesión por la clave académica vigente. Un primer guardado explícito invoca la misma mutación oficial que Asistencia. La sesión sigue identificada por período, curso, paralelo, asignatura, fecha y ordinal. La revisión existente detecta sobrescrituras y la restricción única impide duplicados. El estado de la agenda distingue ausencia de sesión, sesión creada y existencia de marcas explícitas. El presente por defecto y las vigencias conservan su significado original. Una conclusión de completitud oficial requeriría un estado académico aprobado.

## Casos límite y decisiones

- La planificación admite más de siete períodos. La sesión oficial de asistencia admite ordinales del 1 al 7. Los posteriores se muestran para planificación hasta decidir cómo ampliarlos institucionalmente.
- Dos períodos consecutivos se representan con dos ordinales oficiales. Las consolidaciones existentes por día y por sesión se conservan. La decisión ACA-03 sobre la unidad oficial y los estados mixtos conserva su condición pendiente. ACA-01, ACA-02 y ACA-04 continúan pendientes en sus ámbitos.
- La agenda toma la hora local del dispositivo para orientar visualmente al docente. El servidor aplica fechas institucionales, vigencia, identidad, revisión y autorización. Si el calendario académico tiene trimestres superpuestos o una fecha carece de trimestre, se impide un nuevo registro desde el horario.
- La operación de reprogramación preserva historia y comprueba sesiones ya existentes. El registro por la entrada tradicional mantiene su propio alcance académico. No se propaga una excepción de horario como regla nueva para la entrada tradicional.
- La lista de agenda pagina por intervalos de hasta 31 días. Se requiere medir consultas, contención del bloqueo de planificación y el volumen por institución con un catálogo sintético representativo antes de ampliar el piloto.
- La aplicación móvil posterior debe obtener estos datos en línea y reutilizar los contratos de TypeScript. Cualquier almacenamiento académico, sincronización, operación offline o cambio al APK requiere su propia autorización y verificación. La prueba física de M2.3 está pendiente.

## Validación manual sintética

1. Ingresar con un administrador del Supabase desechable. Abrir **Horario de clases → Administrar jornadas y horarios**. Crear una jornada de 07:00, siete períodos y un recreo de 30 min después del cuarto.
2. Comprobar salidas de 12:45, 12:10 y 13:20 para 45, 40 y 50 min. Publicar la primera versión, copiarla y confirmar la vigencia futura. Contrastar el historial de las dos configuraciones.
3. Asignar una materia y dos períodos consecutivos. Intentar un solapamiento incompatible. Registrar una excepción futura y confirmar su efecto en la agenda.
4. Ingresar como docente y abrir su clase para una matrícula cuya vigencia incluye la fecha. Guardar una marca, volver al horario y abrir la misma fecha en Asistencia. Corregirla con los controles establecidos y confirmar que ambas entradas comparten sesión y revisión.
5. Generar un boletín de asistencia y un certificado nuevo del caso sintético. Comparar el dato estructurado con el informe previo según la unidad correspondiente y conservar el histórico ya emitido.
