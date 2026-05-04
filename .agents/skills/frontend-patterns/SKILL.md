---
name: frontend-patterns
description: Dcop frontend conventions for React, feature folders, view-model types, shared components, hooks, and design token compliance. Use when building or reviewing any UI code in apps/web.
origin: dcop
---

# Frontend Patterns (dcop)

Dcop-specific frontend conventions for the dispatcher and customer-facing UI.

## When to Activate

- Building or modifying React pages or components in `apps/web/`
- Adding new routes, pages, or feature folders
- Creating or updating shared components
- Working with view-model types or mock data
- Reviewing design token compliance

## Feature Folder Convention

Every authenticated route maps to a feature folder:

```
pages/<feature>/
  <feature>-page.tsx          # Exported route component
  components/                 # Feature-specific sub-components (optional)
```

Rules:
- Page files are self-contained: they call `useMockData()` and `useCopilotDecisions()` internally
- No prop drilling through the router
- Sub-components are private to their feature folder
- Cross-feature components go in `components/shared/`

## Type Rules

### View-Model Types Only in Components
- Import view-model types from `@dcop/types` (e.g., `JobViewModel`, `SuggestionViewModel`)
- Never import raw domain types (`Truck`, `Ticket`, `Plant`) in UI code
- Mapper functions in `mocks/mappers.ts` bridge domain → view-model

### UiTone
`UiTone = "neutral" | "info" | "success" | "warning" | "danger"` is the universal severity type for badges, metrics, and visual indicators. Use `toneToBadgeVariant()` from `lib/tone.ts` to convert to badge variants.

### CopilotDecision
`CopilotDecision = "approve" | "dismiss" | "edit"` represents operator actions on AI suggestions. The `useCopilotDecisions` hook manages this state.

## Hook Conventions

### useMockData
Returns the entire static mock dataset. This is the single replacement point for future tRPC integration. When tRPC is wired, this hook becomes the data-fetching layer.

### useCopilotDecisions
Takes `SuggestionViewModel[]`, manages approve/dismiss/edit state. Returns `{ pendingInbox, resolvedInbox, handleDecision }`.

### Naming
- Prefix with `use`
- Place in `hooks/` for shared hooks
- Feature-specific hooks can live in the feature folder

### Shared Frontend Utilities

`apps/web/src/lib/format.ts` is the canonical location for formatting functions shared across hooks. **Never** duplicate formatters in individual hooks; always import from `lib/format.ts`.

Current utilities:
- `formatLastUpdate(date: Date): string` — relative time label
- `formatCurrency(amount: number): string` — "$X.XX"
- `formatPricePerUnit(amount: number, uom: string): string` — "$X.XX/uom"
- `formatAddress(addr): string | null` — single-line address
- `formatVolume(yd: number): string` — cubic yards with separator
- `formatPercent(pct: number): string` — percentage
- `capitalize(s: string): string` — capitalize + replace underscores
- `localDateStr(timezone?): string` — YYYY-MM-DD for "today" in tenant timezone
- `offsetDateStr(days, timezone?): string` — YYYY-MM-DD offset from today in tenant timezone
- `formatTime(date, timezone?): string` — short time ("2:30 PM") in tenant timezone
- `formatTimestamp(date, timezone?): string` — full timestamp ("3/16 2:30:15 PM") in tenant timezone
- `formatDateHeader(date, timezone?): string` — date header ("Mon, Mar 16") in tenant timezone
- `utcToDatetimeLocal(date, timezone?): string` — UTC Date → `datetime-local` input value in tenant timezone
- `datetimeLocalToUtc(localValue, timezone?): Date` — `datetime-local` input value → UTC Date

## Timezone Rules (CRITICAL)

Ready-mix operations span multiple time zones. **Every** date and time display or input MUST use the tenant's IANA timezone — never rely on the browser's local timezone.

### Architecture

