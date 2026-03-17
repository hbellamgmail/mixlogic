---
name: backend-patterns
description: Backend architecture patterns, API design, database optimization, and server-side best practices for Node.js, Express, and Next.js API routes.
origin: ECC
---

# Backend Development Patterns

Backend architecture patterns and best practices for scalable server-side applications.

## When to Activate

- Designing REST or GraphQL API endpoints
- Implementing repository, service, or controller layers
- Optimizing database queries (N+1, indexing, connection pooling)
- Adding caching (Redis, in-memory, HTTP cache headers)
- Setting up background jobs or async processing
- Structuring error handling and validation for APIs
- Building middleware (auth, logging, rate limiting)

## API Design Patterns

### RESTful API Structure

```typescript
// ✅ Resource-based URLs
GET    /api/markets                 # List resources
GET    /api/markets/:id             # Get single resource
POST   /api/markets                 # Create resource
PUT    /api/markets/:id             # Replace resource
PATCH  /api/markets/:id             # Update resource
DELETE /api/markets/:id             # Delete resource

// ✅ Query parameters for filtering, sorting, pagination
GET /api/markets?status=active&sort=volume&limit=20&offset=0
```

### Repository Pattern

```typescript
// Abstract data access logic
interface MarketRepository {
  findAll(filters?: MarketFilters): Promise<Market[]>
  findById(id: string): Promise<Market | null>
  create(data: CreateMarketDto): Promise<Market>
  update(id: string, data: UpdateMarketDto): Promise<Market>
  delete(id: string): Promise<void>
}

class SupabaseMarketRepository implements MarketRepository {
  async findAll(filters?: MarketFilters): Promise<Market[]> {
    let query = supabase.from('markets').select('*')

    if (filters?.status) {
      query = query.eq('status', filters.status)
    }

    if (filters?.limit) {
      query = query.limit(filters.limit)
    }

    const { data, error } = await query

    if (error) throw new Error(error.message)
    return data
  }

  // Other methods...
}
```

### Service Layer Pattern

```typescript
// Business logic separated from data access
class MarketService {
  constructor(private marketRepo: MarketRepository) {}

  async searchMarkets(query: string, limit: number = 10): Promise<Market[]> {
    // Business logic
    const embedding = await generateEmbedding(query)
    const results = await this.vectorSearch(embedding, limit)

    // Fetch full data
    const markets = await this.marketRepo.findByIds(results.map(r => r.id))

    // Sort by similarity
    return markets.sort((a, b) => {
      const scoreA = results.find(r => r.id === a.id)?.score || 0
      const scoreB = results.find(r => r.id === b.id)?.score || 0
      return scoreA - scoreB
    })
  }

  private async vectorSearch(embedding: number[], limit: number) {
    // Vector search implementation
  }
}
```

### Middleware Pattern

```typescript
// Request/response processing pipeline
export function withAuth(handler: NextApiHandler): NextApiHandler {
  return async (req, res) => {
    const token = req.headers.authorization?.replace('Bearer ', '')

    if (!token) {
      return res.status(401).json({ error: 'Unauthorized' })
    }

    try {
      const user = await verifyToken(token)
      req.user = user
      return handler(req, res)
    } catch (error) {
      return res.status(401).json({ error: 'Invalid token' })
    }
  }
}

// Usage
export default withAuth(async (req, res) => {
  // Handler has access to req.user
})
```

## Database Patterns

### Query Optimization

```typescript
// ✅ GOOD: Select only needed columns
const { data } = await supabase
  .from('markets')
  .select('id, name, status, volume')
  .eq('status', 'active')
  .order('volume', { ascending: false })
  .limit(10)

// ❌ BAD: Select everything
const { data } = await supabase
  .from('markets')
  .select('*')
```

### N+1 Query Prevention

```typescript
// ❌ BAD: N+1 query problem
const markets = await getMarkets()
for (const market of markets) {
  market.creator = await getUser(market.creator_id)  // N queries
}

// ✅ GOOD: Batch fetch
const markets = await getMarkets()
const creatorIds = markets.map(m => m.creator_id)
const creators = await getUsers(creatorIds)  // 1 query
const creatorMap = new Map(creators.map(c => [c.id, c]))

markets.forEach(market => {
  market.creator = creatorMap.get(market.creator_id)
})
```

### Transaction Pattern

