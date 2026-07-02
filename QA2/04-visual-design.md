# 04 · Visual design — color, type, spacing, themes

Method: full CSS sweep of all 29 component stylesheets + inline styles (raw data: token-adoption counts, font-size histogram, off-grid spacing counts), cross-checked against the running app in both themes. Contrast ratios below are computed (WCAG 2.x relative luminance), not eyeballed.

The *look* is largely there: the dark workspace reads professional and restrained, status color language is coherent (green/amber/red/purple/gray), and light theme is a real theme, not an afterthought. The problem is systemic: **the design-token system and the shipped CSS have diverged so far that the tokens no longer describe the product.**

---

### VIS-01 · The canonical token system is ~dead on arrival — components use none of it
- **Severity**: Major
- **Location**: [tokens.css](../src/renderer/src/theme/tokens.css) (canonical `--color-*`, `--text-*`, `--space-*`, `--weight-*`, `--tracking-*`, `--duration-*`, `--shadow-*`, `--h-*`, `--w-*`) vs all component CSS
- **Problem**: Across every component stylesheet, canonical tokens are used **only** for radius (`--radius-*`, 25 uses). Zero uses of `--color-*`, `--text-*`, `--space-*`, `--duration-*`, `--shadow-dropdown/popover/card`, `--glow-*`, `--weight-*`. Everything rides the legacy bridge names (`--accent` ×99, `--text` ×92, `--dim` ×82, `--border` ×80…), and typography/spacing/motion are raw px literals. Consequences: (a) the documented design language is fiction — a new engineer following tokens.css produces UI that matches nothing; (b) scale changes (type, spacing) can't be made centrally; (c) only *colors* re-theme via the bridge — everything else is frozen.
- **Recommendation**: Decide the vocabulary and make it true. Pragmatic path: keep the short bridge names as the **official color aliases** (they're good names), delete or demote the unused canonical color synonyms, and then run a mechanical migration of type/spacing/motion literals onto a **re-cut** scale that matches reality (VIS-02/03/08 define it). One stylesheet at a time; snapshot tests (`npm run test:visual`) catch regressions.
- **Effort**: L (mechanical, spread over files)

### VIS-02 · The real type scale is not the token type scale
- **Severity**: Major
- **Location**: 181 `font-size` declarations across component CSS; tokens claim {8, 9.5, 11, 12.5, 13, 15, 18}
- **Problem**: The app's most-used size is **12px (×35) — which isn't in the scale at all**. 49% of declarations are off-token (10, 10.5, 11.5, 13.5, 14, 16, 9, 8.5…), `--text-xl: 18px` is used nowhere, and no declaration anywhere references `var(--text-*)`. The "scale" is decorative.
- **Recommendation**: Re-cut to observed reality and then enforce: `--text-xs: 10px` (micro-badges), `--text-sm: 11px` (meta/labels), `--text-base: 12px` (body — the de-facto standard), `--text-md: 13px` (dialog body/inputs), `--text-lg: 15px` (dialog titles). Migrate the 8/8.5/9px meaning-bearing labels *up* to 10px while at it (see A11Y-08). Half-pixel sizes (9.5/11.5/12.5/13.5) render inconsistently on Windows at 100% DPI — drop them.
- **Effort**: M

### VIS-03 · Spacing lives on a 2px grid while the tokens sell a 4px grid
- **Severity**: Major
- **Location**: gap/padding/margin literals across component CSS; tokens `--space-1..10` (4px grid)
- **Problem**: ~65% of spacing values are off the 4px grid — **6px (×62) and 10px (×41) are the app's two most common spacing units**, plus 5/7/9/13/14/22px strays. Zero `var(--space-*)` uses. The rhythm on screen is actually fine (6/10 is a coherent 2px system); the token sheet just describes a different app.
- **Recommendation**: Legalize reality: add `--space-1-5: 6px` and `--space-2-5: 10px` (or re-base the scale on 2px), migrate literals, and treat 5/7/9/13px as bugs to round to the nearest step during migration.
- **Effort**: M

### VIS-04 · Light theme: colored *text* broadly fails contrast
- **Severity**: Major
- **Location**: status/accent tokens are shared across themes ([tokens.css](../src/renderer/src/theme/tokens.css) L231–268 keeps the dark-tuned hues in light mode); visible in [16-live-grid--light.png](screenshots/16-live-grid--light.png)
- **Problem**: The status palette was tuned for dark backgrounds and is reused as *text color* on white/near-white in light mode. Computed ratios on light surfaces: **amber #f3a52a ≈ 1.9–2.1 : 1** (quiet-leak IP badge, footer IP, DIRECT/CHECKING pills, loading labels — effectively illegible), **green #33c46b ≈ 2.3 : 1** (VERIFIED pill, live labels), **accent #3b9bff ≈ 2.9 : 1** (live-page URL, links), **red #ff5a52 ≈ 3.1 : 1**. All fail WCAG AA for normal text (4.5:1); amber fails even the large-text bar.
- **Recommendation**: Introduce per-theme *text-tier* status tokens and use them wherever the hue is applied to text rather than a dot/fill: light theme `--status-live-text: #15803d`, `--status-loading-text: #a16207`, `--status-dead-text: #dc2626`, `--accent-text: #1f6feb` (all ≥ 4.5:1 on white); dark theme can alias them to the existing hues (which pass: amber 8.1, green 7.4, red 5.4, accent 5.8 on chrome). Dots/fills keep the shared bright hues.
- **Effort**: M

### VIS-05 · `--faint` is used for real content but fails AA in both themes
- **Severity**: Major
- **Location**: `--color-text-tertiary` = #646d7a (dark) / #8c95a4 (light); used for hints, empty states, meta lines, section labels across ~80 call sites
- **Problem**: Computed: dark **3.1–3.3 : 1** (vs chrome/rail/cell surfaces), light **2.8–3.0 : 1**. This tier isn't decorative — it carries the placeholder hint, "EMPTY", search meta, settings hints, section labels. Users with average-or-worse vision, or a sunlit laptop, lose the entire third text tier.
- **Recommendation**: Raise the tier to pass at least 4.5:1: dark `#8a93a3` (≈4.9:1 on `--chrome`), light `#5d6879` (≈5.6:1 on white). Keep a *separate* truly-decorative token (`--ghost`) for the few places that want sub-AA whisper text (e.g. the EMPTY pads, if kept — GRID-09 suggests removing that text anyway).
- **Effort**: S (token change) + quick theme QA pass

### VIS-06 · Cell tiles barely separate from the canvas in dark mode
- **Severity**: Minor
- **Location**: `--color-border-subtle` #262b33 vs `--color-surface-chrome` #1b1e24 → **1.17 : 1**; see [01-empty-grid--dark.png](screenshots/01-empty-grid--dark.png)
- **Problem**: Tile borders and empty-pad dashes are ~1.2:1 against their background — at normal viewing distance the empty grid reads as one undifferentiated slab, and the "there are slots here" structure disappears. (WCAG 1.4.11 expects ~3:1 for meaningful boundaries; these are meaningful.)
- **Recommendation**: Either raise `--color-border-subtle` toward `#343b46` (≈1.8:1 — still subtle but visible) and use `--color-border-default` on tiles, or add the unused `--shadow-card` elevation to tiles so separation comes from depth instead of line. Verify against `test:visual` baselines.
- **Effort**: S

### VIS-07 · Status hues are duplicated as literals ~30 times, with two tinting idioms
- **Severity**: Minor
- **Location**: e.g. `#ff5a52`, `#f3a52a`, `#33c46b` literals and `rgba(255,90,82,…)` tints in [controls.css](../src/renderer/src/ui/controls.css), [celltile.css](../src/renderer/src/cells/celltile.css), [cellchrome.css](../src/renderer/src/cells/cellchrome.css) etc.; elsewhere the same tints are `color-mix(in srgb, var(--status-dead) 16%, transparent)`
- **Problem**: The exact status hex values are re-typed in component CSS (so a palette change won't propagate), and soft tints are made two different ways (`rgba` literal vs `color-mix` on the var), guaranteeing drift — `controls.css` contains both idioms today.
- **Recommendation**: Sweep literals → `var(--status-*)`; standardize tints on `color-mix(...)` (already the majority pattern). Mechanical.
- **Effort**: M

### VIS-08 · Motion/shadow tokens unused; de-facto duration is 0.12s
- **Severity**: Minor
- **Location**: 18 × `0.12s` transitions vs tokens {100, 200, 300ms}; 7 literal shadow recipes; `--shadow-dropdown/popover/card` never referenced; duplicate keyframes (`spin`, `leakPulse` re-declared alongside canonical `pan-spin`, `pan-pulse`)
- **Problem**: Same story as type/spacing: the app has a consistent motion feel (120ms) that the tokens don't describe, plus duplicated keyframes to maintain.
- **Recommendation**: Set `--duration-fast: 120ms` (match reality), migrate literals, delete duplicate keyframes in favor of the `pan-*` set, and point the 7 shadow recipes at the three shadow tokens.
- **Effort**: S–M

### VIS-09 · Two stylesheets reference tokens that don't exist
- **Severity**: Minor
- **Location**: [exportDialog.css](../src/renderer/src/surfaces/exportDialog.css) — `var(--border-strong)` and `var(--surface-sunken)` (defined nowhere); stale fallback `#626b78` in [gridPager.css](../src/renderer/src/cells/gridPager.css)
- **Problem**: Undefined custom properties make the declaration invalid at computed-value time — those rules silently fall back to inherited/initial values, i.e. the dialog's intended borders/wells don't render as designed. This is a latent visual bug, not just hygiene.
- **Recommendation**: Define the two tokens (or substitute `--border` / a `color-mix` well) and remove the stale fallback.
- **Effort**: S

### VIS-10 · Light-theme component gaps: invisible switch/slider thumbs, amber-on-amber
- **Severity**: Minor
- **Location**: [forms.css](../src/renderer/src/ui/forms.css) L139, L175 (`#fff` thumbs on light tracks); [cellchrome.css](../src/renderer/src/cells/cellchrome.css) L66–68 (amber text on amber tint); fixed black-alpha dialog scrim + dark-tuned shadows
- **Problem**: In light mode, the Switch/Slider thumbs are white on a near-white track (visible in [11-settings-top--light.png](screenshots/11-settings-top--light.png) — the OFF switch reads as an empty pill), and the quiet-leak badge is amber-on-amber-tint (compounds VIS-04). The universal black scrim/shadows are heavier than the light design language implies.
- **Recommendation**: Theme the thumbs (`--thumb: #fff` dark / `#3c4654` light, or add a border), pair VIS-04's amber-text token in the badge, and lighten the scrim in light mode (`rgba(23,26,31,0.35)`).
- **Effort**: S

### VIS-11 · Chrome dimensions are defined twice and disagree by a pixel
- **Severity**: Polish
- **Location**: [constants.ts](../src/shared/constants.ts) `VIEWBAR_HEIGHT = 36` vs token `--h-scopebar: 37px`; also duplicated `--w-rail`/`--w-inspector`/`--h-toolbar` vs `RAIL_WIDTH`/`INSPECTOR_WIDTH`/`TOOLBAR_HEIGHT`; table bulk-bar is 38px
- **Problem**: The native-view inset math (main process) needs numeric constants — fine — but the same dimensions exist as CSS tokens with a drifting value (36 vs 37). One pixel today; someone edits one side tomorrow and the native views misalign under the DOM chrome.
- **Recommendation**: Make constants.ts the single source and generate/inject the CSS vars from it at startup (`style.ts withVars` already exists for patterns like this), or at minimum add a unit test asserting the pairs match.
- **Effort**: S

### VIS-12 · z-index values are sane but unnamed
- **Severity**: Polish
- **Location**: implicit bands across CSS: cells 1–6, shell 9–12, dropdowns 50–60, modal 70–71, tooltip 80, toast 1000, outliers 20/50
- **Problem**: The layering works today, but the bands live only in scattered literals — the next overlay author has to reverse-engineer them.
- **Recommendation**: Define `--z-shell: 10; --z-overlay: 60; --z-modal: 70; --z-tooltip: 80; --z-toast: 100;` in tokens.css, migrate, and normalize the toast's 1000.
- **Effort**: S

---

**Top offenders by off-token literal count** (for sequencing the migration): appshell.css (80) → inspector.css (36) → import.css (34) → celltile.css (31) → exportDialog.css (25) → controls.css (22) → tableview.css / gridPager.css (20 each). Cleanest already: sectionlabel, keyvaluerow, resetGridDialog (0).
