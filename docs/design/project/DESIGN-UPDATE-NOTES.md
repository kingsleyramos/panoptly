# Design Update Notes — Sync to Implementation

> **Status:** PHASE 0 (drift map / plan). Read-only pass complete; no design files edited yet
> except this one. Branch: `design/sync-to-implementation`.
>
> **Scope:** Re-author the design-reference files under `docs/design/project/` so they match the
> **current shipped UI/UX** (React implementation under `src/renderer/`). UI/UX only — appearance,
> layout, copy, states, motion. No business logic, no IPC/main-process detail. `src/` is read-only
> source of truth and is never modified.
>
> This document is the **plan**. It will be completed in Phase 6 into a changelog of what actually
> changed. Each later phase is committed separately and paused for review.

---

## 0. Headline drifts (the big picture)

These are the systemic changes that ripple across many files:

1. **Iconography is now Lucide, not Unicode.** The app draws every icon from **lucide-react**, re-exported
   through a semantic registry at `src/renderer/src/ui/icons/index.ts` (`ReloadIcon`, `SoloIcon`,
   `ParkIcon`, `CloseIcon`, `MuteIcon`/`UnmuteIcon`, `VerifyIcon`, `WarningIcon`, `InfoIcon`, …). The
   design docs still document a **Unicode-glyph** system (↻ ⤢ ⏸ ✕ ⚠ …). Every file that shows an icon —
   `readme.md` iconography table, all component trios, all HTML mockups, the masters — must adopt the
   semantic Lucide set and render real Lucide SVG glyphs. **This is the single largest change.**

2. **The "scope bar" is now the "View Bar" (34px).** Renamed and restructured. Status counts are now an
   **inline status legend** in the view bar (Live / Loading / Idle / Dead / Crashed + **Proxy fail** +
   **Leak** + ⏸ parked), not separate StatCounters with a `?` button. The grid-size + view-mode controls
   moved here. (Token `--h-scopebar: 37px` may now be a 34px view bar — flag to verify in Phase 1.)

3. **Toolbar batch ops are icon-only.** The old text buttons **Verify all / Reload all / Mute all** are
   now bare **icon buttons** (VerifyIcon, ReloadIcon↔CloseIcon-while-loading, MuteIcon/UnmuteIcon). Launch
   is a **split button** (chevron menu: Activate parked / Delete parked / Reset grid…). New: a workspace
   **brand menu**, an **Emulation pill**, a **Mirror pill** with back/forward nav arrows, a Fullscreen
   toggle, and Window controls.

4. **Inspector gained the full proxy-verify state set + an ⓘ explainer.** Verify badge now reads
   **WORKING / DIRECT / REAL IP EXPOSED / DOWN / VERIFYING…**, each with a one-line help string surfaced
   through an **ⓘ info button**. The leak states (DIRECT, REAL IP EXPOSED) are new and must be integrated
   into the inspector mockup and the master.

5. **Parking model changed.** Parked cells now live **in the grid/table** as parked tiles (Activate /
   Delete), not in a left-rail "PARKED" list. The rail no longer has a PARKED section or a CREDENTIAL
   STORE banner (credential-store status moved into Settings). Launch-menu carries "Activate parked (N)" /
   "Delete parked (N)".

6. **Grid sizing redesign already landed.** Fit / Pages / Snap-scroll modes (with a Direction toggle and a
   per-screen C×R window) replaced the old Fit/Horizontal/Vertical/Free + grid-shrink-confirm. The
   `grid-sizing-redesign.md` and `interaction-map.md` already reflect this; other files do not.

7. **Dialog inventory changed.** New/renamed surfaces: **Starter** (4-card onboarding), **ResetGrid**,
   **ExportResults** (was "Export cell data"), **ExportWorkspace** (Save As / Export modes),
   **StatusLegend** dialog, **MissingCreds**, **ProxyEdit**, **Help** (full user guide), **ImportSheet**
   ("Launch from list"). Likely **removed**: grid-picker, grid-shrink-confirm, standalone new-pool modal,
   standalone Save/Workspaces modal (now a toolbar menu). To verify per-file in Phase 3.