```typescript
async function createMarketWithPosition(
  marketData: CreateMarketDto,
  positionData: CreatePositionDto
) {
  // Use Supabase transaction
  const { data, error } = await supabase.rpc('create_market_with_position', {
    market_data: marketData,
    position_data: positionData
  })

  if (error) throw new Error('Transaction failed')
  return data
}

// SQL function in Supabase
CREATE OR REPLACE FUNCTION create_market_with_position(
  market_data jsonb,
  position_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
AS $$
BEGIN
  -- Start transaction automatically
  INSERT INTO markets VALUES (market_data);
  INSERT INTO positions VALUES (position_data);
  RETURN jsonb_build_object('success', true);
EXCEPTION
  WHEN OTHERS THEN
    -- Rollback happens automatically
    RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;
```

## Caching Strategies

### Redis Caching Layer

```typescript
class CachedMarketRepository implements MarketRepository {
  constructor(
    private baseRepo: MarketRepository,
    private redis: RedisClient
  ) {}

  async findById(id: string): Promise<Market | null> {
    // Check cache first
    const cached = await this.redis.get(`market:${id}`)

    if (cached) {
      return JSON.parse(cached)
    }

    // Cache miss - fetch from database
    const market = await this.baseRepo.findById(id)

    if (market) {
      // Cache for 5 minutes
      await this.redis.setex(`market:${id}`, 300, JSON.stringify(market))
    }

    return market
  }

  async invalidateCache(id: string): Promise<void> {
    await this.redis.del(`market:${id}`)
  }
}
```

### Cache-Aside Pattern

```typescript
async function getMarketWithCache(id: string): Promise<Market> {
  const cacheKey = `market:${id}`

  // Try cache
  const cached = await redis.get(cacheKey)
  if (cached) return JSON.parse(cached)

  // Cache miss - fetch from DB
  const market = await db.markets.findUnique({ where: { id } })

  if (!market) throw new Error('Market not found')

  // Update cache
  await redis.setex(cacheKey, 300, JSON.stringify(market))

  return market
}
```

## Error Handling Patterns

### Centralized Error Handler

```typescript
class ApiError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational = true
  ) {
    super(message)
    Object.setPrototypeOf(this, ApiError.prototype)
  }
}

export function errorHandler(error: unknown, req: Request): Response {
  if (error instanceof ApiError) {
    return NextResponse.json({
      success: false,
      error: error.message
    }, { status: error.statusCode })
  }

  if (error instanceof z.ZodError) {
    return NextResponse.json({
      success: false,
      error: 'Validation failed',
      details: error.errors
    }, { status: 400 })
  }

  // Log unexpected errors
  console.error('Unexpected error:', error)

  return NextResponse.json({
    success: false,
    error: 'Internal server error'
  }, { status: 500 })
}

// Usage
export async function GET(request: Request) {
  try {
    const data = await fetchData()
    return NextResponse.json({ success: true, data })
  } catch (error) {
    return errorHandler(error, request)
  }
}
```

### Retry with Exponential Backoff

```typescript
async function fetchWithRetry<T>(
  fn: () => Promise<T>,
  maxRetries = 3
): Promise<T> {
  let lastError: Error

  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn()
    } catch (error) {
      lastError = error as Error

      if (i < maxRetries - 1) {
        // Exponential backoff: 1s, 2s, 4s
        const delay = Math.pow(2, i) * 1000
        await new Promise(resolve => setTimeout(resolve, delay))
      }
    }
  }

  throw lastError!
}

// Usage
const data = await fetchWithRetry(() => fetchFromAPI())
```

## Authentication & Authorization

### JWT Token Validation

```typescript
import jwt from 'jsonwebtoken'

interface JWTPayload {
  userId: string
  email: string
  role: 'admin' | 'user'
}

export function verifyToken(token: string): JWTPayload {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET!) as JWTPayload
    return payload
  } catch (error) {
    throw new ApiError(401, 'Invalid token')
  }
}

export async function requireAuth(request: Request) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '')

  if (!token) {
    throw new ApiError(401, 'Missing authorization token')
  }

  return verifyToken(token)
}

// Usage in API route
export async function GET(request: Request) {
  const user = await requireAuth(request)

  const data = await getDataForUser(user.userId)

  return NextResponse.json({ success: true, data })
}
```

### Role-Based Access Control

