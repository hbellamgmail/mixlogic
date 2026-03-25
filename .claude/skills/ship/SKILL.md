---
name: ship
description: Automated release checklist — sync, test, harness, coverage audit, and PR creation for the dcop monorepo.
origin: dcop
tools: Bash, Read, Edit, Grep, Glob
---

# Ship Skill

Non-interactive release automation for dcop. Runs the full pre-PR checklist in sequence: sync, test, harness, coverage audit, and PR creation.

Pair this skill with `review` for pre-landing code audit and `tdd-workflow` for coverage gaps.

## When to Activate

- Ready to open a PR for a feature branch
- Need to verify a branch is shippable before review
- Want to automate the sync-test-PR workflow

## Iron Law

**NO PR WITHOUT FRESH VERIFICATION EVIDENCE.**

If any code changed after tests ran, re-test before pushing. "Should work" is not evidence.

## Pre-Flight Checks

Before running the workflow, verify:

- [ ] On a feature branch (not `main`) — abort immediately if on `main`
- [ ] Working tree is clean or changes are intentionally staged

```bash
# Abort if on main
current_branch=$(git branch --show-current)
if [ "$current_branch" = "main" ]; then
  echo "ABORT: Cannot ship from main. Create a feature branch first."
  exit 1
fi
```

## Workflow

### Step 1 — Sync with Main

```bash
git fetch origin main
git merge origin/main --no-edit
```

If merge conflicts arise, **stop and report them** — do not auto-resolve. List conflicting files and ask the user to resolve.

### Step 2 — Install and Build

```bash
pnpm install
pnpm build
```

If build fails, stop and report the errors. Do not proceed.

### Step 3 — Run Tests

```bash
pnpm test
```

Triage test failures:

| Failure Type | Action |
|-------------|--------|
| Fails on code you changed | **Block** — fix before shipping |
| Fails on code you didn't change | **Report** — note as pre-existing, proceed with caution |
| Flaky (passes on retry) | **Report** — note as flaky, proceed |

### Step 4 — Run Copilot Harness

```bash
pnpm harness
```

This is **mandatory** if any of these paths were touched:

- `packages/copilot/src/default-rules.ts`
- `packages/copilot/src/scenarios.ts`
- Any adapter in `packages/adapters/`
- Any normalization logic

If harness fails, **block** — do not proceed. The copilot invariants are non-negotiable.

### Step 5 — Coverage Audit

Review the diff to verify coverage:

```bash
git diff origin/main...HEAD --stat
git diff origin/main...HEAD -- '*.test.*' --stat
```

Check coverage for new code:

- [ ] Every new function in `packages/copilot/` has a matching scenario or test
- [ ] Every new API endpoint has request validation tests
- [ ] Every new adapter transform has at least one happy-path and one error-path test
- [ ] Every new rule in `default-rules.ts` has both a triggering and a quiet scenario

#### ❌ Insufficient

```
 packages/copilot/src/default-rules.ts  | 25 ++++++
 packages/copilot/src/scenarios.ts      |  0       ← No scenario for new rule
```

#### ✅ Sufficient

```
 packages/copilot/src/default-rules.ts  | 25 ++++++
 packages/copilot/src/scenarios.ts      | 18 +++++  ← Matching scenarios added
```

If coverage is insufficient, **generate the missing tests** before proceeding. Do not ship untested copilot logic.

### Step 6 — Push and Create PR

```bash
git push -u origin "$(git branch --show-current)"
```

Create the PR with a structured body:

```bash
gh pr create --title "<concise title under 70 chars>" --body "$(cat <<'EOF'
## Summary
- <what changed and why, 1-3 bullets>

## Test Evidence
- **Unit tests**: ✅ passed / ❌ X failures (pre-existing)
- **Copilot harness**: ✅ passed / ⏭️ skipped (no copilot changes)
- **Build**: ✅ passed

## Coverage
- <list new tests/scenarios added>

## Blast Radius
- **Files changed**: X
- **Packages touched**: <list>
- **Adapter changes**: yes/no
- **Rule changes**: yes/no

---
🤖 Shipped with `/ship`
EOF
)"
```

## When to Stop

The `/ship` workflow **stops and reports** (does not auto-fix) when:

- On `main` branch — abort immediately
- Merge conflicts with `origin/main`
- Build failure
- Test failures in code you changed
- Harness failures
- Coverage audit finds untested copilot rules

The workflow **continues with a warning** when:

- Pre-existing test failures (code you didn't touch)
- Flaky tests (pass on retry)
- Harness skipped (no copilot changes)

## Quick Reference

```
/ship

Step 1: Sync     → fetch + merge origin/main
Step 2: Build    → pnpm install && pnpm build
Step 3: Test     → pnpm test (triage failures)
Step 4: Harness  → pnpm harness (mandatory for copilot/adapter changes)
Step 5: Coverage → Audit diff for untested code, generate if needed
Step 6: PR       → Push + gh pr create with structured body
```
