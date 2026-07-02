# 06 · Accessibility

Method: code sweep of every renderer component/stylesheet (focus rules, ARIA, keyboard handlers, target sizes), computed WCAG contrast ratios for the token palette, plus review of the repo's own axe harness (`tests/e2e/a11y*.spec.ts` — note: its state drivers still use pre-redesign `.fui-*` selectors, so its green runs under-test the current UI).

**Strong foundation first** — worth protecting: all overlays are Radix (focus trap, Escape, focus restore for free); `IconButton` makes `aria-label` compile-time required, so there are *no* unlabeled icon buttons; the grid has a real roving-tabindex with arrows/Home/End/Alt+1–9; all three panel resizers expose full `role="separator"` + `aria-value*` + keyboard; there's a global `prefers-reduced-motion` kill switch; StatusLegend and GridPager have polite live regions. The findings below are the gaps around that foundation.

---

### A11Y-01 · Search results cannot be activated by keyboard
- **Severity**: Major
- **Location**: [SearchBox.tsx](../src/renderer/src/shell/topbar/SearchBox.tsx) L79–82 (result rows fire on `onMouseDown` only), L180, L249 (both clear buttons likewise)
- **Problem**: Result rows are `<button>`s, so Tab reaches them — but pressing Enter/Space dispatches a *click*, and the handler listens only to `mousedown` (chosen so selection beats the input's blur). Net effect: a keyboard user can focus a result and press Enter forever; nothing happens. There's also no combobox pattern (no `role="listbox"`, no ArrowDown from the input, no `aria-activedescendant`).
- **Recommendation**: Add `onClick` alongside `onMouseDown` (guard against double-fire with `e.detail`), or switch to `onPointerDown` + `onKeyDown`. Better: implement the ARIA combobox pattern — input `role="combobox" aria-expanded`, panel `role="listbox"`, ArrowUp/Down moves an active row, Enter selects. Radix has no combobox; the manual pattern is ~40 lines.
- **Effort**: S (fix activation) / M (full combobox)

### A11Y-02 · Toasts are never announced
- **Severity**: Major
- **Location**: [Toaster.tsx](../src/renderer/src/toast/Toaster.tsx) L107 — container is `role="region"` only; no `aria-live`, no `role="status"/"alert"` on items (verified)
- **Problem**: Every async outcome in this app lands as a toast — export finished, workspace saved, governor parked a cell, "launched without a proxy" security warning. None of it is announced to screen readers. The security warning especially is legally-adjacent copy that a blind user simply never receives.
- **Recommendation**: Give the list container `aria-live="polite"` + `role="status"`, and render `error`/`warning` toasts in a sibling `aria-live="assertive"` container. Pair with COMP-10's kind icons for the color-only issue.
- **Effort**: S

### A11Y-03 · Contrast: the third text tier and light-theme colored text fail AA
- **Severity**: Major
- **Location**: token palette; computed ratios (see [04-visual-design.md](04-visual-design.md) VIS-04/05 for the fix design):
  | Pair | Ratio | AA (4.5) |
  |---|---|---|
  | `--faint` #646d7a on dark surfaces | 3.08–3.30 | ✗ |
  | `--faint` #8c95a4 on light surfaces | 2.82–3.02 | ✗ |
  | amber #f3a52a text on light | **1.92–2.05** | ✗✗ |
  | green #33c46b text on light | 2.27 | ✗ |
  | accent #3b9bff text on light | 2.87 | ✗ |
  | red #ff5a52 text on light | 3.07 | ✗ |
  | dark theme colored text (amber 8.13 / green 7.35 / red 5.44 / accent 5.82) | — | ✓ |
  | `--dim` both themes (6.56 / 6.81), primary (13.96 / 15.75) | — | ✓ |
- **Problem**: Hints, empty states, meta text (`--faint`) fail in both themes; in light theme every status-colored *text* fails, with the amber leak/DIRECT strings near-invisible (≈2:1). Note the existing axe suite reports contrast clean — because its drivers no longer reach the redesigned states.
- **Recommendation**: VIS-04 (per-theme `*-text` status tokens) + VIS-05 (raise `--faint`). Then refresh the axe suite's selectors so this class of regression gets caught (its `.fui-*` drivers predate the redesign).
- **Effort**: M

### A11Y-04 · ~40 interactive classes have no visible focus style
- **Severity**: Major
- **Location**: sweep result — components with proper 2px accent `:focus-visible` rings: ~21; interactive classes with none: ~40, including `.cell-chrome__icon` (all five per-cell actions), `.toolbar__brand`, `.pill-button` (Emulation/Mirror/Grid sizing triggers), `.grid-pager` buttons, `.workspace-rail__row`, `.bulk-bar__pick`, toast buttons; 4 rules suppress outline outright — worst is [help.css](../src/renderer/src/surfaces/help.css) L4: the *deliberately focusable* guide scroll region (`tabIndex={0}`) has `outline: none` (verified)
- **Problem**: Keyboard users lose the focus position exactly in the highest-traffic chrome (toolbar pills, cell actions). The help dialog is focusable *for* keyboard scrolling and then hides its own focus.
- **Recommendation**: One global rule covers most of it: `:where(button, [role="button"], [tabindex]):focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }` in index.css, then delete the four suppressions and keep component-specific rings where they already exist.
- **Effort**: S

### A11Y-05 · Pool delete is unreachable by keyboard (hover-revealed)
- **Severity**: Minor
- **Location**: [workspacerail.css](../src/renderer/src/shell/rail/workspacerail.css) L93–98 — `.workspace-rail__row-actions { display: none; }`, shown only on `.workspace-rail__row:hover` (verified; no `:focus-within` arm)
- **Problem**: `display:none` removes the button from the tab order entirely; there is no keyboard path to delete a pool.
- **Recommendation**: Add `.workspace-rail__row:focus-within .workspace-rail__row-actions { display: flex; }` and use `visibility`/`opacity` instead of `display:none` so the control stays focusable. (Pairs with RAIL-03's undo toast.)
- **Effort**: S

### A11Y-06 · Mouse-only interactions in the table and sheets
- **Severity**: Major (as a set)
- **Location**: table sort `<th onClick>` with no `aria-sort`, no keyboard ([TableView.tsx](../src/renderer/src/table/TableView.tsx) L353–366); row-select/focus `<tr onClick>` (L395); "+ Add cell" `<tr onClick>` (L539–545); **column resize handle is `aria-hidden` with no keyboard path** (L218–229) — a regression against the repo's own pinned a11y-round2 fix (the config-panel column resizers used to expose `role="separator"` + arrow keys, per the round-2 spec); ImportSheet's textarea/preview divider has `role="separator"` but no `tabIndex`/`aria-valuenow` ([ImportSheet.tsx](../src/renderer/src/surfaces/ImportSheet.tsx) L333–338); ColumnsControl reorder is HTML5-drag only (toggle works by keyboard, order doesn't) ([ColumnsControl.tsx](../src/renderer/src/shell/viewbar/ColumnsControl.tsx) L44–70); grid tiles in select mode toggle on click but Enter/Space don't toggle selection ([CellTile.tsx](../src/renderer/src/cells/CellTile.tsx) L225)
- **Problem**: Each is individually small; together they wall off the table (the power-user surface) and parts of the sheet from keyboard users.
- **Recommendation**: Sort: make header content a `<button>` + `aria-sort`. Add-cell row: `<button>` inside the cell. Column resize: restore the round-2 pattern (focusable `role="separator"`, ←/→ ±8px, `aria-valuenow` = px). Sheet divider: `tabIndex={0}` + ArrowUp/Down. Columns reorder: Alt+↑/↓ on the focused row. Tiles: handle Enter/Space in the existing `onKeyDown` when `selecting`.
- **Effort**: M

### A11Y-07 · Click targets far below minimum
- **Severity**: Minor
- **Location**: pager page segments ≈7px thick ([gridPager.css](../src/renderer/src/cells/gridPager.css)); mac traffic lights 12px; ⓘ info triggers 12–13px (Settings/Export/verify box); search clear 18px; cell-chrome icons 20×20; ~8 zero-padding text-link buttons ("Reset to default", "Stop", "Clear search")
- **Problem**: WCAG 2.5.8 asks ≥24×24 CSS px (AAA 44); the pager segments and info dots are effectively precision work even for mouse users, worse on high-DPI trackpads.
- **Recommendation**: Give small controls a padded hit area (`padding` + negative margin keeps layout): pager segments ≥16px thick with 24px hit; info triggers wrap in a 24px inline-flex box. The pager redesign (GRID-03) resolves its case wholesale.
- **Effort**: S–M

### A11Y-08 · Meaning-bearing text at 8–9.5px
- **Severity**: Minor
- **Location**: leak-IP badges 8px ([cellchrome.css](../src/renderer/src/cells/cellchrome.css)), footer badges/hints 8.5–9.5px, section labels 9px (~15 rules)
- **Problem**: The *security-critical* string in the whole app — the leaked real IP — renders at 8px. Tiny caps for decorative labels is a style choice; 8px for load-bearing content is not.
- **Recommendation**: Floor meaning-bearing text at 10px (VIS-02's re-cut scale); keep ≤9px only for decorative all-caps labels with an accessible name elsewhere.
- **Effort**: S

### A11Y-09 · Color-only signals
- **Severity**: Minor
- **Location**: toast kind = border color only ([toaster.css](../src/renderer/src/toast/toaster.css) L30–44); tile status = dot color only (aria-label exists, but no visible text equivalent — the table pairs dot+word, the tile doesn't); table row status line = 3px colored inset whose text twin (Status column) is hideable; footer IP red-tint = only cue that a cell is direct besides color
- **Problem**: WCAG 1.4.1 — several statuses have no non-color channel for sighted colorblind users (dead #ff5a52 vs crashed #cf5ce8 in particular are close under deuteranopia).
- **Recommendation**: Toasts: kind icons (COMP-10). Tiles: the dot's `data-status` is already there — add a distinct *shape* per class (dot / ring / triangle) or keep a 2-letter status glyph in the chrome on hover. Table: prevent hiding the Status column while the color line is the only other cue (or always render the line's tooltip).
- **Effort**: M

### A11Y-10 · Tooltip-dependent meaning (and tooltips that can't open)
- **Severity**: Minor
- **Location**: disabled-button tooltips never show (5 sites — COMP-03); the leak badges' only explanation is a native `title` (COMP-02); ImportSheet "?" helpers are `role="img"` spans without `tabIndex` — keyboard users can't open them ([ImportSheet.tsx](../src/renderer/src/surfaces/ImportSheet.tsx) L107–111)
- **Problem**: Critical explanations live in hover-only or unreachable affordances.
- **Recommendation**: COMP-02/03 fixes; give the "?" spans `tabIndex={0}` (the Settings InfoTip already does this correctly — copy it).
- **Effort**: S

### A11Y-11 · Accessible names that don't contain the visible label
- **Severity**: Polish
- **Location**: grid-sizing trigger shows "Fit" but is named "Grid sizing and scroll" ([GridSizingControl.tsx](../src/renderer/src/shell/viewbar/GridSizingControl.tsx) L99); brand button shows the workspace name but is named "Workspace and application menu" ([Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx) L91)
- **Problem**: WCAG 2.5.3 (Label in Name): voice-control users say "click Fit" and miss.
- **Recommendation**: Include the visible text: `aria-label={\`Grid sizing and scroll: ${active.label}\`}`; brand: `\`${workspaceName} — workspace and application menu\``.
- **Effort**: S

### A11Y-12 · The axe harness tests the previous UI
- **Severity**: Minor (process)
- **Location**: [tests/e2e/a11y.spec.ts](../tests/e2e/a11y.spec.ts) / a11y-round2.spec.ts — drivers reference pre-redesign `.fui-*` (Fluent) selectors
- **Problem**: The suite runs green while missing the redesigned states — which is how A11Y-03/-06 regressions slipped past a previously-passing bar (the round-2 column-resize fix regressed silently).
- **Recommendation**: Refresh the state drivers to the current `data-testid`s (the visual spec's helpers already boot every state — reuse them), and re-pin the round-2 assertions.
- **Effort**: M
