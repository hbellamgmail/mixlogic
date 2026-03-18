-- Tenant-scoped sequences for human-readable order/ticket numbers
CREATE TABLE IF NOT EXISTS sequences (
  tenant_id TEXT NOT NULL,
  sequence_name TEXT NOT NULL,
  current_value INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (tenant_id, sequence_name)
);

-- Initialize sequences for existing tenants based on current data
-- Start at 1000 + existing count so new numbers begin above existing data
INSERT INTO sequences (tenant_id, sequence_name, current_value)
SELECT DISTINCT tenant_id, 'order', 1000 + COALESCE(
  (SELECT COUNT(*) FROM orders o2 WHERE o2.tenant_id = o.tenant_id), 0
)
FROM orders o
ON CONFLICT DO NOTHING;

INSERT INTO sequences (tenant_id, sequence_name, current_value)
SELECT DISTINCT tenant_id, 'ticket', 1000 + COALESCE(
  (SELECT COUNT(*) FROM tickets t2 WHERE t2.tenant_id = t.tenant_id), 0
)
FROM tickets t
ON CONFLICT DO NOTHING;

-- Make job_id and plant_id NOT NULL on orders
-- First, backfill any NULL values with a fallback
UPDATE orders SET job_id = (
  SELECT id FROM jobs WHERE tenant_id = orders.tenant_id LIMIT 1
) WHERE job_id IS NULL;

UPDATE orders SET plant_id = (
  SELECT id FROM plants WHERE tenant_id = orders.tenant_id LIMIT 1
) WHERE plant_id IS NULL;

ALTER TABLE orders ALTER COLUMN job_id SET NOT NULL;
ALTER TABLE orders ALTER COLUMN plant_id SET NOT NULL;