```typescript
type Permission = 'read' | 'write' | 'delete' | 'admin'

interface User {
  id: string
  role: 'admin' | 'moderator' | 'user'
}

const rolePermissions: Record<User['role'], Permission[]> = {
  admin: ['read', 'write', 'delete', 'admin'],
  moderator: ['read', 'write', 'delete'],
  user: ['read', 'write']
}

export function hasPermission(user: User, permission: Permission): boolean {
  return rolePermissions[user.role].includes(permission)
}

export function requirePermission(permission: Permission) {
  return (handler: (request: Request, user: User) => Promise<Response>) => {
    return async (request: Request) => {
      const user = await requireAuth(request)

      if (!hasPermission(user, permission)) {
        throw new ApiError(403, 'Insufficient permissions')
      }

      return handler(request, user)
    }
  }
}

// Usage - HOF wraps the handler
export const DELETE = requirePermission('delete')(
  async (request: Request, user: User) => {
    // Handler receives authenticated user with verified permission
    return new Response('Deleted', { status: 200 })
  }
)
```

## Rate Limiting

### Simple In-Memory Rate Limiter

```typescript
class RateLimiter {
  private requests = new Map<string, number[]>()

  async checkLimit(
    identifier: string,
    maxRequests: number,
    windowMs: number
  ): Promise<boolean> {
    const now = Date.now()
    const requests = this.requests.get(identifier) || []

    // Remove old requests outside window
    const recentRequests = requests.filter(time => now - time < windowMs)

    if (recentRequests.length >= maxRequests) {
      return false  // Rate limit exceeded
    }

    // Add current request
    recentRequests.push(now)
    this.requests.set(identifier, recentRequests)

    return true
  }
}

const limiter = new RateLimiter()

export async function GET(request: Request) {
  const ip = request.headers.get('x-forwarded-for') || 'unknown'

  const allowed = await limiter.checkLimit(ip, 100, 60000)  // 100 req/min

  if (!allowed) {
    return NextResponse.json({
      error: 'Rate limit exceeded'
    }, { status: 429 })
  }

  // Continue with request
}
```

## Background Jobs & Queues

### Simple Queue Pattern

```typescript
class JobQueue<T> {
  private queue: T[] = []
  private processing = false

  async add(job: T): Promise<void> {
    this.queue.push(job)

    if (!this.processing) {
      this.process()
    }
  }

  private async process(): Promise<void> {
    this.processing = true

    while (this.queue.length > 0) {
      const job = this.queue.shift()!

      try {
        await this.execute(job)
      } catch (error) {
        console.error('Job failed:', error)
      }
    }

    this.processing = false
  }

  private async execute(job: T): Promise<void> {
    // Job execution logic
  }
}

// Usage for indexing markets
interface IndexJob {
  marketId: string
}

const indexQueue = new JobQueue<IndexJob>()

export async function POST(request: Request) {
  const { marketId } = await request.json()

  // Add to queue instead of blocking
  await indexQueue.add({ marketId })

  return NextResponse.json({ success: true, message: 'Job queued' })
}
```

## Logging & Monitoring

### Structured Logging

```typescript
interface LogContext {
  userId?: string
  requestId?: string
  method?: string
  path?: string
  [key: string]: unknown
}

class Logger {
  log(level: 'info' | 'warn' | 'error', message: string, context?: LogContext) {
    const entry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      ...context
    }

    console.log(JSON.stringify(entry))
  }

  info(message: string, context?: LogContext) {
    this.log('info', message, context)
  }

  warn(message: string, context?: LogContext) {
    this.log('warn', message, context)
  }

  error(message: string, error: Error, context?: LogContext) {
    this.log('error', message, {
      ...context,
      error: error.message,
      stack: error.stack
    })
  }
}

const logger = new Logger()

// Usage
export async function GET(request: Request) {
  const requestId = crypto.randomUUID()

  logger.info('Fetching markets', {
    requestId,
    method: 'GET',
    path: '/api/markets'
  })

  try {
    const markets = await fetchMarkets()
    return NextResponse.json({ success: true, data: markets })
  } catch (error) {
    logger.error('Failed to fetch markets', error as Error, { requestId })
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
```

**Remember**: Backend patterns enable scalable, maintainable server-side applications. Choose patterns that fit your complexity level.

---

## dcop tRPC Patterns

Project-specific conventions for the dcop ReadyMix Copilot backend. These take precedence over the generic patterns above when working in this codebase.

### Architecture Overview

```
packages/types/src/<entity>-schemas.ts   → Zod schemas + inferred types
packages/types/src/entities.ts           → Entity interfaces
packages/db/src/schema/core.ts           → Drizzle pgTable definitions
packages/db/src/repositories/<entity>.ts → Repository factory (plain objects, not classes)
packages/db/src/repositories/mappers.ts  → Shared DB→entity mappers + ListOptions
apps/api/src/lib/trpc.ts                 → tRPC init, procedure builders, auth middleware
apps/api/src/lib/id.ts                   → generateId(prefix)
apps/api/src/lib/errors.ts              → throwNotFound, handleUniqueConstraint, assertTenantOwnership
apps/api/src/lib/pagination.ts           → paginationInput, paginate()
apps/api/src/routers/<entity>.ts         → One file per domain router
apps/api/src/routers/index.ts            → Merges all sub-routers, exports appRouter
apps/api/src/context.ts                  → Creates repositories, injects into tRPC context
apps/web/src/hooks/use-<entity>.ts       → Frontend hook per entity
```

