# Backend Object Model Reference

> Canonical reference for all domain entities in the dcop platform.
> Use this document to guide step-by-step backend implementation.

---

## Status Legend

| Status | Meaning |
|--------|---------|
| DONE | Entity type exists in `packages/types/src/entities.ts` and DB schema |
| PARTIAL | Some fields exist on other entities but no dedicated type yet |
| NEW | Not yet implemented |

---

## Tier 1 — Core Operations

Entities that already exist or are minimally needed for dispatch to function.

### 1.1 Tenant — `NEEDS EXPANSION`

Multi-tenant isolation root. Every entity belongs to exactly one tenant.
Current schema has only: id, slug, name, timezone, createdAt.
Full design documented in **`docs/tenant-entity-design.md`**.

---

### 1.2 Plant — `DONE`

Batch facility that produces concrete or asphalt.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| name | string | e.g. "North Yard" |
| lat, lng | number | Facility GPS |
| status | "online" \| "offline" \| "maintenance" | |
| cementSiloPct | number | % full |
| aggBinLevels | Record<string, number> | Bin name → % full |
| batchQueueCount | number | Tickets waiting |
| currentBatchTicketId | string \| null | |
| avgBatchCycleMin | number | Average batch duration |
| trucksOnYard | number | Vehicles on premises |
| lastUpdate | Date | |

**Exists in:** `packages/types/src/entities.ts`, `packages/db/src/schema/core.ts`

---

### 1.3 Truck — `DONE`

Mixer truck / fleet asset.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| name | string | e.g. "T-17" |
| lat, lng | number | Current GPS |
| speed | number | mph |
| heading | number | Degrees |
| status | TruckStatus | at_plant, loading, en_route, at_site, returning, idle, down |
| currentTicketId | string \| null | Active load |
| drumLoadedYd | number | Cubic yards in drum |
| drumTimeMin | number | Minutes since batched |
| driverId | string | FK → Driver |
| driverHoursRemaining | number | DOT hours left |
| homePlantId | string | FK → Plant |
| lastGpsUpdate | Date | |
| lastDispatchUpdate | Date | |

**Exists in:** `packages/types/src/entities.ts`, `packages/db/src/schema/core.ts`

---

### 1.4 Driver — `NEW`

Currently embedded as fields on Truck. Needs to be first-class for scheduling, compliance, and costing.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| firstName | string | |
| lastName | string | |
| initials | string | Derived, for UI badges |
| phone | string \| null | |
| email | string \| null | |
| cdlNumber | string | Commercial Driver License |
| cdlExpiry | Date | |
| homePlantId | string | FK → Plant, default start location |
| defaultStartTime | string | e.g. "05:00" |
| hoursDailyLimit | number | DOT limit, typically 14 |
| hoursWeeklyLimit | number | DOT limit, typically 70 |
| hoursUsedToday | number | Running total |
| hoursUsedThisWeek | number | Running total |
| payRateType | "hourly" \| "per_load" \| "salary" | |
| payRate | number | Dollar amount |
| certifications | string[] | e.g. ["ACI", "hazmat"] |
| status | "active" \| "inactive" \| "on_leave" | |
| lastUpdate | Date | |

**Relations:** Truck (many trucks can be driven by one driver over time), DriverSchedule

---

### 1.5 Customer — `DONE`

Buyer of concrete/asphalt.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| name | string | Company name |
| creditLimit | number | Dollars |
| creditUsed | number | Dollars |
| paymentTerms | string | e.g. "net_30" |
| overdueAmount | number | Dollars |
| ytdVolumeYd | number | Year-to-date cubic yards |
| avgMarginPct | number \| null | Profitability |
| avgSiteWaitMin | number \| null | Historical site wait |
| priorityTier | "high" \| "standard" \| "low" | |
| lastUpdate | Date | |

**Exists in:** `packages/types/src/entities.ts`

---

### 1.6 Mix Design — `DONE`

