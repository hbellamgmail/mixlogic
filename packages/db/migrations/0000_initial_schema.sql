create table if not exists tenants (
  id text primary key,
  slug text not null,
  name text not null,
  timezone text not null,
  created_at timestamptz not null default now()
);

create unique index if not exists tenants_slug_idx on tenants (slug);

create table if not exists trucks (
  id text primary key,
  tenant_id text not null,
  external_id text not null,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  speed double precision not null,
  heading double precision not null,
  status text not null,
  current_ticket_id text,
  drum_loaded_yd double precision not null,
  drum_time_min double precision not null,
  driver_id text not null,
  driver_hours_remaining double precision not null,
  home_plant_id text not null,
  last_gps_update timestamptz not null,
  last_dispatch_update timestamptz not null
);

create index if not exists trucks_tenant_idx on trucks (tenant_id);

create table if not exists plants (
  id text primary key,
  tenant_id text not null,
  external_id text not null,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  status text not null,
  cement_silo_pct double precision not null,
  agg_bin_levels jsonb not null,
  batch_queue_count integer not null,
  current_batch_ticket_id text,
  avg_batch_cycle_min double precision not null,
  trucks_on_yard integer not null,
  last_update timestamptz not null
);

create index if not exists plants_tenant_idx on plants (tenant_id);

create table if not exists tickets (
  id text primary key,
  tenant_id text not null,
  external_id text not null,
  order_id text not null,
  customer_id text not null,
  plant_id text not null,
  truck_id text not null,
  mix_id text not null,
  quantity_yd double precision not null,
  status text not null,
  scheduled_time timestamptz not null,
  batch_start_time timestamptz,
  batch_end_time timestamptz,
  depart_plant_time timestamptz,
  arrive_at_site_time timestamptz,
  start_pour_time timestamptz,
  end_pour_time timestamptz,
  depart_site_time timestamptz,
  return_plant_time timestamptz,
  actual_weights jsonb,
  water_added double precision,
  slump double precision,
  created_by text not null,
  copilot_reasoning text,
  copilot_confidence double precision,
  dispatcher_override boolean not null,
  override_details text,
  predicted_eta_to_site integer,
  predicted_drum_time integer,
  predicted_wait_at_site integer,
  predicted_round_trip integer
);

create index if not exists tickets_tenant_idx on tickets (tenant_id);
create index if not exists tickets_tenant_schedule_idx on tickets (tenant_id, scheduled_time);

create table if not exists copilot_suggestions (
  id text primary key,
  tenant_id text not null,
  timestamp timestamptz not null,
  type text not null,
  severity text not null,
  title text not null,
  description text not null,
  reasoning text not null,
  confidence double precision not null,
  suggested_action jsonb,
  related_entities jsonb not null,
  dispatcher_response text,
  dispatcher_modification text,
  responded_at timestamptz
);

create index if not exists copilot_suggestions_tenant_idx on copilot_suggestions (tenant_id);
create index if not exists copilot_suggestions_pending_idx on copilot_suggestions (tenant_id, dispatcher_response);
