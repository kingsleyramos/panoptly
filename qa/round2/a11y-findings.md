# Panoptly — Round 2 accessibility analysis

**Scope.** (1) Regression-check the Round 1 a11y fixes; (2) scan fresh for new violations across
the surfaces that changed since Round 1 (workspace / share dialogs, new status visuals, bulk
cluster, empty states) in **both themes**; (3) go beyond the WCAG 2.1 AA floor and analyze where the
keyboard and screen-reader experience is *technically-passing-but-poor*, grounded in the real
workflows. **Analysis only — nothing here is implemented.** Recommendations feed the backlog.

**Method.** axe-core 4.12.1 (`wcag2a, wcag2aa, wcag21a, wcag21aa`) injected into the renderer over
the same offline harness as Round 1 ([a11y.spec.ts](../../tests/e2e/a11y.spec.ts) → measured report
[a11y-axe-report.md](a11y-axe-report.md)), plus a new assertion spec
[a11y-round2.spec.ts](../../tests/e2e/a11y-round2.spec.ts) that pins the Round 1 fixes and encodes
each new finding as a flag-on-fix `test.fail()`. Keyboard traversal + SR experience analyzed by
code-reading the renderer components (axe sees the renderer DOM only; native `WebContentsView` cell
bodies are out of scope — the visited site owns those). Runs: `qa/round2/_a11y-run.log`,
`_a11y-round2-run.log`, `_a11y-visual.log` (gitignored).

---

## Part 1 — Regression check: Round 1 fixes held ✅

| # | Round 1 fix | Round 1 axe | Round 2 axe | Verdict |
|---|---|---|---|---|
| **#1** | Form controls programmatic labels (grid SpinButton, URL/proxy/import inputs) | `label` **critical ×14** | **0** | ✅ **HELD** — no `label` rule in any state. |
| **#10** | Per-cell status DOT given a valid role | `aria-prohibited-attr` **serious ×54** | **0** | ✅ **HELD** — status indicators now `role="img"` (CellChrome.tsx:306, ProxyTable.tsx:973/1059). |
| **#11** | Hidden-focusable `<i>` (Tabster sentinels) | `aria-hidden-focus` **serious ×8** | **serious ×8** | ✅ **As designed** — *deferred*, not regressed. Confirmed still the `tabster`-injected focus sentinels (`<i tabindex=0 role=none aria-hidden=true>`), never announced, never Tab-reachable; the backlog's `tabindex=-1` "fix" would break focus trapping. Third-party false positive; no action. |
| **#30** | Remove ~60 non-action tab stops from the table status labels | (manual) | confirmed | ✅ **HELD** — table status cells are `role="img"` with **no** `tabIndex` (ProxyTable.tsx:1059). See **E1** for the same defect *still present in the cell chrome*. |
| **#40** | Keyboard-operable resize for panel divider + table columns | (manual) | confirmed reachable | ⚠️ **HELD but incomplete** — config-panel divider is a correct `separator` with `aria-valuenow/min/max` + arrow keys (App.tsx:959). Table columns are focusable `separator`s **but ship no `aria-valuenow`** → this *introduced* a new critical axe violation, **A1** below. |

**Visual regression:** `npm run test:visual:run` → **3/3 pass, no drift**. The Round 1 a11y fixes
(roles, aria-labels, the new separators) did not perturb any committed baseline.

---

## Part 2 — New violations (ranked by severity)

Round 1's count was 3 rules / 76 occ. Round 2 measures **4 rules / 37 occ** — the two big Round 1
defects are gone; three *new* ones appeared, two of them introduced by Round 1's own fixes.

