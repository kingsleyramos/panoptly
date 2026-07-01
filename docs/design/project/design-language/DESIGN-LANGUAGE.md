# Panoptly Design Language

> A portable, framework-agnostic design language. This document + the token package in this folder are
> self-contained: another app or team can adopt them without any Panoptly source. It defines the
> **principles**, **foundations** (with token names), **component contracts**, and an **adoption guide**.

---

## 1. Principles

Panoptly is a **dense operational control room**, not a marketing surface. The language optimizes for
information density, calm focus, and fast scanning.

1. **Dark-first, calm surfaces.** Near-black backgrounds layered in small steps; color is spent on
   *signal* (status, accent), never decoration. A full light theme ships alongside.
2. **Status is the loudest thing on screen.** State (live / loading / idle / error / crashed) is encoded
   redundantly — color **and** a text label **and**, for danger, an icon. Never color alone.
3. **Data is monospace.** Every machine value (IP, latency, %, id, code) is `IBM Plex Mono` so columns of
   numbers align and read as data.
4. **Restraint over flourish.** One accent, thin borders, light shadows, short motion. Borders (not
   drop-shadows) carry elevation in the dense grid.
5. **Utilitarian voice.** Copy is terse, lowercase for hints (`idle · no session`), ALLCAPS for
   machine-state labels (`WORKING`, `REAL IP EXPOSED`), Title/Sentence case for actions.
6. **Every control has four states** — hover, focus-visible, active/selected, disabled — applied
   consistently across the system.

---

## 2. Foundations

All values below are tokens. Reference them via `var(--token)` (CSS), `$token` (Sass), the JS exports, or
the Tailwind preset. Full values live in `tokens/tokens.json`; generated forms in `dist/`.

### Color
Themed on `data-theme` (`:root` = dark default, `[data-theme="light"]` = light). Only surfaces, borders,
text, accent-fill alphas, `table-surface`, and the window shadow remap for light; the **status palette and
accent hues are shared** across themes.

- **Background layers** (dark → light in dark mode): `--color-bg-deep` `#08090c` → `--color-bg-app`
  `#0e1014` → `--color-canvas` `#0f1217` → `--color-surface-rail`/`-panel` `#181b20` →
  `--color-surface-chrome` `#1b1e24` → `--color-surface-chrome2` `#202329` → `--color-surface-cell`
  `#1d2128` → `--color-surface-hover` `#23272f`.
- **Borders:** `--color-border-subtle` `#262b33`, `--color-border-default` `#2a2f37`.
- **Text ramp:** `--color-text-primary` `#e7ebf2` · `--color-text-secondary` `#9aa3b1` ·
  `--color-text-tertiary` `#646d7a`.
- **Accent — user-selectable hue** (share lightness & chroma): `--color-accent-cyan` `#3b9bff` (default) ·
  `-violet` `#8b80ff` · `-green` `#2fbf6b` · `-amber` `#f0a52a`. `--color-accent` is the active hue.
  A darker **solid-fill accent** `--color-accent-strong` `#1f6feb` backs solid white-text controls (WCAG AA
  ~4.65:1); the bright accent is for outlines, tints, focus rings, and on-dark accent text. Alpha fills:
  `--color-accent-soft` `.20` (dark) / `.13` (light), `-line` `.55`, `-border` `.40`, `-border-strong` `.50`.
- **Status:** `--color-status-live` `#33c46b` · `-loading` `#f3a52a` · `-idle` `#7b8694` · `-dead` `#ff5a52`
  · `-crashed` `#cf5ce8`. Semantic aliases: `--color-semantic-success|warning|danger|info`.

### Typography
- **Families:** `--font-family-ui` (system sans) for UI; `--font-family-mono` (`IBM Plex Mono`) for all data.
- **Size scale:** `--font-size-2xs` 8px · `-xs` 9.5px · `-sm` 11px · `-base` 12.5px · `-md` 13px · `-lg`
  15px · `-xl` 18px.
- **Weight:** `--font-weight-normal` 400 → `-medium` 500 → `-semibold` 600 → `-bold` 700 → `-extrabold` 800.
- **Tracking:** `-tight` -0.3px · `-normal` 0 · `-label` 0.5px · `-wide` 0.7px · `-badge` 0.3px.
- **Leading:** `-tight` 1.25 · `-normal` 1.4.
- **Section-label pattern:** ~9.5px / weight 700 / tracking 0.5px / ALLCAPS / tertiary color — the
  structural micro-heading used everywhere.

### Space, radius, sizing
- **Space** (4px grid): `--space-1` 4 … `-10` 40 (4/8/12/16/20/24/32/40).
- **Radius:** `--radius-xs` 3 · `-sm` 4 · `-md` 6 · `-lg` 7 · `-xl` 9 · `-2xl` 11 · `-3xl` 12 · `-full`.
- **Component heights:** buttons 26/28/30/32 (`--size-height-btn-*`), inputs 28/30/32; chrome:
  toolbar 52, view bar 36, table row 36, panel row 34.
- **Panel widths:** `--size-width-rail` 212 · `-inspector` 304 · `-dropdown` 340 · `-search` 360 ·
  `-filter` 320. Collapsed side strips 26.
- **Grid:** `--grid-gap` 12 · `--grid-padding` 14.

