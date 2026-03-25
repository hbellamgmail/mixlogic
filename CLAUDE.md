# CLAUDE.md

This repository uses a deliberately small, project-local skill set.

## Project Overview

`dcop` is ReadyMix Copilot: an AI-native dispatch intelligence platform for ready-mix concrete operations. The product sits on top of dispatch, batch, GPS, CRM, QC, and accounting systems, normalizes them into a unified model, and applies deterministic rules plus asynchronous LLM reasoning.

Primary references:
- `docs/readymix-copilot-spec.docx`
- `docs/adapter-design.ts`
- `docs/api-server-explained.ts`
- `docs/sst-config.ts`

## Enabled Skills

Use only these project-local skills unless the user explicitly asks for others:

- `readymix-copilot-domain`
- `dispatch-exception-management`
- `api-design`
- `backend-patterns`
- `entity-crud-template`
- `frontend-patterns`
- `security-review`
- `eval-harness`
- `claude-api`
- `production-scheduling`
- `inventory-demand-planning`
- `daily-review`
- `investigate`
- `review`
- `ship`

Canonical skill source: `.agents/skills/`

Claude mirror for auto-discovery: `.claude/skills/`

## Usage Rules

- Start with `readymix-copilot-domain` for local architecture or product questions.
- Use the smallest relevant skill set; avoid loading the full ECC catalog.
- For truck, plant, ticket, ETA, and alert workflows, also use `dispatch-exception-management`.
- For AI behavior, prediction quality, or automation thresholds, also use `eval-harness`.
- For debugging cross-system bugs, use `investigate` to enforce root-cause discipline before fixing.
- For pre-landing code audit, use `review` to catch production-breaking logic bugs and completeness gaps.
- For opening PRs, use `ship` to automate sync, test, harness, coverage, and PR creation.
- Preserve cross-tool parity: if a skill changes under `.agents/skills/`, mirror the same change under `.claude/skills/`.

## Harness Workflow

Use harness-first development for copilot logic:

1. Put operational thresholds and deterministic rule behavior in `packages/copilot/src/default-rules.ts`.
2. Keep fixtures and expected outcomes in `packages/copilot/src/scenarios.ts`.
3. Reuse the shared scenario builders instead of hardcoding duplicate alert payloads in app shells.
4. Run `pnpm harness` after copilot changes and before wiring new alerts into API, worker, or UI flows.

## Copilot Invariants

- Suggestions must preserve explainable `reasoning`, `confidence`, and related entities.
- Rule logic should depend on explicit inputs such as `now`, typed fixtures, and normalized contracts instead of implicit wall-clock behavior.
- Add a quiet scenario whenever a new rule could introduce noisy false positives.