Concrete recipe / specification.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| description | string | e.g. "4000 PSI with fiber" |
| psiRating | number | Strength rating |
| recipe | Record<string, number> | Material → target weight per yard |
| materialCostPerYd | number | Raw material cost |
| addMixtures | string[] | Fiber, accelerator, etc. |
| maxDrumTimeMin | number | Max time before degradation |
| specialInstructions | string \| null | |

**Exists in:** `packages/types/src/entities.ts`

---

### 1.7 Order — `DONE`

Confirmed customer request for concrete delivery.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| customerId | string | FK → Customer |
| mixId | string | FK → Mix |
| siteAddress | string | Delivery location |
| quantityYd | number | Total cubic yards |
| requestedTime | Date | When delivery is needed |
| quoteId | string \| null | FK → Quote, if originated from a bid |

**Exists in:** `packages/types/src/entities.ts`

---

### 1.8 Ticket (Load) — `DONE`

Individual truck load — the atomic unit of dispatch.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string | Source system ID |
| orderId | string | FK → Order |
| customerId | string | FK → Customer |
| plantId | string | FK → Plant |
| truckId | string | FK → Truck |
| mixId | string | FK → Mix |
| quantityYd | number | Cubic yards this load |
| status | TicketStatus | scheduled → batching → loaded → in_transit → at_site → pouring → returning → completed |
| scheduledTime | Date | |
| batchStartTime … returnPlantTime | Date \| null | Lifecycle timestamps |
| actualWeights | Record<string, number> \| null | QC batch data |
| waterAdded | number \| null | |
| slump | number \| null | |
| createdBy | DecisionSource | manual, copilot_suggested, copilot_auto, imported |
| copilotReasoning | string \| null | AI explanation |
| copilotConfidence | number \| null | 0–1 |
| dispatcherOverride | boolean | |
| overrideDetails | string \| null | |
| predictedEtaToSite | number \| null | Minutes |
| predictedDrumTime | number \| null | |
| predictedWaitAtSite | number \| null | |
| predictedRoundTrip | number \| null | |

**Exists in:** `packages/types/src/entities.ts`, `packages/db/src/schema/core.ts`

---

### 1.9 CopilotSuggestion — `DONE`

AI-generated recommendation for dispatcher action.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| timestamp | Date | |
| type | SuggestionType | truck_idle_alert, drum_time_warning, etc. |
| severity | "critical" \| "warning" \| "info" | |
| title | string | |
| description | string | |
| reasoning | string | Human-readable explanation |
| confidence | number | 0–1 |
| suggestedAction | Record<string, unknown> \| null | |
| relatedEntities | { truckIds?, ticketIds?, orderIds?, plantIds?, customerIds? } | |
| dispatcherResponse | "pending" \| "accepted" \| "modified" \| "ignored" \| null | |
| dispatcherModification | string \| null | |
| respondedAt | Date \| null | |

**Exists in:** `packages/types/src/copilot.ts`, `packages/db/src/schema/core.ts`

---

## Tier 2 — Real Dispatch Operations

Entities needed to move beyond demo into real dispatch workflows.

### 2.1 Region — `NEW`

Geographic grouping of plants and service areas.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| name | string | e.g. "North Texas", "Phoenix Metro" |
| timezone | string | e.g. "America/Chicago" |
| boundaryGeoJson | object \| null | Optional geo-fence polygon |
| status | "active" \| "inactive" | |
| createdAt | Date | |

**Relations:** Plant (a plant belongs to one region), Driver, PriceList

---

### 2.2 User — `NEW`

Human operator of the platform (dispatcher, plant operator, sales rep, admin).

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| email | string | Login identity, unique per tenant |
| firstName | string | |
| lastName | string | |
| role | "admin" \| "dispatcher" \| "plant_operator" \| "sales" \| "driver" \| "viewer" | |
| homePlantId | string \| null | FK → Plant, for plant operators |
| regionId | string \| null | FK → Region, for regional scope |
| phone | string \| null | |
| status | "active" \| "suspended" \| "invited" | |
| lastLoginAt | Date \| null | |
| createdAt | Date | |

