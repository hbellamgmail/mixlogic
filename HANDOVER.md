# Project Handover — DispatchIQ (`dcop`)

This document is for whoever is taking over the project. It explains how to get it
running, how authentication works (and how to run with **no auth at all**), what is
production-ready versus still thin, and the known gaps worth knowing before you build on it.

For the product overview and architecture, see [README.md](./README.md).

---

## 1. Get it running in 5 minutes (no accounts needed)

You need **Node 22+**, **pnpm 10+**, and **Docker Desktop**. Nothing else — no WorkOS,
no AWS, no API keys.

```bash
cp .env.example .env     # already WorkOS-free
pnpm install
open -a Docker           # if Docker isn't already running
pnpm db:reset            # create DB, run all migrations, seed the demo tenant
pnpm dev                 # API :3000, worker, web :5173
```

Open **http://localhost:5173** — the app loads **already signed in**. If anything fails,
it's almost always Docker not running (`pnpm db:reset` can't reach Postgres).

---

## 2. How dev mode and your initial user work

This is the part to understand for demos and day-to-day work.

### You are signed in automatically — here's why

There is **no login screen in development**. The web client always sends an
`x-dev-user-email` HTTP header (default: `admin@demo.dcop.dev`). The API sees that header,
looks the user up in the seeded database, and treats the request as authenticated — no
password, no cookie, no WorkOS call.

- **Your initial user is `admin@demo.dcop.dev` → Maria Santos, "owner" role, full permissions.**
  That default lives in `apps/web/src/lib/trpc.ts` (`currentDevEmail`).
- The API side that honors the header is in `apps/api/src/context.ts` (the
  `x-dev-user-email` block). It is **hard-gated to `NODE_ENV !== "production"`** — it does
  nothing in a production build, so it is not a security hole.

### Switching users (to show off roles)

The sidebar (dev builds only) has a **user switcher** — `apps/web/src/components/dev-user-switcher.tsx`.
Click it to instantly become any seeded user. Watch the navigation and action buttons
change as permissions shrink:

| Email | User | Role | Effective permissions |
|-------|------|------|----------------------|
| `admin@demo.dcop.dev` | Maria Santos | Owner | 14 resources (everything) |
| `dispatch@demo.dcop.dev` | Jake Morrison | Dispatcher | 12 resources |
| `plant@demo.dcop.dev` | Ray Chen | Plant Manager | scoped to a plant |
| `driver@demo.dcop.dev` | Carlos Rivera | Driver | 3 resources (read-only) |
| `viewer@demo.dcop.dev` | Sarah Kim | Viewer | read-only |

(Verified live: hitting `GET /trpc/user.me` with each header returns that user with the
permission counts above — RBAC is fully wired even in dev mode.)

### Resetting demo data

`pnpm db:reset` wipes and reseeds everything. Safe to run any time the data gets messy.

---

## 3. Authentication in depth (and how to drop WorkOS)

Production uses **WorkOS AuthKit**. You do **not** have to keep it.

| | Development | Production |
|---|---|---|
| Trigger | `NODE_ENV` ≠ production | `NODE_ENV=production` |
| Mechanism | `x-dev-user-email` header → seeded user | WorkOS hosted login → sealed-session cookie |
| Setup | none | `WORKOS_*` env vars (API refuses to boot without them) |
| Login screen | none (auto) | WorkOS AuthKit |

**To keep demoing without WorkOS:** do nothing. Stay in dev mode. WorkOS code never runs.

**To replace WorkOS later** (e.g. with Clerk, Auth0, Supabase Auth, or email/password):
the surface area is small and isolated —
- `apps/api/src/lib/workos.ts` — all provider calls
- the `/auth/login`, `/auth/callback`, `/auth/logout` routes in `apps/api/src/index.ts`
- one ~20-line block in `apps/api/src/context.ts` that loads the session from the cookie

Everything downstream — user provisioning, tenant memberships, RBAC, the session shape —
is provider-agnostic. You'd swap the identity provider and keep the rest.

---

## 4. What's solid vs. what's thin

Be calibrated about where the maturity is.

