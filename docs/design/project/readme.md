# Panoptly Design System

## Overview
Panoptly is a browser-cell grid management application — a dense, data-rich desktop control room for
running many independently-proxied Chromium sessions at once. Operators and automation engineers use it to
monitor, drive, and configure pools of browser "cells", each with its own cookies, fingerprint, and proxy
(so each has a distinct exit IP and geo). The core workspace shows the cells in a grid, a dense table, or a
split of both, with real-time status, proxy verification, per-cell identity/emulation, mirror-driving, and
memory governance.

**Key product surfaces:**
- **Workspace** — the single-window shell: a top **Toolbar**, a **View Bar** (view mode + grid sizing +
  filter + status legend), a collapsible left **Rail** (workspace + proxy pools), the **cell grid / table /
  split** views, a right **Inspector**, and a bottom **Status Bar**. Plus a **Solo** view, a **Select**
  (bulk) mode, and a set of dialogs (Starter/onboarding, Launch-from-list, Settings, Help, Export
  workspace, Export results, Missing credentials, Proxy edit, Reset grid, Status legend).

## Sources
- Primary: `Panoptly Workspace.dc.html` (main application DC).
- Supporting: `Panoptly Workspace Standalone.html`, plus the per-screen kits in `ui_kits/workspace/`.
- Reconciled against the shipped React implementation under `src/renderer/` (source of truth).

## For engineers
**`engineering-handoff.md`** is the complete functional spec — product purpose, vocabulary, the cell-status
system, the proxy-verification/leak states, the security model, every region's controls, the modal
inventory (trigger → contents → outcome), key flows, and a component→usage map. Read it alongside this file.

---

## Content Fundamentals

**Tone:** Dense, operational, low-latency prose. This is a tool for professionals — copy is utilitarian,
precise, and action-oriented. No marketing fluff.

**Casing:** Section headers are ALLCAPS (`WORKSPACE`, `PROXY POOLS`, `BROWSER STATUS`, `LIVE PAGE`,
`PROXY VERIFICATION`). Buttons and actions use Title/Sentence case (`Launch`, `Verify proxies`, `Save
settings`, `Re-test`). Machine-state labels are ALLCAPS (`WORKING`, `DIRECT`, `REAL IP EXPOSED`, `DOWN`,
`VERIFYING…`, `LEADER`, `SYNC`, `MUTE`, `NO URL SET`).

**Voice:** Informational, machine-generated. Explanations lean technical (the proxy-verify ⓘ reads
"Traffic exits through the proxy and exit IP differs from real IP"). Separators use `·` (middle dot).

**Icons:** The UI is fully icon-driven via **lucide-react**, referenced through a semantic registry (see
Iconography). No emoji. A handful of glyph-like status marks (⚠ leak, ⏸ parked count) still appear inline
in copy, but every interactive icon is a Lucide glyph.

**Numbers:** Monospace (`IBM Plex Mono`) for all machine-readable values — IPs, slot indices, latency (ms),
CPU/RAM, ports, counts, geo codes, proxy strings.

**Placeholder/empty states:** Short, lowercase, functional — `idle · no session`, `click to launch`,
`No cells match`, `No proxy on this cell`. Not whimsical or branded.

---

## Visual Foundations

### Color
Dark-first. The dark theme is the product; a full **light theme** ships alongside it (activate with
`data-theme="light"` on any root). Backgrounds layer from near-black (`#0e1014` app field) up through
subtle grays to the cell card (`#1d2128`) — never true white in dark mode. Only surfaces, borders, text,
and accent-fill alphas remap for light; the status palette and accent hue are shared.

**Selectable accent.** The accent is user-selectable across four interchangeable hues that share lightness
and chroma: **Cyan `#3b9bff`** (default), **Violet `#8b80ff`**, **Green `#2fbf6b`**, **Amber `#f0a52a`**.
`--color-accent` is whichever is active; the soft/line/border alphas derive from it. A darker **solid-fill
accent `#1f6feb`** (`--accent-strong`) backs solid white-text controls (primary buttons, checked
checkbox/switch, active segment) so they pass WCAG AA; the bright accent is for outlines, tints, focus
rings, and on-dark accent text.

See `tokens/colors.css` (dark, the `:root` default) and `tokens/colors-light.css` (light overrides).

**Theme & accent.** Theme is `dark | light` (default dark); accent is `Cyan | Violet | Green | Amber`
(default Cyan). Window-control style follows the platform (macOS traffic lights vs Windows buttons).

### Typography
- **UI font:** System sans (`-apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui`). Weights 500/600
  dominate.
