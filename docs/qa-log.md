# Panoptly — QA Log

The single running record of QA work on Panoptly: what's queued, where we are right now,
and everything that's been done (newest first). This replaces the old `qa/` findings tree
and `QA_PLAN.md`, both of which predated the design refresh.

How to use it: add new items to the top of **Done** as they land, and move the
**▶ YOU ARE HERE** marker down to the current point so the boundary between future and
past stays easy to scroll to.

**Commit convention:** work is committed **continuously** — one git commit per finished,
verified unit (not one batch at the end of a session), on the current `design-refresh`
QA branch (never `main`).

---

## Up next / backlog

> This is an ordered queue: **front (top) = in-progress / next, back (bottom) = newest.**
> A handed-over item is appended to the **back** (under "Queued fixes") — finish the
> current task first, don't context-switch to the newest thing. Each item moves to
> **Done** once it ships.

### Maintainability refactor (active — `design-refresh/10.0-qa-refactor`)
- **Decompose `App.tsx` (2106 lines)** — extract its state/effects/IPC wiring into custom
  hooks and its render into smaller view pieces. Highest maintainability win; do it
  carefully with typecheck/tests green per step. ← _starting now._
- **Split other large components** — anything that can sensibly become its own file:
  [ConfigPanel.tsx](src/renderer/src/ConfigPanel.tsx) (708; it's the hidden legacy panel kept only for side effects — consider
  deleting once its Export/re-verify logic is extracted), [TableView.tsx](src/renderer/src/table/TableView.tsx) (688), the
  surfaces dialogs ([HelpDialog](src/renderer/src/surfaces/HelpDialog.tsx) 394 / [SettingsDialog](src/renderer/src/surfaces/SettingsDialog.tsx) 388 / [ImportSheet](src/renderer/src/surfaces/ImportSheet.tsx) 384),
  [CellTile.tsx](src/renderer/src/cells/CellTile.tsx) (382).
- **Better component folder structure (whole renderer)** — beyond `shell/` (already grouped):
  group the surfaces/dialogs, co-locate by feature, tidy `ui/`. Keep imports green.

### Queued fixes (do after the active refactor; newest at the bottom)
- **Search dropdown: URL match should lead with the URL.** In the toolbar search results
  ([SearchBox.tsx](src/renderer/src/shell/topbar/SearchBox.tsx) `SearchResultRow`), when the match badge is **url**, show the (highlighted)
  **URL** as the row's primary line (`search__row-name`), and move **status + label** into
  `search__row-meta` — currently the label leads and the URL sits in the meta.
- **Search clear button looks missing / not an X.** The `search__clear` affordance in the
  search field doesn't render as a clean X like the design — latest report: it looks like
  it's **missing entirely** (invisible icon/button, possibly a regression from the CSS
  Modules→global sweep — e.g. the `CloseIcon` colour/size or a dropped `.search__clear`
  rule). Check [SearchBox.tsx](src/renderer/src/shell/topbar/SearchBox.tsx) + `appshell.css` `.search__clear` / `.search__icon`.
- **Default cell name = position-at-creation (frozen).** When a cell is created without a
  user label, store its label as its current **#** (position) — and freeze it (it's data
  now, does NOT keep following the position). Result: after deletes/inserts, default names
  can duplicate (e.g. two cells labeled `02`), distinguished only by their live `#`; that's
  intended. Apply to the grid tile name (`cellName`), the table Label fallback, and the
  inspector; drop the live-position fallbacks once the label is always set. Decide format
  (`01` padded vs `1`) to match the `#`, and whether the inspector `SLOT NN` should show the
  live position too. (Resolves the "SLOT NN positional?" decision.)
- **Location should always show (like Exit IP).** Whenever a cell has a URL, the footer +
  inspector should always show the **detected location** — including for **direct / no-proxy**
  cells (the location of the direct IP). Today `footerGeo` falls back to `No proxy`; instead
  show the resolved location (and `Verifying…` until it lands). Depends on the direct-IP
  verify working ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx) `footerGeo`, inspector). Pairs with the Exit-IP-direct fix.
- **Remove `cell-tile__error-badge`.** The red header badge (⚠ + `friendlyLoadError`, e.g.
  "DNS error") was never in the design. Remove the badge + `cell-tile__error-text`
  ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx) ~187–191) and the now-dead CSS.