**Relations:** Tenant, Region, Plant. See `docs/roles-and-access-control.ts` for RBAC details.

---

### 2.3 Project — `NEW`

Physical delivery location. A customer may have many active pour sites.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| customerId | string | FK → Customer |
| name | string | e.g. "Elm St Office Tower" |
| address | string | Street address |
| lat, lng | number | Geocoded |
| accessNotes | string \| null | Gate codes, staging area, one-way roads |
| contactName | string \| null | On-site super |
| contactPhone | string \| null | |
| avgUnloadTimeMin | number \| null | Historical average |
| avgWaitTimeMin | number \| null | Historical average |
| status | "active" \| "completed" \| "inactive" | |
| createdAt | Date | |

**Relations:** Customer, Order (orders reference a project), Ticket, ProjectLine

---

### 2.3a ProjectLine — `IMPLEMENTED (Phase 2)`

Committed bid items per project — the contract layer. Each line captures one
product the project agreed to buy at a fixed unit price.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| projectId | string | FK → Project |
| lineNo | number | 1-based, unique per project |
| lineType | `"mix" \| "extra" \| "additive"` | Polymorphic — same shape as `prices` |
| productId | string | FK → Mix / Extra / Additive (by lineType) |
| committedQty | number \| null | NULL = open / as-needed |
| committedUnit | string | "yd", "load", etc. |
| committedUnitPrice | number | Snapshot at line creation |
| deliveredQty | number | Rolled up from tickets (Phase 3) |
| status | `"active" \| "fulfilled" \| "cancelled"` | |
| sourcePriceScope | `"base" \| "area" \| "plant" \| "customer" \| "override" \| null` | Where the default price came from at commit time |
| notes | string \| null | |

**Pricing chain (snapshot at each tier):**

```
prices (rate book)
   ↓ snapshot at line creation
project_lines.committedUnitPrice (frozen contract)
   ↓ snapshot at ticket creation (Phase 4)
ticket_lines.unitPrice (frozen at delivery)
```

**Atomic write contract:** every project_line write also writes/updates a matching
`prices.scope='project'` row in the same transaction. The two can't drift.
The line is the source of truth; the prices row is a derived cache that lets
the existing rate engine resolve project rates without special-casing.

**Amendments:** every post-create change (add, update, cancel) requires a `reason`
string and writes an `audit_log` entry with `entity_type='project_line'` and a
`{ before, after, reason }` detail blob.

**Quantity invariant:** `committedQty` cannot be reduced below `deliveredQty`.

**Relations:** Project, Mix/Extra/Additive (polymorphic), Prices (mirrored),
AuditLog (changes), Order/Ticket (Phase 3+ for line drawdown).

---

### 2.4 Contact — `NEW`

People at customer organizations.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| customerId | string | FK → Customer |
| firstName | string | |
| lastName | string | |
| role | string | e.g. "Project Manager", "Superintendent", "AP" |
| email | string \| null | |
| phone | string \| null | |
| isPrimary | boolean | Primary contact for this customer |
| createdAt | Date | |

---

### 2.5 Equipment — `NEW`

Non-truck assets: pump trucks, conveyors, front-end loaders. Pump scheduling is a major dispatch constraint.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string \| null | |
| name | string | e.g. "Pump-3", "Loader-A" |
| type | "pump_truck" \| "line_pump" \| "conveyor" \| "loader" \| "other" | |
| homePlantId | string | FK → Plant |
| status | "available" \| "in_use" \| "maintenance" \| "down" | |
| lat, lng | number \| null | GPS if mobile |
| reachMeters | number \| null | For pump trucks, boom reach |
| ratePerHour | number \| null | Rental/charge rate |
| lastUpdate | Date | |

**Relations:** Plant, EquipmentAssignment (links equipment to orders/tickets)

---

