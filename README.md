# Gestión Académica Docente

Plataforma web unificada para los sistemas **UEEH** y **CERTI_UEEH**.

> Estado: fundación inicial del proyecto. La interfaz base y la documentación de arquitectura se están preparando; los módulos funcionales se habilitarán progresivamente después de validar sus reglas y permisos.

## Objetivo

Centralizar en una sola aplicación los procesos académicos de UEEH y las funciones de CERTI_UEEH, conservando las reglas originales y evitando duplicar estudiantes, docentes, cursos y períodos.

## Sistemas de referencia

- [UEEH](https://github.com/Pablojuk/UEEH): aplicación académica original basada en Python, PySide6 y SQLite.
- [CERTI_UEEH](https://github.com/Pablojuk/CERTI_UEEH): aplicación Electron/JavaScript con procesador Python para importación de Excel, boletines PDF, certificados y asistencia.

Los repositorios originales son fuentes de referencia. Este proyecto no los modifica.

## Arquitectura objetivo

- Frontend: React + TypeScript + Vite.
- UI: CSS modular, componentes reutilizables y Lucide icons.
- Backend y datos: Supabase Auth, PostgreSQL y Storage.
- Acceso: Supabase Data API con Row Level Security (RLS).
- Documentos: almacenamiento privado y generación controlada de PDF.
- Repositorio: GitHub.

## Módulos previstos

### UEEH
- Configuración institucional.
- Docentes y usuarios.
- Cursos, paralelos y asignaturas.
- Estudiantes e importación.
- Matrículas y asignaciones docentes.
- Calificaciones trimestrales y anuales.
- Asistencia.
- Acompañamiento integral.
- Reportes y respaldos.

### CERTI_UEEH
- Importación y validación de Excel por nivel y período.
- Consolidación de T1, T2, T3 y supletorios.
- Boletines PDF.
- Certificados por nivel educativo.
- Catálogo y reconocimiento de asignaturas.
- Escalas cualitativas.
- Asistencia por trimestre y anual.
- Registro de documentos generados.

## Desarrollo local

Requisitos: Node.js LTS y npm.

```bash
npm install
cp .env.example .env.local
npm run dev
```

En Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

Configura las variables de entorno en `.env.local`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
```

Usa exclusivamente una clave publicable en el navegador. **Nunca** coloques una clave `service_role`, una clave secreta ni credenciales de base de datos en variables `VITE_*`, en el frontend o en GitHub.

## Scripts

- `npm run dev`: servidor local.
- `npm run build`: compilación de producción.
- `npm run preview`: vista previa de la compilación.
- `npm run typecheck`: verificación TypeScript.

## Seguridad y datos

- Los datos académicos son confidenciales.
- No subir bases SQLite, hojas Excel reales, PDFs de estudiantes, certificados reales, credenciales ni archivos de configuración local.
- Todas las tablas expuestas mediante la Data API deben tener RLS y permisos mínimos explícitos.
- Los documentos generados se almacenarán en buckets privados, con acceso controlado por políticas.
- Los roles y permisos se administrarán en tablas protegidas; no se confiará en `user_metadata` para autorización.
- No se migrarán datos reales hasta validar el modelo, las políticas y el procedimiento de importación.

## Reglas de dominio

Consulta [docs/domain-rules.md](docs/domain-rules.md) para las reglas verificadas en los repositorios originales. Las fórmulas de UEEH y CERTI_UEEH se mantienen separadas.

## Documentación

- [Arquitectura](docs/architecture.md)
- [Modelo de datos inicial](docs/data-model.md)
- [Reglas de dominio](docs/domain-rules.md)

## Identidad visual institucional

- Escudo oficial de la Unidad Educativa Emiliano Hinostroza: `public/assets/ueeh-logo.webp`.
- Logotipo del Ministerio de Educación, Deporte y Cultura del Ecuador: `public/assets/ministerio-logo.webp`.
- El escudo UEEH identifica la plataforma; el logotipo ministerial se utiliza como identidad complementaria en pantallas institucionales y documentos.
- Los archivos se conservan como recursos estáticos del frontend y no se guardan en Storage ni en tablas de PostgreSQL.

## Estado de integración

1. Repositorios fuente localizados y revisados.
2. Proyecto Supabase verificado; actualmente sin tablas ni migraciones.
3. Interfaz web base en preparación.
4. Modelo PostgreSQL y políticas RLS pendientes de validación.
5. Importación de datos, documentos y módulos operativos pendientes.