| Sev | ID | Rule | Where | Occ | Root cause |
|---|---|---|---|---|---|
| **High** | **A1** | `aria-required-attr` (critical) | config-panel + table, both themes | 20 | #40's table-column resize separators omit the required `aria-valuenow`. |
| **Major** | **A2** | `scrollable-region-focusable` (serious) | Help dialog (new surface) | 1 | Long scrollable dialog body is not keyboard-focusable. |
| **Major** | **A3** | `color-contrast` (serious) | table, **light** theme only | 1 | Status glyph on a selected/hover row tint drops to 4.42:1. |
| **n/a** | A0 | `aria-hidden-focus` (serious) | config-panel + table | 8 | Pre-existing Tabster sentinels — **deferred** (#11), not new. |

### A1 — `aria-required-attr` (critical, 20 occ) — *regression introduced by the #40 fix*

The table column-resize handles (ProxyTable.tsx:677-705) declare `role="separator"` +
`aria-orientation` + `tabIndex={0}` but **no `aria-valuenow`**. Per ARIA, a *focusable* separator is
a window-splitter and `aria-valuenow` is **required** — axe rates the omission **critical**. The
sibling fix in the same PR did it correctly: the config-panel divider carries
`aria-valuenow/aria-valuemin/aria-valuemax` (App.tsx:965-967). 20 occurrences = the resizable
columns × {config-panel, table} × {dark, light}.
- **axe:** *"Required ARIA attribute not present: aria-valuenow"* on `span[aria-label="Resize URL column (arrow keys)"]` (and the other columns).
- **Fix (S):** mirror the panel divider — add `aria-valuenow` (current width as int/%), plus `aria-valuemin`/`aria-valuemax`, updated in the same handler that nudges the width. Also lets SR users hear the width while arrowing.
- **Guard:** `a11y-round2.spec.ts` → *"NEW (#A1): table resize separators must expose aria-valuenow"* (`test.fail`, flags on fix).

### A2 — `scrollable-region-focusable` (serious, Help dialog) — *new surface*

The **Help / User Guide dialog** (new since the Round 1 sweep, which never opened it) has a long
scrollable body. axe: *"Scrollable region must have keyboard access"* on `.fui-DialogContent` —
*"Element should have focusable content / Element should be focusable."* A keyboard-only user who
can't reach an interactive child cannot scroll the guide at all (WCAG 2.1.1 Keyboard). The short
Settings dialog (audited in the main sweep) is unaffected because it doesn't scroll.
- **Fix (S):** give the scroll container `tabIndex={0}` (and an `aria-label`/heading association) so it's a focusable, arrow-scrollable region; or ensure a focusable element sits inside the scroll area.
- **Guard:** `a11y-round2.spec.ts` → *"NEW (#A4): Help dialog scrollable region must be keyboard-accessible"* (`test.fail`).

### A3 — `color-contrast` (serious, light theme, 1 occ) — *borderline*

In the **light** theme table, a status glyph (`role="img"`, `colorNeutralForeground3` = `#707070`)
sits on a **selected/hover row tint** (`#ebf3fc`, the brand row-selection background) at 12px →
**4.42:1**, just under the 4.5:1 AA-normal threshold. The default (non-selected) row passes; only the
transient selected/hover state trips it, which is why Round 1 (no row selected during capture) read
contrast-clean. Dark theme is unaffected.
- **Fix (S):** bump the on-selection glyph to `colorNeutralForeground2`/`Foreground1`, or darken the light selected-row tint a step. Low practical impact (transient state, 0.08 short) but a real AA miss.

### Verified clean on the new/changed surfaces

axe found **no** violations on: onboarding/StarterDialog, empty-grid, proxies-popover, **settings
dialog**, **live-grid**, **cell-chrome**, **parked-tray** (both themes), nor critical/serious issues
in the Workspaces submenu, Export/Share submenu, or bulk **Mute All** toggle. The new status visuals
(distinct shape-per-state dot + `role="img"` + `aria-label`) and the filtered-to-zero empty state
carry accessible names/roles. The **MissingCredsDialog** (the share-workspace password re-entry — the
"share dialog") is clean by inspection: every password field has an explicit
`aria-label="Password for user@host:port"` (MissingCredsDialog.tsx:79), title, and dialog
title/actions. **button-name** stays clean — every icon-only toolbar/chrome button has an aria-label.

---

## Part 3 — Experience analysis (beyond the AA floor)

These pass axe (or nearly) but make the real workflows tedious or quiet. Ranked by how much they hurt
actual use. Workflows referenced: **(W1)** build a grid; **(W2)** relaunch one dead cell among many;
**(W3)** the workspace / share dialogs; **(W4)** manage a 30-cell batch.

| Rank | Finding | Workflow | Why it hurts | Effort |
|---|---|---|---|---|
| **E1** | **No live-region announcements for dynamic status.** A cell flipping live→dead→crashed only updates the status dot's `aria-label` in place, and the inline crash-relaunch overlay (CellChrome.tsx:315) appears, with **no `aria-live`** anywhere in the renderer. The filtered-to-zero swap and the proxy **Test** results panel (ProxyPoolBar.tsx:256) are likewise silent. A SR user watching a 30-cell batch gets **no signal** when cells die or verification completes — the core "did it work?" question. (Fluent toasts *are* announced, but most status lives in the DOM, not toasts.) | W2, W4 | The single biggest SR gap: the product's whole value is *seeing* per-cell health, and that channel is mute for SR users. | **M–L** |
| **E2** | **Reaching one dead cell costs a long Tab walk; no roving focus or "jump to cell".** Each live cell's chrome is ~6-8 tab stops (mirror, back, forward, reload split-button, **status dot (E3)**, URL, mute, more, close). To relaunch the 1 dead cell in a 30-cell grid a keyboard user Tabs through *everything before it* — easily 100+ stops. There's no grid landmark, no roving `tabindex`/arrow-nav between tiles, and no "focus cell N" accelerator. | W2, W4 | Turns a 1-click mouse task into a marathon for keyboard/SR users — the exact batch scale the app targets. | **L** |
| **E3** | **Cell-chrome status dot is still a tab stop.** CellChrome.tsx:305 keeps `tabIndex={0}` on the `role="img"` dot — the *same* non-actionable tab-stop tedium #30 removed from the table, still present **per live cell** (30 wasted stops at scale). Not an axe violation (focusable `role=img` is legal) but it directly worsens E2. | W2, W4 | One-line cause of a big chunk of E2's Tab bloat. | **S** |
| **E4** | **Grid cell dividers are pointer-only.** [GridResizers.tsx](../../src/renderer/src/cells/GridResizers.tsx) is bare `<div>`s with `onPointerDown` only — no `role="separator"`, no keyboard, unlike the table columns/panel divider that #40 fixed. Resizing the live grid is mouse-only. | W1 | Inconsistent with #40; keyboard users can't fine-tune the grid. Softened by the keyboard-reachable R×C presets (Ctrl+1/2/3/6), so it's a refinement not a dead end. | **M** |
| **E5** | **Placeholder-only name inputs.** The "Save current as…" workspace input (WorkspacesMenu.tsx:77) and the "Pool name" input (ProxyPoolBar.tsx:238) rely on `placeholder` as their only name. axe's `label` accepts placeholder so it's not flagged, but the name vanishes on type and SR support is inconsistent. | W3, W1 | Quiet, fixable papercut on two save flows. | **S** |
| **E6** | **Power-user accelerator gaps.** The global set is good (Ctrl+S/O, Ctrl+, , Ctrl+Shift+E/R/F5, Ctrl+1/2/3/6, F1; #37's dead comma is fixed). Missing for the batch workflow: **relaunch-all-dead/crashed**, a per-cell focus/relaunch shortcut (pairs with E2), **Mute All** (toolbar/menu only, no accel), and a Launch/Quick-Launch key. | W2, W4 | A 30-cell operator lives on the keyboard; the gaps force mouse round-trips for the most repeated recovery action. | **M** |
| **E7** | **Resize separators announce no value (SR clarity).** Beyond the A1 axe failure, even the *correct* panel divider announces only its label — fixing A1 (real `aria-valuenow` + `aria-valuetext` like "URL column, 240px") makes arrow-resize actually usable by SR, not just legal. | W1 | Turns a compliance fix into a usable one. | **S** (folds into A1) |

**What's already good (don't gold-plate):** toasts are announced via Fluent's `Toaster`
(`role="alert"`); icon-only controls are uniformly labeled; the slot-numbering 0-/1-based mismatch
(#12) is resolved so cross-references are consistent; menus expose their accelerators as
`secondaryContent`; the status dot's `aria-label` ("Browser status: live") is concise. The SR
*labeling* is solid — the gap is *announcing change* (E1) and *navigation efficiency* (E2/E3), not
naming.

---

## Recommended backlog order

1. **A1** (S) — add `aria-valuenow` to table-column separators. Critical axe + folds in **E7**. *Regression from #40 — fix first.*
2. **E3** (S) — drop `tabIndex={0}` from the cell-chrome status dot. One line; biggest cheap win on E2.
3. **A2** (S) — make the Help dialog scroll region keyboard-focusable.
4. **A3** (S) — lift the light-theme selected-row status-glyph contrast to ≥4.5:1.
5. **E5** (S) — real `aria-label`s on the workspace/pool name inputs.
6. **E1** (M–L) — add `aria-live` (polite for verify/results, assertive for crash/dead) for per-cell status + the proxy Test panel. *Highest user value.*
7. **E6** (M) — add relaunch-all-dead + Mute All + per-cell-focus accelerators.
8. **E2** (L) — grid landmark + roving tabindex / arrow-nav between tiles + "focus cell N". *Largest, highest payoff for keyboard/SR batch operators.*
9. **E4** (M) — keyboard-operable grid cell dividers (mirror #40's pattern). Lower priority — preset grid sizes are already keyboard-reachable.

*No-action:* **A0 / #11** `aria-hidden-focus` (Tabster sentinels) — third-party false positive,
deferred by design.