```
┌─────────────┐          ┌─────────────┐          ┌─────────────┐
│  PostgreSQL  │  ──UTC──▶│  tRPC API   │  ──UTC──▶│  React UI   │
│  TIMESTAMPTZ │          │  (no tz     │          │  (converts  │
│  stores UTC  │          │   transform)│          │   to tenant │
│              │          │             │          │   timezone) │
└─────────────┘          └─────────────┘          └─────────────┘
```

### The 6 Rules

1. **Backend stores UTC.** All `TIMESTAMP WITH TIME ZONE` columns store UTC. The API returns raw UTC values — no timezone transformation in the API layer.

2. **Frontend reads tenant timezone.** Call `useTenantSettings()` and read `tenantSettings.timezone` (IANA string like `"America/Chicago"`). Plants may override with their own `timezone` field.

3. **Display timestamps with `formatTime()` / `formatTimestamp()` / `formatDateHeader()`.** Always pass the tenant timezone parameter. NEVER use bare `.toLocaleTimeString()` or `.toLocaleString()` — these use the browser's timezone which may differ from the plant's timezone.

4. **Display calendar dates with `localDateStr(tz)` / `offsetDateStr(days, tz)`.** NEVER use `new Date().toISOString().slice(0, 10)` — this converts to UTC first and returns the wrong date after ~6 PM US timezones. NEVER use `new Date()` for "today" — use `localDateStr(tz)`.

5. **`datetime-local` inputs require explicit conversion.** HTML `datetime-local` inputs work in browser-local time. When populating: use `utcToDatetimeLocal(utcDate, tz)`. When reading: use `datetimeLocalToUtc(inputValue, tz)`. NEVER use `new Date(inputValue)` — this interprets the value in browser-local time.

6. **`date` inputs (YYYY-MM-DD) are timezone-safe.** The `deliveryDate` column is a plain `DATE` (no time component). Default values should use `offsetDateStr(1, tz)` not `new Date().toISOString().slice(0, 10)`.

### Common Mistakes (DO NOT repeat)

```typescript
// ❌ WRONG: toISOString converts to UTC — wrong date after 6pm US timezones
const today = new Date().toISOString().slice(0, 10);

// ✅ CORRECT: Use tenant timezone
const today = localDateStr(tz);
```

```typescript
// ❌ WRONG: Browser timezone, not tenant timezone
const label = new Date(order.requestedTime).toLocaleTimeString([], {
  hour: "numeric", minute: "2-digit",
});

// ✅ CORRECT: Tenant timezone
const label = formatTime(order.requestedTime, tz);
```

```typescript
// ❌ WRONG: datetime-local value in browser timezone
const defaultTime = new Date(utcDate).toISOString().slice(0, 16);
// ❌ WRONG: Reading datetime-local as browser-local
const utc = new Date(inputValue);

// ✅ CORRECT: Explicit timezone conversion
const defaultTime = utcToDatetimeLocal(utcDate, tz);
const utc = datetimeLocalToUtc(inputValue, tz);
```

### Where Timezone is Used

| Layer | Pattern | Example |
|-------|---------|---------|
| Hook mappers | Pass `tz` to `formatTime()` / `formatTimestamp()` | `use-orders.ts`, `use-tickets.ts`, `use-order-detail.ts`, `use-ticket-detail.ts` |
| Shared mapper | `mapOrderToViewModel(..., tz)` | `lib/order-mappers.ts` |
| Form defaults | `offsetDateStr(1, tz)` for delivery date, `utcToDatetimeLocal(date, tz)` for time inputs | `order-form.tsx`, `ticket-form.tsx` |
| Form submit | `datetimeLocalToUtc(value, tz)` before sending to API | `order-form.tsx`, `ticket-form.tsx` |
| Queue date headers | `localDateStr(tz)` for "Today"/"Tomorrow" comparison | `order-queue-table.tsx` |
| Reconciliation default | `offsetDateStr(-1, tz)` for "yesterday" | `reconciliation-view.tsx` |
| Queue presets | `getPresetRange(preset, tz)` | `use-queue-orders.ts` |

