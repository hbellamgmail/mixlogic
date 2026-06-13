# DispatchIQ (`dcop`)

AI-native **dispatch intelligence** for ready-mix concrete and asphalt producers.

DispatchIQ sits on top of a producer's existing dispatch, batch-plant, GPS, CRM, QC,
and accounting systems, normalizes them into one live operating model, and layers
deterministic rules plus asynchronous LLM reasoning on top — surfaced to dispatchers
as an exception-first board with an approve/edit/dismiss copilot.

> Taking over this codebase? Read **[HANDOVER.md](./HANDOVER.md)** first.

---

## Quick start (local demo — no auth, no cloud accounts)

You need **Node 22+**, **pnpm 10+**, and **Docker** (for local Postgres). You do **not**
need a WorkOS account, AWS, or any API keys to run the demo.

```bash
git clone <repo-url> dcop && cd dcop
cp .env.example .env          # the example is intentionally WorkOS-free
pnpm install
open -a Docker                # start Docker Desktop if it isn't running
pnpm db:reset                 # create the DB, run migrations, seed the demo tenant
pnpm dev                      # start API (:3000), worker, and web (:5173)
```

Open **http://localhost:5173**. You'll land in the app **already signed in** — no login
screen — as the seeded admin. See [Authentication](#authentication) for why and how.

---

## Demo users (dev mode)

In dev mode the sidebar shows a **user switcher** that swaps the signed-in user instantly
(no password). These are seeded by `pnpm db:seed`:

| User | Email | Role | What they can do |
|------|-------|------|------------------|
| **Maria Santos** | `admin@demo.dcop.dev` | Owner / Admin | Everything (the default initial user) |
| Jake Morrison | `dispatch@demo.dcop.dev` | Dispatcher | Dispatch board, orders, tickets |
| Ray Chen | `plant@demo.dcop.dev` | Plant Manager | Plant ops, scoped to their plant |
| Carlos Rivera | `driver@demo.dcop.dev` | Driver | Read-only driver view |
| Sarah Kim | `viewer@demo.dcop.dev` | Viewer | Read-only |

**Your initial user is `admin@demo.dcop.dev` (Maria Santos)** — the web client defaults to it,
so the app opens fully authorized. Use the switcher to demo how the UI changes per role.

---

## Architecture

A pnpm + Turbo monorepo: three runtimes on top of five shared packages.

```
apps/
  api/      Hono + tRPC + WebSocket. Serves the web app, runs the synchronous
            copilot rules layer, reads Postgres. One router per entity.
  worker/   Per-tenant adapter manager. Polls/receives external-system updates,
            writes live state. (Intentionally thin today — see HANDOVER.)
  web/      Vite + React. Dispatcher, plant, GM, admin, and customer views.

packages/
  types/    Zod schemas + view-model types — the shared contract. Foundation.
  db/       Drizzle schema + repositories (the only code that touches Postgres).
  shared/   RBAC, logging, env helpers, constants.
  adapters/ Vendor integration runtime (base adapter, registry, circuit breaker).
  copilot/  Deterministic rules engine + eval harness + scheduled jobs.
```

Dependency direction is one-way: `types` → `db`/`shared`/`adapters` → `copilot` → apps.
See [docs/](./docs) for the spec, ERD, and design notes.

---

## Authentication

Auth has two modes, switched by `NODE_ENV`:

- **Development (default):** WorkOS is **optional and dormant**. The web client sends an
  `x-dev-user-email` header; the API resolves that seeded user directly — no login, no
  cookies, no external calls. This is what powers the demo and the user switcher. The
  header path is hard-gated to non-production and cannot be used in prod.
- **Production:** real **WorkOS AuthKit** (hosted login) with sealed-session cookies,
  invite-only provisioning, multi-tenant membership resolution, and RBAC. Requires the
  `WORKOS_*` env vars; the API refuses to boot in production without them.

A new owner who doesn't want WorkOS can run and demo indefinitely in dev mode, and swap
the provider later — the auth seam is small and isolated (`apps/api/src/lib/workos.ts`,
the `/auth/*` routes, and one block in `apps/api/src/context.ts`). Details in
[HANDOVER.md](./HANDOVER.md).

---

## Scripts

| Command | What it does |
|---------|--------------|
| `pnpm dev` | Start API + worker + web together (Turbo, parallel) |
| `pnpm dev:local` | One-shot: create `.env`, start Postgres, migrate, seed, then `dev` |
| `pnpm db:reset` | Drop + recreate the DB, migrate, and reseed the demo tenant |
| `pnpm db:up` / `db:down` | Start / stop the local Postgres container |
| `pnpm db:migrate` / `db:seed` | Run migrations / seed independently |
| `pnpm test` | Unit tests (no database required) |
| `pnpm test:db` | Repository tests (requires `pnpm db:up`) |
| `pnpm typecheck` | Type-check every workspace |
| `pnpm build` | Build all apps and packages |
| `pnpm harness` | Run the copilot scenario eval harness |
| `pnpm design:check` | Lint the web app for design-token compliance |

---

## Environment

`.env.example` is the source of truth and runs the full local demo as-is. Everything
beyond Postgres is optional in dev:

- `DATABASE_URL` — local Postgres (defaults to the docker-compose credentials)
- `REDIS_URL`, `EVENT_QUEUE_URL`, `EVENT_ARCHIVE_BUCKET` — empty locally; only used in cloud
- `AI_GATEWAY_API_KEY` / `AI_GATEWAY_MODEL` — for the async LLM reasoning layer (optional)
- `WORKOS_*` — production auth only; leave unset for dev (see [Authentication](#authentication))

---

## Copilot (harness-first development)

Copilot decision logic is developed harness-first:

- operational thresholds and rules live in `packages/copilot/src/default-rules.ts`
- fixtures and expected outcomes live in `packages/copilot/src/scenarios.ts`
- `pnpm harness` runs the deterministic scenario evals

See [docs/harness-engineering.md](./docs/harness-engineering.md) for the operating model.

---

## Docs

- **[HANDOVER.md](./HANDOVER.md)** — start here if you're taking over the project
- [docs/](./docs) — product spec, ERD (`erd.dbml`), adapter & SST design, lifecycle notes
- [AGENTS.md](./AGENTS.md) — repository conventions and the project-local skill set