- **Use Chromium's native error pages for cell LOAD errors (remove our custom overlay).**
  Decision (saves time): keep Chromium's default error pages everywhere for load failures —
  stop overriding them. Remove the custom `cell-tile__error` "This page can't load" overlay
  **for the dead/error (failed-navigation) case** and the `setBodyVisible(false)`-on-error
  hide, so the native page always shows. **Keep the crash overlay** — a crashed renderer has
  no native page to fall back to, so `crashed` still needs our DOM overlay + recovery UI.
  Folds in the `cell-tile__error-badge` removal. Net: split `errored` into load-error (native)
  vs crashed (custom) in [CellTile.tsx](src/renderer/src/cells/CellTile.tsx).
- **Grid Sizing dropdown rows/cols don't match the auto-sized grid.** Launching 11 cells
  builds a 3×4 grid (Fit mode auto-grows rows to `ceil(N/C)`), but the Grid Sizing & Scroll
  dropdown's steppers still read **3×3** — the Rows value doesn't reflect the effective grid.
  Decide: in Fit mode show the *effective* rows (`ceil(N/C)`) in the Rows stepper, and/or
  update the stored rows/cols on launch so the dropdown matches what's on screen
  ([GridSizingControl.tsx](src/renderer/src/shell/viewbar/GridSizingControl.tsx) + the launch/`gridForCount` path).
- **Table Status/Result are wrong for a failed cell.** A cell that errored (e.g. a bogus
  URL → DNS error) shows Status **"Dead"** and Result **"200"** — both wrong. Status should
  read **"ERROR"** (not "Dead"); Result must NOT be 200 (no real HTTP response came back —
  show the error / a dash / the real failure, not a stale 200). Repro: launch a bogus URL,
  check the table. Trace: [TableView.tsx](src/renderer/src/table/TableView.tsx) `statusLabel` (map dead/error → ERROR) + the
  `httpStatus`/Result source (looks like a stale navState 200 lingers on a failed load).
- **Expand (solo) doesn't cover the right area in Split / Table views, and the content
  region is unnamed.** (1) In **Split** mode, expanding a cell/row should cover **both** the
  table pane and the grid pane (the whole content area), not just the grid. (2) In **Table**
  view the per-cell expand does nothing — it should expand the entire table/view area. (3)
  The main content host (grid / table / split) has **no wrapper element or identifier** —
  wrap it in a `div` with an id/class so it's nameable and the solo overlay can target it.
  Files: [App.tsx](src/renderer/src/App.tsx) content render + `getSoloViewBounds` in [index.ts](src/main/index.ts) (currently sized to the
  grid area only).

### Open decisions (small — pending your call)
- ~~Grid/inspector "SLOT NN" positional?~~ — **resolved:** default name = position-at-
  creation, frozen (see the queued "Default cell name" fix above).
- ~~Parked cell header actions~~ — **resolved: keep hidden** (the current behavior). No
  code change.

### Standing
- **E2E reconciliation** — the Playwright suite still reflects the pre-redesign UI; needs a
  pass to match the current app (selectors, flows, states).
- **Visual-baseline regen** — accumulated within-tolerance drift plus the parking UI (in-grid
  parked card + Launch menu), the parked-tile header/footer rework, the sticky Select/#
  columns, and a confirmation pass after the **CSS Modules → global** migration (DOM class
  names changed; rule bodies unchanged, so no diff expected — but verify). One clean regen.
- **macOS packaging** — the app runs on macOS, but there's no `mac` electron-builder target /
  signing pipeline yet.

## ▶ YOU ARE HERE — 2026-06 · `design-refresh/10.0-qa-refactor` (stacked on `…-qa-parking-rework`)

Everything below this line is done. Everything above is queued.

---

## Done (newest first)

### design-refresh/10.0-qa-refactor — current branch (stacked on parking-rework)
- **Bug: empty table now keeps its chrome (2026-06-26).** With no active cells the table
  used to collapse to a full-area `+ Add cell` button; it now **always renders** — header
  + the bottom **+ Add cell** ghost row, no data rows. Removed `table-view__add-cell-blank`
  + the orphaned `table-view__empty`. A no-match filter shows a "No cells match" row inside
  the body (inline Clear filter) instead of replacing the table. ([TableView.tsx](src/renderer/src/table/TableView.tsx)). 404 tests pass.
