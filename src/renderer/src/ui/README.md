# `ui/` — Panoptly custom component library

The custom, cross-platform design system that replaces Fluent UI v9. Components
are styled with the design tokens in [`../theme/tokens.css`](../theme/tokens.css)
(via `var(--…)`) and get their accessible behavior (focus traps, menus,
popovers, sliders, dialogs) from headless **Radix UI** primitives.

This folder is scaffolded in Stage 0 (foundations). The components land in
Stage 1; surfaces are then migrated onto them stage by stage. See the migration
plan for the full branch chain.

**Convention:** one component per file, a barrel `index.ts`, tokens over
hard-coded values, and stable `data-testid`s only on containers / actionable
controls (never on styled leaf nodes).