### Repository Factory Pattern

Repositories are plain-object factories, not classes. Every tenant-scoped method includes `tenantId` in the WHERE clause.

```typescript
// packages/db/src/repositories/<entity>.ts
import { and, asc, eq, gt, isNull } from "drizzle-orm";
import type { Entity, EntityCreateInput, EntityUpdateInput } from "@dcop/types";
import { requireDatabase, type DatabaseClients } from "../client";
import { entities } from "../schema";
import type { ListOptions } from "./mappers";

function mapEntity(row: typeof entities.$inferSelect): Entity {
  return { /* map all fields, cast enums with `as Entity["field"]` */ };
}

export interface EntityRepository {
  getById(id: string, tenantId: string): Promise<Entity | null>;
  listByTenant(tenantId: string, options?: ListOptions): Promise<Entity[]>;
  create(id: string, tenantId: string, data: EntityCreateInput): Promise<Entity>;
  update(id: string, tenantId: string, data: EntityUpdateInput): Promise<Entity | null>;
  softDelete(id: string, tenantId: string): Promise<boolean>;
}

export function createEntityRepository(clients: DatabaseClients): EntityRepository {
  return {
    async getById(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db.select().from(entities)
        .where(and(eq(entities.id, id), eq(entities.tenantId, tenantId), isNull(entities.deletedAt)))
        .limit(1);
      return row ? mapEntity(row) : null;
    },

    async listByTenant(tenantId, options) {
      const db = requireDatabase(clients);
      const conditions = [eq(entities.tenantId, tenantId), isNull(entities.deletedAt)];
      if (options?.cursor) conditions.push(gt(entities.id, options.cursor));
      let query = db.select().from(entities)
        .where(and(...conditions))
        .orderBy(asc(entities.name));
      if (options?.limit) query = query.limit(options.limit + 1) as typeof query;
      const rows = await query;
      return rows.map(mapEntity);
    },

    async create(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db.insert(entities)
        .values({ id, tenantId, ...data })
        .returning();
      return mapEntity(row);
    },

    async update(id, tenantId, data) {
      const db = requireDatabase(clients);
      const [row] = await db.update(entities)
        .set({ ...data, updatedAt: new Date() })
        .where(and(eq(entities.id, id), eq(entities.tenantId, tenantId), isNull(entities.deletedAt)))
        .returning();
      return row ? mapEntity(row) : null;
    },

    async softDelete(id, tenantId) {
      const db = requireDatabase(clients);
      const [row] = await db.update(entities)
        .set({ deletedAt: new Date(), updatedAt: new Date() })
        .where(and(eq(entities.id, id), eq(entities.tenantId, tenantId), isNull(entities.deletedAt)))
        .returning();
      return !!row;
    },
  };
}
```

### Router File Template

One file per entity domain. Uses procedure builders from `lib/trpc.ts`.

```typescript
// apps/api/src/routers/<entity>.ts
import { entityCreateSchema, entityUpdateSchema } from "@dcop/types";
import { z } from "zod";
import { router, authedProcedure, dispatcherProcedure } from "../lib/trpc";
import { generateId } from "../lib/id";
import { throwNotFound, handleUniqueConstraint } from "../lib/errors";
import { paginationInput, paginate } from "../lib/pagination";

export const entityRouter = router({
  list: authedProcedure.query(({ ctx }) =>
    ctx.repositories.entity.listByTenant(ctx.tenantId)),

  listPaginated: authedProcedure
    .input(paginationInput)
    .query(async ({ ctx, input }) => {
      const rows = await ctx.repositories.entity.listByTenant(ctx.tenantId, input);
      return paginate(rows, input.limit);
    }),

  getById: authedProcedure
    .input(z.object({ entityId: z.string() }))
    .query(async ({ ctx, input }) => {
      const entity = await ctx.repositories.entity.getById(input.entityId, ctx.tenantId);
      if (!entity) throwNotFound("Entity", input.entityId);
      return entity;
    }),

  create: dispatcherProcedure
    .input(entityCreateSchema)
    .mutation(async ({ ctx, input }) => {
      try {
        const id = generateId("ent");
        return await ctx.repositories.entity.create(id, ctx.tenantId, input);
      } catch (err) {
        handleUniqueConstraint(err, "Entity with this identifier already exists.");
      }
    }),

  update: dispatcherProcedure
    .input(z.object({ entityId: z.string() }).merge(entityUpdateSchema))
    .mutation(async ({ ctx, input }) => {
      const { entityId, ...data } = input;
      const updated = await ctx.repositories.entity.update(entityId, ctx.tenantId, data);
      if (!updated) throwNotFound("Entity", entityId);
      return updated;
    }),
});
```

