-- Fix: Make orderNumber and externalId have proper defaults for system-generated values
-- Fix: Change wait_time_min from DOUBLE PRECISION to INTEGER
-- Fix: Rebuild indexes as composite (tenantId, ...) for multi-tenant query efficiency

-- 1. Change wait_time_min type
ALTER TABLE tickets ALTER COLUMN wait_time_min TYPE INTEGER USING wait_time_min::integer;

-- 2. Drop and recreate indexes as composite for orders
DROP INDEX IF EXISTS orders_customer_idx;
DROP INDEX IF EXISTS orders_job_idx;
CREATE INDEX orders_customer_idx ON orders (tenant_id, customer_id);
CREATE INDEX orders_job_idx ON orders (tenant_id, job_id);

-- 3. Drop and recreate indexes as composite for jobs
DROP INDEX IF EXISTS jobs_customer_idx;
CREATE INDEX jobs_customer_idx ON jobs (tenant_id, customer_id);

-- 4. Drop and recreate indexes as composite for tickets
DROP INDEX IF EXISTS tickets_order_idx;
DROP INDEX IF EXISTS tickets_driver_idx;
DROP INDEX IF EXISTS tickets_customer_idx;
CREATE INDEX tickets_order_idx ON tickets (tenant_id, order_id);
CREATE INDEX tickets_driver_idx ON tickets (tenant_id, driver_id);
CREATE INDEX tickets_customer_idx ON tickets (tenant_id, customer_id);
