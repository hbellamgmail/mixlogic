# Codex Supplement for dcop

Codex should use the root `AGENTS.md` as the primary project instruction file.

## Skill Loading

- Project-local skills live in `.agents/skills/` and are the source of truth.
- The `.claude/skills/` directory is a mirror for Claude Code parity.
- Do not assume the broader ECC catalog is enabled here; only the subset declared in the root `AGENTS.md` is in scope.

## Project Anchors

Prefer the local ReadyMix Copilot references before reaching for generic patterns:
- `docs/readymix-copilot-spec.docx`
- `docs/adapter-design.ts`
- `docs/api-server-explained.ts`
- `docs/sst-config.ts`

For most product or systems tasks, start with `readymix-copilot-domain`.

## Harness Reminder

- Copilot rule behavior lives in `packages/copilot/src/default-rules.ts`.
- Harness fixtures live in `packages/copilot/src/scenarios.ts`.
- Run `pnpm harness` after changing copilot rules or alert thresholds.

## Frontend Convention

- Feature folder structure: `apps/web/src/pages/<feature>/<feature>-page.tsx` with optional `components/` subfolder.
- View-model types from `@dcop/types` are the only types allowed in component props — never raw domain types.
- Pages are self-contained: they call `useMockData()` and `useCopilotDecisions()` internally. No prop drilling.
- `App.tsx` is a thin router (~30 lines). Keep it that way.
- No scenario switcher in the product UI. Single mock dataset in `mocks/data.ts`.
- Run `pnpm --filter @dcop/web design:check` after styling changes.