### 2.6 Silo — `NEW`

Material storage at a plant. Currently embedded as `aggBinLevels` on Plant; needs to be first-class for inventory tracking.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| plantId | string | FK → Plant |
| materialId | string | FK → Material |
| name | string | e.g. "Cement Silo 1", "Agg Bin #3" |
| capacityTons | number | Max capacity |
| currentTons | number | Current fill |
| fillPct | number | Derived: currentTons / capacityTons |
| burnRateTonsPerHr | number | Consumption rate |
| runwayHours | number | Derived: currentTons / burnRateTonsPerHr |
| lastDeliveryAt | Date \| null | |
| nextDeliveryEta | Date \| null | Scheduled resupply |
| lowThresholdPct | number | Alert threshold, e.g. 15 |
| lastUpdate | Date | |

---

### 2.7 Lane — `NEW`

Batch lane/bay at a plant. Currently in view-models only.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| plantId | string | FK → Plant |
| laneNumber | number | 1, 2, 3 … |
| status | "active" \| "down" \| "slow" | |
| avgCycleTimeSec | number | Normal batch duration |
| currentTicketId | string \| null | What's batching now |
| lastUpdate | Date | |

---

### 2.8 Driver Schedule — `PARTIAL`

Daily shift assignment for a driver. View-model exists (`DriverAssignmentViewModel`); needs a real entity.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| driverId | string | FK → Driver |
| date | string | ISO date, e.g. "2026-03-14" |
| startTime | string | e.g. "05:00" |
| endTime | string \| null | e.g. "17:00", null = open |
| deadheadPlantId | string | FK → Plant, where they report |
| assignedPlantId | string | FK → Plant, where they work |
| isOff | boolean | Day off |
| isModified | boolean | Changed from default |
| modifiedBy | string \| null | FK → User |
| notes | string \| null | |

---

### 2.9 Plant Capacity Slot — `PARTIAL`

Time-slotted production capacity at a plant. View-model exists; needs a real entity for scheduling.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| plantId | string | FK → Plant |
| date | string | ISO date |
| hourStart | number | 0–23 |
| maxLoads | number | Capacity this hour |
| scheduledLoads | number | Booked this hour |
| level | "available" \| "near_capacity" \| "over_committed" | Derived |

---

### 2.10 Route — `NEW`

Planned trip from plant to project and back. Holds predicted vs. actual travel data.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| ticketId | string | FK → Ticket |
| plantId | string | FK → Plant |
| projectId | string | FK → Project |
| distanceMiles | number | One-way |
| predictedTravelMin | number | Plant → site |
| actualTravelMin | number \| null | After delivery |
| predictedReturnMin | number | Site → plant |
| actualReturnMin | number \| null | |
| routePolyline | string \| null | Encoded polyline for map display |
| trafficCondition | "normal" \| "moderate" \| "heavy" \| null | At time of dispatch |
| createdAt | Date | |

---

### 2.11 QC Test Result — `NEW`

Quality control tests performed on delivered concrete. Required for DOT and commercial projects.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| ticketId | string | FK → Ticket |
| testType | "slump" \| "air_content" \| "temperature" \| "cylinder_break" \| "unit_weight" | |
| value | number | Test measurement |
| unit | string | e.g. "inches", "%", "°F", "psi" |
| specMin | number \| null | Allowable range low |
| specMax | number \| null | Allowable range high |
| passed | boolean | Within spec? |
| testedBy | string \| null | Technician name |
| testedAt | Date | |
| notes | string \| null | |

---

## Tier 3 — Commercial Viability

Entities needed for quoting, pricing, billing, and materials management.

### 3.1 Quote / Tender — `NEW`

