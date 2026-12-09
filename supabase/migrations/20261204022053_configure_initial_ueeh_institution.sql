-- Reconstrucción de la parte estructural del historial.
-- Los valores institucionales históricos se configuran fuera de la migración.
alter table public.institucion
  add column if not exists pais text,
  add column if not exists canton text,
  add column if not exists distrito text,
  add column if not exists sostenimiento text,
  add column if not exists modalidad text,
  add column if not exists horario_docente text,
  add column if not exists horario_estudiantes text;