### Elevation & motion
- **Shadows:** `--shadow-window`/`-chrome` `0 30px 90px rgba(0,0,0,.6)` · `-dropdown` `0 12px 40px …/.40` ·
  `-popover` `0 8px 24px …/.30` · `-card` `0 2px 8px …/.24`. Status dots carry a `0 0 7px <status>` glow
  (idle: none). Grid cells use border color, not shadow, for elevation.
- **Motion:** `--duration-fast` 100ms · `-base` 200ms · `-slow` 300ms; `--easing-out|in-out|linear`.
  Four keyframes: **pulse** (opacity breathe — live/loading dots, leak badge), **shimmer** (loading bar),
  **spin** (spinner), **floaty** (mirror follower). Honor `prefers-reduced-motion`.

---

## 3. Iconography

Icons are **Lucide** (lucide-react), referenced through a **semantic registry** — components import
`*Icon` names, never the library directly, so a glyph swap is one line. Render at `stroke: currentColor`,
sized per context (dense action ~14px, toolbar ~15–16px, micro ~11–12px). Core roles: `ReloadIcon`,
`SoloIcon`/`UnsoloIcon`, `MuteIcon`/`UnmuteIcon`, `ParkIcon`, `CloseIcon`, `VerifyIcon`, `SettingsIcon`,
`HelpIcon`, `SearchIcon`, `DownloadIcon`, `WarningIcon`, `InfoIcon`, `MirrorLeaderIcon`, `OverrideMarkIcon`,
grid-sizing `FitModeIcon`/`PagesModeIcon`/`ScrollModeIcon`, and the arrow/chevron/shape set. (Full table in
`../readme.md` § Iconography.)

---

## 4. Component contracts

The primitive library lives in `../components/{core,data,feedback,overlays}` (each a `.jsx` +
`.d.ts` + `.prompt.md` trio) with browseable specimens in `../ui_kits/library/` (one page per component).
Contracts in brief:

- **Button** — variants `default` / `primary` (solid `--color-accent-strong`) / `subtle` / `danger`;
  sizes `sm` 26 / `md` 30; optional `iconLeft`/`iconRight`. States: hover, focus-visible (2px accent
  outline), disabled (~45% opacity).
- **IconButton** — sizes `sm`/`md`; variants `subtle` / `bordered` / `primary` + `active` / `danger`
  booleans; square, `--radius-md`. Requires an aria-label.
- **Pill / Badge** — capsule; `solid` / `outline` / `soft`. Status/role/type chips are the badge pattern.
- **Input / Textarea** — `mono` + `invalid`; border → accent on focus (no glow ring).
- **Checkbox / Toggle(Switch) / RadioGroup / Slider** — accent-strong on-state; 2px accent focus outline.
- **SegmentedControl** — single-select; active segment = solid accent-strong.
- **Select / Popover / Menu / Modal(Dialog) / Tooltip** — the overlay family (panel surface, 1px border,
  dropdown/popover shadow); Modal overlay is ~50% black + light blur, closes on ✕ / backdrop / Esc.
- **StatusDot(Dot)** — `color` / `size` (7) / `pulse`; the status glow lives on the consumer.
- **ProgressMeter** — 3px track; auto-color green <60 / amber 60–85 / red >85%.
- **Toast** — bottom-right; kinds info / success / error / warning / loading (spinner, no auto-dismiss);
  colored left border by kind.
- **Data patterns** — CellCard, DataTable, StatCounter (the inline status legend), KeyValueRow, FilterChip,
  KeyHint, CollapsibleSection.

### Interaction states (apply to every control)
- **Hover** — brighten / fill up one surface step; bare icons shift toward primary text (or accent/red).
- **Focus** — inputs swap border to `--color-accent-line`; controls get a 2px accent `:focus-visible`
  outline.
- **Active / selected** — accent-soft fill + accent border + accent text (solid controls use
  accent-strong); selected cell adds an accent ring.
- **Disabled** — opacity .4–.5, `not-allowed`, no hover.

---

## 5. Accessibility

- **Contrast:** primary text clears AA on both themes; solid accent controls use `--color-accent-strong`
  (white text ~4.65:1). Tertiary text is metadata-only — never the sole carrier of meaning.
- **Status is never color-only** — always paired with a label; danger adds a `WarningIcon`.
- **Keyboard:** controls are focusable with a visible 2px accent outline; dialogs trap focus and close on
  Esc; document key hints (`↵` / `esc`) with the KeyHint pattern.
- **Motion:** honor `prefers-reduced-motion` (disable pulse/shimmer/floaty; keep state legible).

---

## 6. Adopting this in a new app

1. **Tokens** — pull in `dist/tokens.css` (or the Sass / JS / Tailwind form). Everything else references
   these; theming is `data-theme` + re-pointing `--color-accent`.
2. **Primitives** — implement the contracts in §4 against the tokens (any framework). Use `../components/`
   as the reference implementation and `../ui_kits/library/` as the visual spec.
3. **Icons** — adopt the Lucide semantic-registry pattern (one module re-exporting `*Icon` names).
4. **Keep the invariants** — dark-first calm surfaces, status redundancy, monospace data, one accent,
   four interaction states, reduced-motion support.

**Governance:** `tokens/*.json` is the single source of truth. Change tokens there and run `npm run build`;
never hand-edit `dist/`. Keep this document in sync when a foundation or contract changes.
