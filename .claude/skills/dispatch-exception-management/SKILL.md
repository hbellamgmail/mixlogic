---
name: dispatch-exception-management
description: Ready-mix dispatch exception handling for truck, ticket, plant, and customer-impacting issues. Use when building alerting, proposed actions, or operator workflows around operational disruptions.
origin: dcop
---

# Dispatch Exception Management

Use this skill when the task is about abnormal operating conditions rather than steady-state flow.

## When to Activate

- Truck breakdown, delay, low driver hours, or live ETA slippage
- Drum time risk, at-site wait risk, or route reassignment
- Plant outage, queue spike, or material-low condition
- Mix mismatch, batch anomaly, or ticket lifecycle inconsistency
- Customer-facing tracking or escalation caused by operational disruption
- Designing alert prioritization, suggested actions, or override logging

## Exception Taxonomy

Classify issues before proposing an action:

- `critical`: truck down with active load, max drum time risk, plant offline, severe material shortage, customer commitment at immediate risk
- `warning`: ETA drift, queue buildup, low silo levels, driver-hours pressure, unusual site wait
- `info`: optimization suggestions that improve efficiency without immediate customer impact

Severity should reflect customer impact and reversibility, not just data novelty.

## Workflow

1. Confirm scope
- Single truck
- Single ticket
- Plant-wide
- Cross-plant or systemic

2. Verify data inputs
- dispatch assignment and status
- GPS position and heading
- batch timestamps and material signals
- customer priority and credit state
- mix constraints such as max drum time

3. Choose the action path
- Deterministic rule if the response is known and low-risk
- Human-reviewed suggestion if the action changes assignment, sequence, or customer commitment
- Async reasoning if multiple constraints must be balanced

4. Publish the result
- Update live state
- Persist business record
- Emit event for downstream consumers
- Push the minimum operator-facing context needed to decide

5. Capture learning
- reasoning
- confidence
- dispatcher response
- actual outcome versus predicted outcome

## Guardrails

- Never hide uncertainty on customer-impacting changes.
- Do not auto-execute broad re-dispatch if the system cannot explain the tradeoff.
- Preserve manual override as a first-class action, not an exception path.
- Separate "interesting" anomalies from "actionable" anomalies; the dispatcher should mainly see the latter.
- Customer-facing ETA should degrade gracefully when confidence drops instead of presenting false precision.

## Common Resolution Patterns

### Truck Delay or Breakdown

- Re-estimate arrival and round-trip time
- Check alternate truck candidates from the same or nearby plant
- Protect loads already at drum-time risk before optimizing future loads

### Plant Queue or Material Constraint

- Quantify impact on tickets leaving the plant in the next window
- Re-sequence loads only outside the current stabilization window
- Surface the smallest operator decision that unblocks the schedule

### Mix or Ticket Inconsistency

- Block silent propagation of bad data between dispatch and batch systems
- Prefer explicit mismatch alerts over optimistic assumptions
- Tie the alert back to the normalized ticket record

## UX Expectations

- Exception-first presentation
- Clear title, why it matters, proposed action, and confidence
- One-click accept, modify, or ignore flows
- "All other deliveries normal" should remain the default state

## Pairing

Pair this skill with:
- `readymix-copilot-domain` for local system boundaries
- `production-scheduling` for plant or queue re-sequencing
- `inventory-demand-planning` for material and replenishment implications
- `eval-harness` when measuring alert quality or suggestion adoption
