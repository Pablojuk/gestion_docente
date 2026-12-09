alter table public.docentes
  add column correo_contacto text,
  add constraint docentes_correo_contacto_valido check (
    correo_contacto is null
    or (
      char_length(correo_contacto) <= 254
      and correo_contacto ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'
    )
  );

comment on column public.docentes.correo_contacto
  is 'Correo opcional del directorio docente. El correo de acceso se gestiona en Supabase Auth.';