- **Bug: Exit IP blank for no-proxy (direct) cells (2026-06-26).** Direct cells resolve
  their Exit IP via `net.fetch` (main), which sends a non-browser User-Agent; ipapi.co
  (the default echo) rejects that (403 / non-JSON) → blank IP in the table, footer, and
  inspector. Proxied cells use `ses.fetch` (browser UA) and were fine. Gave the direct
  fetch `DESKTOP_UA` + `Accept: application/json` ([index.ts](src/main/index.ts) `verifyProxy`). typecheck
  green, 404 tests pass. _Couldn't run a live no-proxy cell here — confirm with a repro._
  _Related gap noted (not yet fixed):_ the renderer's periodic re-verify loop
  ([ConfigPanel.tsx](src/renderer/src/ConfigPanel.tsx)) skips no-proxy cells (`!rawProxy → continue`), so a direct cell
  that fails its one launch-time verify never self-heals; revisit if the UA fix isn't
  enough.
- **App.tsx decomposition — underway (2026-06-26).** Extracting App.tsx's state/effects
  into focused `hooks/`, one safe slice per commit (typecheck + 404 tests green each):
  `useGridKeyboardNav` (roving focus + arrow/Alt/Esc nav), `useWindowChrome`
  (maximize/full-screen), `useCellServerState` (grid + nav + proxy-verify + parked, with
  their IPC subscriptions). App.tsx 2106 → 2023 lines so far. _Continuing_ — next: stats,
  settings/overlay open-state, selection, persistence effects, then the render → views.
- **CSS Modules → global BEM (2026-06-26).** Migrated **all 28** `*.module.css` to plain
  global `*.css` with literal BEM class names (`className="block__el"`), starting with a
  CellChrome pilot then a scripted sweep of the rest. Each component side-effect-imports
  its own stylesheet; the dynamic toast class became a template literal. CSS rule bodies
  unchanged → no visual change. typecheck green, build clean, 404 unit tests pass.
  CLAUDE.md styling note updated. (Committed continuously, per [docs/qa-log.md].)
- **# column is positional (2026-06-26).** The table # showed `slotIndex+1`, leaving a gap
  after a delete (close cell "1" of [1,2] → survivor still read "2"). It's now a 1-based
  **position** in the packed order (spreadsheet row number): contiguous, renumbers on
  delete, drives only the displayed #, default label, and aria — never the data (IPC/nav
  still key on the stable slot index). +1 unit test ([TableView.tsx](src/renderer/src/table/TableView.tsx)).
- _Still queued on this branch:_ the broader component refactor — decompose the 2106-line
  [App.tsx](src/renderer/src/App.tsx) into hooks + view pieces, split other large components, and a component-folder reorg.

### design-refresh/10.0-qa-parking-rework — prior branch in the stack
- **Shell folder restructure + Inspector/Rail splits (maintainability, 2026-06-26).**
  Committed continuously (one commit per unit). `src/renderer/src/shell/` is now grouped
  by area instead of a flat pile:
  - `topbar/` (Toolbar + SearchBox / EmulationControl / WindowControls), `viewbar/`
    (ViewBar + GridSizingControl / ColumnsControl / StatusLegend), `statusbar/`
    (BottomStatusBar + BulkActionBar, with their CSS), plus the AppShell composer,
    `chromeUtils.ts`, `AppShell.types.ts`, `searchCells.ts` at the root.
  - **Inspector split** — `Inspector.tsx` (636 lines) → `shell/inspector/`: a dispatcher
    over PlaceholderView / ParkedView / LiveView, with InspectorParts (frame + Section /
    LivePage / EditableName / ReopenButton), types, helpers, an index barrel, and the CSS.
  - **WorkspaceRail split** — `WorkspaceRail.tsx` → `shell/rail/`: WorkspaceSection +
    ProxyPoolsSection (each owns its hook + state) + RailReopenButton + barrel + CSS.
  - All moves are pure (barrels keep App.tsx imports stable / minimal). typecheck green,
    build clean, 403 unit tests pass. CLAUDE.md `data-testid` map updated to the new paths.
- **Parked cell tile rework (2026-06-26):** a parked cell now renders the normal cell
  **header + footer** (a ⏸ pause glyph replaces the status dot; leak badges + the live
  action row suppressed) instead of a standalone card. The body drops the redundant park
  icon + title and shows the **URL** host (not the proxy). ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx) + [CellChrome.tsx](src/renderer/src/CellChrome.tsx)).