### Authorization Procedure Builders

```
publicProcedure      — No auth (system.status, tracking)
authedProcedure      — Requires ctx.user + ctx.membership (all reads)
dispatcherProcedure  — Requires dispatcher+ role (config mutations)
adminProcedure       — Requires admin+ role (tenant/user/membership mutations)
```

Role hierarchy: `owner > admin > dispatcher > plant_manager > driver > viewer`

### ID Generation

```typescript
import { generateId } from "../lib/id";
const id = generateId("area"); // → "area_a1b2c3d4e5f6g7h8"
// Prefixes: "area", "plant", "truck", "wkr", "usr", "mem", "tkt"
```

### Error Helpers

```typescript
throwNotFound("Entity", id)              // → TRPCError NOT_FOUND
handleUniqueConstraint(err, msg)         // unique violation → CONFLICT
assertTenantOwnership(entity, tenantId, name, id) // exists + belongs to tenant
```

### Foreign Key & Cross-Entity Validation

When a Zod schema includes a reference to another entity, the **router** MUST validate that reference exists before create/update. Validate in the router, not the repository (keeps repos as pure data access).

```typescript
// Single FK reference
if (input.relatedEntityId) {
  const ref = await ctx.repositories.relatedEntity.getById(input.relatedEntityId, ctx.tenantId);
  if (!ref) throw new TRPCError({ code: "BAD_REQUEST", message: `RelatedEntity ${input.relatedEntityId} not found.` });
}

// Array of FK references
if (input.relatedIds?.length) {
  for (const refId of input.relatedIds) {
    const ref = await ctx.repositories.related.getById(refId, ctx.tenantId);
    if (!ref) throw new TRPCError({ code: "BAD_REQUEST", message: `Related ${refId} not found.` });
  }
}
```

Apply to **both** create and update mutations. See `entity-crud-template` skill for the full template.

### Pagination

```typescript
// paginationInput = { cursor?: string, limit: number (1-100, default 50) }
// paginate(rows, limit) → { items: T[], nextCursor: string | null }
// Repository fetches limit+1 rows; paginate() slices and determines nextCursor
```

### Zod Schema Conventions

- Create schemas: required fields explicit, optionals use `.nullable().optional()`
- Update schemas: `.partial()` of create schema
- String `.max()` limits: names(255), descriptions(1000), emails(320), phones(30), URLs(2048), externalIds(100)
- Enum fields use separate `z.enum()` schemas
- Export inferred types: `type EntityCreateInput = z.infer<typeof entityCreateSchema>`

### Update Pattern

Always use spread — safe because Zod schemas only allow config fields:
```typescript
.set({ ...data, updatedAt: new Date() })
```

### Timezone Rules (CRITICAL)

1. **All timestamps are UTC.** Use `TIMESTAMP WITH TIME ZONE` (Drizzle `timestamp({ withTimezone: true })`). PostgreSQL stores these in UTC regardless of the session timezone.

2. **Calendar dates are plain strings.** `deliveryDate` uses Drizzle `date({ mode: "string" })` → stored as `DATE` in PostgreSQL, returned as `YYYY-MM-DD` string. No timezone conversion needed.

3. **The API does NOT transform timezones.** UTC in, UTC out. The frontend handles conversion to the tenant's IANA timezone for display and input.

4. **Tenant timezone is stored as `tenants.timezone`** (IANA string like `"America/Chicago"`). Plants may have their own `plants.timezone` override.

5. **Backend date-scoped queries use string comparison.** Since `deliveryDate` is a `DATE` column in string mode, queries use `gte(orders.deliveryDate, startDate)` and `lte(orders.deliveryDate, endDate)` where both are `YYYY-MM-DD` strings.

6. **When the backend needs "today" in a timezone** (e.g., `ticket.listToday`), use Luxon:
```typescript
import { DateTime } from "luxon";
const todayStr = DateTime.now().setZone(timezone).toISODate(); // "2026-03-16"
```
NEVER use `new Date().toISOString().slice(0, 10)` — this gives UTC date, not the plant's local date.
