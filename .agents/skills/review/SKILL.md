---
name: review
description: Pre-landing code audit focused on production-breaking logic bugs, completeness gaps, and dispatch-safety issues. Complements security-review.
origin: dcop
tools: Read, Grep, Glob, Bash, Edit
---

# Review Skill

Paranoid code review for dcop, focused on production-breaking logic bugs and completeness gaps — the class of issues that `security-review` does not cover. In a dispatch system, a bad suggestion can misroute trucks, double-book plants, or corrupt ticket lifecycle state.

Pair this skill with `security-review` for OWASP-style vulnerability checks and `ship` for the full release workflow.

## When to Activate

- Before opening or landing a PR
- After significant changes to copilot rules, adapters, or ticket lifecycle
- When reviewing code that affects dispatch decisions, pricing, or fulfillment
- As the review step within the `/ship` workflow

## Iron Law

**EVERY FINDING GETS ACTION.**

Do not list issues and leave them. Auto-fix mechanical problems. For judgment calls, batch them into a single question to the user. Never say "looks fine" without evidence.

## Workflow

### Step 1 — Scope the Diff

```bash
# Identify base branch and changed files
base=$(git merge-base HEAD origin/main)
git diff "$base"...HEAD --stat
git diff "$base"...HEAD --name-only
```

Check for scope drift: does the diff match the stated intent? If the PR says "fix ETA calculation" but also modifies pricing logic, flag it.

### Step 2 — Critical Pass (Must-Fix)

Review every changed file for these production-breaking patterns:

#### 2.1 Dispatch Safety

- [ ] **Truck misroute risk**: Can a suggestion send a truck to the wrong plant or job?
- [ ] **Double-booking**: Can two tickets claim the same truck/timeslot?
- [ ] **Ticket lifecycle violation**: Can a ticket reach an impossible state? (e.g., fulfilled before dispatched)
- [ ] **Silent data loss**: Can an adapter drop fields without error?

```typescript
// ❌ DANGEROUS: Adapter silently returns partial data
function transformTruck(raw: any): Truck {
  return {
    id: raw.truckId,
    eta: raw.eta,  // undefined if field renamed upstream — no error thrown
  }
}

// ✅ SAFE: Validate required fields at adapter boundary
function transformTruck(raw: unknown): Truck {
  const parsed = TruckSchema.parse(raw)  // Throws on missing fields
  return parsed
}
```

#### 2.2 Rule Completeness

- [ ] **New enum/status values**: Are they handled in every switch/if-else? Check exhaustiveness.
- [ ] **New rule in `default-rules.ts`**: Does it have both a triggering AND quiet scenario in `scenarios.ts`?
- [ ] **Threshold changes**: Are existing scenarios updated to match new thresholds?
- [ ] **Confidence/reasoning preserved**: Does every suggestion path set `reasoning`, `confidence`, and related entities?

```typescript
// ❌ INCOMPLETE: New ticket status added but not handled in rule
switch (ticket.status) {
  case 'scheduled': return handleScheduled(ticket)
  case 'dispatched': return handleDispatched(ticket)
  case 'in_transit': return handleInTransit(ticket)
  // 'fulfilled' added to TicketStatus type but missing here
}

// ✅ COMPLETE: Exhaustive handling with default guard
switch (ticket.status) {
  case 'scheduled': return handleScheduled(ticket)
  case 'dispatched': return handleDispatched(ticket)
  case 'in_transit': return handleInTransit(ticket)
  case 'fulfilled': return handleFulfilled(ticket)
  default: {
    const _exhaustive: never = ticket.status
    throw new Error(`Unhandled ticket status: ${ticket.status}`)
  }
}
```

#### 2.3 Race Conditions and Concurrency

- [ ] **Optimistic updates without conflict resolution**: Can two workers process the same entity?
- [ ] **Time-of-check to time-of-use (TOCTOU)**: Is there a gap between reading state and acting on it?
- [ ] **Queue ordering assumptions**: Does the code assume messages arrive in order?

#### 2.4 Data Integrity

- [ ] **Missing database transaction**: Can a multi-step write leave partial state?
- [ ] **Cascade deletes**: Does deleting a parent orphan children?
- [ ] **Type coercion at boundaries**: Are adapter outputs validated with Zod/schemas, not `as` casts?

### Step 3 — Informational Pass (Nice-to-Have)

These do not block landing but should be flagged:

- [ ] **Magic numbers**: Unexplained numeric thresholds (should be in `default-rules.ts` config)
- [ ] **Dead code**: Unreachable branches, unused imports, commented-out blocks
- [ ] **Clock dependency**: `Date.now()` or `new Date()` instead of injected `now` parameter
- [ ] **Missing error context**: `catch (e) { throw e }` without adding context
- [ ] **Inconsistent naming**: Mixing conventions within the same module
- [ ] **Test quality**: Tests that always pass (e.g., assertions on wrong variable)

### Step 4 — Coverage Verification

Map every changed code path to a test:

```bash
# List changed source files (exclude tests)
git diff "$base"...HEAD --name-only | grep -v '\.test\.' | grep -v '__tests__'

# List changed test files
git diff "$base"...HEAD --name-only | grep '\.test\.\|scenarios\.'
```

For each changed source file, verify:

- [ ] At least one test exercises the new/changed logic
- [ ] Error paths have tests (not just happy paths)
- [ ] Edge cases from the critical pass are covered (empty arrays, null values, boundary timestamps)

### Step 5 — Fix or Flag

| Finding | Action |
|---------|--------|
| Mechanical (missing exhaustive check, unused import) | **Auto-fix** — apply the change immediately |
| Judgment call (architecture choice, naming) | **Batch** — collect all and ask the user once |
| Critical safety issue (truck misroute, data loss) | **Block** — do not proceed, explain the risk |

### Step 6 — Report

Output a structured review summary:

```markdown
## Review: [branch-name]

### Critical Findings (must-fix)
- [ ] [File:line] Description of issue and risk

### Informational (nice-to-have)
- [ ] [File:line] Description of improvement

### Auto-Fixed
- [File:line] Description of what was fixed

### Coverage
- X/Y changed source files have matching tests
- Missing coverage: [list files without tests]

### Verdict: SHIP / NEEDS FIXES / BLOCKED
```

## Dispatch-Specific Checklist

Use this checklist for any PR touching dispatch-critical paths:

- [ ] No suggestion can produce a truck assignment without `reasoning` and `confidence`
- [ ] No adapter transform uses `as` type assertions on external data
- [ ] No rule in `default-rules.ts` lacks a quiet scenario
- [ ] No ticket lifecycle transition skips validation
- [ ] No pricing calculation uses floating-point comparison without epsilon
- [ ] No worker processes an entity without idempotency guard
- [ ] `pnpm harness` passes with all scenarios green

## Auto-Scaling

Adjust review depth based on diff size:

| Diff Size | Review Depth |
|-----------|-------------|
| < 50 lines | Critical pass only, skip informational |
| 50–200 lines | Full critical + informational passes |
| 200+ lines | Full review + ask user to split the PR if possible |

## Quick Reference

```
/review

Step 1: Scope     → Diff stat, scope drift check
Step 2: Critical  → Dispatch safety, rule completeness, races, data integrity
Step 3: Info      → Magic numbers, dead code, clock deps, naming
Step 4: Coverage  → Map changed files to tests
Step 5: Action    → Auto-fix mechanical, batch judgment, block critical
Step 6: Report    → Structured summary with verdict
```