- **AppShell split (maintainability, 2026-06-26):** the 1170-line `AppShell.tsx`
  monolith is now a thin composer (~50 lines) that wires shared search state and
  stacks two rows. Extracted, one concern per file, all in `src/renderer/src/shell/`:
  [Toolbar.tsx](src/renderer/src/shell/Toolbar.tsx) (top bar) and [ViewBar.tsx](src/renderer/src/shell/ViewBar.tsx) (view bar); the controls
  [SearchBox.tsx](src/renderer/src/shell/SearchBox.tsx), [EmulationControl.tsx](src/renderer/src/shell/EmulationControl.tsx), [GridSizingControl.tsx](src/renderer/src/shell/GridSizingControl.tsx),
  [ColumnsControl.tsx](src/renderer/src/shell/ColumnsControl.tsx), [WindowControls.tsx](src/renderer/src/shell/WindowControls.tsx), [StatusLegend.tsx](src/renderer/src/shell/StatusLegend.tsx); shared
  helpers in [chromeUtils.ts](src/renderer/src/shell/chromeUtils.ts); the prop contract (`AppShellProps` / `MenuId`) +
  derived `SearchData` in [AppShell.types.ts](src/renderer/src/shell/AppShell.types.ts) (re-exported by AppShell for compat).
  Pure move — no behavior change. typecheck green, build clean, 403 unit tests pass.
- **Parked = active: close paths + sticky Select/# columns (2026-06-26):**
  - **Parked cells are now closeable as active cells.** Per-cell **Close** and bulk
    **Close** (`CELL_CLOSE`) now tear down a parked slot's session (was a no-op), and
    **Reset grid / Close all** (`CELLS_CLOSE_ALL`) disposes parked sessions too — so
    "close all active cells" truly empties the grid. Cell taxonomy is now documented as
    empty vs active, active = no-URL / has-URL / **parked** ([index.ts](src/main/index.ts)).
  - **Select mode is its own sticky column.** Added a dedicated, sticky-left **Select**
    checkbox column (only in Select mode) instead of swapping it into the `#` column.
  - **`#` column is a fixed left anchor:** sticky-left, always visible, **not**
    reorderable or hideable (removed from the Columns modal). Actions stays reorderable
    + hideable. ([TableView.tsx](src/renderer/src/table/TableView.tsx) `visibleCols` + sticky CSS; App seeds the
    orderable/toggle set from `!pinned`.)
  - **Status line follow-up:** the 3px row status line is an inset box-shadow (a
    `border-left` detaches from a sticky cell under `border-collapse`), painted on the
    row's **leftmost** sticky cell — the checkbox column in select mode, else `#` — so
    it stays flush at the row's left edge instead of floating between the checkbox and
    the number. Checkbox centered in its column.
  - Docs: README cell-lifecycle + Reset-grid, grid-sizing §15.1/§15.5, CLAUDE.md cell
    model. Tests: select-mode specs updated (separate column, `#` stays). typecheck
    green, 403 unit tests pass.
- **Table + Columns-modal QA (2026-06-26):**
  - **Parked cells now list in the Table view** with a `parked` status (ParkIcon) and
    their last-known info (label, proxy, type, URL, and cached Exit IP/Geo/Latency).
    Inline editing is suppressed on parked rows (no live browser); the Actions cell
    offers **Activate / Delete** instead of the live controls. `pstatus` gained an
    `unknown` ('—') state for a parked proxied cell never verified. Also fixed the
    table Label to use the grid-state display label (`cell.label`, folds in inline
    renames) instead of the raw `proxy.label` ([TableView.tsx](src/renderer/src/table/TableView.tsx)).
  - **Empty table → just "+ Add cell."** With no cells at all (and no filter) the table
    drops the "No active cells yet" empty block for a single full-area `+ Add cell`
    affordance; the filter-miss empty state is unchanged.
  - **Columns modal: # and Actions are now listed, hideable, and reorderable** (they
    were pinned/excluded). The table orders every column by `colOrder` (missing ids
    appended); App seeds `tableColOrder` / `columnToggles` from all columns.
  - **Columns modal drag feedback.** Reordering now shows live feedback: the dragged
    row dims and an accent **drop-line** draws on the hovered row's edge (above when
    dragging up, below when dragging down) showing exactly where it lands
    ([AppShell.tsx](src/renderer/src/shell/AppShell.tsx) `ColumnsControl`). Was a no-op ref before.
  - Tests: +4 (parked rows list/edit-suppressed/Activate-Delete, empty-table add-cell).
    typecheck green, 402 unit tests pass.
