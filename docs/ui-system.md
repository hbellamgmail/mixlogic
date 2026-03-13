# UI System

`apps/web` uses a strict semantic token system. Page and route code may compose layout utilities, but visual styling must come from semantic Tailwind utilities or shared UI primitives.

## Token Catalog

- Surfaces: `bg-surface-page`, `bg-surface-panel`, `bg-surface-overlay`
- Text: `text-ink-primary`, `text-ink-secondary`, `text-ink-muted`
- Borders: `border-stroke-subtle`, `border-stroke-accent`
- Accent: `text-accent`, `bg-accent-soft`
- Signals: `text-signal-info`, `text-signal-warning`, `text-signal-danger`, `text-signal-success`
- Radius: `rounded-shell`, `rounded-panel`, `rounded-pill`
- Depth: `shadow-panel`
- Background: `bg-app`

## Shared Primitive Rule

- Page and route files own layout and composition.
- Shared UI primitives own surfaces, borders, emphasis, and visual tone.
- Use `Panel`, `Callout`, `InfoPanel`, and `NavPill` before adding new visual wrappers in routes.

## Allowed Patterns

```tsx
<Panel tone="subtle" className="p-6" />
<Callout tone="accent" className="text-sm" />
<div className="grid gap-5 md:grid-cols-2" />
<p className="text-ink-secondary" />
```

## Forbidden Patterns

```tsx
<div className="text-kiln-300" />
<div className="rounded-[1.75rem]" />
<div className="bg-[radial-gradient(...)]" />
<div className="bg-white/5 border-white/10" />
```

## Route Intent

- Dispatcher: dense, exception-first, quick scanning under load
- Admin: forms, tables, system health, and operational setup
- GM: KPI storytelling, trend context, and executive summaries
- Tracking: mobile-first, low-friction, customer-friendly delivery status
