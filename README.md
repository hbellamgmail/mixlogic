# Dcop

`dcop` is the initial monorepo scaffold for the ready-mix dispatch intelligence platform described in [`docs/`](./docs).

## Workspace

- `apps/api`: Hono + tRPC + WebSocket shell
- `apps/worker`: adapter manager and event-processing shell
- `apps/web`: Vite + React route shells for dispatcher, admin, GM, and tracking
- `packages/types`: shared domain contracts
- `packages/db`: Drizzle scaffolding and schema placeholders
- `packages/adapters`: base adapter runtime and registry
- `packages/copilot`: rules-engine and scheduled-job placeholders
- `packages/shared`: shared env, logging, and utility helpers
- `sst.config.ts`: AWS infrastructure scaffold aligned to the docs

## Scripts

- `pnpm install`
- `pnpm typecheck`
- `pnpm build`
- `pnpm harness`
- `pnpm dev`
- `pnpm dev:local`

## Local Startup

Use `pnpm dev:local` to:

- create `.env` from `.env.example` if needed
- start the local Postgres container
- run migrations
- reseed the demo tenant
- launch the API and web servers together

Postgres stays running after you stop the app processes. Use `pnpm db:down` when you want to stop the container.

## Harness Engineering

This repo now uses a harness-first pattern for copilot work:

- repository context lives in [`AGENTS.md`](./AGENTS.md)
- decision rules live in [`packages/copilot`](./packages/copilot)
- deterministic scenarios and checks run via `pnpm harness`
- API demo suggestions are derived from the same shared fixtures and rules

See [`docs/harness-engineering.md`](./docs/harness-engineering.md) for the operational model.

## Docs

The source design material lives in [`docs/adapter-design.ts`](./docs/adapter-design.ts), [`docs/adapter-layer-production.ts`](./docs/adapter-layer-production.ts), [`docs/api-server-explained.ts`](./docs/api-server-explained.ts), [`docs/sst-config.ts`](./docs/sst-config.ts), and [`docs/readymix-copilot-spec.docx`](./docs/readymix-copilot-spec.docx).
