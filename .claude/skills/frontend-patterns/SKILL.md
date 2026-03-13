---
name: frontend-patterns
description: Dcop frontend conventions for React, feature folders, view-model types, shared components, hooks, and design token compliance. Use when building or reviewing any UI code in apps/web.
origin: dcop
---

# Frontend Patterns (dcop)

Dcop-specific frontend conventions for the dispatcher and customer-facing UI.

## When to Activate

- Building or modifying React pages or components in `apps/web/`
- Adding new routes, pages, or feature folders
- Creating or updating shared components
- Working with view-model types or mock data
- Reviewing design token compliance

## Feature Folder Convention

Every authenticated route maps to a feature folder:

```
pages/<feature>/
  <feature>-page.tsx          # Exported route component
  components/                 # Feature-specific sub-components (optional)
```

Rules:
- Page files are self-contained: they call `useMockData()` and `useCopilotDecisions()` internally
- No prop drilling through the router
- Sub-components are private to their feature folder
- Cross-feature components go in `components/shared/`

## Type Rules

### View-Model Types Only in Components
- Import view-model types from `@dcop/types` (e.g., `JobViewModel`, `SuggestionViewModel`)
- Never import raw domain types (`Truck`, `Ticket`, `Plant`) in UI code
- Mapper functions in `mocks/mappers.ts` bridge domain → view-model

### UiTone
`UiTone = "neutral" | "info" | "success" | "warning" | "danger"` is the universal severity type for badges, metrics, and visual indicators. Use `toneToBadgeVariant()` from `lib/tone.ts` to convert to badge variants.

### CopilotDecision
`CopilotDecision = "approve" | "dismiss" | "edit"` represents operator actions on AI suggestions. The `useCopilotDecisions` hook manages this state.

## Hook Conventions

### useMockData
Returns the entire static mock dataset. This is the single replacement point for future tRPC integration. When tRPC is wired, this hook becomes the data-fetching layer.

### useCopilotDecisions
Takes `SuggestionViewModel[]`, manages approve/dismiss/edit state. Returns `{ pendingInbox, resolvedInbox, handleDecision }`.

### Naming
- Prefix with `use`
- Place in `hooks/` for shared hooks
- Feature-specific hooks can live in the feature folder

## Shared Component Rules

Components in `components/shared/` must:
- Accept view-model types as props (never raw domain types)
- Be stateless or use only local UI state
- Follow the barrel export pattern via `index.ts`

Current shared components:
- `MetricGrid` — grid of KPI cards
- `SectionHeader` — title + description + optional action
- `RecommendationCard` — copilot suggestion with approve/dismiss/edit actions
- `ActivityFeed` — timeline of operational events
- `PlantSnapshot` — compact plant status card
- `FleetSnapshot` — compact truck status card
- `JobStatusBadge` — priority badge for a job

## AppShell

The `AppShell` component provides the authenticated SaaS shell:
- Sidebar with navigation
- Topbar with tenant context, search, pending approvals
- Page chrome with title, description, date, and optional page actions

Each page configures its own AppShell props. No scenario switcher — that was removed.

## Design Token Compliance

- `apps/web/src/theme/tokens.css` is the source of truth for raw visual values
- Use semantic Tailwind utilities: `bg-card`, `text-foreground`, `text-muted-foreground`, `border`
- No raw palette utilities, arbitrary values, or `white`/`black` opacity utilities
- Run `pnpm --filter @dcop/web design:check` before considering styling work complete

## Data Fetching Plan (Future)

When tRPC is wired:
1. Replace `useMockData()` internals with tRPC queries
2. Replace `useCopilotDecisions()` with tRPC mutations
3. Mapper functions move to the API layer or become tRPC output transforms
4. View-model types stay as the component contract — no change to UI code
