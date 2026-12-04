# Arquitectura de Gestión Docente

## Objetivo

Unificar las capacidades de UEEH y CERTI_UEEH en una aplicación web, conservando las reglas de negocio de cada sistema de origen y evitando duplicidad de catálogos y registros.

## Arquitectura propuesta

- **Frontend:** React + TypeScript + Vite.
- **Interfaz:** componentes React reutilizables, CSS modular por sistema visual y Lucide.
- **Identidad:** Supabase Auth con correo y contraseña.
- **Datos:** PostgreSQL 17 en Supabase.
- **API:** Supabase Data API mediante `@supabase/supabase-js`.
- **Archivos:** Supabase Storage con buckets privados y políticas por institución/rol.
- **Código fuente:** GitHub.

## Límites de dominio

### UEEH
Gestión institucional y pedagógica: configuración, docentes, catálogos, estudiantes, importación, matrículas, asignaciones docentes, calificaciones, asistencia, acompañamiento integral, reportes y respaldos.

### CERTI_UEEH
Procesamiento de archivos Excel, consolidación de períodos, generación de boletines PDF, certificados, escalas cualitativas, asistencia reflejada en documentos e historial de archivos generados.

Las reglas de cálculo y validación de cada dominio deben permanecer separadas. Compartirán entidades maestras como institución, estudiantes, cursos, paralelos, asignaturas y períodos, una vez definido el modelo de pertenencia institucional.

## Seguridad

1. La clave publicable de Supabase puede utilizarse en el navegador; las políticas RLS y los permisos mínimos son obligatorios para proteger datos.
2. Las claves secretas y credenciales privilegiadas nunca se almacenan en el frontend, GitHub o variables `VITE_*`.
3. La autorización se basa en membresías y roles almacenados en tablas protegidas, no en `user_metadata`.
4. Toda tabla expuesta por Data API debe tener RLS habilitado.
5. Los documentos académicos se almacenan en buckets privados; no se publican enlaces permanentes.
6. Las operaciones sensibles y la generación masiva de documentos se ejecutarán en un entorno confiable cuando sea necesario.

## Convenciones de desarrollo

- TypeScript estricto.
- Reglas académicas puras fuera de los componentes de interfaz.
- Validación del lado cliente y del lado servidor/base de datos.
- Migraciones versionadas y revisadas antes de aplicarse.
- Pruebas para cálculos, importaciones y políticas RLS.
- No usar registros de ejemplo como si fueran datos institucionales reales.

## Estado

La base React/Vite, el diseño inicial y el flujo de autenticación están preparados en el repositorio. La conexión de autenticación requiere configurar la clave publicable en un archivo local `.env.local`. El esquema PostgreSQL se definirá después de confirmar si la plataforma atenderá una institución o varias.
