# Panoptly Design System

## Overview
Panoptly is a browser cell grid management application — a dense, data-rich tool for orchestrating multiple proxied browser sessions simultaneously. Used by operators and automation engineers managing pools of browser instances tied to geo-located proxy configurations. The core workspace lets users monitor, control, and configure browser "cells" in a grid or table view, with real-time status, network metrics, session management, and proxy configuration.

**Key product surfaces:**
- **Workspace** — browser cell grid with toolbar, scope bar, left rail (proxy pools / parked), cell grid (4×4–N×N), table view, right inspector, solo view, and a collection of overlays/modals (import, emulation, settings, export, grid picker).

## Sources
- Primary: `Panoptly Workspace.dc.html` (main application DC, ~3000 lines)
- Supporting: `Panoptly Workspace Standalone.html`, `Panoptly Workspace (canva).dc.html`, `Panoptly Workspace (export).dc.html`

## For engineers
**`engineering-handoff.md`** is the complete functional spec — product purpose, vocabulary, the cell status system, the security model, every region's controls, all 15 modals (trigger → contents → outcome), key user flows, the state model, and a component→usage map. Read it alongside this file to build Panoptly from the ground up.

---

## Content Fundamentals

**Tone:** Dense, operational, low-latency prose. This is a tool for professionals — copy is utilitarian, precise, and action-oriented. No marketing fluff.

**Casing:** UI labels use ALLCAPS for section headers (e.g. `WORKSPACE`, `PROXY POOLS`, `BROWSER STATUS`, `VIEWPORT PRESETS`). Buttons and action text use Title Case or Sentence case (`Launch`, `Verify all`, `Reload all`). Status labels are ALLCAPS monospace (`LIVE`, `DEAD`, `CRASHED`, `LEADER`, `SYNC`, `MUTE`).

**Voice:** Informational → passive, machine-generated tone. Error messages and toasts lean on technical detail: `"Mirror mode on · this cell is now the leader · all live cells will follow"`. Separators use `·` (middle dot), not `|`.

**Emoji:** Not used in UI. Unicode characters are used as icons (↻ reload, ⤢ expand, ⏸ park, ✕ close, ⌕ search, ▾ chevron-down, ← → nav, ↩ restore, ⊙ mirror, ⚠ warning).

**Numbers:** Monospace (`IBM Plex Mono`) for all machine-readable values — IPs, slot indices, latency (ms), CPU/RAM %, port numbers, counts.

**Placeholder/empty states:** Short, lowercase, functional — `"idle · no session"`, `"click to launch"`, `"No cells match"`. Not whimsical or branded.

---

## Visual Foundations

### Color
Dark-first. The dark theme is the product; a light mode ships alongside it. Backgrounds layer from near-black up through subtle dark grays — never true white in dark mode. A full **light theme** is tokenized in `tokens/colors-light.css` — activate by setting `data-theme="light"` on any root element. Status colors and the accent palette are shared across both themes; only surfaces, borders, text, and accent-fill alphas remap.

**Selectable accent.** The accent is not a single fixed blue — the product ships four interchangeable accent hues that the user picks: **Cyan `#3b9bff`** (default), **Violet `#8b80ff`**, **Green `#2fbf6b`**, and **Amber `#f0a52a`**. They share lightness and chroma and vary only by hue. `--color-accent` is whichever hue is active; the soft/line/border alpha fills are derived from it. All four are declared in `tokens/colors.css`.

See `tokens/colors.css` (dark, the `:root` default) and `tokens/colors-light.css` (light overrides) for all values.

**Theme & tweak props.** The main workspace DC exposes three top-level props (surfaced as Tweaks): `theme` (`dark` | `light`, default `dark`), `accent` (`Cyan` | `Violet` | `Green` | `Amber`, default `Cyan`), and `platform` (`auto` | `macOS` | `Windows`, default `auto` — controls the window-control style).

