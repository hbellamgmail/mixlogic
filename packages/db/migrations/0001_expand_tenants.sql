-- 0001_expand_tenants.sql
-- Expand tenants table from 5 columns to full 70-field production schema.

-- A. Identity
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS legal_name text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS external_id text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS logo_url text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS brand_color text;

-- B. Business Profile — General
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS company_type text NOT NULL DEFAULT 'producer';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS business_lines text[] NOT NULL DEFAULT '{"ready_mix"}';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS primary_email text NOT NULL DEFAULT '';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS billing_email text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS address jsonb;

-- C. Business Profile — Industry
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS dot_number text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS mc_number text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS tax_id text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS naics_code text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS nrmca_member_id text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS certifications jsonb;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS state_contractor_licenses jsonb;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS dot_prequalifications jsonb;

-- D. Operational Scale
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plant_count integer NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS fleet_size integer NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS driver_count integer NOT NULL DEFAULT 0;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS service_radius_miles integer;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS operates_own_fleet boolean NOT NULL DEFAULT true;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS has_central_dispatch boolean NOT NULL DEFAULT true;

-- E. Subscription & Billing
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS stripe_customer_id text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS billing_provider text NOT NULL DEFAULT 'stripe';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_tier text NOT NULL DEFAULT 'trial';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_seats integer NOT NULL DEFAULT 5;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_plant_limit integer NOT NULL DEFAULT 1;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS plan_truck_limit integer NOT NULL DEFAULT 10;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS billing_currency text NOT NULL DEFAULT 'USD';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS tax_exempt boolean NOT NULL DEFAULT false;

-- F. Configuration & Preferences
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS locale text NOT NULL DEFAULT 'en-US';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS unit_system text NOT NULL DEFAULT 'imperial';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS currency text NOT NULL DEFAULT 'USD';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS fiscal_year_start_month smallint NOT NULL DEFAULT 1;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS dispatch_mode text NOT NULL DEFAULT 'copilot_suggest';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS copilot_confidence_threshold double precision NOT NULL DEFAULT 0.85;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS features jsonb NOT NULL DEFAULT '{"qcModule":false,"gpsTracking":true,"creditCheck":false,"driverHos":true,"asphaltModule":false,"pumpScheduling":false,"customerPortal":false,"advancedAnalytics":false}';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS operational_defaults jsonb NOT NULL DEFAULT '{"defaultDrumTimeLimitMin":90,"shortLoadThresholdYd":4,"overtimeStartHour":17,"saturdayRateMultiplier":1.5,"defaultPourWindowMin":60,"minLoadSizeYd":1,"maxLoadsPerTruck":10,"washoutTimeSec":300}';

-- G. Security & Compliance
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS sso_enabled boolean NOT NULL DEFAULT false;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS sso_provider text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS sso_connection_id text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS sso_domain text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS mfa_required boolean NOT NULL DEFAULT false;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS data_retention_days integer NOT NULL DEFAULT 2555;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS data_residency_region text;

-- H. Lifecycle
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'pending_setup';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS onboarding_step text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS trial_start timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS trial_end timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS activated_at timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS suspended_at timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS suspension_reason text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS churned_at timestamptz;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS churn_reason text;

-- I. Metadata
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS parent_tenant_id text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS public_metadata jsonb NOT NULL DEFAULT '{}';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS private_metadata jsonb NOT NULL DEFAULT '{}';
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS created_by text;
ALTER TABLE tenants ADD COLUMN IF NOT EXISTS deleted_at timestamptz;

-- Indexes
CREATE INDEX IF NOT EXISTS tenants_status_idx ON tenants (status);
CREATE INDEX IF NOT EXISTS tenants_plan_tier_idx ON tenants (plan_tier);
CREATE UNIQUE INDEX IF NOT EXISTS tenants_stripe_idx ON tenants (stripe_customer_id) WHERE stripe_customer_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS tenants_parent_idx ON tenants (parent_tenant_id) WHERE parent_tenant_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS tenants_dot_idx ON tenants (dot_number) WHERE dot_number IS NOT NULL;