Pricing proposal before an order is confirmed.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| customerId | string | FK → Customer |
| projectId | string \| null | FK → Project |
| status | "draft" \| "sent" \| "accepted" \| "declined" \| "expired" | |
| mixId | string | FK → Mix |
| estimatedQuantityYd | number | |
| pricePerYd | number | Dollars |
| deliveryCharge | number | |
| fuelSurcharge | number | |
| pumpCharge | number | If pump required |
| otherCharges | Record<string, number> | Named surcharges |
| totalEstimate | number | Derived |
| validUntil | Date | Expiration |
| notes | string \| null | |
| createdBy | string | FK → User |
| createdAt | Date | |
| acceptedAt | Date \| null | |

**Relations:** Order (accepted quote becomes an order)

---

### 3.2 Contract — `NEW`

Standing agreement with a customer (annual volume commitments, locked pricing).

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| customerId | string | FK → Customer |
| name | string | e.g. "2026 Annual Agreement" |
| status | "active" \| "expired" \| "terminated" | |
| startDate | Date | |
| endDate | Date | |
| volumeCommitmentYd | number \| null | Minimum annual yards |
| volumeDeliveredYd | number | Running total |
| paymentTerms | string | e.g. "net_30" |
| discountPct | number | Volume discount |
| priceEscalationPct | number \| null | Annual price increase cap |
| notes | string \| null | |
| createdAt | Date | |

---

### 3.3 Price List — `NEW`

Customer- or region-specific pricing schedules.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| name | string | e.g. "2026 Standard Pricing" |
| regionId | string \| null | FK → Region, null = tenant-wide |
| customerId | string \| null | FK → Customer, null = default for region |
| effectiveDate | Date | |
| expiryDate | Date \| null | |
| status | "active" \| "draft" \| "expired" | |
| createdAt | Date | |

---

### 3.4 Price List Item — `NEW`

Individual line in a price list.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| priceListId | string | FK → PriceList |
| mixId | string \| null | FK → Mix, null for service charges |
| chargeType | "per_yard" \| "flat" \| "per_hour" \| "per_mile" | |
| description | string | e.g. "4000 PSI", "Short load fee", "Saturday premium" |
| amount | number | Dollar amount |
| minQuantityYd | number \| null | Threshold for short-load fee |
| conditions | string \| null | e.g. "applies after 5pm", "weekends only" |

---

### 3.5 Material — `NEW`

Raw materials used in concrete/asphalt production.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| name | string | e.g. "Type I/II Cement", "#57 Stone", "Fly Ash" |
| category | "cement" \| "aggregate" \| "admixture" \| "water" \| "asphalt_binder" \| "other" | |
| unit | "tons" \| "gallons" \| "lbs" \| "cubic_yards" | |
| costPerUnit | number | Current cost |
| supplierId | string \| null | FK → Supplier |
| reorderPointTons | number \| null | When to reorder |
| leadTimeDays | number \| null | Supplier lead time |
| status | "active" \| "discontinued" | |

---

### 3.6 Supplier — `NEW`

Vendors of raw materials.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| name | string | e.g. "Texas Lehigh Cement" |
| contactName | string \| null | |
| contactPhone | string \| null | |
| contactEmail | string \| null | |
| address | string \| null | |
| leadTimeDays | number | Default delivery lead time |
| status | "active" \| "inactive" | |
| createdAt | Date | |

---

### 3.7 Invoice — `NEW`

Bill generated from completed deliveries.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| externalId | string \| null | Accounting system ID |
| customerId | string | FK → Customer |
| invoiceNumber | string | Human-readable, e.g. "INV-2026-0342" |
| status | "draft" \| "sent" \| "paid" \| "partial" \| "overdue" \| "void" | |
| issueDate | Date | |
| dueDate | Date | |
| subtotal | number | |
| taxAmount | number | |
| totalAmount | number | |
| amountPaid | number | |
| balanceDue | number | Derived |
| notes | string \| null | |
| createdAt | Date | |

---

### 3.8 Invoice Line Item — `NEW`

