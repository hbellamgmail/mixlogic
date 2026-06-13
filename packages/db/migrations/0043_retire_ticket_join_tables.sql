-- Retire the manual-only ticket_extras and ticket_additives join tables.
--
-- ticket_lines (line_type = 'extra' | 'additive') is the single canonical
-- representation for fees and additives on a ticket: the order->ticket flow,
-- auto-applied extras, and all billing math already read from it. The join
-- tables were only ever written by the manual dispatcher add-extra/add-additive
-- actions (never by the order flow or seed) and were verified empty, so no
-- backfill is required.
--
-- Additive batching dosage moves onto ticket_lines so the dosage/dosage_uom
-- concept is preserved on the canonical table.

alter table ticket_lines
  add column if not exists dosage double precision,
  add column if not exists dosage_uom text;

drop table if exists ticket_extras;
drop table if exists ticket_additives;