## Shared Component Rules

Components in `components/shared/` must:
- Accept view-model types as props (never raw domain types)
- Be stateless or use only local UI state
- Follow the barrel export pattern via `index.ts`

Current shared components:
- `MetricGrid` — grid of KPI cards
- `SectionHeader` — title + description + optional action
- `RecommendationCard` — copilot suggestion with approve/dismiss/edit actions
- `ActivityFeed` — timeline of operational events
- `PlantSnapshot` — compact plant status card
- `FleetSnapshot` — compact truck status card
- `ProjectStatusBadge` — priority badge for a project

## AppShell

The `AppShell` component provides the authenticated SaaS shell:
- Sidebar with navigation
- Topbar with tenant context, search, pending approvals
- Responsive horizontal padding: `px-4 → md:px-6 → lg:px-10 → xl:px-12`
- Vertical padding: `py-6`

Two modes: normal (default) and `flush` (no padding, overflow-hidden for full-bleed pages).

## Page Layout Standard

Every page must follow one of three modes. **No exceptions.**

### Mode 1 — Standard content page

Used by: Overview, Plant Ops, Plant Dashboard, Copilot, Driver Schedule, and all future content pages.

```tsx
<AppShell>
  <div className="space-y-6">
    {/* page header */}
    <div>
      <h1 className="text-xl font-semibold tracking-tight">Page Title</h1>
      <p className="mt-1 text-sm text-muted-foreground">Optional subtitle</p>
    </div>
    {/* content sections … */}
  </div>
</AppShell>
```

Rules:
- **Outer wrapper is always `space-y-6`** — consistent vertical rhythm across all pages
- **No extra padding** — AppShell's `<main>` already provides responsive horizontal + vertical padding
- **No extra `overflow-auto`** — AppShell's `<main>` already scrolls
- **Page title: `text-xl font-semibold tracking-tight`** — the one exception is Overview which uses `text-2xl` for its greeting header
- **Optional subtitle: `mt-1 text-sm text-muted-foreground`**

### Mode 2 — Flush / full-bleed page

Used by: Dispatch (and future pages that need the full viewport like maps or real-time boards).

```tsx
<AppShell flush>
  {/* own padding, overflow, and layout — no constraints from AppShell */}
</AppShell>
```

Rules:
- Pass `flush` prop to AppShell
- Page owns all padding and overflow behavior
- Use when the page genuinely needs every pixel (multi-panel layouts, maps, etc.)

### Mode 3 — Placeholder (coming-soon)

Used by: all pages that are not yet implemented.

```tsx
<AppShell>
  <div className="flex flex-1 items-center justify-center">
    <p className="text-sm text-muted-foreground">Page name — coming soon</p>
  </div>
</AppShell>
```

When a placeholder is replaced with real content, convert to Mode 1.

### Section Card Pattern

Section cards are the primary content container within a page:

```tsx
<div className="rounded-lg border bg-card p-4">
  <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
    Section Title
  </h2>
  {/* section content */}
</div>
```

- Container: `rounded-lg border bg-card p-4`
- Section header: `text-xs font-medium uppercase tracking-wider text-muted-foreground`
- Internal spacing within a card: `space-y-2` or `space-y-3` (flexible per content density)

### Metric Cards

Every entity/config page uses `MetricCardGrid` from `@/components/metric-card` to display summary KPIs at the top of the page. **Never** build custom metric card layouts — always use this shared component.

```tsx
import { MetricCardGrid } from "@/components/metric-card";

const metrics = [
  { label: "TOTAL", value: items.length },
  { label: "ACTIVE", value: activeCount },
  { label: "WITH PRICE", value: pricedCount, detail: "60% of catalog" },
];

<MetricCardGrid items={metrics} />
```