- **Monospace:** `IBM Plex Mono` (400/500/600) for all data values — nicks, IPs, proxies, URLs, slot
  indices, latency, CPU/RAM, geo codes.
- **Scale:** 8px (micro-badges) → 9.5px (caps section labels) → 11px (small labels) → 12.5–13px (body /
  inputs) → 15px (inspector/modal headings) → 18px (empty-state callouts).
- **Section labels:** ~9.5px, `font-weight: 700`, `letter-spacing: .5px`, ALLCAPS,
  `color: var(--color-text-tertiary)` — the structural micro-heading used everywhere.

### Spacing
4px grid (4, 8, 12, 16, 20, 24, 32, 40). Standardized component heights (26/28/30/32px buttons,
28/30/32px inputs). Chrome: Toolbar 52px, **View Bar ~36px**, Status Bar 28px, cell chrome strip 28px,
cell footer 22px. Panel widths: left rail 212px, right inspector 304px (collapsed side strips 26px).

### Borders & Radius
`1px solid var(--color-border-default)` / `var(--color-border-subtle)` throughout; cell cards use a
1.5px border whose color carries the status signal. Radius scale: 3px (micro-badges), 4px (tiny), 6px
(inputs/small buttons), 7px (primary buttons/segments), 9px (cell cards), 11–12px (large dropdowns / main
chrome), full (pills/dots).

### Cards
Cell cards: `background: #1d2128`, `border: 1px solid var(--color-border-default)` (**always neutral — never
status-colored**; status shows only via the header dot), `border-radius: 9px`, `overflow: hidden`. Header
strip (status dot + mono nick + Lucide action icons), a **body that is the native Chrome viewport** (its own
page, incl. Chrome's native error page on a failed load — Panoptly draws nothing there; the one exception is
the crashed **underlay**, the DOM revealed behind the hidden native view when the renderer dies), and a
footer (geo + exit IP + device, in IBM Plex Mono). Selection / mirror / leak
signals are **outlines** drawn outside the border, not the border color.
Dropdowns/popovers: `background: #1b1e24`, `1px solid #2a2f37`, radius 9–12px, `box-shadow: 0 12px 40px
rgba(0,0,0,.4)`.

### Shadows
Light use. Main chrome/window: `0 30px 90px rgba(0,0,0,.6)`. Dropdowns: `0 12px 40px rgba(0,0,0,.4)`.
Small popovers/tooltips: `0 8px 24px rgba(0,0,0,.3)`. Cards: `0 2px 8px rgba(0,0,0,.24)`. Grid cells carry
no card shadow — the border color is the elevation + state signal.

### Status Glow
Status dots carry a `box-shadow: 0 0 7px <statusColor>` glow. Idle (gray) has no glow.

### Hover / Focus / Active
- **Hover** — buttons/pills brighten or fill up one surface layer; bare icons shift toward
  `--color-text-primary` (or accent/red for intent). Destructive hover uses a red tint.
- **Focus** — inputs/textareas/search swap their border to the accent line (no glow ring); interactive
  controls get a 2px accent `outline` on `:focus-visible`.
- **Active / selected** — accent-soft fill + accent border + accent text (active segment, active filter
  chip, toggled-on icon button, selected inspector target); solid controls use `--accent-strong`. The
  selected/inspected cell adds an accent ring.
- **Disabled** — `opacity: .4–.5`, `cursor: not-allowed`, no hover.
- **Loading** — `pan-spin` spinner + `pan-shimmer` bar + "loading · N%".

### Animations
Four keyframes (`tokens/motion.css`): `pan-pulse` (opacity breathe — live/loading dots, leak badge),
`pan-shimmer` (loading bar sweep), `pan-spin` (spinner), `pan-floaty` (mirror follower drift).

### Transparency / Blur
Modal overlays use a light backdrop blur (~2px). Otherwise transparency is used for accent soft fills
(`.20` dark / `.13` light), status tints (leak footer, banner fills), and glow.

### Imagery
None — the product is data-driven. Live cell bodies are real native browser views in the app; mockups
represent them with a striped `repeating-linear-gradient` placeholder, not screenshots.

---

## Interaction States
Every interactive primitive implements Hover / Focus / Active-selected / Disabled consistently (see above).
Status is **never color-only** — every status pairs its color with a text label (Live/Loading/Idle/Error/
Crashed), and the leak states add an explicit ⚠ **WarningIcon** and the words `REAL IP EXPOSED`.

