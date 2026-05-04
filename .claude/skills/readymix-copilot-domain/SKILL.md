---
name: readymix-copilot-domain
description: ReadyMix Copilot project context for product behavior, runtime architecture, autonomy phases, data entities, and operational constraints. Use when implementing or reviewing anything specific to this repository.
origin: dcop
---

# ReadyMix Copilot Domain

Use this skill for any task that depends on the local product model instead of generic SaaS assumptions.

## When to Activate

- Designing or reviewing anything tied to ready-mix dispatch operations
- Working on truck, ticket, plant, customer, mix, or order data flows
- Implementing adapter, worker, API, or realtime behavior
- Building copilot suggestions, override flows, or automation thresholds
- Reasoning about phase sequencing from rule-based assistance to autonomous dispatch

## Project Model

ReadyMix Copilot is an intelligence layer on top of six external system types:
- dispatch
- batch plant
- GPS or telematics
- CRM or quoting
- QC or mix design
- accounting

It does not replace those systems. It unifies them into one real-time model, then pushes intelligence back to operators and customers.

## Core Entities

The local domain centers on these normalized entities:
- `Truck`: live location, status, drum state, driver hours, home plant
- `Ticket`: lifecycle timestamps, batch data, predictions, reasoning, override state
- `Plant`: queue state, silo levels, batch-cycle data, online or maintenance status
- `Customer`: credit, margin, site wait patterns, priority tier
- `Mix`: recipe, material cost, add-mixtures, max drum time
- `Order`: quote-to-dispatch bridge object

When designing new features, prefer extending these normalized entities over adding vendor-specific logic to user-facing layers.

## Runtime Boundaries

The system is intentionally split into three runtimes:

1. API server
- Hono + tRPC + WebSocket
- Serves the frontend
- Reads PostgreSQL and Redis
- Runs the synchronous copilot rules layer

2. Worker
- Manages adapters per tenant and vendor
- Polls or receives external-system updates
- Writes live state to Redis
- Writes business history to PostgreSQL
- Archives events to S3
- Uses SQS for async processing

3. Frontend
- Vite + React
- Dispatcher, customer tracking, GM, and admin views
- Realtime updates over WebSocket

Keep responsibilities separated. Do not let async reasoning block live-state ingestion or operator-critical rules.

## Copilot Design Rules

- Rules layer is synchronous and deterministic.
- LLM reasoning is asynchronous and can tolerate seconds of latency.
- Every meaningful suggestion should preserve `reasoning`, `confidence`, and `dispatcherResponse` data.
- Prediction versus actual deltas are learning signals, not just analytics.
- The dispatcher UI is exception-first. Normal operations should stay out of the operator's way.

## Product Priorities

Phase ordering matters:
- Phase 1: eliminate interruptions and ship operator-visible value quickly
- Phase 2: automate grunt work like overnight scheduling and quote-to-ticket flow
- Phase 3: autonomous dispatch for narrow, trusted decision classes

Default to the lowest-risk automation level that still creates measurable value.

## Metrics That Matter

Optimize for:
- suggestion adoption rate
- copilot coverage rate
- prediction accuracy
- dispatcher override rate
- interruption reduction

Avoid changes that make the UX look smarter while weakening these measurable outcomes.

## Decision Heuristics

- Prefer Redis for fast-changing live state and PostgreSQL for durable business history.
- Use SQS when reasoning or downstream work should not block the ingest path.
- Keep customer-facing tracking simple, mobile-friendly, and low-friction.
- Treat tickets as the primary cross-system record because they combine dispatch, batch, GPS, and accounting context.
- When there is tension between "nice AI output" and operational reliability, choose reliability.

## Frontend Architecture

The web app follows a feature-folder convention with a view-model bridge pattern:

### Structure
```
apps/web/src/
  pages/<feature>/
    <feature>-page.tsx          # Route component, self-contained
    components/                 # Feature-specific sub-components
  components/
    shared/                     # Cross-feature reusable components
    ui/                         # Radix-based primitives (Badge, Card, Table, etc.)
    app-shell.tsx               # Authenticated SaaS shell (sidebar, topbar, page chrome)
  hooks/                        # Shared hooks (use-copilot-decisions, use-mock-data)
  mocks/                        # Mock data and domain-to-view-model mappers
  lib/                          # Utility functions (tone mapping, cn helper)
```

### View-Model Pattern
- Domain types live in `@dcop/types` (`Truck`, `Ticket`, `Plant`, `CopilotSuggestion`)
- View-model types also live in `@dcop/types` (`TruckViewModel`, `JobViewModel`, `SuggestionViewModel`)
- Components only import view-model types, never raw domain types
- Mapper functions in `mocks/mappers.ts` bridge domain → view-model (future tRPC integration point)
- `UiTone` (`"neutral" | "info" | "success" | "warning" | "danger"`) is the universal visual severity type

### Self-Contained Pages
- Each page calls `useMockData()` and `useCopilotDecisions()` internally
- No prop drilling through the router — App.tsx is a thin route map (~30 lines)
- Pages own their AppShell configuration (title, description, nav key, page actions)

### Exception-First UI
- Overview shows at-risk projects and pending copilot decisions first
- Normal operations stay out of the operator's way
- Copilot inbox is the canonical AI surface with approve/dismiss/edit workflow

## Local References

- `docs/readymix-copilot-spec.docx`
- `docs/adapter-design.ts`
- `docs/api-server-explained.ts`
- `docs/sst-config.ts`
