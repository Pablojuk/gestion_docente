# Modelo de datos: decisiones pendientes y entidades

## Estado actual

El proyecto Supabase está activo y no contiene tablas ni migraciones de aplicación. No se han creado tablas todavía.

## Entidades de negocio identificadas en UEEH

- `institucion`
- `docentes`
- `cursos`
- `paralelos`
- `asignaturas`
- `periodos_lectivos`
- `trimestres`
- `estudiantes`
- `matriculas`
- `asignaciones_docente`
- `grade_records`
- `final_supplementary`
- `grade_activity_config`
- `acompanamiento_evaluaciones`
- `acompanamiento_habilidades_config`
- `animacion_lectura_evaluaciones`
- `orientacion_vocacional_evaluaciones`
- `attendance_records`
- `attendance_justifications`

CERTI_UEEH necesita además registrar cargas/importaciones, lotes de consolidación, plantillas documentales, documentos generados y referencias a archivos privados.

## Decisión que debe confirmarse antes del DDL

¿La plataforma se utilizará para una sola institución educativa o para varias instituciones independientes?

Esta decisión afecta:
- si cada registro debe incluir `institution_id`;
- cómo se define la membresía y los roles;
- las políticas RLS para aislar datos entre instituciones;
- si una persona puede pertenecer a más de una institución;
- los límites de almacenamiento y numeración de documentos.

## Diseño de seguridad previsto

- `profiles`: vínculo entre `auth.users` y datos básicos del usuario.
- `institutions`: institución educativa y sus datos de identificación.
- `institution_memberships`: relación usuario-institución con rol y estado.
- roles previstos: `owner`, `admin`, `teacher`, `staff`, `viewer`.
- las tablas de negocio tendrán pertenencia institucional explícita.
- RLS comprobará membresía activa y permisos para cada operación.

Los nombres y roles son una propuesta de arquitectura, no una equivalencia ya existente en los sistemas originales.

## Próximo paso

Confirmar el alcance de una o varias instituciones y luego preparar una migración PostgreSQL versionada con claves foráneas, restricciones, índices, permisos mínimos y RLS. No se debe exponer ninguna tabla académica antes de tener políticas probadas.
