# Plan: Consolidate `defaultDriverId` → `driverId` on Trucks

## Problem
The truck table has two driver fields:
- `driverId` (line 194 in schema) — "live telemetry" section, written during ticket state transitions
- `defaultDriverId` (line 219 in schema) — "assignment config" section, written by fleet form and dispatch picker

Without live telemetry (GPS/ELD), both fields try to answer the same question: "who's the driver on this truck?" This causes confusion and bugs (e.g., dispatch picker writes `defaultDriverId` but `availableDrivers` reads `driverId`).

## Decision
**Keep `driverId`. Remove `defaultDriverId`.** One field, one meaning: "who is assigned to this truck."

The ticket state machine already syncs `driverId` on the truck during status transitions (loading → sets driver, completed → clears driver). The fleet form and dispatch picker will now also write to `driverId`.

## Files to Change

### 1. Database Schema — `packages/db/src/schema/core.ts`
- **Line 219**: Remove `defaultDriverId` column definition
- Note: this is a schema-only change. We'll need a migration to drop the column from the actual DB, but that can be a follow-up.

### 2. DB Mapper — `packages/db/src/repositories/mappers.ts`
- **Line 44**: Remove `defaultDriverId: row.defaultDriverId`

### 3. DB Repository — `packages/db/src/repositories/fleet-config.ts`
- **Line 95**: Change `defaultDriverId: data.defaultDriverId ?? null` → `driverId: data.driverId ?? null` (in create)
- **Line 121**: `driverId: null` already correct for initial live status
- **Line 148**: `driverId` update path already exists in `updateLiveStatus`
- Also update the `update()` method — currently `defaultDriverId` is written via the generic `TruckUpdateInput`; ensure `driverId` flows through the config update path too.

### 4. Entity Type — `packages/types/src/entities.ts`
- **Line 166**: Remove `defaultDriverId: string | null`

### 5. Zod Schemas — `packages/types/src/truck-schemas.ts`
- **Line 48**: Remove `defaultDriverId` from update schema
- Add `driverId` to the update schema if not already present

### 6. View Model — `packages/types/src/view-models.ts`
- **Lines 271-272**: Remove `defaultDriverId` and `defaultDriverName`
- Keep `driverId` and `driverName` (lines 273-274)

### 7. API Router — `apps/api/src/routers/truck.ts`
- **Lines 91-112**: Change `data.defaultDriverId` → `data.driverId` in the scheduled ticket auto-promotion logic

### 8. Resolve Driver — `apps/api/src/lib/resolve-driver.ts`
- **Line 29**: Change `truck?.defaultDriverId` → `truck?.driverId`
- Update comment on line 7

### 9. Fleet Hook (view model mapper) — `apps/web/src/hooks/use-fleet.ts`
- **Line 58**: Change `truck.defaultDriverId` → `truck.driverId`
- **Line 84**: Remove `defaultDriverId` from view model mapping

### 10. Fleet Form — `apps/web/src/pages/fleet/components/truck-form.tsx`
- **Lines 65, 109, 332**: Change `defaultDriverId` → `driverId`

### 11. Dispatch Hook — `apps/web/src/hooks/use-dispatch-jobs.ts`
- **Line 409**: Simplify `truck.driverId ?? truck.defaultDriverId` → `truck.driverId`
- **Line 482**: Same — remove `defaultDriverId` fallback
- **Line 532**: Remove `defaultDriverId` check from old-truck lookup
- **Lines 544, 548**: Change `defaultDriverId` → `driverId` in `updateTruckMut` calls

### 12. Copilot Scenarios — `packages/copilot/src/scenarios.ts`
- **Line 217**: Remove `defaultDriverId: null`

## Migration Note
After code changes, we need a DB migration to:
1. Copy any non-null `defaultDriverId` values into `driverId` where `driverId` is null
2. Drop the `default_driver_id` column

This can be done as a separate step after verifying the code changes work.

## Order of Operations
1. Update types first (entities, schemas, view-models)
2. Update DB layer (schema, mapper, repository)
3. Update API (router, resolve-driver)
4. Update frontend (hooks, forms)
5. Test end-to-end
