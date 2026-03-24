-- Migration 0026: Drop legacy ticket exception compatibility columns
--
-- Pre-launch cleanup after the V1 ticket lifecycle rollout.
-- Historical compatibility is no longer needed because ticket data will be reset.
-- Keep order-level hold/cancel columns; only remove ticket-level legacy fields.

DROP INDEX IF EXISTS tickets_outcome_idx;

ALTER TABLE tickets
  DROP COLUMN IF EXISTS held_at,
  DROP COLUMN IF EXISTS outcome,
  DROP COLUMN IF EXISTS rejected_at,
  DROP COLUMN IF EXISTS reject_reason,
  DROP COLUMN IF EXISTS reject_notes,
  DROP COLUMN IF EXISTS reject_fault,
  DROP COLUMN IF EXISTS cancelled_at,
  DROP COLUMN IF EXISTS cancelled_by,
  DROP COLUMN IF EXISTS cancel_reason,
  DROP COLUMN IF EXISTS cancel_charge_type;