Individual charges on an invoice.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| invoiceId | string | FK → Invoice |
| ticketId | string \| null | FK → Ticket, if tied to a specific load |
| description | string | e.g. "8 yd @ $135/yd - 4000 PSI" |
| chargeType | "yardage" \| "short_load" \| "overtime" \| "pump" \| "fuel_surcharge" \| "standby" \| "saturday" \| "environmental" \| "delivery" \| "other" | |
| quantity | number | |
| unitPrice | number | |
| amount | number | Derived: quantity * unitPrice |

---

### 3.9 Payment — `NEW`

Payments received against invoices.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| customerId | string | FK → Customer |
| invoiceId | string | FK → Invoice |
| amount | number | |
| method | "check" \| "ach" \| "wire" \| "credit_card" \| "cash" | |
| referenceNumber | string \| null | Check number, transaction ID |
| receivedDate | Date | |
| notes | string \| null | |

---

### 3.10 Credit Event — `NEW`

Records when a customer hits credit limits or gets placed on hold.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| customerId | string | FK → Customer |
| eventType | "hold_placed" \| "hold_released" \| "limit_increased" \| "limit_decreased" \| "overdue_escalation" | |
| previousLimit | number \| null | |
| newLimit | number \| null | |
| reason | string | |
| decidedBy | string | FK → User |
| createdAt | Date | |

---

## Tier 4 — Scale & Intelligence

Entities for integration, AI feedback loops, and notifications.

### 4.1 Adapter Config — `PARTIAL`

Configuration for external system connectors. Designed in `docs/adapter-design.ts`.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| adapterType | "dispatch" \| "batch" \| "gps" \| "crm" \| "qc" \| "accounting" | |
| providerName | string | e.g. "concretego", "samsara", "cloudbatch" |
| config | Record<string, unknown> | Connection params (encrypted) |
| status | "active" \| "error" \| "disabled" | |
| lastSyncAt | Date \| null | |
| errorCount | number | Rolling error count |
| createdAt | Date | |

---

### 4.2 Sync Log — `NEW`

Tracks data synchronization events from external systems.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| adapterId | string | FK → AdapterConfig |
| direction | "inbound" \| "outbound" | |
| entityType | string | e.g. "ticket", "truck", "plant" |
| recordCount | number | Records processed |
| errorCount | number | Records that failed |
| status | "success" \| "partial" \| "failed" | |
| errors | object[] \| null | Error details |
| startedAt | Date | |
| completedAt | Date \| null | |

---

### 4.3 External ID Map — `NEW`

Bidirectional mapping between internal IDs and source system IDs.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| adapterId | string | FK → AdapterConfig |
| entityType | string | e.g. "truck", "ticket" |
| internalId | string | Our entity ID |
| externalId | string | Source system ID |
| lastSyncAt | Date | |

**Note:** Currently each entity has an `externalId` field, but a single entity may appear in multiple source systems. This table supports many-to-many mapping.

---

### 4.4 Rule Config — `NEW`

Per-tenant tuning of copilot thresholds and rules.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| ruleKey | string | e.g. "drum_time_warning_min", "eta_slip_threshold_min" |
| value | string | Stored as string, parsed by rule engine |
| defaultValue | string | System default |
| description | string | Human-readable |
| updatedBy | string \| null | FK → User |
| updatedAt | Date | |

**Relations:** Overrides defaults from `packages/copilot/src/default-rules.ts`

---

### 4.5 Prediction Record — `NEW`

Tracks AI predictions vs. actual outcomes for model improvement.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| ticketId | string | FK → Ticket |
| predictionType | "eta" \| "drum_time" \| "wait_at_site" \| "round_trip" | |
| predictedValue | number | Minutes |
| actualValue | number \| null | Filled after completion |
| errorMin | number \| null | Derived: actual - predicted |
| modelVersion | string | Which model made this prediction |
| features | Record<string, unknown> \| null | Input features for debugging |
| createdAt | Date | |

---

### 4.6 Notification — `NEW`