Responsive behavior (handled automatically by the component):
- **Mobile (< 640px)**: 3 columns, compact padding (`p-2`), smaller text (`text-lg` value, `text-[10px]` label), detail text hidden, `truncate` on labels
- **Desktop (≥ 640px)**: columns adapt to item count (3–6), padding (`px-4 py-3`), `text-xl` value, `text-xs` label, detail text visible
- **Consistent height**: detail line is always rendered (uses `\u00A0` when empty) so all cards match height across pages

Rules:
- Keep metric count between 3–6 per page — fewer than 3 wastes space, more than 6 is too dense
- Labels should be short (1–2 words) to avoid truncation on mobile
- Use `detail` sparingly — it's hidden on mobile, so never put critical info there
- Values should be numbers or very short strings
- Consistent ordering: Total first, then breakdowns, then rates/percentages last

### Grid Layouts

- 2-column KPI: `grid grid-cols-2 gap-3 lg:grid-cols-4`
- 2-panel split: `grid gap-6 lg:grid-cols-5` with `lg:col-span-2` / `lg:col-span-3`
- Internal card grids: `gap-4` or `gap-6`

## Form & Dialog Conventions

All CRUD forms follow these standards:

### Framework
- **React Hook Form** with `useForm<EntityCreateInput>` for type safety
- Use `Controller` for select/switch fields; `register` for text/number inputs
- `useWatch` for reactive conditional rendering

### Dialog Sizing
- Form dialogs: `sm:max-w-lg`
- Confirmation dialogs: `sm:max-w-md`
- Scrollable body: `max-h-[60vh] overflow-y-auto px-1`

### Section Grouping
```tsx
<p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
  Section Title
</p>
```

### Conditional Field Cleanup
When fields are shown/hidden by a toggle or select, **always** clear child values when the parent condition changes:

```typescript
const watchedToggle = useWatch({ control, name: "parentField" });
useEffect(() => {
  if (!watchedToggle) {
    setValue("childField", null);
  }
}, [watchedToggle, setValue]);
```

### Nullable Select Pattern
For select fields that map to nullable values, use a sentinel to allow resetting to null:

```typescript
const NONE_VALUE = "__none__";
<Select
  value={field.value ?? NONE_VALUE}
  onValueChange={(v) => field.onChange(v === NONE_VALUE ? null : v)}
>
  <SelectItem value={NONE_VALUE}>None</SelectItem>
  {/* ... */}
</Select>
```

### Submit Guard & Toasts
```typescript
const [isSaving, setIsSaving] = useState(false);

async function handleSubmit(values: EntityCreateInput) {
  setIsSaving(true);
  try {
    await addEntity(values);
    setDialogOpen(false);
    toast.success("Entity added.");
  } catch (err) {
    toast.error(err instanceof Error ? err.message : "Failed to add entity.");
  } finally {
    setIsSaving(false);
  }
}
```

### Delete Confirmation
Always use a separate confirmation dialog for destructive actions with `variant="destructive"` button.

## Filtering Pattern (Faceted Filter Bar)

All list/queue pages use a **configuration-driven faceted filter bar**. Never build custom filter button rows or one-off filter UIs — always use the shared `FilterBar` + `FacetedFilter` components.

### Architecture

```
FilterBar (components/filter-bar.tsx)
├── leading slot        — optional DateRangeFilter or other control
├── separator           — thin vertical divider (auto-hidden when no leading)
├── FacetedFilter ×N    — one popover per dimension
├── Search input        — text search (right-aligned)
└── FilterChips         — active filter badges with remove buttons (row below)
```

### Components

| Component | File | Purpose |
|-----------|------|---------|
| `FilterBar` | `components/filter-bar.tsx` | Orchestrates filters + search + chips. Accepts `dimensions`, `filters`, `onFiltersChange`, `searchQuery`, `onSearchChange`, and optional `leading` slot. |
| `FacetedFilter` | `components/faceted-filter.tsx` | Single popover trigger with checkbox list. Shows badge count when active. Supports `searchable` option for long lists. |
| `FilterChips` | `components/faceted-filter.tsx` | Renders active filters as removable chips with "Clear all" button. |
| `DateRangeFilter` | `components/date-range-filter.tsx` | Compact date-range picker popover with preset quick picks + custom range inputs. Passed as `leading` to `FilterBar`. |