### Typography
- **UI font:** System sans-serif (`-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui`). Weights 500 and 600 dominate.
- **Monospace:** `IBM Plex Mono` at 400/500/600 — used pervasively for all data values: nicks, IPs, proxies, URLs, slot indices, latency, CPU/RAM, geo codes.
- **Scale:** 8px (micro-badges) → 9.5px (section caps labels) → 11px (small labels) → 12–12.5px (body) → 13px (inputs) → 15px (inspector headings).
- **Section labels:** 9–10px, `font-weight: 700`, `letter-spacing: .5–.7px`, ALLCAPS, `color: var(--color-text-tertiary)`. This pattern is used everywhere as a structural divider.

### Spacing
Based on a 4px grid. Common values: 4, 8, 12, 14, 16, 20. Component heights are standardized (26/28/30/32px buttons, 28/30/32px inputs). Panel widths: left rail 212px, right inspector 304px.

### Borders & Radius
Always `1px solid var(--color-border-default)` or `var(--color-border-subtle)`. Never 2px except table headers. Radius scale: 3px (micro-badges), 6px (small buttons/inputs), 7px (primary buttons), 9px (cell cards), 11–12px (large dropdowns, main chrome).

### Cards
Cell cards: `background: #1d2128`, `border: 1.5px solid <statusColor or border>`, `border-radius: 9px`, `overflow: hidden`. They have a header strip (nick + status dot + action icons), a content area (page preview or state overlay), and a footer (geo + IP in IBM Plex Mono).

Dropdowns/popovers: `background: #1b1e24`, `border: 1px solid #2a2f37`, `border-radius: 9–12px`, `box-shadow: 0 12px 40px rgba(0,0,0,.4)`.

### Shadows
Light use. Main chrome uses a deep shadow (`0 30px 90px rgba(0,0,0,.6)`). Dropdowns use `0 12px 40px rgba(0,0,0,.4)`. Small popovers `0 8px 24px rgba(0,0,0,.3)`. Cell cards get border-based elevation (no card shadow in grid — border color carries the state signal).

### Status Glow
Status dots carry a `box-shadow: 0 0 7px <statusColor>` glow. Glows omitted for idle (gray).

### Hover States
Buttons: `filter: brightness(1.08)`. Surface hover: background shifts one layer up the surface hierarchy (e.g. `#23272f` → `#2a2f38`). Text hover: opacity or color shift toward `--color-text-primary`. Destructive hover: red tint `rgba(255,90,82,.18)`.

### Animations
Four keyframes (all defined in `tokens/motion.css`):
- `pan-pulse` — opacity breathe (1 → 0.3 → 1), used on live dots, warning badges.
- `pan-shimmer` — translateX sweep, used on loading progress bar.
- `pan-spin` — full rotation, used on loading spinner.
- `pan-floaty` — gentle translate(7px, -6px), used on mirror follower indicator.

### Transparency / Blur
No backdrop-filter blur anywhere. Transparency is used for: accent soft fills (`rgba(<accent>,.20)` in dark, `.13` in light), status tints (e.g. `rgba(51,196,107,.08)` for success banner), progress/glow effects.

### Imagery
None — the product is fully data-driven. Cell "page previews" are represented by a striped placeholder pattern (`repeating-linear-gradient`), not real screenshots.

---

## Interaction States
Every interactive primitive implements these states consistently:

- **Hover** — buttons/pills brighten (`filter: brightness(1.08–1.1)`); surfaces step one layer up the surface hierarchy (`#23272f → #2a2f38`); bare icons and text shift toward `--color-text-primary` (or accent/red for intent); chips shift secondary→primary text.
- **Focus** — inputs, textareas, and the search field swap their border to `--color-accent`. (No glow ring — border color is the focus signal.)
- **Active / selected** — accent fill or accent-soft fill + accent border + accent text (segmented control active segment, selected cell, active filter chip, toggled-on icon button). The selected cell additionally gets a `0 0 0 1px` accent glow ring.
- **Disabled** — `opacity: 0.4–0.5`, `cursor: not-allowed`, no hover response.
- **Loading** — `pan-spin` spinner + `pan-shimmer` top bar + "loading · N%" text.

