-- Add releasedAt and heldAt columns to orders
ALTER TABLE orders ADD COLUMN released_at TIMESTAMPTZ;
ALTER TABLE orders ADD COLUMN held_at TIMESTAMPTZ;

-- Backfill: will-call orders already in scheduled/in_progress were released
UPDATE orders SET released_at = updated_at
  WHERE order_type = 'will_call' AND status IN ('scheduled', 'in_progress', 'completed', 'invoiced');

-- Backfill: on_hold orders → set heldAt flag, revert status to scheduled
UPDATE orders SET held_at = updated_at
  WHERE status = 'on_hold';
UPDATE orders SET status = 'scheduled'
  WHERE status = 'on_hold';

-- Backfill: confirmed orders → advance to scheduled
UPDATE orders SET status = 'scheduled'
  WHERE status = 'confirmed';

-- Backfill: will_call tickets → scheduled
UPDATE tickets SET status = 'scheduled'
  WHERE status = 'will_call';