### Filter State

Filter state is always `Record<string, Set<string>>` keyed by dimension key:

```typescript
import type { FilterState } from "@/components/faceted-filter";

const [filters, setFilters] = useState<FilterState>({});
```

Use `matchesFilter()` from `filter-bar.tsx` to apply filters:

```typescript
import { matchesFilter } from "@/components/filter-bar";

const filtered = items.filter(
  (item) =>
    matchesFilter(filters.status, item.status) &&
    matchesFilter(filters.priority, item.priority),
);
```

`matchesFilter(set, value)` returns `true` when the set is empty (no filter) or contains the value.

### Adding a New Filter Dimension

Adding a filter = **one config entry**. No new components, no new state variables.

```typescript
const filterDimensions: FilterDimension[] = useMemo(() => [
  {
    key: "status",           // unique key — matches filters state key
    label: "Status",         // button label
    options: [               // checkbox options
      { value: "draft", label: "Draft" },
      { value: "confirmed", label: "Confirmed" },
    ],
  },
  {
    key: "customer",
    label: "Customer",
    options: customers.map((c) => ({ value: c.name, label: c.name })),
    searchable: true,        // enables in-popover search for long lists
  },
], [customers]);
```

Then add the corresponding `matchesFilter()` call in the filtering logic.

### Adding a Date Range Filter

For pages with date-scoped data (e.g. order queue), use `DateRangeFilter` in the `leading` slot:

```tsx
<FilterBar
  leading={
    <DateRangeFilter
      presets={DATE_PRESETS}
      activePreset={activePreset}
      startDate={dateRange.startDate}
      endDate={dateRange.endDate}
      onPresetClick={handlePresetClick}
      onCustomDate={handleCustomDate}
    />
  }
  dimensions={filterDimensions}
  filters={filters}
  onFiltersChange={setFilters}
  searchQuery={searchQuery}
  onSearchChange={setSearchQuery}
/>
```

### Current Usage

| Page | Dimensions | Date Range | Search Fields |
|------|-----------|------------|---------------|
| Orders Queue | Status, Priority, Customer | Yes (presets: Yesterday/Today/Tomorrow/This Week/Next 3 Days) | orderNumber, customerName, jobCode, poNumber |
| Tickets Active | Phase, Status, Plant, Truck, Driver, Billing | No | ticketNumber, orderNumber, customerName, truckNumber, driverName |

### Rules

- **Never** build inline filter button rows (e.g. `["all", "draft", "confirmed"].map(s => <Button>)`) — always use `FilterBar` with `FacetedFilter` dimensions
- Dynamic options (customers, plants, trucks) are derived from loaded data in `useMemo`
- Static options (statuses, priorities, billing statuses) are hardcoded in the dimension config
- Set `searchable: true` when a dimension may have more than ~6 options
- The `leading` slot is reserved for the `DateRangeFilter` — do not put arbitrary content there
- Filter dimensions are multi-select (Set-based) — never single-select

## Design Token Compliance

- `apps/web/src/theme/tokens.css` is the source of truth for raw visual values
- Use semantic Tailwind utilities: `bg-card`, `text-foreground`, `text-muted-foreground`, `border`
- No raw palette utilities, arbitrary values, or `white`/`black` opacity utilities
- Run `pnpm --filter @dcop/web design:check` before considering styling work complete

## Data Fetching Plan (Future)

When tRPC is wired:
1. Replace `useMockData()` internals with tRPC queries
2. Replace `useCopilotDecisions()` with tRPC mutations
3. Mapper functions move to the API layer or become tRPC output transforms
4. View-model types stay as the component contract — no change to UI code