## Accessibility notes (for production)
- **Contrast** — primary text on dark (`#e7ebf2` on `#1d2128`) and light (`#191d25` on `#fff`) clears AA.
  Solid accent controls use `--accent-strong #1f6feb` (white text ~4.65:1). Tertiary text is metadata-only.
- **Keyboard** — controls are real focusable elements with a 2px accent `:focus-visible` outline; the
  search dropdown documents `↵`/`esc` via **KeyHint**; dialogs trap focus and close on Esc.
- **Motion** — honor `prefers-reduced-motion`: the app neutralizes `pan-pulse`/`pan-shimmer`/`pan-floaty`
  and keeps state legible without animation.

## Iconography
Every icon is a **lucide-react** glyph, re-exported under a **semantic name** from a central registry
(`src/renderer/src/ui/icons`). Components import the `*Icon` names — never `lucide-react` directly — so a
glyph swap is a one-line change. The former Unicode-glyph convention (↻ ⤢ ⏸ ✕ …) is fully replaced.

**Per-cell actions**

| Semantic name | Lucide glyph | Used for |
|---|---|---|
| `ReloadIcon` | RotateCw | Reload a cell / Reload-all |
| `SoloIcon` / `UnsoloIcon` | Maximize2 / Minimize2 | Solo (expand) / Exit solo |
| `MuteIcon` / `UnmuteIcon` | VolumeX / Volume2 | Muted / audio on |
| `ParkIcon` | Pause | Park a cell |
| `CloseIcon` | X | Close / cancel / discard |
| `VerifyIcon` | ShieldCheck | Verify proxy / proxy OK |

**Navigation / chrome**

| Semantic name | Lucide glyph | Used for |
|---|---|---|
| `SettingsIcon` | Settings | Open Settings |
| `HelpIcon` | CircleHelp | Open the user guide |
| `SearchIcon` | Search | Search field |
| `DownloadIcon` | Download | Export / download |
| `CopyIcon` | Copy | Copy exit IP |
| `SelectModeIcon` | ListChecks | Enter Select mode |
| `FilterIcon` / `ClearFilterIcon` | Funnel / ListX | Filter / clear filter |
| `PointerIcon` | MousePointer2 | Mirror pill |
| `ResetIcon` | RotateCcw | Reset |
| `EnterIcon` | CornerDownLeft | Load URL (Enter) |

**Status / decorative**

| Semantic name | Lucide glyph | Used for |
|---|---|---|
| `ProxyOkIcon` / `ProxyAlertIcon` | ShieldCheck / ShieldAlert | Proxy healthy / alert |
| `ShieldIcon` | Shield | Proxy / privacy |
| `WarningIcon` | TriangleAlert | Leak / warning |
| `BlockedIcon` | Ban | Blocked / direct |
| `LiveIcon` | Zap | Live (decorative) |
| `MirrorLeaderIcon` | Crown | Mirror leader |
| `OverrideMarkIcon` | Diamond | Per-cell override mark (◆) |
| `InfoIcon` | Info | Info / explainer (ⓘ) |
| `SpinnerIcon` | Loader2 | Loading spinner |
| `RocketIcon` | Rocket | Launch (Starter card) |
| `DragHandleIcon` | GripVertical | Drag handle (columns/resize) |

**Grid-sizing modes**

| Semantic name | Lucide glyph | Used for |
|---|---|---|
| `FitModeIcon` | LayoutGrid | Grid sizing: Fit |
| `PagesModeIcon` | Square | Grid sizing: Pages |
| `ScrollModeIcon` | ChevronsUpDown | Grid sizing: Snap-scroll |

**Window / generic** — `WindowMaximizeIcon` (Square), `LayoutGridIcon` (LayoutGrid), `FullscreenIcon` /
`ExitFullscreenIcon` (Maximize2 / Minimize2).
**Arrows & chevrons** — `ArrowUp/Down/Left/Right`, `ChevronUp/Down/Left/Right` (sort, nav, pagers, collapse).
**Shapes** — `PlusIcon` (add cell/new), `MinusIcon` (indeterminate), `CheckIcon`, `CircleIcon` (active dot),
`ListIcon` (import list).

Default rendering: `stroke: currentColor`, sized per context (cell/table action ~14px, toolbar ~15–16px,
micro ~11–12px), tinted from `--color-text-tertiary` and shifting to primary / accent / `#ff5a52` on hover.

---

## Component library

Primitives live under `components/{core,data,feedback,overlays}`, each a trio (`<Name>.jsx` +
`<Name>.d.ts` + `<Name>.prompt.md`) plus a group `*.card.html` specimen. A few design names differ from the
code primitive; the mapping is noted so the reference and the app stay reconcilable.