## Accessibility notes (for production)
The reference is a visual system; when productionizing, layer these on:
- **Contrast** — primary text on dark surfaces (`#e7ebf2` on `#1d2128`) and on light (`#191d25` on `#fff`) clear AA. Tertiary text (`#626b78`/`#8c95a4`) is for non-essential metadata only — never sole-carrier of meaning.
- **Status is never color-only** — every status pairs the color with a text label (LIVE/DEAD/…), and dead/direct add an explicit ⚠ glyph. Keep that pairing.
- **Hit targets** — toolbar/table icon buttons are 27–30px; bump to ≥32px touch targets if a touch surface is added. Cell-header bare icons are dense by design (desktop-only).
- **Keyboard** — segmented controls, menu rows, and pills should be real `<button>`/`role` elements with focus rings in production (the reference uses spans for layout fidelity). The search dropdown already documents `↵`/`esc` via **KeyHint**.
- **Motion** — honor `prefers-reduced-motion`: disable `pan-pulse`/`pan-shimmer`/`pan-floaty` and keep state legible without animation.

## Iconography
No icon font or SVG icon system. All icons are Unicode characters used as text spans:

| Char | Use |
|------|-----|
| ↻ | Reload |
| ⤢ | Solo / expand |
| ⏸ | Park |
| ✕ | Close / discard |
| ✓ | Confirm / active checkmark |
| ⌕ | Search |
| ▾ | Dropdown chevron |
| ← → | Back / forward navigation |
| ↩ | Restore |
| ⊙ | Mirror start |
| ⊗ | Clear all |
| ⚠ | Warning (IP leak) |
| ⚡ | Crashed / hard reload |
| ‹ › | Collapse / expand panel |
| ⌫ | Clear |
| ⬇ | Export / download |
| ▤ | Select mode |

All at 11–14px in `color: var(--color-text-tertiary)` by default, shifting to `--color-text-primary` or `--color-accent` / `#ff5a52` on hover.

---

## File Index

```
tokens/
  colors.css          Dark theme — all color custom properties on :root (the default)
  colors-light.css    Light theme — [data-theme="light"] overrides
  typography.css      Font families, size scale, weights, tracking, leading
  spacing.css         Spacing scale, border radius, component heights, panel widths
  shadows.css         Elevation shadows and status glow tokens
  motion.css          Duration/easing tokens + all @keyframes

styles.css            Root CSS entry — @imports all token files

guidelines/
  colors-surfaces.card.html   Dark surface hierarchy
  colors-status.card.html     Five status colors
  colors-accent.card.html     Selectable accent hues (cyan/violet/green/amber) + text hierarchy
  type-scale.card.html        Font size scale
  type-mono.card.html         IBM Plex Mono specimens
  type-labels.card.html       Caps section-label pattern
  spacing-scale.card.html     Spacing bar scale
  spacing-radius.card.html    Border radius tokens
  shadows.card.html           Shadow elevation levels
  motion.card.html            Keyframe animations

components/
  core/
    Button · IconButton · Badge · StatusDot · Input · Textarea
    Checkbox · Toggle · Slider · Pill · SegmentedControl · SectionLabel · WindowControls
    core.card.html
  feedback/
    Toast · Banner · ProgressMeter · Spinner · EmptyState
    feedback.card.html
  overlays/
    Modal · Dropdown · Menu
    overlays.card.html
  data/
    CellCard · DataTable · StatCounter · FilterChip · KeyHint · KeyValueRow · CollapsibleSection
    data.card.html
  (each component is a trio: <Name>.jsx + <Name>.d.ts + <Name>.prompt.md)

ui_kits/
  workspace/
    README.md          UI-kit guide + screen index
    index.html         Workspace grid view (the starting point)
    table-view.html    Dense table view
    split-view.html    Table (top) + grid (bottom) with draggable divider
    solo-view.html     Single cell expanded full-screen with browser chrome
    search-dropdown.html  Toolbar search → live-filter dropdown states + interactions
    select-mode.html   Grid + bulk-action bar (checkboxes, quick-pick, bulk ops)
    import-sheet.html  Launch / import-from-list sheet
    settings.html      Settings modal
    onboarding.html    First-run onboarding
    export-workspace.html  Export modal
    light-theme.html   Grid view in the light theme

engineering-handoff.md  Full functional spec & flow reference (for engineers)
interaction-map.md      Exhaustive click-by-click element → result map
```
