-- Migration 0021: Ticket outcome model
-- Adds unified outcome column replacing separate cancel/reject status handling.
-- Removes "cancelled" as an operational status; cancellation becomes an outcome.

-- 1. Add outcome columns
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS outcome TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS outcome_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS outcome_reason TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS outcome_notes TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS outcome_by TEXT;

-- 2. Backfill cancelled tickets → outcome = 'cancelled'
UPDATE tickets
SET
  outcome = 'cancelled',
  outcome_at = cancelled_at,
  outcome_reason = cancel_reason,
  outcome_by = cancelled_by
WHERE status = 'cancelled';

-- 3. Restore operational status for cancelled tickets (most specific timestamp first)
-- Each UPDATE only touches rows still at 'cancelled' so the cascade works correctly.
UPDATE tickets SET status = 'completed'  WHERE status = 'cancelled' AND return_plant_time IS NOT NULL;
UPDATE tickets SET status = 'returning'  WHERE status = 'cancelled' AND depart_site_time IS NOT NULL;
UPDATE tickets SET status = 'pouring'    WHERE status = 'cancelled' AND start_pour_time IS NOT NULL;
UPDATE tickets SET status = 'at_site'    WHERE status = 'cancelled' AND arrive_at_site_time IS NOT NULL;
UPDATE tickets SET status = 'in_transit' WHERE status = 'cancelled' AND depart_plant_time IS NOT NULL;
UPDATE tickets SET status = 'loaded'     WHERE status = 'cancelled' AND batch_end_time IS NOT NULL;
UPDATE tickets SET status = 'batching'   WHERE status = 'cancelled' AND batch_start_time IS NOT NULL;
UPDATE tickets SET status = 'assigned'   WHERE status = 'cancelled' AND assigned_time IS NOT NULL;
UPDATE tickets SET status = 'scheduled'  WHERE status = 'cancelled';

-- 4. Backfill rejected tickets → outcome
UPDATE tickets
SET
  outcome = CASE
    WHEN reject_fault = 'customer' THEN 'rejected_billable'
    ELSE 'rejected_not_billable'
  END,
  outcome_at = rejected_at,
  outcome_reason = reject_reason,
  outcome_notes = reject_notes
WHERE rejected_at IS NOT NULL AND outcome IS NULL;

-- 5. Auto-derive billing_status based on new model
-- Cancelled or rejected-not-billable → not_billable
UPDATE tickets SET billing_status = 'not_billable'
WHERE outcome IN ('cancelled', 'rejected_not_billable')
  AND billing_status NOT IN ('not_billable', 'write_off');

-- Rejected-billable → ready_to_bill
UPDATE tickets SET billing_status = 'ready_to_bill'
WHERE outcome = 'rejected_billable'
  AND billing_status = 'unbilled';

-- Completed, no outcome, not voided → ready_to_bill
UPDATE tickets SET billing_status = 'ready_to_bill'
WHERE status = 'completed' AND outcome IS NULL AND voided_at IS NULL
  AND billing_status = 'unbilled';

-- Voided → not_billable
UPDATE tickets SET billing_status = 'not_billable'
WHERE voided_at IS NOT NULL
  AND billing_status NOT IN ('not_billable', 'write_off');

-- 6. Add index for outcome queries
CREATE INDEX IF NOT EXISTS tickets_outcome_idx ON tickets (tenant_id, outcome) WHERE outcome IS NOT NULL;