Alerts sent to users, drivers, or customer contacts.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| recipientType | "user" \| "driver" \| "customer_contact" | |
| recipientId | string | FK → User, Driver, or Contact |
| channel | "push" \| "sms" \| "email" \| "in_app" | |
| title | string | |
| body | string | |
| relatedEntityType | string \| null | e.g. "ticket", "suggestion" |
| relatedEntityId | string \| null | |
| status | "pending" \| "sent" \| "delivered" \| "failed" | |
| readAt | Date \| null | |
| createdAt | Date | |

---

### 4.7 Notification Preference — `NEW`

Per-user settings for what notifications they receive.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| userId | string | FK → User |
| eventType | string | e.g. "drum_time_warning", "credit_hold", "plant_material_low" |
| channel | "push" \| "sms" \| "email" \| "in_app" | |
| enabled | boolean | |
| updatedAt | Date | |

---

### 4.8 Audit Log — `NEW`

Immutable record of significant actions for compliance and debugging.

| Field | Type | Notes |
|-------|------|-------|
| id | string | PK |
| tenantId | string | FK → Tenant |
| userId | string \| null | FK → User, null for system actions |
| action | string | e.g. "ticket.created", "credit.hold_placed", "suggestion.accepted" |
| entityType | string | |
| entityId | string | |
| before | Record<string, unknown> \| null | Previous state |
| after | Record<string, unknown> \| null | New state |
| source | "ui" \| "api" \| "copilot" \| "adapter" \| "system" | |
| ipAddress | string \| null | |
| createdAt | Date | |

---

## Entity Relationship Summary

```
Tenant
├── Region[]
│   └── Plant[]
│       ├── Lane[]
│       ├── Silo[] → Material
│       ├── Truck[] → Driver
│       └── Equipment[]
├── Customer[]
│   ├── Contact[]
│   ├── Project[]
│   ├── Contract[]
│   ├── Quote[]
│   ├── Invoice[] → InvoiceLineItem[]
│   ├── Payment[]
│   └── CreditEvent[]
├── Mix[]
├── Material[] → Supplier
├── PriceList[] → PriceListItem[]
├── Order[] → Ticket[]
│                ├── Route
│                ├── QCTestResult[]
│                └── PredictionRecord[]
├── CopilotSuggestion[]
├── User[]
│   └── NotificationPreference[]
├── DriverSchedule[]
├── PlantCapacitySlot[]
├── AdapterConfig[]
│   ├── SyncLog[]
│   └── ExternalIdMap[]
├── RuleConfig[]
├── Notification[]
└── AuditLog[]
```

---

## Implementation Order

Recommended build sequence, each tier builds on the previous:

### Phase 1 — Core Entity Completion
1. **Driver** — extract from Truck, make first-class
2. **User** — authentication and RBAC
3. **Region** — group plants geographically
4. **Project** — separate from Order.siteAddress

### Phase 2 — Operational Depth
5. **Silo** — extract from Plant.aggBinLevels
6. **Lane** — extract from Plant view-models
7. **Driver Schedule** — promote from view-model to entity
8. **Plant Capacity Slot** — promote from view-model
9. **Equipment** — pump truck scheduling
10. **Route** — predicted vs actual travel
11. **QC Test Result** — quality compliance

### Phase 3 — Commercial
12. **Quote / Tender** — sales pipeline
13. **Contract** — standing agreements
14. **Material** — raw material catalog
15. **Supplier** — vendor management
16. **Price List + Items** — regional/customer pricing
17. **Invoice + Line Items** — billing
18. **Payment** — receivables
19. **Credit Event** — credit hold workflow

### Phase 4 — Platform
20. **Adapter Config** — formalize from docs
21. **Sync Log** — integration monitoring
22. **External ID Map** — multi-system bridging
23. **Rule Config** — tenant-level copilot tuning
24. **Prediction Record** — AI feedback loop
25. **Notification + Preferences** — alerting
26. **Audit Log** — compliance trail
27. **Contact** — customer org people

---

*Last updated: 2026-03-14*
*Total entities: 35 (9 existing + 26 new)*
