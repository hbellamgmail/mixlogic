-- Add plantId to orders table
-- Orders must have an associated plant for dispatching
ALTER TABLE orders ADD COLUMN plant_id TEXT;

-- Index for plant-based queries
CREATE INDEX IF NOT EXISTS orders_plant_idx ON orders (tenant_id, plant_id);
