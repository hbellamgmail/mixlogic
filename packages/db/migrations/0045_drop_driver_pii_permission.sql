-- Drop the unused `driver_pii` permission resource.
--
-- `driver_pii` was provisioned in the preset roles (admin: read+approve,
-- fleet_manager: read) but never enforced by any router, so worker PII was
-- effectively gated only by `drivers`. The resource has been removed from the
-- RBAC model (Resource union, RESOURCES, resourceSchema). Strip the key from
-- any persisted role permission map so it no longer round-trips through
-- permissionMapSchema, which would otherwise reject the now-unknown key.
--
-- Idempotent: only touches rows that still carry the key.
update roles
set permissions = permissions - 'driver_pii'
where permissions ? 'driver_pii';