8. **Tokens are essentially already in sync.** `theme/tokens.css` mirrors the design `tokens/*.css` 1:1.
   Only code-side additions: `--accent-strong: #1f6feb` and `--accent-rgb: 59, 155, 255` (A11y: a darker
   accent for solid fills with white text), plus a semantic `--table-surface`. Phase 1 is light.

---

## 1. Token files — `tokens/*.css`

Source of truth: `src/renderer/src/theme/tokens.css` (consolidated mirror of these files + a legacy bridge).

| Design file | Impl source | Drift | Planned action (Phase 1) |
|---|---|---|---|
| `tokens/colors.css` | tokens.css `:root` color block | **In sync.** Code adds `--accent-strong:#1f6feb` + `--accent-rgb:59,155,255` (A11y solid-fill accent) not present here. | Add the two A11y accent tokens with a short comment; values verbatim. Confirm all hexes match (they do). |
| `tokens/colors-light.css` | tokens.css `[data-theme='light']` | **In sync** (surfaces/text/borders/accent-alphas/shadow all match). Code also remaps `--table-surface:#ffffff`. | Add `--table-surface` light override note; otherwise no change. |
| `tokens/spacing.css` | tokens.css spacing/radius/heights/widths | **In sync** (space scale, radius xs→3xl, heights, widths, grid all identical). `--h-scopebar:37px` vs the live 34px **View Bar** — possible drift. | Verify the view-bar height in code; if 34px, correct/annotate. Else unchanged. |
| `tokens/typography.css` | tokens.css type block | **In sync** (families, size scale 2xs→xl, weights, tracking, leading). Design keeps a Google-Fonts `@import`; code bundles fonts (impl detail — leave the design @import). | No value change. |
| `tokens/shadows.css` | tokens.css elevation + glow | **In sync** (window/chrome/dropdown/popover/card + glow-live/loading/dead/crashed). | No change. |
| `tokens/motion.css` | tokens.css motion + keyframes | **In sync** (durations, easings, `pan-pulse`/`pan-shimmer`/`pan-spin`/`pan-floaty`). | No change. |

**Guidelines specimens** (`guidelines/*.card.html`) render token values: colors-surfaces, colors-status,
colors-accent, colors-light, type-scale, type-mono, type-labels, spacing-scale, spacing-radius,
spacing-components, shadows, motion. Since token values didn't change, these are largely correct — refresh
only any specimen whose displayed value drifted (and the `colors-accent` card if it should show the
A11y `--accent-strong`). Re-verify each renders current hexes.

---

## 2. Component library — `components/{core,data,feedback,overlays}` + `readme.md`

Source of truth: `src/renderer/src/ui/*.tsx` + co-located CSS, and `src/renderer/src/ui/icons/index.ts`.

**Naming reconciliation (design name → code primitive):**

