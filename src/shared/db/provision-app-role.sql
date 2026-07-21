-- Provisions the least-privilege role the *running application* connects
-- as. Migrations run as a separate, more-privileged role (DATABASE_ADMIN_URL)
-- so table ownership stays with that role — which is required for RLS's
-- FORCE to mean anything: PostgreSQL never applies row security to a
-- superuser, full stop, no matter what FORCE ROW LEVEL SECURITY says. If the
-- app connected as the same (superuser) role that ran migrations, every RLS
-- policy in 0002_enable_row_level_security.sql would be silently inert.
--
-- Idempotent — safe to run every deploy. The password below is a fixed
-- local/CI development default (matches docker-compose.yml's throwaway
-- Postgres credentials); production sets a real one via the platform secret
-- store, never here (golden rule §2.10).
DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'erp_app') THEN
    CREATE ROLE erp_app LOGIN PASSWORD 'erp_app_dev_password';
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO erp_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO erp_app;

-- So every table created by *future* migrations (still run as the admin
-- role) is automatically granted to erp_app without re-running this script.
ALTER DEFAULT PRIVILEGES FOR ROLE CURRENT_USER IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO erp_app;
