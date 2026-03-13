# Harness Engineering in `dcop`

## Why this pattern

Harness engineering treats the model or rule engine as only one part of the system. The durable part is the harness around it:

- repository-local knowledge so agents can navigate the codebase quickly
- deterministic inputs and expected outputs
- runnable checks that catch drift before it hits operators
- shared fixtures so demo shells and evaluation stay aligned

For `dcop`, that means the copilot engine should never be edited in isolation. Every rule needs a scenario, and every scenario needs an executable check.

## How it works here

The implementation lives in `packages/copilot`.

- `src/default-rules.ts`: explicit operational thresholds and rule logic
- `src/scenarios.ts`: stable dispatch scenarios used by both the harness and API demo state
- `src/harness.ts`: scenario matcher and report formatter
- `src/run-harness.ts`: local entrypoint wired to `pnpm harness`

The API demo state now builds its sample copilot queue from the same scenario data and rules engine. That prevents the common failure mode where product demos look healthy but the actual decision layer has drifted.

## Operating loop

1. Add or change a rule.
2. Add or update a scenario that proves the rule should fire.
3. Add a quiet scenario when the risk is false positives.
4. Run `pnpm harness`.
5. Only then wire the new signal into the UI or workflow.

## What belongs in the harness

- deterministic decision thresholds
- scenario fixtures with fixed timestamps
- expected suggestion types and related entities
- negative checks for noisy or contradictory alerts

## What does not belong in the harness

- ad hoc hardcoded suggestions in app shells
- rules that depend on implicit wall-clock state
- one-off debugging fixtures that are not checked automatically
