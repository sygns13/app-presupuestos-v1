-- Crea el esquema "finanzas" y sus dos roles. Idempotente. No toca nada más.
-- Las claves llegan por variables de entorno, no por argumentos.
\set ON_ERROR_STOP on
\getenv owner_clave FINANZAS_OWNER_CLAVE
\getenv app_clave FINANZAS_APP_CLAVE

BEGIN;

-- Aborta si ya existe un esquema "finanzas" ajeno a esta app.
DO $$
DECLARE dueno text;
BEGIN
  SELECT pg_get_userbyid(nspowner) INTO dueno FROM pg_namespace WHERE nspname = 'finanzas';
  IF dueno IS NOT NULL AND dueno <> 'finanzas_owner' THEN
    RAISE EXCEPTION 'El esquema finanzas ya existe y pertenece a "%". No se cambia nada.', dueno;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'finanzas_owner') THEN
    CREATE ROLE finanzas_owner;
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'finanzas_app') THEN
    CREATE ROLE finanzas_app;
  END IF;
END $$;

-- Evita que las claves queden en el log del servidor.
SET LOCAL log_statement = 'none';
SET LOCAL log_min_error_statement = 'panic';

ALTER ROLE finanzas_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 5 PASSWORD :'owner_clave';
ALTER ROLE finanzas_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE CONNECTION LIMIT 15 PASSWORD :'app_clave';

CREATE SCHEMA IF NOT EXISTS finanzas AUTHORIZATION finanzas_owner;
GRANT USAGE ON SCHEMA finanzas TO finanzas_app;
ALTER DEFAULT PRIVILEGES FOR ROLE finanzas_owner IN SCHEMA finanzas
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO finanzas_app;
ALTER DEFAULT PRIVILEGES FOR ROLE finanzas_owner IN SCHEMA finanzas
  GRANT USAGE ON SEQUENCES TO finanzas_app;

COMMIT;