**Production-quality (real logic, tested):**
- Web UI — ~30 feature pages, design system, the landing page
- API — ~20 tRPC routers (one per domain entity), ticket state machine, order→ticket→billing sync, pricing engine
- RBAC — roles, permissions, plant scoping, audit logging
- Multi-tenancy + platform admin (cross-tenant)
- Copilot rules engine + scenario eval harness (`pnpm harness`)
- Database — 40+ migrations, 30+ repositories, seed data

**Thin / early (know this before you rely on it):**
- **`apps/worker` + `packages/adapters`** — the ingestion layer is a skeleton (a stub
  adapter, a manager, a registry). The hard part of the product — reliably normalizing
  the six external vendor system types — is **not built yet**. This is the biggest gap
  between the polished UI/API and a shippable product.
- **LLM reasoning layer** — wired for an AI gateway but optional; the synchronous rules
  layer is what's actually doing the work today.

---

## 5. Tests

```bash
pnpm test       # unit tests (routers, schemas, RBAC) — no database needed
pnpm test:db    # repository integration tests — requires `pnpm db:up` first
```

**CI runs both** — `.github/workflows/ci.yml` has a `test` job that runs `pnpm test` plus
`pnpm test:db` against a Postgres service, alongside the typecheck / build / harness job.

---

## 6. Known gaps & follow-ups

Ordered roughly by impact:

1. **Worker/adapter layer is a skeleton** (see §4) — the main build-out ahead.
2. **59 Dependabot alerts** on GitHub (15 high) — dependency updates are queued as
   Dependabot PRs but unmerged. Triage them.
3. **`pnpm design:check` fails** — ~38 design-token violations remain in app components
   (arbitrary `text-[10px]` sizes, `bg-black/80` overlays). The landing page is clean (0).
   Not in CI, so it's advisory today.
4. **`DEMO_URL` is a placeholder** — `apps/web/src/pages/landing/components/landing-header.tsx`
   points at a stub Calendly link. Swap before any real marketing traffic.
5. **Several stale branches** — a few unmerged `codex/*` and `fix/*` branches remain
   locally and on origin; prune once you've confirmed they're not needed.
6. **Repository-layer test coverage** — the tRPC routers now have permission/guard tests,
   but the ~25 DB repositories still lack integration tests. The pattern exists
   (`packages/db/src/repositories/price-rules.test.ts`); a focused repo-test pass is a good
   next step (CI already runs `pnpm test:db` against Postgres).

---

## 7. Deploying (when you get there)

Infrastructure is defined with **SST** on AWS (`sst.config.ts`). Production requires:
`DATABASE_URL`, `REDIS_URL`, the `WORKOS_*` vars, and the AI gateway keys. See
[docs/sst-deploy-guide.md](./docs/sst-deploy-guide.md). `sst-env.d.ts` is generated by
SST and is gitignored — it regenerates on `sst dev` / `sst deploy`.

---

## 8. Repo cleanup state (as handed over)

Done in the handoff pass: removed the dead mock-data layer and obsolete logo assets,
stopped tracking the generated `sst-env.d.ts`, pruned stale worktrees and merged
branches, added real `pnpm test` / `test:db` scripts, and rewrote the README + this doc.
The repo typechecks, builds, and passes unit + DB tests as handed over.

---

## 9. Intentional placeholders & naming conventions

Surfaces that are **deliberately** incomplete (not bugs):
- **Connectors page** (`/connectors`) renders a "coming soon" placeholder.
- **Billing self-serve** — the "Manage Subscription" button is disabled (contact-support
  copy); Stripe wiring exists but self-serve plan changes are deferred.
- **Platform admin** — the "Users" and "Audit" nav items are gated with a "Soon" badge.

Naming that looks odd but is intentional and consistent end-to-end:
- The **`drivers`** RBAC resource powers the **Workforce** page (all workers — drivers,
  mechanics, yard — not only truck drivers).
- **Extras** ride the **`pricing`** resource (commercial fees); **additives** ride the
  **`materials`** resource (batch admixtures). See the inline note in `apps/web/src/App.tsx`.
