-- Migration 0020: Ticket status refactor
-- Remove on_hold, rejected, void from operational status.
-- Replace with timestamp flags (heldAt already has rejectedAt/voidedAt).

-- 1. Add held_at column
ALTER TABLE tickets ADD COLUMN held_at TIMESTAMPTZ;

-- 2. Backfill on_hold → heldAt flag + revert to scheduled
UPDATE tickets SET held_at = updated_at WHERE status = 'on_hold';
UPDATE tickets SET status = 'scheduled' WHERE status = 'on_hold';

-- 3. Backfill void → restore operational status + ensure voidedAt set
UPDATE tickets SET voided_at = COALESCE(voided_at, updated_at) WHERE status = 'void';
UPDATE tickets SET billing_status = 'not_billable'
  WHERE status = 'void' AND billing_status NOT IN ('not_billable', 'write_off');
-- If it was cancelled before being voided, restore to cancelled
UPDATE tickets SET status = 'cancelled'
  WHERE status = 'void' AND cancelled_at IS NOT NULL;
-- Otherwise restore to completed
UPDATE tickets SET status = 'completed'
  WHERE status = 'void';

-- 4. Backfill rejected → completed + ensure rejectedAt set
UPDATE tickets SET rejected_at = COALESCE(rejected_at, updated_at) WHERE status = 'rejected';
UPDATE tickets SET status = 'completed' WHERE status = 'rejected';
