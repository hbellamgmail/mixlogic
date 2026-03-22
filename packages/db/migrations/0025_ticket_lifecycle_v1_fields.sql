-- Migration 0025: Add additive V1 lifecycle fields for outcome type and responsibility
--
-- This is a compatibility migration. It keeps the legacy `outcome` column in place
-- while introducing the V1 shape:
--   outcome_type   = cancelled | returned | rejected | null
--   responsibility = none | producer | customer | disputed
--
-- Historical rows are backfilled conservatively:
--   cancelled               -> cancelled / none
--   rejected_not_billable   -> rejected / producer
--   rejected_billable       -> rejected / customer
--   rejected_disputed       -> rejected / disputed
--   outcome IS NULL         -> outcome_type NULL / responsibility none
--
-- We intentionally do not infer `returned` from historical rows without a reliable signal.

ALTER TABLE tickets ADD COLUMN IF NOT EXISTS outcome_type TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS responsibility TEXT;

UPDATE tickets
SET
  outcome_type = CASE
    WHEN outcome_type IS NOT NULL THEN outcome_type
    WHEN outcome = 'cancelled' THEN 'cancelled'
    WHEN outcome IN ('rejected_not_billable', 'rejected_billable', 'rejected_disputed') THEN 'rejected'
    ELSE NULL
  END,
  responsibility = CASE
    WHEN responsibility IS NOT NULL THEN responsibility
    WHEN outcome IS NULL THEN 'none'
    WHEN outcome = 'cancelled' THEN 'none'
    WHEN outcome = 'rejected_not_billable' THEN 'producer'
    WHEN outcome = 'rejected_billable' THEN 'customer'
    WHEN outcome = 'rejected_disputed' THEN 'disputed'
    ELSE 'none'
  END
WHERE outcome_type IS NULL OR responsibility IS NULL;

CREATE INDEX IF NOT EXISTS tickets_outcome_type_idx ON tickets (tenant_id, outcome_type);
CREATE INDEX IF NOT EXISTS tickets_responsibility_idx ON tickets (tenant_id, responsibility);
