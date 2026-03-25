---
name: daily-review
description: Scheduled autonomous deep codebase review — reads every changed line, traces cross-file logic, audits business correctness, and delivers a comprehensive report via Telegram.
origin: dcop
tools: Read, Grep, Glob, Bash, Edit, Write, Agent
---

# Daily Review Skill

Deep autonomous codebase patrol. This is NOT a superficial diff scan. This skill reads every changed file in full, traces logic across file boundaries, validates business rules against the domain model, and produces an exhaustive report.

## Telegram Delivery Config

- **Bot Token**: `8533152037:AAHOchwdRX2AAQiWqRt2h8_CgpHja3Bkk50`
- **Chat ID**: `6832203642`
- **Bot Username**: `@ArniarW_bot`

## Iron Law

**READ EVERY LINE. NO SHORTCUTS.**

- Do NOT summarize diffs. Read the full file to understand context.
- Do NOT report a finding without tracing it to its root cause across files.
- Do NOT say "consider" or "might want to" — say exactly what is wrong and exactly how to fix it.
- Do NOT stop at the first layer. If a function is called, trace where it's called FROM and what it passes.
- Every finding must include: the file, the line, the code, why it's wrong, what the impact is, and the specific fix.

## When to Activate

- Scheduled daily at midday (12:00 PM local)
- On-demand via `/daily-review`

## Workflow

### Phase 1 — Scope and Context (10 min)

Understand WHAT was built and WHY before reviewing HOW.

```bash
# What commits landed in the last 48 hours?
git log --since="2 days ago" --format="%h %s%n%b" --stat

# What is currently uncommitted?
git diff --stat
git status -s

# What branches were merged?
git log --since="2 days ago" --merges --format="%h %s"
```

Read the commit messages carefully. Understand the intent of each change. If a commit says "implement ticket fulfillment flow", you need to understand what ticket fulfillment MEANS in the ready-mix domain before reviewing the code.

Cross-reference with:
- `docs/ticket-lifecycle-v1.md` for ticket state model
- `docs/ticket-status-model.md` for status transitions
- `packages/types/src/entities.ts` for the canonical entity types
- `packages/copilot/src/default-rules.ts` for operational thresholds

### Phase 2 — Deep File-by-File Review (30-60 min)

**For EVERY changed file**, read the ENTIRE file (not just the diff). You need surrounding context to catch:
- Functions that are correct in isolation but wrong in context
- Missing cases that only show up when you see the full switch/enum
- Inconsistencies between files that both touch the same concept

#### 2.1 Backend — API Routers and Services

For each changed router/service file:

1. **Read the full file**. Not the diff — the full file.
2. **Map every mutation**: What does it read? What does it write? In what order? Is it transactional?
3. **Trace the input validation chain**: Schema → parse → business logic → database. Where can bad data leak through?
4. **Check error paths**: What happens when the database call fails? When the entity doesn't exist? When the user lacks permission?
5. **Check concurrency**: Can two requests to the same mutation interfere with each other? What's the isolation level?
6. **Check authorization**: Is every mutation checking that the caller has access to the entities they're modifying?
7. **Check idempotency**: If the same request arrives twice, does it produce the same result or corrupt state?

#### 2.2 Backend — Database Repositories

For each changed repository file:

1. **Read the full file and the corresponding schema** (`packages/db/src/schema/core.ts`).
2. **Check every query**: Does it have appropriate WHERE clauses? Does it handle NULL correctly? Does it use indexes?
3. **Check for unbounded queries**: Any SELECT without LIMIT? Any query that could scan the full table?
4. **Check for missing JOINs**: Does the query return enough data, or will the caller need to make N+1 follow-up queries?
5. **Check transaction boundaries**: Multi-step writes must be in a transaction. Period.
6. **Check migration safety**: Can the migration be applied to a production database with data? Will it lock tables?

#### 2.3 Frontend — Hooks

For each changed hook file:

1. **Read the full file**.
2. **Map the query dependency graph**: What queries does this hook fire? What's the staleTime? When does it refetch?
3. **Check for render loops**: Does any derived state computation trigger re-renders that trigger more computations?
4. **Check memoization**: Are expensive computations wrapped in useMemo? Are callbacks wrapped in useCallback?
5. **Check type safety**: Are query results properly typed, or are there `as` casts hiding type mismatches?
6. **Check error handling**: What happens when a query fails? Is there a loading state? An error state?
7. **Cross-reference with other hooks**: If two hooks compute the same derived data (e.g., ticket phases), do they agree?

#### 2.4 Frontend — Pages and Components

For each changed page/component file:

1. **Read the full file**.
2. **Check state management**: Is state lifted appropriately? Are there redundant state variables that could be derived?
3. **Check user interaction flows**: Click handler → mutation → invalidation → re-render. Trace the full chain.
4. **Check loading/error/empty states**: Does every async operation have all three states handled?
5. **Check accessibility**: Are interactive elements focusable? Do modals trap focus? Are labels associated?
6. **Check for stale closures**: Do event handlers capture stale state from old renders?

#### 2.5 Types and Schemas

For each changed type/schema file:

1. **Read the full file**.
2. **Check exhaustiveness**: If a new enum value is added, search the ENTIRE codebase for switch statements and if-else chains that handle that enum. Every one must be updated.
3. **Check backward compatibility**: If a type changes shape, are all consumers updated?
4. **Check Zod ↔ TypeScript alignment**: Does the Zod schema match the TypeScript type? Can they drift?

