# Project Instructions for dcop

## Project Context

`dcop` is the ReadyMix Copilot project: an AI-native dispatch intelligence layer for ready-mix concrete operators.

Primary local references:
- `docs/readymix-copilot-spec.docx`
- `docs/adapter-design.ts`
- `docs/api-server-explained.ts`
- `docs/sst-config.ts`

Prefer those docs over generic assumptions when reasoning about product behavior, runtime boundaries, or roadmap sequencing.

## Skills

Only the following project-local skills are enabled for this repository:

- `readymix-copilot-domain`: Local product model, runtime architecture, autonomy phases, and operating constraints. (file: `.agents/skills/readymix-copilot-domain/SKILL.md`)
- `dispatch-exception-management`: Exception-first workflows for truck, ticket, plant, and customer-impacting issues. (file: `.agents/skills/dispatch-exception-management/SKILL.md`)
- `api-design`: API shape, resource boundaries, and contract design. (file: `.agents/skills/api-design/SKILL.md`)
- `backend-patterns`: Backend architecture, caching, repositories, jobs, and validation. (file: `.agents/skills/backend-patterns/SKILL.md`)
- `entity-crud-template`: Step-by-step checklist and templates for adding a new CRUD entity across schema, API, and frontend layers. (file: `.agents/skills/entity-crud-template/SKILL.md`)
- `frontend-patterns`: React UI and client-state patterns for dispatcher and customer surfaces. (file: `.agents/skills/frontend-patterns/SKILL.md`)
- `security-review`: Security checklist for app, data, and integration changes. (file: `.agents/skills/security-review/SKILL.md`)
- `eval-harness`: Eval-driven development for copilot and agent behavior. (file: `.agents/skills/eval-harness/SKILL.md`)
- `claude-api`: Anthropic Claude API implementation patterns for the asynchronous reasoning layer. (file: `.agents/skills/claude-api/SKILL.md`)
- `production-scheduling`: Scheduling and bottleneck management patterns relevant to plant and dispatch optimization. (file: `.agents/skills/production-scheduling/SKILL.md`)
- `inventory-demand-planning`: Demand, replenishment, and material planning patterns relevant to plant inventory and forecasting. (file: `.agents/skills/inventory-demand-planning/SKILL.md`)
- `daily-review`: Scheduled repo-wide audit workflow for deep changed-line review and automated reporting. (file: `.agents/skills/daily-review/SKILL.md`)
- `investigate`: Root-cause-first debugging workflow for cross-system dispatch and adapter issues. (file: `.agents/skills/investigate/SKILL.md`)
- `review`: Pre-landing audit workflow focused on production-breaking logic bugs and completeness gaps. (file: `.agents/skills/review/SKILL.md`)
- `ship`: Release workflow for sync, verification, and PR preparation. (file: `.agents/skills/ship/SKILL.md`)

## How to Use Skills

- Trigger a skill when the user names it or the task clearly matches its scope.
- Use the minimal set that fits the task.
- Start with `readymix-copilot-domain` for any local product or architecture task.
- Pair `readymix-copilot-domain` with `dispatch-exception-management` for operational decision flows.
- Pair `readymix-copilot-domain` with `eval-harness` for copilot-quality or prediction-accuracy work.
- Use `investigate` for cross-system debugging before attempting a fix.
- Use `review` for pre-landing code audit and `ship` for release/PR preparation.
- Use `daily-review` only for scheduled or automation-driven repo-wide audits.
- Do not pull in unrelated ECC skills unless the user explicitly asks for them.

## Cross-Tool Consistency

- `.agents/skills/` is the canonical shared catalog.
- `.claude/skills/` mirrors the same subset for Claude Code.
- When adding or removing a skill, update `AGENTS.md`, `CLAUDE.md`, and the mirrored `.claude/skills/` copy in the same change.

## Deployment Safety

- The default deployment target for this repository is `dev`.
- This project is not considered production-ready by default. Do not deploy `prod` unless the user explicitly says `deploy to prod` in the current conversation.
- Do not create ad hoc SST stages such as `feature-*` unless the user explicitly asks for that exact stage. Every stage provisions real AWS infrastructure and incurs cost.
- When a user asks to "deploy" without naming a stage, deploy `dev`.
- Before any deploy, verify the intended stage and keep the deploy scoped to that stage only.
- If a mistaken deploy starts, stop it immediately and verify AWS resources by `sst:app` and `sst:stage` tags before attempting cleanup.
- Treat `prod` cleanup as high risk because `sst.config.ts` uses `removal: "retain"` for `prod`; verify what was actually created before removing anything.

## Harness Workflow

Use harness-first development for copilot logic.

1. Put operational thresholds and rule behavior in `packages/copilot/src/default-rules.ts`.
2. Keep deterministic fixtures in `packages/copilot/src/scenarios.ts`.
3. Reuse the shared scenario builders from app shells instead of hardcoding duplicate suggestions.
4. Run `pnpm harness` after copilot changes and before wiring new alerts into UI or worker flows.

## Copilot Invariants

- Suggestions must include explainable `reasoning`, `confidence`, and related entities.
- Rule logic should rely on explicit inputs such as `now`, shared fixtures, and typed contracts rather than implicit wall-clock behavior.
- Add a quiet scenario whenever a new rule could create noisy false positives.

## Frontend Style System

- `apps/web/src/theme/tokens.css` is the only place that may define raw visual values such as palette colors, gradients, radii, and shadow literals.
- Frontend code must use semantic Tailwind utilities such as `bg-surface-panel`, `text-ink-secondary`, `border-stroke-subtle`, `rounded-panel`, and `bg-app`.
- Page and route files own layout composition only; shared UI primitives own surfaces, borders, and visual tone.
- Do not use raw palette utilities, arbitrary visual utilities, or `white`/`black` opacity utilities in `apps/web/src`.
- Run `pnpm --filter @dcop/web design:check` before considering frontend styling work complete.

## Frontend Architecture

- Feature folder convention: `pages/<feature>/<feature>-page.tsx` owns the route; sub-components live in `pages/<feature>/components/`.
- View-model types only: components import from `@dcop/types` view-model interfaces (`JobViewModel`, `SuggestionViewModel`, etc.), never raw domain types.
- Self-contained pages: each page calls `useMockData()` and `useCopilotDecisions()` internally. No prop drilling through the router.
- `App.tsx` is a thin route map (~30 lines). Do not add component logic or state to it.
- Shared components in `components/shared/` use barrel exports via `index.ts`.
- No scenario switcher. Mock data lives in `mocks/data.ts` as a single realistic dataset.
- Run `pnpm --filter @dcop/web design:check` after any styling changes.
