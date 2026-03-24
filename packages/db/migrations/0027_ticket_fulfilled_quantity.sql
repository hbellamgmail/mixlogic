alter table tickets
  add column if not exists fulfilled_quantity_yd double precision;

update tickets
set fulfilled_quantity_yd = case
  when voided_at is not null then null
  when outcome_type = 'cancelled' then 0
  when outcome_type = 'returned' then coalesce(quantity_discharged, 0)
  when outcome_type = 'rejected' then 0
  when status = 'completed' then coalesce(quantity_discharged, quantity_yd, 0)
  else null
end
where fulfilled_quantity_yd is null;