**core/** — Button · IconButton · Pill · Input · Textarea · Checkbox · **Toggle** _(ships as `Switch`)_ ·
Slider · SegmentedControl · SectionLabel · **StatusDot** _(ships as `Dot`)_ · WindowControls _(in the
shell)_. *(Badge is documented as a styled pill/span pattern, not a standalone primitive.)*

**data/** — CellCard _(the grid tile)_ · DataTable _(the table view)_ · StatCounter _(the inline View-Bar
status legend)_ · FilterChip · KeyHint · KeyValueRow · CollapsibleSection _(the inspector accordion
pattern)_.

**feedback/** — Toast · ProgressMeter · Spinner · Banner _(alert pattern)_ · EmptyState _(composed pattern)_.

**overlays/** — **Modal** _(ships as `Dialog`)_ · Menu · **Select** · **Popover** · **RadioGroup** ·
Dropdown _(umbrella pattern over Menu/Select/Popover)_.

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
  colors-accent.card.html     Selectable accent hues + alpha fills + solid-fill accent + text hierarchy
  colors-light.card.html      Light surface hierarchy
  type-scale.card.html        Font size scale
  type-mono.card.html         IBM Plex Mono specimens
  type-labels.card.html       Caps section-label pattern
  spacing-scale.card.html     Spacing bar scale
  spacing-radius.card.html    Border radius tokens
  spacing-components.card.html Component-height tokens
  shadows.card.html           Shadow elevation levels
  motion.card.html            Keyframe animations

components/
  core/     Button · IconButton · Pill · Input · Textarea · Checkbox · Toggle · Slider ·
            SegmentedControl · SectionLabel · StatusDot · WindowControls · core.card.html
  data/     CellCard · DataTable · StatCounter · FilterChip · KeyHint · KeyValueRow ·
            CollapsibleSection · data.card.html
  feedback/ Toast · Banner · ProgressMeter · Spinner · EmptyState · feedback.card.html
  overlays/ Modal · Menu · Select · Popover · RadioGroup · Dropdown · overlays.card.html
  (each component is a trio: <Name>.jsx + <Name>.d.ts + <Name>.prompt.md)

design-language/          Portable, framework-agnostic token package (import into any app)
  DESIGN-LANGUAGE.md      Self-contained spec — principles, foundations, component contracts, adoption
  tokens/*.json           W3C Design Tokens source of truth (dark base + light overrides)
  dist/                   Generated exports — tokens.css/.scss/.js/.d.ts/.flat.json + tailwind.preset.cjs

INVENTORY.md              Exhaustive, code-cited checklist of every component / pattern / region / surface
review/                   Gaps + decisions — NEEDS-REVIEW.md + a visual gap gallery (index.html)

ui_kits/
  README.md               Index of the four kits below
  library/                The 23 primitives — one themeable page each, full variant×size×state matrix
    index.html            Gallery home (dark/light + accent switcher)
  patterns/               Bespoke visual patterns — badge family, cell chrome/footer, toolbar/view-bar controls
  surfaces/               Stateful surfaces across every state — search-per-field, verify states, dialogs, modes
  workspace/
    README.md               UI-kit guide + screen index
    index.html              Workspace grid view (the starting point)
    table-view.html         Dense table view
    split-view.html         Table (top) + grid (bottom) with a draggable divider
    solo-view.html          Single cell full-screen with browser chrome
    inspector.html          The right inspector across states (Live incl. verify/leak + ⓘ, Parked, empty)
    search-dropdown.html    Toolbar search → live-filter dropdown states
    select-mode.html        Grid + bulk-action bar
    import-sheet.html       Launch-from-list sheet
    grid-sizing-dropdown.html  Grid sizing & scroll (Fit / Pages / Snap-scroll + Direction)
    grid-picker.html        Grid picker (Custom… per-screen window)
    column-visibility.html  Table column show/hide + reorder
    status-legend.html      Cell-status legend dialog
    settings.html           Settings dialog
    onboarding.html         First-run Starter dialog (4 paths)
    export-data.html        Export results dialog
    export-workspace.html   Export workspace dialog
    missing-credentials.html Re-enter proxy passwords dialog
    proxy-edit.html         Edit-proxy dialog
    reset-grid.html         Reset-grid confirm
    no-url-cell.html        The no-URL cell state
    light-theme.html        Grid view in the light theme

engineering-handoff.md  Full functional spec & flow reference (for engineers)
interaction-map.md      Exhaustive click-by-click element → result map
grid-sizing-redesign.md The grid-sizing / cell-model spec (Fit/Pages/Snap-scroll, per-screen window)
```