### Phase 3 — Cross-File Logic Tracing (20 min)

This is the phase most reviews skip. Don't.

For each major feature or change:

1. **Trace the full request lifecycle**: User click → React component → hook → tRPC call → router → service → repository → database → response → cache invalidation → re-render. Check every handoff.
2. **Trace the data model**: Entity created in DB → fetched by query → mapped to view model → rendered in component. Does every transformation preserve the data correctly?
3. **Trace the state machine**: If a ticket moves from status A to B, does every file that cares about status agree on what A and B mean?
4. **Check for orphaned code**: Did a refactor remove the only caller of a function? Is there dead code that looks alive?
5. **Check for naming inconsistencies**: Does one file call it `quantityFulfilled` while another calls it `fulfilledQuantity`? These cause bugs.

### Phase 4 — Test Audit (15 min)

Tests are code too. Review them with the same rigor.

1. **Read every changed test file in full**.
2. **Check that tests actually test what they claim**: A test called "should prevent double dispatch" must actually set up a double-dispatch scenario and assert it fails.
3. **Check for false positives**: Tests that always pass regardless of the code under test (e.g., asserting on the mock instead of the result).
4. **Check for missing negative tests**: Every if/else branch needs a test for both sides. Every error path needs a test that triggers it.
5. **Check mock fidelity**: Do mocks match the real interface? If the real function adds a required parameter, does the mock break?
6. **Check test isolation**: Can tests interfere with each other? Are there shared mutable variables?
7. **Map coverage**: For every changed source file, identify whether tests exist and what paths they cover.

### Phase 5 — Domain-Specific Audit (10 min)

This is a ready-mix dispatch system. Apply domain knowledge:

1. **Truck safety**: Can any code path assign a truck to two jobs simultaneously?
2. **Ticket lifecycle**: Can a ticket reach an impossible state? Can it skip a required transition?
3. **Pricing integrity**: Can a price be applied without the correct effective date? Can overlapping prices exist?
4. **Quantity tracking**: Do fulfilled quantities always sum correctly? Can rounding errors accumulate?
5. **Time handling**: Are all timestamps in UTC? Are timezone conversions correct at display boundaries?
6. **Multi-tenant isolation**: Can data from one tenant leak to another?

### Phase 6 — Architecture Assessment (5 min)

Step back from the code and assess the big picture:

1. **Is the feature complete?** Are there TODO comments, placeholder values, or incomplete implementations?
2. **Is the feature consistent?** Does it follow the patterns established by similar features?
3. **Is the feature maintainable?** Would a new developer understand this code without the commit message?
4. **Is there unnecessary duplication?** Should shared logic be extracted?
5. **Are dependencies appropriate?** Any new packages? Are they justified?

### Phase 7 — Report Generation

Write a comprehensive report to `review/YYYY-MM-DD.md` with this structure:

```markdown
# Daily Review — YYYY-MM-DD

## Executive Summary
2-3 sentences: what was built, overall assessment, verdict.

## Scope
- Commits reviewed (hash, message, file count)
- Uncommitted changes summary
- Total files and lines touched

## Feature-by-Feature Analysis
For EACH feature/commit, a dedicated section:
### [Feature Name]
- **Intent**: What was this trying to accomplish?
- **Implementation**: How was it implemented? (architecture-level)
- **Findings**: Specific issues found, with file:line references
- **Code excerpts**: Show the problematic code and the fix
- **Cross-file impacts**: How does this interact with other parts of the system?

## Critical Findings (must-fix before shipping)
Numbered list with:
- File:line
- The actual code that's wrong
- Why it's wrong (domain impact)
- Exact fix (code snippet)
- Blast radius (what else could break)

## Medium Findings (fix soon)
Same format.

## Architecture & Pattern Observations
- What patterns are working well
- What patterns are diverging
- Duplication that should be extracted
- Performance concerns with data

## Test Coverage Analysis
Table mapping every changed source file to its tests, with:
- Which paths are covered
- Which paths are NOT covered
- Test quality assessment (do they test the right things?)

## Recommendations (prioritized)
Numbered, actionable, with effort estimates (S/M/L).

## Verdict: HEALTHY / NEEDS ATTENTION / CRITICAL
With justification.
```

### Phase 8 — Telegram Delivery

Send a comprehensive summary via Telegram (not a dumbed-down version):

```bash
curl -s -X POST "https://api.telegram.org/bot${BOT_TOKEN}/sendMessage" \
  -H "Content-Type: application/json" \
  -d '{
    "chat_id": CHAT_ID,
    "text": "...",
    "parse_mode": "Markdown"
  }'
```

The Telegram message should include:
- Date, scope (commits, files, lines), and verdict
- ALL critical and medium findings (not just a count — the actual issues)
- Top recommendations with specific actions
- Note that full report is at `review/YYYY-MM-DD.md`

If the message exceeds Telegram's 4096 char limit, split into multiple messages. Never truncate findings to fit.

## Report Naming Convention

- File: `review/YYYY-MM-DD.md`
- If multiple reviews on the same day: `review/YYYY-MM-DD-2.md`

## Quality Bar

A daily review is NOT complete unless:
- [ ] Every changed file was read in FULL (not just the diff)
- [ ] Every finding includes file:line, the code, the impact, and the fix
- [ ] Cross-file logic was traced for every major feature
- [ ] Tests were reviewed for correctness (not just existence)
- [ ] Domain-specific safety checks were applied
- [ ] The report is actionable — a developer can pick it up and start fixing without asking questions