| Design entry | Code reality | Action |
|---|---|---|
| **Toggle** (core) | `Switch.tsx` | Keep "Toggle" as the design name; note it ships as `Switch`. Reconcile props (checked/disabled; 44×24 track, 20px thumb, accent-strong fill). |
| **StatusDot** (core) | `Dot.tsx` | Keep "StatusDot"; note code name `Dot` (props: color, size=7, pulse). |
| **Modal** (overlays) | `Dialog.tsx` (Radix) | Keep "Modal"; note code name `Dialog` (width default 520, header+scroll body+footer, overlay 50% + 2px blur, CloseIcon). |
| **Dropdown** (overlays) | split across `Select.tsx` / `Popover.tsx` / `Menu.tsx` | Reframe "Dropdown" as the popover/select pattern; point to the three primitives. |
| **Badge** (core) | not a `ui/` primitive — CSS-class spans (status/role/type/leak pills) | Keep as a documented **visual pattern**; note it is not a standalone component (styled spans + `Pill`). |
| **WindowControls** (core) | `shell/topbar/WindowControls.tsx` (not in `ui/`) | Keep; note it lives in the shell, mac dots vs Windows ─ □ ✕. |
| **Toast** (feedback) | `toast/Toaster.tsx` | Update to real kinds: info/success/error/warning/**loading** (with spinner, no auto-dismiss), durations 3500/3500/6000/5000/∞, bottom-right stack, pause-on-hover, optional action link. |
| **Banner** (feedback) | CSS-class alert pattern (export warnings, cred notes, DANGER) | Keep as documented pattern; note it's composed, not a primitive. |
| **EmptyState** (feedback) | composed pattern (search no-match, filtered table) | Keep as pattern. |
| **Spinner** (feedback) | `Spinner.tsx` | In sync (size, accent top, 0.6s spin). Minor refresh. |
| **ProgressMeter** (feedback) | `ProgressMeter.tsx` | Update: 3px track, auto-color green<60 / amber 60–85 / red>85, label + display, tabular-nums. |
| **CellCard** (data) | `cells/CellTile.tsx` + `CellChrome.tsx` | Re-author to current tile: status dot, mono nick, LEADER/SYNC pills, leak badge, **Lucide** action row, footer geo/IP/device(DSK/MOB)/MUTE. |
| **DataTable** (data) | `table/TableView.tsx` | Update columns + proxy-status badges (VERIFIED/LEAK/DOWN/CHECKING/DIRECT). |
| **StatCounter** (data) | view-bar status legend spans | Keep as pattern; reframe to the inline legend (+ Proxy fail, Leak). |
| **FilterChip** (data) | `FilterChip.tsx` | In sync (active/muted, 24px, pill). Minor refresh. |
| **KeyHint** (data) | `KeyHint.tsx` | In sync. Refresh (kbd 16px). |
| **KeyValueRow** (data) | `KeyValueRow.tsx` | In sync (label/value, mono, tabular-nums). |
| **CollapsibleSection** (data) | inspector accordion pattern (`inspector.css`) | Keep as pattern; SectionLabel header + chevron. |
| Button, IconButton, Input, Textarea, Checkbox, Slider, Pill, SegmentedControl, SectionLabel | `ui/*.tsx` (same names) | Reconcile props/variants/sizes/states to code (see Phase-2 detail). |

**New real primitives in code with NO design entry** — decide in Phase 2 (add only if user-visible):
- **Select** (`Select.tsx`) — used in inspector emulation + settings. **Add** (data or overlays) — real, visible.
- **Popover** (`Popover.tsx`) — backs emulation/search/sizing dropdowns. **Add or fold into "Dropdown".**
- **RadioGroup** (`RadioGroup.tsx`) — used in Export Results (format). **Add** a small entry.
- **Tabs** (`Tabs.tsx`) — verify it's actually rendered in any visible surface before adding; if unused in UI, skip and note.

**Per-component updates (Phase 2):** for each, update the `.d.ts` props, `.prompt.md` (variants/sizes/usage),
the `.jsx` reference markup, and the `*.card.html` specimen. Replace Unicode `icon="↻"` usage with the
Lucide semantic icon name (and render Lucide SVG in specimens). Preserve the `@startingPoint` annotation
format. Update `readme.md` §Iconography from the Unicode table to the **Lucide semantic set** (group:
per-cell actions, nav/chrome, status/decorative, grid-sizing modes, window/generic, arrows/chevrons,
shapes) and note the underlying library is lucide-react.

---

## 3. UI-kit screen mockups — `ui_kits/workspace/*.html`

Source of truth: shell/cells/table/surfaces + `App.tsx`. Re-author EACH from scratch to current layout,
regions, copy, tokens, and **Lucide** icons. Per the region map, every screen changed at least its icons +
the view-bar/toolbar chrome.

| Mockup file | Current screen | Drift / planned action |
|---|---|---|
| `index.html` | Workspace (grid) | Re-author: icon-only toolbar batch ops, Launch split button, Emul/Mirror pills, 34px **View Bar** w/ inline status legend (+Proxy fail/Leak), Lucide cell action row, parked-in-grid. |
| `table-view.html` | Table | Update columns + proxy-status badges (VERIFIED/LEAK/DOWN/CHECKING/DIRECT), Lucide row actions, parked rows. |
| `split-view.html` | Split | Refresh chrome + Lucide; draggable divider; both panes. |
| `solo-view.html` | Solo | Verify it still exists as a view; refresh browser-chrome bar + Lucide nav. |
| `search-dropdown.html` | Search dropdown | Update fields (Label/Status/Country·city/Exit IP/Proxy host/URL/Page title), TRY examples (live, US, gateway.io, 198.51), match badges, footer KeyHints. |
| `select-mode.html` | Select mode | Update bulk bar: `pick:` All/Live/Dead/Crashed/Muted + Reload/Mute/Verify/Park/Close/Done (Lucide). |
| `import-sheet.html` | "Launch from list" | Re-author to current ImportSheet: title/desc, GRID "Keep current"/"R×C", 3 columns **Labels · URLs · Proxies**, preview table (#·LABEL·URL·PROXY·TYPE·GEO·STATUS), footer Verify proxies/Clear all/Cancel/Apply. (Grow-to-fit/overflow-policy already removed.) |
| `grid-picker.html` | likely **removed** | Verify: grid sizing is now the View-Bar dropdown (steppers + Fit/Pages/Snap-scroll). If no "Custom…/Grid picker" modal exists, re-author as the **current sizing dropdown** or mark legacy. |
| `grid-sizing-dropdown.html` | Grid sizing & scroll | Update to code: Columns/Rows steppers + 3 mode buttons (Fit/Pages/Snap-scroll w/ hints + active dot) + Direction toggle (Vertical/Horizontal). |
| `grid-shrink-confirm.html` | **removed** | Already marked legacy in README. Re-mark clearly or replace with a "removed" placeholder note. |
| `column-visibility.html` | Columns dropdown | Verify it's a View-Bar dropdown now (checkboxes + drag-reorder + presets). Update. |
| `workspaces.html` | toolbar workspace menu + Export Workspace | Re-frame: there's no standalone Workspaces modal; it's a brand-menu (New session/Save/Save As…/Open…/Export…). Re-author to the menu + Export Workspace dialog, or mark legacy. |
| `status-legend.html` | StatusLegend dialog | Update copy to exact StatusLegendDialog strings (7 statuses + Persistent/Ephemeral). |
| `new-pool.html` | rail "New pool" | Verify if a New-pool modal still exists (no `surfaces/NewPool` found). If it's now an inline rail editor, re-author or mark legacy. |
| `export-data.html` | Export Results dialog | Re-author to ExportResultsDialog: column checkboxes + Format radio (CSV/TSV/JSON) + "Only live cells", cleartext warning, "Save to file…". |
| `missing-credentials.html` | MissingCreds dialog | Update copy ("Re-enter proxy passwords", per-proxy rows, cred-store warning, Skip/Save passwords). |
| `no-url-cell.html` | No-URL cell state | Refresh Lucide action row; copy "NO URL SET" / inspector "No URL — click to set one". (Already fairly current.) |
| `settings.html` | Settings dialog | Re-author to current sections: Appearance, Defaults (density/session/grid/label/active-name), Launch, Privacy (incl. DANGER direct fallback), Crash recovery, Memory governor, Verification endpoint, Credential store, user-guide link. |
| `onboarding.html` | Starter dialog | Re-author to 4 cards: Same URL·all cells / Import list / Set up proxies first (RECOMMENDED) / Start blank, + cred-store footer. |
| `export-workspace.html` | Export Workspace dialog | Update to grouped chips (Cells & layout / App settings / Passwords-DANGER), cleartext warning, preview line. |
| `light-theme.html` | Light grid | Re-author grid in `data-theme="light"` to match the updated `index.html`. |

**New mockups to add** (genuine current screens lacking one — place in `ui_kits/workspace/`):
- **inspector.html** — the right inspector across states (Live with the **WORKING/DIRECT/REAL IP EXPOSED/
  DOWN/VERIFYING…** verify block + ⓘ explainer; Parked; Placeholder/no-cell). Today the inspector is only
  shown embedded; the new verify/leak states warrant a dedicated screen.
- **proxy-edit.html** — the ProxyEdit dialog (small, but it's a current surface).
- **reset-grid.html** — the ResetGrid confirm (current surface).
- (Possibly **help.html** — the user-guide dialog; large. Decide in Phase 3 whether to mock or describe.)

Update `ui_kits/workspace/README.md` screen index to match the final set, and the
`ui_kits/workspace/index.html` gallery if present.

---

## 4. Master artifacts (Phase 4, xhigh effort)

- `Panoptly Workspace.dc.html` — re-author region by region to the current app: brand menu + icon-only
  batch ops + Emul/Mirror pills toolbar; 34px View Bar w/ inline status legend (+Proxy fail/Leak); grid
  with Lucide cell chrome + parked-in-grid; inspector with the full verify/leak block + ⓘ; status bar with
  Fail-closed/Fail-open + WebRTC guard. Integrate every new state/surface directly.
- `Panoptly Workspace Standalone.html` — same, standalone build.
- `No-URL Cell State.html` (root copy) — refresh to match `no-url-cell.html`.
- `grid-sizing-dropdown.html` (root copy) — refresh to match the ui-kit version.
- Compose from the Phase-2 components + Phase-3 mockups for consistency.

---

## 5. Markdown specs (Phase 5)

| File | Drift / planned action |
|---|---|
| `readme.md` | Iconography → Lucide; component list + naming reconciliations; foundations refresh (View Bar rename, status legend, accent A11y note); File Index refresh. |
| `engineering-handoff.md` | Big update: §3 cell-status set (live/loading/idle/dead/error/crashed/empty + parked) and **verify-state system** (WORKING/DIRECT/REAL IP EXPOSED/DOWN/VERIFYING…). §5 IA region names (Toolbar / **View Bar** / rail / grid·table·split / inspector / status bar). §6 region controls (icon-only batch ops, split Launch, Emul/Mirror pills, inline legend, parked-in-grid, Fail-closed/WebRTC in status bar). §7 **modal inventory** rebuilt to the real 10 surfaces (Settings/Reset/ExportWorkspace/ExportResults/Help/MissingCreds/ImportSheet/Starter/ProxyEdit/StatusLegend), removing grid-picker/grid-shrink/new-pool/Save-Workspaces-modal. §10 component→usage map reconciled. Keep UI-behavior-only; strip any IPC. |
| `interaction-map.md` | Already on the new grid-sizing model. Reconcile remaining drift: Unicode→Lucide glyph references, icon-only batch ops, Launch menu items (Activate/Delete parked, Reset grid), inspector verify/leak + ⓘ, status-legend dialog, Emul/Mirror copy, status-bar Fail-closed/WebRTC. |
| `grid-sizing-redesign.md` | Already current per §15. Light reconcile only if any label diverged from code (Fit/Pages/Snap-scroll, Direction, Cells sheet, Reset grid). |

---

## 6. Binary images & non-updatable items

- `uploads/**` (draw-*.png) and `screenshots/*.png` are PNGs — **cannot regenerate** in a docs-only pass.
  Many predate the redesign (icon-only toolbar, View Bar, parked-in-grid). **Flag as stale for the designer
  to refresh**; do not delete. List the specific stale ones in Phase 6.
- `.thumbnail` and `__bundler_thumbnail` templates inside mockups are tooling artifacts — preserve.
- Visual-regression baselines (`tests/e2e/...`) are out of scope (under `tests/`, not `docs/design`).

---

## 7. Suspected UI bugs / inconsistencies (collect for the designer — do NOT enshrine)

To be confirmed and listed in Phase 6. Candidates noted so far:
- **`dead` vs `error`** are two cell statuses that render identically (both red, label "Error"). May be
  intended (distinct sources, same visual) — flag for confirmation, don't invent a difference.
- **Bulk bar "Mute" uses `UnmuteIcon`** (per region map) — possible icon mismatch; verify in Phase 2.
- Token `--h-scopebar: 37px` vs the live **34px** View Bar — confirm which is authoritative.

---

## 8. Phase plan & checklist

> **Decision (locked):** Re-author every drifted/removed mockup to the **current** equivalent screen.
> The designer keeps their own originals, so these working copies are updated to reality, not preserved
> as legacy placeholders. Truly-gone flows are replaced by their current successor screen.

- [x] **Phase 0** — drift map (this file). _Commit + stop._
- [x] **Phase 1** — tokens + guidelines specimens. Added `--accent-strong` / `--accent-rgb` (A11y
      solid-fill accent) + `--table-surface` semantic to `colors.css`/`colors-light.css`; annotated
      `--h-scopebar` (View Bar; live 36px); refreshed `colors-accent.card.html` with the solid-fill swatch.
      Other token files + specimens already 1:1 with `theme/tokens.css`. _Commit + stop._
- [x] **Phase 2** — icons (readme) + component trios + specimens (Lucide).
- [x] **Phase 3** — re-authored every `ui_kits/workspace/*.html` + README index; added new screens.
- [~] **Phase 4** — root copies synced; `No-URL Cell State.html` + `grid-sizing-dropdown.html` done.
      **`Panoptly Workspace.dc.html` is only PARTIALLY converted** (toolbar batch ops + brand menu done,
      bindings intact) — cells/inspector/rail/dialogs still hold Unicode glyphs + the stale rail PARKED
      section; **`Panoptly Workspace Standalone.html` still pending**. Needs a finishing pass (a
      session limit interrupted the agent). Tracked as follow-up.
- [x] **Phase 5** — markdown specs (readme / engineering-handoff / interaction-map / grid-sizing).
- [x] **Phase 6** — changelog below.

---

## 9. Changelog — what changed (final)

### (a) Per area
- **Tokens** (`tokens/*.css`) — already 1:1 with `theme/tokens.css`; added the A11y solid-fill accent
  (`--accent-strong #1f6feb`, `--accent-rgb`) and the `--table-surface` semantic; annotated the View-Bar
  height. Refreshed the accent guideline specimen.
- **readme.md** — foundations refreshed (View-Bar rename, inline status legend, accent A11y), the
  **Iconography** section rewritten from the Unicode table to the **Lucide semantic set**, component list +
  naming reconciliations, and a current File Index.
- **Components** (`components/**`) — every trio re-authored to the shipped primitives, icon props changed
  from Unicode strings to `React.ReactNode` (Lucide elements), and all `*.card.html` specimens now render
  **real inline Lucide SVGs**. Design→code names reconciled: **Toggle**=`Switch`, **StatusDot**=`Dot`,
  **Modal**=`Dialog`; **Badge/Banner/EmptyState/StatCounter/CollapsibleSection/WindowControls** documented
  as composed patterns; **Select / Popover / RadioGroup** added as new primitives. (Button variants
  default/primary/subtle/danger; IconButton subtle/bordered/primary + active/danger; Toast gained the
  `loading` kind.)
- **UI-kit mockups** (`ui_kits/workspace/*.html`) — all re-authored to the current app with Lucide inline
  SVGs and the current chrome (icon-only toolbar, 36px View Bar with the Leak count, parked-in-grid). New
  screens added: **inspector.html** (the five verify states + ⓘ), **proxy-edit.html**, **reset-grid.html**.
  **workspaces.html** re-framed as the toolbar workspace menu; **grid-shrink-confirm.html** re-framed as a
  removed-flow note pointing to Reset grid. README screen index updated.
- **Masters** — the root copies `No-URL Cell State.html` + `grid-sizing-dropdown.html` synced to their
  updated ui-kit versions. `Panoptly Workspace.dc.html` was **partially** re-authored (toolbar batch ops
  → icon-only, brand menu; all `{{…}}`/`<sc-if>`/`<sc-for>` bindings + `support.js`/`x-dc` wrapper
  preserved) but its cells/inspector/rail/dialogs still need conversion, and
  `Panoptly Workspace Standalone.html` is still pending — **a finishing pass is required** (interrupted by
  a session limit). This is the one incomplete item of the sync.
- **Specs** — `engineering-handoff.md` rebuilt (current cell-status + verify-state systems, region
  controls, the real 16-item modal inventory, component→usage map); `interaction-map.md` reconciled
  (icon-only batch ops, Launch menu, inspector verify + ⓘ, status-bar Fail-closed/WebRTC, parked-in-grid,
  workspace menu, Export Results); `grid-sizing-redesign.md` already current (its §15 is authoritative).

### (b) New states / surfaces now integrated (look here first)
- The inspector **proxy-verification** set: **WORKING / DIRECT / REAL IP EXPOSED / DOWN / VERIFYING…**, each
  with an **ⓘ** explainer — see `ui_kits/workspace/inspector.html`.
- The View-Bar inline **status legend** with the pulsing **Leak** count (and Proxy-fail) + `⏸ N parked`.
- **Parked-in-grid**: parked cells are tiles with Activate/Delete (no rail PARKED list).
- Icon-only toolbar batch ops + the **Launch split button** menu (Activate/Delete parked, Reset grid…).
- New dialogs: **Starter** (4-card onboarding), **Reset grid**, **Export Results**, **Proxy edit**, plus
  the workspace **brand menu**.

### (c) Icon system → Lucide
The Unicode-glyph convention is fully retired. All icons are now **lucide-react** under semantic names
(`ui/icons`); docs adopt this — mockups/specimens render real inline Lucide SVGs (v1.21 path data), and the
readme documents the semantic set + that the underlying library is lucide-react.

### (d) Not faithfully updatable / stale binaries (for the designer to refresh)
- `uploads/**` (`draw-*.png`) and `screenshots/*.png` are PNGs — **cannot** be regenerated in a docs-only
  pass. Many predate the redesign (they show the old text-button toolbar / scope bar / rail PARKED list).
  **Refresh these** against the updated mockups. `uploads/design-gap-review.md` may also be stale.
- The `.thumbnail` / `__bundler_thumbnail` templates were preserved.

### (f) Follow-on build — UI library + portable design language
Beyond the sync, two new deliverables were added:
- **`design-language/`** — a portable, framework-agnostic token package. `tokens/*.json` (W3C DTCG) is
  the source of truth; Style Dictionary generates `dist/` (CSS themed / SCSS / JS+`.d.ts` / flat JSON /
  Tailwind preset), values verbatim. `DESIGN-LANGUAGE.md` is a self-contained spec for adopting the
  language in another app. Regenerate with `npm install && npm run build`.
- **`ui_kits/library/`** — a browseable visual component gallery: `index.html` + one themeable page per
  primitive (29), generated by `gallery.build.mjs`, each driven by `design-language/dist/tokens.css` with a
  live dark/light + accent switcher.

**Still open:** the `Panoptly Workspace.dc.html` master finishing pass (cells/inspector/rail/dialogs +
`Standalone.html`) — see §8 Phase 4. Everything else is complete.

### (e) Suspected UI bugs found (flagged, NOT enshrined)
- **`dead` vs `error`** cell statuses render identically (both red, label "Error"). Confirmed intentional
  in the source (`cellStatus.ts` comment: `error` "displayed the same as dead") — noted, not invented as a
  difference.
- **Bulk-bar "Mute"** action uses `UnmuteIcon` (Volume2) rather than `MuteIcon` — likely an icon mismatch;
  reproduced as-is in `select-mode.html` with an inline note. Worth a code check.
- **Leak label wording** differs by surface: the Status-legend dialog calls it **"Direct"**, while the cell
  grid badge reads **"real-ip"** and the inspector reads **"REAL IP EXPOSED"**. Intentional-looking but
  worth aligning.
- Token `--h-scopebar` is `37px` (matches `theme/tokens.css`) but the live View Bar renders at **36px**
  (`VIEWBAR_HEIGHT`) — the CSS token is unused by the layout. Cosmetic; flagged.
- Some shipped dialog copy uses **em dashes** (StarterDialog, ImportSheet, etc.). The mockups mirror the
  shipped copy faithfully (code is truth). If you want them normalized per the no-em-dash preference,
  that's a separate copy pass in `src/` (out of scope for this docs-only sync).
