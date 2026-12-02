-- The read-only role Alloy's PostgreSQL exporter signs in as (COMPASS CMP,
-- 2026-12-02). pg_monitor reads statistics and settings - never a table's
-- rows. Run once as a superuser; put the password in /etc/alloy/postgres.dsn:
--   postgresql://cmp_monitoring:<password>@127.0.0.1:5432/cmp?sslmode=disable
CREATE ROLE cmp_monitoring WITH LOGIN PASSWORD 'CHANGE-ME' CONNECTION LIMIT 3;
GRANT pg_monitor TO cmp_monitoring;
GRANT CONNECT ON DATABASE cmp TO cmp_monitoring;
-- Nothing else: no USAGE on the platform's schema, no SELECT on any table.
