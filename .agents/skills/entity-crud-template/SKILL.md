---
name: entity-crud-template
description: Step-by-step checklist and code templates for adding a new CRUD entity to dcop, from database schema through API router to frontend hook.
---

# Entity CRUD Template

Formulaic checklist for adding a new tenant-scoped entity to the dcop codebase. Follow these steps in order — each step leaves the app in a compilable state.

## When to Activate

- Adding a new entity (e.g., customer, order, mix, job-site)
- Scaffolding full-stack CRUD for an existing table
- Reviewing whether an entity implementation follows project conventions

## Checklist

### 1. Drizzle table — `packages/db/src/schema/core.ts`

Add a `pgTable` definition. Include standard columns:

```typescript
export const myEntities = pgTable("my_entities", {
  id: text("id").primaryKey(),
  tenantId: text("tenant_id").notNull().references(() => tenants.id),

  // Entity-specific fields
  name: text("name").notNull(),
  externalId: text("external_id").notNull(),
  status: text("status").notNull().default("active"),

  // Timestamps
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
});
```

Add unique constraints as needed (typically `tenantId + externalId`).

### 2. Migration — `packages/db/migrations/NNNN_<entity>.sql`

```sql
CREATE TABLE my_entities (
  id TEXT PRIMARY KEY,
  tenant_id TEXT NOT NULL REFERENCES tenants(id),
  name TEXT NOT NULL,
  external_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  deleted_at TIMESTAMPTZ,
  UNIQUE(tenant_id, external_id)
);
```

### 3. Entity interface — `packages/types/src/entities.ts`

```typescript
export interface MyEntity {
  id: string;
  tenantId: string;
  name: string;
  externalId: string;
  status: "active" | "inactive";
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}
```

### 4. Zod schemas — `packages/types/src/my-entity-schemas.ts`

```typescript
import { z } from "zod";

export const myEntityStatusSchema = z.enum(["active", "inactive"]);

export const myEntityCreateSchema = z.object({
  name: z.string().min(1).max(255),
  externalId: z.string().min(1).max(100),
  status: myEntityStatusSchema,
});

export const myEntityUpdateSchema = myEntityCreateSchema.partial();

export type MyEntityCreateInput = z.infer<typeof myEntityCreateSchema>;
export type MyEntityUpdateInput = z.infer<typeof myEntityUpdateSchema>;
```

**String limits**: names(255), descriptions(1000), emails(320), phones(30), URLs(2048), externalIds(100).

### 5. Export types — `packages/types/src/index.ts`

```typescript
export * from "./my-entity-schemas";
// Also export the entity interface from entities.ts
```

### 6. Repository — `packages/db/src/repositories/my-entity.ts`

```typescript
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import type { MyEntity, MyEntityCreateInput, MyEntityUpdateInput } from "@dcop/types";
import { requireDatabase, type DatabaseClients } from "../client";
import { myEntities } from "../schema";
import type { ListOptions } from "./mappers";

function mapMyEntity(row: typeof myEntities.$inferSelect): MyEntity {
  return {
    id: row.id,
    tenantId: row.tenantId,
    name: row.name,
    externalId: row.externalId,
    status: row.status as MyEntity["status"],
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    deletedAt: row.deletedAt,
  };
}

export interface MyEntityRepository {
  getById(id: string, tenantId: string): Promise<MyEntity | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<MyEntity[]>;
  create(id: string, tenantId: string, data: MyEntityCreateInput): Promise<MyEntity>;
  update(id: string, tenantId: string, data: MyEntityUpdateInput): Promise<MyEntity | null>;
  softDelete(id: string, tenantId: string): Promise<boolean>;
}

export function createMyEntityRepository(clients: DatabaseClients): MyEntityRepository {
  return {
    async getById(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db.select().from(myEntities)
        .where(and(eq(myEntities.id, id), eq(myEntities.tenantId, tenantId), isNull(myEntities.deletedAt)))
        .limit(1);
      return row ? mapMyEntity(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(myEntities.tenantId, tenantId), isNull(myEntities.deletedAt)];
      if (options?.cursor) conditions.push(gt(myEntities.id, options.cursor));
      let query = db.select().from(myEntities)
        .where(and(...conditions))
        .orderBy(asc(myEntities.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapMyEntity);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db.insert(myEntities)
        .values({ id, tenantId, ...data })
        .returning();
      return mapMyEntity(row);
    },

    async update(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db.update(myEntities)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(myEntities.id, id), eq(myEntities.tenantId, tenantId), isNull(myEntities.deletedAt)))
        .returning();
      return row ? mapMyEntity(row) : null;
    },

    async softDelete(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db.update(myEntities)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(myEntities.id, id), eq(myEntities.tenantId, tenantId), isNull(myEntities.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
```

### 7. Export repository — `packages/db/src/index.ts`

```typescript
export * from "./repositories/my-entity";
```

### 8. Register in context — `apps/api/src/context.ts`

Add to the repositories object:
```typescript
myEntity: createMyEntityRepository(clients),
```

### 9. Router — `apps/api/src/routers/my-entity.ts`

```typescript
import { myEntityCreateSchema, myEntityUpdateSchema } from "@dcop/types";
import { z } from "zod";
import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const myEntityRouter = router({
  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.myEntity.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.myEntity.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: authedProcedure
    .input(z.object({ myEntityId: z.string() }))
    .query(async ({ ctx, input }) => {
      const entity = await ctx.repositories.myEntity.getById(input.myEntityId, ctx.tenantId);
      if (!entity) throwNotFound("MyEntity", input.myEntityId);
      return entity;
    }),

  create: dispatcherProcedure
    .input(myEntityCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("myent");
        return await ctx.repositories.myEntity.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, `MyEntity with externalId ${input.externalId} already exists.`);
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ myEntityId: z.string() }).merge(myEntityUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { myEntityId, ...data } = input;
      const updated = await ctx.repositories.myEntity.update(myEntityId, ctx.tenantId, data);
      if (!updated) throwNotFound("MyEntity", myEntityId);
      return updated;
    }),
});
```