- **Reopen-live + named park conditions (2026-06-26):** closing/reopening the app no
  longer parks. Restore now relaunches cells that were **live** immediately (live
  reopens live); only cells that were **manually parked** (or governor-parked) come
  back parked. A cell can therefore only be parked for two reasons — **manual** or the
  **memory governor** — and the old `'restored'` park reason is removed end-to-end.
  - `restoreSessionFile` ([src/main/index.ts](src/main/index.ts)) splits restored cells: parked → stay parked
    (reason preserved, legacy/unknown → `manual`); live → `relaunchRestoredCells`,
    a wave-based remount (launch concurrency/delay) that ends in `enforceMemGovernor()`
    so the awake-cell cap still applies. Each live cell is seeded into the parked map
    only at the moment it remounts, so it never flashes a parked card.
  - `buildSessionFile` now persists `parkReason` + `parkDetail` per parked cell so a
    manual park survives save/restore.
  - **Governor parks now name the condition.** `parkCell(slot, reason, detail?)` carries
    a specific condition string: cap → *"Awake-cell cap of N reached (M running)"*;
    pressure → *"RAM budget X MB exceeded (Y MB)"* / *"system memory over P% (Q%)"*.
    Surfaced as a second line on the in-grid parked card and the inspector parked view
    (`parkDetail` through `CellInfo` → `CellTile` / `Inspector`).
  - Docs: README cell-lifecycle + parked + governor + restore sections rewritten; the
    App/main restore comments updated. Tests: +4 unit (park-detail render, manual omits
    it, `PARK_REASON_TEXT` shape) and updated the E2E `session.spec.ts` restore round-trip
    to assert the cells reopen **live** (was asserting parked). typecheck green, 398 unit
    tests pass.
- **Two QA bug fixes (2026-06-26):**
  - **Parked-card Delete did nothing.** `PARKED_DESTROY` deleted the parked session
    and refreshed the (now-removed) tray but never `pushGridState()`, so the in-grid
    parked card never disappeared. Now it disposes the (non-persistent) session,
    clears the slot label, relayouts (the freed slot lets later cells pack forward),
    and pushes grid state — the card goes away. ([src/main/index.ts](src/main/index.ts) `PARKED_DESTROY`).
  - **"Grid can't be smaller than N active cells" false block.** The grid-sizing
    steppers still enforced an old *capacity* floor (`r*c >= activeCells`), which the
    grid-sizing redesign §3 removed — C×R is a per-screen WINDOW; shrinking re-pages
    cells, never orphans them. Launching >C×R cells (e.g. 15 into a 3×3) then trapped
    the steppers ("can't be smaller than 13 active cells"). Removed the floor + its
    warning/CSS; resizes apply immediately ([AppShell.tsx](src/renderer/src/shell/AppShell.tsx) `GridSizingControl`).
    Updated the two stale AppShell tests to assert the shrink now applies with no alert.
  - Verified: typecheck green, 394 unit tests pass.
- **Parking rework** — parked cells now stay in the grid (keep-in-place) instead of vanishing
  into the rail. Built and verified in phases:
  - Park **reason** captured end-to-end (manual / governor cap / governor pressure / restored).
  - **Keep-in-place** slot model — `cellOrder` / `cellCount` / `nextSlotIndex` / `buildGridState`
    treat a parked cell as holding its slot; grid-state emits a `parked` tile with label, host,
    last URL, reason, and partition.
  - In-grid **parked card** — icon + name + host + "why parked" line + Activate / Delete.
    Activate remounts the cell into its slot; Delete drops the session after an Undo window.
  - The Launch split-button dropdown is now a **menu**: Activate parked (N) / Delete parked (N) /
    Reset grid… (kept red, behind the confirm).
  - **Inspector** parked view (SLOT + PARKED + reason + proxy + Activate / Delete).
  - **Removed** the workspace rail's PARKED section and its restore/discard/undo machinery.
  Verified: typecheck green, build clean, 394 unit tests pass (swapped the obsolete rail test for
  a parked-card test), and runtime smokes confirm park holds the slot (`state:'parked'`) and
  Activate remounts to live. _Pending:_ visual-baseline regen for the parked states + Launch menu
  (needs a display) — folded into the Visual-baseline-regen backlog item.

