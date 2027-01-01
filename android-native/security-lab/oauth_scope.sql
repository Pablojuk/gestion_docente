-- Ejercicio autocontenido para una base PostgreSQL desechable. Todos los datos son ficticios.
-- El adaptador de autenticación debe validar firma, emisor, audiencia y expiración antes del SQL.
BEGIN;
CREATE ROLE gd_web_session NOLOGIN;
CREATE ROLE gd_android_teacher NOLOGIN;
CREATE SCHEMA gd_scope_lab;
CREATE TABLE gd_scope_lab.roles (account text, role text, PRIMARY KEY (account, role));
CREATE TABLE gd_scope_lab.assignments (id int PRIMARY KEY, teacher text NOT NULL);
CREATE TABLE gd_scope_lab.attendance (assignment int PRIMARY KEY REFERENCES gd_scope_lab.assignments, marks integer NOT NULL);
INSERT INTO gd_scope_lab.roles VALUES ('dual', 'docente'), ('dual', 'admin_institucional'),
  ('other', 'docente'), ('admin-only', 'admin_institucional');
INSERT INTO gd_scope_lab.assignments VALUES (1, 'dual'), (2, 'other');
INSERT INTO gd_scope_lab.attendance VALUES (1, 0), (2, 0);

-- Los permisos móviles se determinan en servidor a partir de un cliente OAuth verificado.
-- Las sesiones web conservan sus reglas. El rol nativo carece de herencia del rol web.
CREATE FUNCTION gd_scope_lab.can_teach(teacher text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (current_setting('request.jwt.claims', true)::jsonb ->> 'sub') = teacher
    AND (current_setting('request.jwt.claims', true)::jsonb ->> 'client_id') = 'test-native-oauth'
    AND EXISTS (SELECT 1 FROM gd_scope_lab.roles r WHERE r.account = teacher AND r.role = 'docente');
$$;
CREATE FUNCTION gd_scope_lab.web_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT (current_setting('request.jwt.claims', true)::jsonb ->> 'client_id') IS NULL
    AND EXISTS (SELECT 1 FROM gd_scope_lab.roles r
      WHERE r.account = (current_setting('request.jwt.claims', true)::jsonb ->> 'sub') AND r.role = 'admin_institucional');
$$;
ALTER TABLE gd_scope_lab.assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE gd_scope_lab.attendance ENABLE ROW LEVEL SECURITY;
CREATE POLICY assignments_teacher ON gd_scope_lab.assignments FOR SELECT TO gd_android_teacher USING (gd_scope_lab.can_teach(teacher));
CREATE POLICY assignments_web ON gd_scope_lab.assignments TO gd_web_session USING (gd_scope_lab.web_admin()) WITH CHECK (gd_scope_lab.web_admin());
CREATE POLICY attendance_teacher_select ON gd_scope_lab.attendance FOR SELECT TO gd_android_teacher
  USING (EXISTS (SELECT FROM gd_scope_lab.assignments a WHERE a.id = assignment));
CREATE POLICY attendance_teacher_write ON gd_scope_lab.attendance FOR UPDATE TO gd_android_teacher
  USING (EXISTS (SELECT FROM gd_scope_lab.assignments a WHERE a.id = assignment))
  WITH CHECK (EXISTS (SELECT FROM gd_scope_lab.assignments a WHERE a.id = assignment));
CREATE POLICY attendance_web ON gd_scope_lab.attendance TO gd_web_session USING (gd_scope_lab.web_admin()) WITH CHECK (gd_scope_lab.web_admin());
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA gd_scope_lab FROM PUBLIC;
GRANT USAGE ON SCHEMA gd_scope_lab TO gd_web_session, gd_android_teacher;
GRANT EXECUTE ON FUNCTION gd_scope_lab.can_teach(text) TO gd_android_teacher;
GRANT EXECUTE ON FUNCTION gd_scope_lab.web_admin() TO gd_web_session;
GRANT SELECT ON gd_scope_lab.assignments, gd_scope_lab.attendance TO gd_android_teacher;
GRANT UPDATE (marks) ON gd_scope_lab.attendance TO gd_android_teacher;
GRANT SELECT, INSERT, UPDATE, DELETE ON gd_scope_lab.assignments, gd_scope_lab.attendance TO gd_web_session;

SET LOCAL ROLE gd_android_teacher;
SET LOCAL request.jwt.claims = '{"sub":"dual","client_id":"test-native-oauth"}';
DO $$ BEGIN
  IF (SELECT array_agg(id) FROM gd_scope_lab.assignments) IS DISTINCT FROM ARRAY[1] THEN
    RAISE EXCEPTION 'La cuenta dual nativa debe ver solo su asignación.';
  END IF;
  UPDATE gd_scope_lab.attendance SET marks = 1 WHERE assignment = 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Falta permiso para la asistencia propia.'; END IF;
  UPDATE gd_scope_lab.attendance SET marks = 1 WHERE assignment = 2;
  IF FOUND THEN RAISE EXCEPTION 'El cliente nativo puede escribir otra asignación.'; END IF;
  BEGIN
    INSERT INTO gd_scope_lab.assignments VALUES (3, 'dual');
    RAISE EXCEPTION 'El cliente nativo obtuvo permiso administrativo.';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
SET LOCAL request.jwt.claims = '{"sub":"admin-only","client_id":"test-native-oauth"}';
DO $$ BEGIN
  IF EXISTS (SELECT FROM gd_scope_lab.assignments) THEN RAISE EXCEPTION 'Administrador sin rol docente aceptado.'; END IF;
END $$;
SET LOCAL request.jwt.claims = '{"sub":"dual","client_id":"client-unknown"}';
DO $$ BEGIN
  IF EXISTS (SELECT FROM gd_scope_lab.assignments) THEN RAISE EXCEPTION 'Cliente OAuth incorrecto aceptado.'; END IF;
END $$;
SET LOCAL ROLE gd_web_session;
SET LOCAL request.jwt.claims = '{"sub":"dual"}';
DO $$ BEGIN
  IF (SELECT count(*) FROM gd_scope_lab.assignments) <> 2 THEN RAISE EXCEPTION 'Cambio de acceso web.'; END IF;
END $$;
ROLLBACK;
