# Contributing to dcop (DispatchIQ)

New here? Start with **[HANDOVER.md](./HANDOVER.md)** — it gets you running in 5 minutes
(no accounts needed) and explains dev-mode auth. For the product/architecture overview see
**[README.md](./README.md)**.

## Local setup (short version)

```bash
cp .env.example .env
pnpm install
pnpm db:reset        # Docker Postgres → migrate → seed demo tenant
pnpm dev             # API :3000, worker, web :5173
```

## Before you push

Run the same gates CI runs (`.github/workflows/ci.yml`):

```bash
pnpm typecheck       # all packages
pnpm build
pnpm test            # unit tests (no DB)
pnpm db:up && pnpm test:db   # repository integration tests (needs Postgres)
pnpm harness         # copilot rule scenarios — required for copilot/rules changes
pnpm design:check    # web design-token linter (advisory today)
```

`pnpm check` runs typecheck + design:check + build + harness in one shot.

## Conventions

- **Authorization:** always check `canAccess(session, resource, action)` (from `@dcop/shared`)
  or use `permissionProcedure(resource, action)` in routers. **Never** branch on role names.
  Destructive deletes require the `"delete"` action, not `"write"`.
- **Validation:** define inputs as Zod schemas in `@dcop/types`; routers validate with them.
- **Copilot logic is harness-first:** put thresholds/rules in
  `packages/copilot/src/default-rules.ts`, fixtures in `scenarios.ts`, and run `pnpm harness`
  before wiring alerts into API/worker/UI. See [docs/harness-engineering.md](./docs/harness-engineering.md).
- **Web styling:** use semantic design tokens (e.g. `bg-surface-panel`), not hex literals or
  arbitrary Tailwind values (`text-[10px]`, `bg-black/80`). `pnpm design:check` enforces this.
  See [docs/ui-system.md](./docs/ui-system.md).
- **Tests:** router tests mock a `Context` and use `router.createCaller(ctx)` (see
  `apps/api/src/routers/worker.test.ts`); repository tests use a real DB via
  `createDatabaseClients` (see `packages/db/src/repositories/price-rules.test.ts`).
- **Commits:** Conventional-Commits style (`feat:`, `fix:`, `chore:`, `refactor:`, `test:`,
  `docs:`). Keep commits focused.

## Adding a new entity (CRUD)

Follow the established pattern: schema in `@dcop/types` → table in
`packages/db/src/schema/core.ts` → repository in `packages/db/src/repositories/` → router in
`apps/api/src/routers/` (registered in `routers/index.ts`) → hook + page in `apps/web/src/`.
The `entity-crud-template` skill (`.agents/skills/entity-crud-template/`) has the full checklist.

## Deploying

Infrastructure is SST on AWS (`sst.config.ts`). See [docs/sst-deploy-guide.md](./docs/sst-deploy-guide.md).