### 10. Register router — `apps/api/src/routers/index.ts`

```typescript
import { myEntityRouter } from "./my-entity";

export const appRouter = router({
  // ... existing routers
  myEntity: myEntityRouter,
});
```

### 11. Page with Metric Cards — `apps/web/src/pages/<entity>/<entity>-page.tsx`

Every entity page MUST include a `MetricCardGrid` at the top for summary KPIs. Use the shared component — never build custom card layouts.

```tsx
import { MetricCardGrid } from "@/components/metric-card";

// Inside the page component, after the header:
<MetricCardGrid items={[
  { label: "TOTAL", value: entities.length },
  { label: "ACTIVE", value: entities.filter(e => e.status === "active").length },
  // 3–6 items, short labels, numeric values
]} />
```

Rules:
- 3–6 cards per page (fewer wastes space, more is too dense on mobile)
- Short labels (1–2 words) — they truncate on mobile
- `detail` is hidden on mobile — don't put critical info there
- Total count always first, breakdowns next, rates/percentages last

See `frontend-patterns` skill → "Metric Cards" for full responsive behavior reference.

### 12. View model (optional) — `packages/types/src/view-models.ts`

```typescript
export interface MyEntityVM {
  id: string;
  name: string;
  externalId: string;
  status: "active" | "inactive";
}
```

### 13. Frontend hook — `apps/web/src/hooks/use-my-entity.ts`

```typescript
import { trpc } from "../lib/trpc";
import type { MyEntityVM } from "@dcop/types";

export function useMyEntities() {
  const utils = trpc.useUtils();
  const { data: rawEntities = [], isLoading } = trpc.myEntity.list.useQuery();

  const entities: MyEntityVM[] = rawEntities.map((e) => ({
    id: e.id,
    name: e.name,
    externalId: e.externalId,
    status: e.status,
  }));

  const createMutation = trpc.myEntity.create.useMutation({
    onSuccess: () => utils.myEntity.list.invalidate(),
  });

  const updateMutation = trpc.myEntity.update.useMutation({
    onSuccess: () => utils.myEntity.list.invalidate(),
  });

  return { entities, isLoading, createMutation, updateMutation };
}
```

### 14. Verify

```bash
pnpm typecheck
```

All 8 packages must pass.

## Key Conventions

- **Tenant isolation**: Every query includes `eq(table.tenantId, tenantId)` in WHERE
- **Soft delete**: Use `deletedAt` + `isNull(deletedAt)` in WHERE, never hard delete
- **Spread updates**: `{ ...data, updatedAt: new Date() }` — safe because Zod schemas limit fields
- **ID prefixes**: Choose a short, unique prefix per entity type
- **Authorization**: Reads use `authedProcedure`, config writes use `dispatcherProcedure`, admin writes use `adminProcedure`
- **Error handling**: Wrap creates in try/catch with `handleUniqueConstraint`

## Foreign Key Validation (Router)

When a create/update schema includes a reference to another entity (e.g., `defaultMaterialId`, `compatibleMixIds`), the **router mutation** MUST validate those references exist before inserting. Do NOT rely on DB foreign keys alone — validate at the application layer for clear error messages.

```typescript
// Single reference (nullable optional field)
if (input.relatedEntityId) {
  const ref = await ctx.repositories.relatedEntity.getById(input.relatedEntityId, ctx.tenantId);
  if (!ref) {
    throw new TRPCError({ code: "BAD_REQUEST", message: `RelatedEntity ${input.relatedEntityId} not found.` });
  }
}

// Array of references (nullable optional field)
if (input.relatedIds?.length) {
  for (const refId of input.relatedIds) {
    const ref = await ctx.repositories.related.getById(refId, ctx.tenantId);
    if (!ref) {
      throw new TRPCError({ code: "BAD_REQUEST", message: `Related ${refId} not found.` });
    }
  }
}
```

Apply this in **both** `create` and `update` mutations. Validate in the router, not the repository (keeps repos as pure data access).

## Conditional Field Cleanup (Frontend Forms)

When a form has conditional fields (shown/hidden by a toggle or select), the form component **MUST** clear child values when the parent condition changes. Without this, stale data gets submitted silently.

```typescript
const watchedToggle = useWatch({ control, name: "parentField" });

// Clear child fields when parent condition is no longer active
useEffect(() => {
  if (!watchedToggle) {
    setValue("childField", null);
  }
}, [watchedToggle, setValue]);
```

For select fields that map to nullable values, **always** include a sentinel reset option so users can unset a selection:

```typescript
const NONE_VALUE = "__none__";

<Select
  value={field.value ?? NONE_VALUE}
  onValueChange={(v) => field.onChange(v === NONE_VALUE ? null : v)}
>
  <SelectItem value={NONE_VALUE}>None</SelectItem>
  {/* ... other options */}
</Select>
```

## Shared Frontend Utilities

Common formatting functions **MUST** live in `apps/web/src/lib/format.ts`. Never duplicate formatters in individual hooks.

Canonical utilities:
- `formatLastUpdate(date: Date): string` — relative time label ("5 min ago", "2d ago")
- `formatCurrency(amount: number): string` — "$X.XX"
- `formatPricePerUnit(amount: number, uom: string): string` — "$X.XX/uom"

Import pattern in hooks:
```typescript
import { formatLastUpdate } from "@/lib/format";
```
