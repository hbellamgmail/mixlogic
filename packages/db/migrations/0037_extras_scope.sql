-- Phase 3b: extras gain a 'scope' classification.
--   'order' — fee-style extras (Sunday charge, fuel surcharge). Live as
--             order_lines; never slice into tickets.
--   'load'  — physical-product extras (fiber, ice, color, calcium). Live
--             as order_lines AND will eventually slice into ticket_lines
--             (auto-slicer is a future PR).
--
-- Backfill: column-default-only — all existing extras default to 'order',
-- which matches how every extra has historically billed (at the order /
-- ticket header). Operators reclassify physical-product extras (fiber,
-- ice) post-migration via the catalog UI.

BEGIN;

ALTER TABLE extras
  ADD COLUMN scope text NOT NULL DEFAULT 'order';

CREATE INDEX extras_tenant_scope_idx ON extras (tenant_id, scope);

COMMIT;
