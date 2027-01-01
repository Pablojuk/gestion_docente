# Auditoría de integración Android

## Referencias verificadas

- `main` en `18718492740529425a7423789b297f0a5f399539` y Android en `54433a6743d75fc90f65d4ca08fa527b0d0b2b9a` antes de este trabajo. La base común es `455d0f3c`. Los tres commits de `main` modifican nueve hojas CSS con la paleta institucional azul y mejoras de contraste. Android contiene un commit adicional que retiró el piloto anterior. El proyecto Compose está en `android-native/`.
- Supabase `pvfmyvymhwrwaqtzmmho` tiene 38 tablas públicas con RLS. Se consultaron catálogos de tablas, relaciones, políticas y firmas RPC con acceso de lectura. La verificación no necesitó datos académicos individuales.
- El ZIP contiene una app Compose con 34 archivos Kotlin, recursos gráficos y de tipografía, pantallas completas y una capa de simulación. Las cifras, vigencias, fechas, notas, enlaces y persistencia de muestra se contrastaron con la web. Se retiraron Firebase, Gemini, el SDK de secretos de AI Studio y sus ajustes de firma. El SDK 37.0 es el requerido por el prototipo. El primer intento de compilar el ZIP se detuvo al resolver el plugin de aprovisionamiento de Java. El proyecto aislado usa JDK 21, el wrapper de Gradle y el SDK 36 compatible con sus dependencias.

## Correspondencia

| Pantalla | Fuente de la web y contrato real | Integración |
| --- | --- | --- |
| Acceso y perfil | `src/auth/AuthProvider.tsx`, Auth, `roles_de_sesion`, `docentes.user_id`, `institucion` | Sesión docente verificada y persistencia del token de renovación cifrado. La recuperación abre la web. |
| Panel, asignaturas y cursos | `asignaciones_docente`, `cursos`, `paralelos`, `asignaturas`, `periodos_lectivos` | Vistas de las asignaciones activas del docente. |
| Horario | `src/features/horario/repository.ts`, `consultar_horario`, jornadas y excepciones | Clases del rango descargado. Minutos, fechas de Ecuador, estado y trimestre según Supabase. |
| Asistencia | `src/features/asistencia/repository.ts`, `listar_nomina_asistencia`, `sesiones_asistencia`, `marcas_asistencia`, `guardar_asistencia_horario` | Estados P, AT, FI y FJ, vigencia por matrícula, borrador con guardado explícito, cola con revisión y matrices de sesiones reales. |
| Calificaciones | `src/components/CalificacionesPage.tsx` y `CuadernoPorInsumos.tsx`, `cuadernos_por_insumos`, `guardar_cuaderno_con_mejoras` y `guardar_cuaderno_con_proyecto` | Plantilla numérica de la web, insumos persistidos, notas, proyecto individual y selección de valoraciones para Elemental, Cívica y OVP. Otros datos especializados descargados están en consulta. La edición de rúbricas y refuerzos y la paridad completa requieren validación. |
| Estudiantes | `listar_nomina_asistencia` y vigencias de `matriculas` | Nómina por grupo y detalle docente vinculado a asistencia y notas. |
| Detalle de notas | `src/features/detalle-notas/datos.ts`, `gestionar_detalle_notas` | Usa la vista autorizada, versión, enlace temporal del sistema y revocación. |
| Boletines y documentos | `src/features/boletines/`, plantillas HTML y reglas de emisión | Resumen nativo de asistencia para consulta docente. Boletines oficiales y plantillas institucionales restantes requieren integración y paridad. |
| Historial | `historial_documental`, `src/features/documentos/historial.ts` | Consulta del registro del usuario. El historial remoto guarda el evento y el nombre del documento, sin una referencia al archivo original. |
| Perfil, sincronización y preferencias | Perfil docente, Room, WorkManager, Preferences DataStore | Caché por cuenta cifrada, cola persistente, estados reales de la cola, resolución explícita de conflictos y preferencias por cuenta. |

## Permisos y paridad

Las políticas del proyecto conceden acceso amplio a `admin_general` y `admin_institucional`. El horario y otros RPC aplican ese permiso en el servidor. Las cuentas de Android se limitan provisionalmente al rol `docente` y al perfil activo asociado. El experimento de alcance de servidor en `security-lab/oauth_scope.sql` comprueba la separación de roles con claims simulados después de la frontera de verificación. El experimento aún requiere una prueba integral con OAuth y los RPC reales en una instancia Supabase desechable antes de desplegarlo.

La web usa centavos enteros, notas de 1,00 a 10,00 en el cuaderno numérico, pesos del período para sumativas, mejoras aplicadas por insumo, proyecto interdisciplinar consolidado y escalas especiales. El formato de las escrituras Android preserva los insumos, la revisión y los campos que el formulario no edita. Se retiró el cálculo de muestra. El resumen anual consulta el cálculo de Supabase. Faltan la homologación de los resúmenes trimestrales, la edición de los demás cuadernos cualitativos especializados y los boletines oficiales.

La cola conserva operaciones rechazadas o en conflicto y compara la revisión del borrador mediante los RPC. Si se pierde la respuesta después de guardar, comprueba en el servidor autor, revisión y contenido antes de confirmar la operación. No se hicieron escrituras de prueba sobre producción. Para demostrar paridad y sincronización bidireccional se requiere un stack Supabase desechable con datos ficticios, dos docentes, una cuenta de doble rol, un período, un horario y escenarios de trabajo offline y recuperación.

La validación de CI ejecuta la regresión en una copia temporal del repositorio. Para el caso de asistencia usa el lunes ya iniciado en Ecuador y ajusta el reloj de planificación únicamente al preparar el horario del entorno desechable. Restaura el reloj antes de la prueba de navegador.