### design-refresh/10.0-qa-electron-42-upgrade — merged to main
- **Electron upgrade (security)** — bumped `electron` 36.9.5 → 42.5.0 and `electron-builder`
  25 → 26.15.3, clearing all 10 high-severity `npm audit` findings (the Electron advisories
  and the `tar`/`cacache`/`node-gyp` chain under electron-builder); `npm audit` now reports 0
  and the install deprecation warnings collapse to one. Compile-verified: typecheck green,
  build succeeds, 394 unit tests pass. **Runtime smoke-test passed** — the built app boots
  under electron 42 and the renderer window loads (CDP shows the page target, no crash, clean
  stderr). _Still pending:_ full cell-lifecycle exercise (launching proxied WebContentsView
  cells) + visual-baseline regen — folds into E2E reconciliation (needs a display).
  - **Known issue — "Electron uninstall" on `npm run dev`/launch.** Bumping electron can leave
    the binary un-downloaded: if the app is running during `npm install` the binary copy fails
    `EBUSY` and a retry "succeeds" without re-running electron's postinstall, so there's no
    `node_modules/electron/dist/electron.exe` or `path.txt`. The build still works (it only
    bundles), but electron-vite's `getElectronPath` throws `Error: Electron uninstall` at launch.
    **Fix:** close any running app, then `node node_modules/electron/install.js` (or reinstall
    with the app closed) to fetch the binary. Verify with `electron --version` → `v42.5.0`.
- **Typecheck failures (fixed)** — the ~121 errors were the stale electron-36 install shipping
  no `electron.d.ts`; the upgrade restores the types. Also fixed a real latent bug (App.tsx
  redeclared a stale `MenuId` that diverged from `AppShell.MenuId` post-redesign — now imports
  it) and excluded `__tests__`/`test-setup` from the production tsconfigs (co-location had
  pulled them in). `npm run typecheck` is green again and usable as a gate.

### qa-round3 — design-refresh/10.0-qa-round3
- **Test co-location** — moved the Vitest unit/component suite from `src/test/**` into
  co-located `__tests__/` folders next to the code under test (the RTL/Jest convention);
  `setup.ts` → `src/test-setup.ts`. Updated the vitest include/setup globs and the docs.
  All 394 tests still green from the new layout.
- **QA-docs cleanup** — deleted the stale `qa/` tree (now `.gitignore`d so the deferred E2E
  collectors don't re-track regenerated artifacts) + `QA_PLAN.md`; started this log; full
  comment readability pass across the source incl. the CSS modules (stripped every remaining
  plan-code prefix, rewrote terse/stale comments, dropped dead Fluent-token references).
- **Status bar / memory governor** — clearer, consistent copy: "running"/"parked" instead of
  "awake"; fixed the inverted WebRTC label; the governor panel no longer shows invented
  values when disabled; tooltips for Fail-closed and the WebRTC guard.
- **Parked-cell UX** — optimistic discard, a "Restoring…" spinner, staggered restore so the
  UI stays responsive, and an undo toast for both restore and discard.
- **Launch modal + Exit IP** — removed the duplicate-row flagging; swapped Proxy/URL column
  order; reliable direct-cell Exit IP (fetched once and reused); the inspector always lists
  Exit IP.
- **Credential store** — moved its status out of the workspace rail into Settings, with a
  detailed section in the F1 guide.
- **User guide** — moved out of the view bar to a link at the bottom of Settings (separate
  modal, not merged).
- **Toolbar** — icon-only Verify/Reload/Mute-all with "all cells" tooltips; Reload-all becomes
  a cancel (X) while cells load; full-screen moved out of the window-control cluster into the
  toolbar; Settings/full-screen order.
- **Icons** — replaced the remaining Unicode glyphs with lucide; centralized every icon in a
  semantic `ui/icons` registry (swap any icon in one place).
- **DR-3** — rewrote the F1 user guide to match the redesigned UI.
- **`dev:devtools`** — cross-platform env var (now opens devtools on macOS).
- **BEM stage 6** — split mixed `noDrag` styles, converged the bordered icon buttons, and
  finished BEM coverage (toast module); regenerated visual baselines for the seeded states.

### qa-round2 — merged to `main`
- The design-gap / fidelity backlog: Launch "Launch from list" sheet, grid-sizing steppers +
  scroll direction, inspector nav, settings defaults, editable placeholder names, reorderable
  Columns modal, table add-row, hover/selection visuals, unified bulk bar, light-mode table
  surfaces, native-view inset off the cell border, and the inline-styles → BEM rename.

### qa-round1 — merged to `main`
- First post-redesign QA round: scope-bar visibility, toolbar styling, grid-sizing menu, table
  edits, import sheet, collapsed rail/inspector, Settings, search, resizable panels, split view.

### Design refresh (stages 0–9, 8.5, 8.6, 8.9) — merged to `main`
- The Fluent → custom design-system migration: tokens + theme bridge, the primitive component
  kit, app shell / rail / inspector / table / dialogs, de-Fluent, the 3-mode N-decoupled grid
  layout, split view, and the token refresh.
