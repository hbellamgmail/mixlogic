-- 0003_expand_trucks.sql
-- Expand trucks table with vehicle config, compliance, maintenance, and financial fields.

-- Make driver_id nullable (will be properly managed when Driver entity ships)
ALTER TABLE trucks ALTER COLUMN driver_id DROP NOT NULL;
ALTER TABLE trucks ALTER COLUMN driver_id SET DEFAULT NULL;

-- A. Identity
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS truck_number text NOT NULL DEFAULT '';

-- C. Vehicle Identity & Registration
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS vin text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS license_plate text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS license_plate_state text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS registration_expiry timestamptz;

-- D. Chassis & Drum Specs
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS truck_type text NOT NULL DEFAULT 'rear_discharge';
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS chassis_make text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS chassis_model text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS chassis_year integer;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS drum_capacity_yd double precision NOT NULL DEFAULT 10;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS axle_count integer;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS gvwr_lbs integer;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS tare_lbs integer;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS transmission_type text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS fuel_type text;

-- E. Assignment
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS assignment_type text NOT NULL DEFAULT 'dedicated';
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS current_plant_id text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS ownership_type text NOT NULL DEFAULT 'owned';

-- F. Telematics
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS gps_device_id text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS gps_provider text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS eld_device_id text;

-- G. Maintenance & Compliance
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS dot_inspection_expiry timestamptz;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS insurance_expiry timestamptz;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS insurance_carrier text;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS last_preventive_maintenance_date timestamptz;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS next_preventive_maintenance_miles integer;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS odometer integer;
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS engine_hours double precision;

-- H. Financial
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS hourly_operating_cost double precision;

-- I. Lifecycle
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE trucks ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Indexes
CREATE INDEX IF NOT EXISTS trucks_truck_number_idx ON trucks (tenant_id, truck_number);
CREATE INDEX IF NOT EXISTS trucks_home_plant_idx ON trucks (home_plant_id);
CREATE INDEX IF NOT EXISTS trucks_status_idx ON trucks (tenant_id, status);
