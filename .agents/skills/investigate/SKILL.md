---
name: investigate
description: Systematic root-cause debugging for cross-system bugs in dispatch, adapter, GPS, batch, and CRM integrations. Enforces investigation before fixes.
origin: dcop
tools: Read, Edit, Bash, Grep, Glob, Agent
---

# Investigate Skill

Structured debugging discipline for dcop's multi-system architecture. Enforces root-cause investigation before any code changes.

Pair this skill with `dispatch-exception-management` for truck/plant/ticket failures and `eval-harness` for regression validation.

## When to Activate

- Debugging failures that cross adapter boundaries (GPS, batch, CRM, dispatch)
- Investigating incorrect copilot suggestions or alert noise
- Tracing data corruption through the normalization pipeline
- Diagnosing race conditions in worker/queue processing
- Fixing regressions in `default-rules.ts` or scenario outcomes
- Any bug report where the root cause is not immediately obvious

## Iron Law

**NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST.**

Fixing symptoms in a dispatch system creates cascading failures. A "quick fix" to a misrouted truck alert can mask a GPS adapter drift that affects every truck on the same plant. Every fix that skips root cause makes the next bug harder to find.

## Phase 1 — Collect Symptoms

Before touching any code, gather evidence:

1. **Reproduce the symptom** with a concrete input (ticket ID, truck ID, timestamp)
2. **Read the error path** — trace from the symptom back through the call stack
3. **Check recent commits** — `git log --oneline -20` for regressions in the affected area
4. **Identify the system boundary** — is the bug in dcop logic, an adapter, or the upstream source?

```bash
# Trace a specific entity through the system
pnpm harness          # Run copilot scenarios first — does the harness reproduce it?
git log --oneline -20 -- packages/copilot/
git log --oneline -10 -- packages/adapters/
```

### Symptom Collection Checklist

- [ ] Error message or unexpected output captured
- [ ] Specific entity IDs (ticket, truck, plant, customer) identified
- [ ] Timestamp range narrowed
- [ ] Affected adapter or subsystem identified
- [ ] Harness scenario checked for reproduction

## Phase 2 — Classify the Bug Pattern

Match against known dcop failure patterns:

| Pattern | Signature | Common Location |
|---------|-----------|-----------------|
| **Adapter drift** | Stale/missing fields after upstream schema change | `packages/adapters/` |
| **Normalization gap** | Valid upstream data, wrong unified model output | Adapter transform functions |
| **Rule false positive** | Alert fires on a quiet scenario | `packages/copilot/src/default-rules.ts` |
| **Rule false negative** | Alert should fire but doesn't | Missing scenario in `scenarios.ts` |
| **Race condition** | Intermittent failure under concurrent load | Worker/queue handlers |
| **State corruption** | Entity in impossible state | Missing validation at write boundary |
| **Integration timeout** | Adapter call succeeds locally, fails in prod | Network/retry configuration |
| **Clock dependency** | Tests pass locally, fail in CI or at month boundary | Implicit `Date.now()` instead of injected `now` |

#### ❌ Anti-patterns

```typescript
// WRONG: Guessing the fix without tracing data flow
// "The truck ETA looks wrong, let me just add a fallback"
const eta = truckEta ?? defaultEta  // Masks the real issue
```

#### ✅ Correct Approach

```typescript
// RIGHT: Trace the data to find where it breaks
// 1. Check adapter output: is truckEta undefined or wrong?
// 2. Check upstream API: does the GPS source return this truck?
// 3. Check normalization: does the transform handle this truck type?
console.log('[investigate] GPS adapter output:', JSON.stringify(adapterResult))
console.log('[investigate] Normalized truck:', JSON.stringify(normalizedTruck))
```

## Phase 3 — Hypothesize and Test

1. **Form a single testable hypothesis** — "The GPS adapter drops `estimatedArrival` when the source returns ISO 8601 with timezone offset"
2. **Add temporary debug output** to confirm or reject
3. **Test against the harness** — `pnpm harness` with a fixture that exercises the hypothesis

### 3-Strike Rule

If three hypotheses fail in sequence:

1. Stop fixing — you are likely looking at the wrong system
2. Widen the investigation scope (check upstream, check deploy config, check environment)
3. If still stuck, escalate with a structured report (see Phase 5)

## Phase 4 — Implement the Fix

Only after root cause is confirmed:

1. **Fix the root cause, not the symptom**
2. **Keep the diff minimal** — resist the urge to refactor adjacent code
3. **Write a regression test** that fails without the fix and passes with it
4. **Add a scenario** to `packages/copilot/src/scenarios.ts` if the bug could produce noisy alerts
5. **Run `pnpm harness`** — all existing scenarios must still pass

```typescript
// If the fix is in default-rules.ts, ALWAYS add a quiet scenario
// to prevent false positives from the new rule logic
{
  name: 'gps-timezone-offset-no-alert',
  description: 'GPS adapter handles timezone offsets without false ETA alert',
  input: buildScenarioInput({ /* ... */ }),
  expected: { alerts: [] },  // Quiet — no false positive
}
```

### Blast Radius Check

- [ ] Fix touches ≤ 3 files (if more, justify in commit message)
- [ ] No changes to adapter interfaces without updating all consumers
- [ ] No changes to `default-rules.ts` thresholds without a matching scenario
- [ ] `pnpm harness` passes

## Phase 5 — Debug Report

Every investigation produces a structured report, even if the fix is trivial:

```markdown
## Debug Report: [TICKET/BUG-ID]

**Symptom**: [What was observed]
**Root Cause**: [What actually went wrong and why]
**System Boundary**: [Which adapter/module/rule was involved]
**Fix**: [What was changed — file:line references]
**Evidence**: [How root cause was confirmed — logs, harness output, test results]
**Regression Test**: [File path to the new test or scenario]
**Blast Radius**: [Number of files changed, any interface changes]
```

## Red Flags — Stop and Escalate

Stop immediately and escalate to the user if:

- You propose a fix before completing Phase 1 and 2
- Each attempted fix reveals new failures elsewhere
- The bug involves data written to a production database
- The fix requires changing an adapter interface contract
- You hit the 3-strike rule and cannot identify the system boundary
- The bug involves financial data (pricing, invoicing) or safety-critical dispatch logic

## Quick Reference

```
/investigate [symptom description]

Phase 1: Collect    → Reproduce, trace, check git log, identify boundary
Phase 2: Classify   → Match pattern table, identify category
Phase 3: Hypothesize → Single testable claim, debug output, harness test
Phase 4: Fix        → Root cause only, regression test, scenario, harness pass
Phase 5: Report     → Structured debug report with evidence
```
