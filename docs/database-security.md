# PostgreSQL y seguridad RLS — Gestión Docente

Proyecto Supabase: `Gestion Academica Docente` (`pvfmyvymhwrwaqtzmmho`).

## Decisión de arquitectura

La plataforma atenderá una sola institución educativa. No se implementa `institution_id` en todas las tablas ni un modelo multi-tenant. La tabla `public.institucion` es singleton: su restricción `singleton = true` y su índice UNIQUE impiden más de una fila institucional.

## Esquema aplicado

### Identidad y autorización
- `auth.users`: identidad administrada por Supabase Auth.
- `public.profiles`: datos de perfil mínimos vinculados a Auth.
- `private.user_roles`: asignaciones de roles, fuera del esquema público.
- `public.my_roles`: vista con `security_invoker = true` para consultar roles del usuario según RLS.
- `public.app_role`: `admin_general`, `admin_institucional`, `docente`, `personal`, `consulta`.

### UEEH
- Institución y configuración: `institucion`, `configuracion_sistema`.
- Catálogos: `cursos`, `paralelos`, `asignaturas`, `periodos_lectivos`, `trimestres`.
- Personas y estructura: `docentes`, `estudiantes`, `matriculas`, `asignaciones_docente`.
- Evaluación: `grade_activity_config`, `grade_records`, `final_supplementary`.
- Acompañamiento y áreas especiales: `acompanamiento_evaluaciones`, `acompanamiento_habilidades_config`, `animacion_lectura_evaluaciones`, `orientacion_vocacional_evaluaciones`.
- Asistencia: `attendance_records`, `attendance_justifications`.

### CERTI_UEEH
- `document_import_batches`: historial y resultado de importaciones.
- `document_templates`: plantillas y versiones.
- `generated_documents`: metadatos y ubicación de documentos PDF generados.

Los binarios no se guardan en PostgreSQL. Se almacenarán en buckets privados de Supabase Storage, que aún deben configurarse.

## Reglas de autorización

- **Administrador general:** gestión académica completa y administración de roles, incluida la asignación de administradores institucionales.
- **Administrador institucional:** gestión académica completa; puede asignar roles operativos (`docente`, `personal`, `consulta`), pero no asignar ni revocar roles administrativos.
- **Docente:** consulta sus asignaciones y solo puede leer o registrar calificaciones, acompañamiento y asistencia para estudiantes matriculados en sus grupos asignados.
- **Personal:** acceso operativo definido para asistencia y documentos, sin permisos para administrar calificaciones.
- **Consulta:** lectura de catálogos y registros institucionales permitidos, sin escritura.

Las funciones de autorización se ubican en el esquema `private`, usan `SECURITY DEFINER` únicamente donde es necesario para evitar recursión de RLS, fijan `search_path` vacío y obtienen la identidad mediante `auth.uid()`. No se utilizan claims editables de `user_metadata` para autorización.

## Seguridad aplicada y verificada

- RLS habilitado en las 24 tablas públicas y la tabla privada de roles.
- Políticas RLS creadas para lectura, inserción, actualización y eliminación según rol y relación docente-estudiante.
- Acceso anónimo revocado; acceso de aplicación solo para `authenticated` y condicionado por RLS.
- Funciones privadas con ejecución restringida a usuarios autenticados según necesidad.
- Revisiones de Supabase Security, Performance y Health: sin incidencias reportadas en la última consulta.

## Migraciones registradas en Supabase

1. `20261204021051_initial_single_institution_academic_schema`
2. `20261204021126_tighten_teacher_student_row_access`
3. `20261204021236_tighten_rls_and_remove_permissive_duplicates`
4. `20261204021317_least_privilege_api_grants`

## Primer administrador: bootstrap manual y controlado

La base no tiene usuarios Auth al momento de aplicar el esquema. No se creó una cuenta ni una contraseña por defecto.

1. Crear el usuario inicial desde Supabase Dashboard → Authentication → Users → Add user.
2. Confirmar el usuario y copiar su UUID.
3. Ejecutar una sola vez desde SQL Editor, sustituyendo el UUID:

```sql
insert into private.user_roles (user_id, role, is_active)
values ('UUID_DEL_USUARIO_INICIAL', 'admin_general', true);
```

El trigger crea automáticamente el perfil al crear la cuenta Auth. El primer administrador general se provisiona desde el panel SQL de confianza; después puede asignar roles desde la función `public.assign_user_role`.

No exponer `service_role` ni claves secretas en el frontend.

## Pendientes antes de producción

- Crear el usuario inicial y asignarle `admin_general`.
- Completar los datos reales de la institución.
- Crear y asegurar buckets privados de Storage con políticas propias.
- Probar RLS con cuentas de cada rol (incluyendo intentos de acceso cruzado a asignaciones).
- Completar pruebas de importación Excel, cálculos, asistencia y generación PDF.
- Mantener las migraciones SQL sincronizadas con el repositorio Git y validar despliegues.
