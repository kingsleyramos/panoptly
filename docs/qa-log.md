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

### Comprehensive workspace persistence (EPIC — in progress, `…-qa-refactor-3`/later)
Goal: **everything a user can change persists** both (a) across restart on this machine and
(b) inside a **portable workspace file**, so they can carry a workspace to another computer
and resume exactly. Audit done (see below). Design: one **versioned `WorkspaceSnapshot`**
schema used for BOTH the named workspace file and auto-saved `last-session.json`, holding
meta(name, theme) · settings(Tier-1 only) · view(viewMode, splitRatio, rail/inspector width
**+ collapsed**, panelHeight, gridSizing, cols/rows, chromeVisible, showProxyLabels) ·
table(hidden/order/widths) · emulation(mode/viewport/location) · cells[] (today's fields **+
label, defaultName, muted, per-cell overrides**). UI state lives in the renderer, the file in
main → add a renderer↔main UI-state bridge (push-on-change; apply-on-load). Versioned for
v1→v2 migration. Proxy passwords stay in the keychain (existing re-enter flow).
- **Settings tiering (agreed, two-tier — the VS Code / JetBrains standard):** *behavioral*
  settings travel in the file (default URL/session-mode/grid, density, launch concurrency/
  delay, WebRTC, proxy fallback/enforce, cookie-clear, image-block, crash recovery, label/
  name modes, ipEchoUrl); *machine-resource* settings stay per-machine and are NOT in the
  file (memory-governor RAM thresholds: maxAwakeCells / RAM budget MB / system %, window
  bounds, restoreOnStartup, onboardingSeen). On Open, file (Tier-1) cascades over app
  defaults; Tier-2 stays local. **TODO (Phase 3):** add a UI note (Settings ▸ governor
  section) that these machine-resource limits aren't saved in workspace files.
- **Phase 1 (restart fidelity, renderer/localStorage) — ✅ DONE:** rail/inspector **collapsed**,
  chrome visibility, proxy-label visibility now persist (localStorage; chrome re-pushes to main
  on mount). [useSidePanels](src/renderer/src/hooks/useSidePanels.ts) / [useViewToggles](src/renderer/src/hooks/useViewToggles.ts) / [uiState.ts](src/renderer/src/lib/uiState.ts).
- **Phase 2a (per-cell main-side state in the workspace file) — ✅ DONE:** SessionFile is now a
  versioned **v2** snapshot; each cell carries label (rename) + defaultName (frozen #) + muted +
  per-cell emulation override, captured in `buildSessionFile` and restored in `restoreSessionFile`
  (overrides + names re-seed slot maps; mute rides the ParkedCell entry → applied on remount).
  Validator accepts v1 + v2. So Save/Open AND a plain restart now keep all per-cell state.
- **Phase 2b (view/table/emulation state — the renderer↔main bridge) — ✅ DONE:** the view/table
  layout (viewMode, splitRatio, gridSizing, cols/rows, rail/inspector width+collapsed, chrome/
  proxy-label toggles, table columns, emulation viewport/location) rides in the v2 snapshot via a
  renderer→main push (UI_STATE_PUSH, debounced) folded into every save; menu Open applies it
  (UI_STATE_APPLY → localStorage + reload). Auto-restore needs no apply (localStorage is the source).
- **Phase 3 (Tier-1 settings + tiering) — ✅ DONE:** behavioral settings travel + cascade on Open;
  machine-resource keys stripped on write (tier1Settings) and read (restorableSettings). Settings▸
  governor section now notes "not saved in workspaces". Tier tests added.
- **Save-options + passwords — ✅ DONE:** Export Workspace expanded to 7 fields (nicknames / urls /
  proxies / passwords / emulation / sessionMode / settings), ALL on by default, **selection
  remembered**; the **Proxy passwords** option embeds cleartext secrets (keychain re-hydrated) with
  a UI warning; unticking redacts the raw line (a test caught the embedded-secret leak). _Note:_
  this lives on the **Export** flow AND **Save As…** (owner's call) — both share one rebuilt
  field-selection dialog (grouped *Cells & layout* / *App settings* chips + live preview +
  cleartext-passwords warning). Save As prompts + binds the path; bound-file **Ctrl+S** stays a
  full lossless silent re-save; first-ever Save routes to the dialog. Passwords default **on**
  (owner's call). IPC: WORKSPACE_SAVE_AS_SELECTION + OPEN_SAVE_WORKSPACE_AS.
- **Phase 3 (settings + migration):** Tier-1 settings in the snapshot, applied on Open; v1→v2
  migration; the governor "not saved in workspaces" UI note; refresh Export/Open dialog copy.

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
- **Exit IP blank for no-proxy cells — switch the IP-echo to `https://ip.kingsleyramos.dev/json`.**
  Owner-provided endpoint (2026-06-26) that should robustly fix the direct-cell blank Exit IP:
  unlike ipapi.co it doesn't gate on User-Agent (the root cause of the earlier blank — the direct
  `net.fetch` path sends a non-browser UA). Returns
  `{"ip","city","region","country","latitude","longitude","timezone"}` — e.g.
  `{"ip":"76.171.211.119","city":"Los Angeles","region":"sfo1","country":"US",…}`.
  **To do:** set `DEFAULT_IP_ECHO_URL` ([constants.ts](src/shared/constants.ts):74) to it, and
  reconcile the parser ([index.ts](src/main/index.ts) verifyProxy ~382–407 + the proxy-test block
  ~462–477). **Watch out:** `country` here is a **2-letter code** ("US"), not a full name, and
  `region` is a **deployment region** ("sfo1"), NOT geographic — so don't fold `region` into the
  geo string (it'd show "Los Angeles, sfo1, US"); use `city` + country code (and maybe `timezone`)
  for the geo label, and map `country`→`countryCode`. Confirm proxied cells still resolve too
  (the echo just reports the requester's exit IP, so it works through a proxy as well).
- **Expand (solo) doesn't cover the right area in Split / Table views, and the content
  region is unnamed. ⏸ DEFERRED — needs visual verification + a "discuss first" (owner).** (1) In
  **Split** mode, expanding a cell/row should cover **both** the table pane and the grid pane (the
  whole content area), not just the grid. (2) In **Table** view the per-cell expand does nothing —
  it should expand the entire table/view area. (3) The main content host (grid / table /
  split) has **no wrapper element or identifier** — wrap it in a `div` with an id/class so
  it's nameable. _Held during the autonomous pass (2026-06-26):_ this is a coordinated,
  view-mode-dependent **visual** change I can't confirm while away.
  **What's needed (scoped during the pass):** `getSoloViewBounds` ([index.ts](src/main/index.ts)) currently
  subtracts `panelHeight`, so the native solo view sits below the table pane (Split) and
  collapses to ~0 height in Table (= "expand does nothing"). Making it ignore `panelHeight`
  (treat as 0) makes the native view cover the full content region — BUT that alone misaligns
  the cell's **DOM chrome tile**, which renders INSIDE the `.grid` div at `top: CHROME_HEIGHT
  + panelHeight` and is skipped entirely in Table (`{!tableOpen && …}`, [App.tsx](src/renderer/src/App.tsx) ~1401).
  So the renderer must **hoist the soloed cell into a top-level content-region overlay**
  (`top: CHROME_HEIGHT … bottom: bottomInset`, rendered in every view incl. Table, with the
  chrome + a close affordance) whose inset matches the new native bounds — and that overlay
  div IS the "content region" wrapper from (3). Reverted my exploratory main-only change to
  avoid shipping a misaligned Split overlay; pick this up together (main + renderer) with the
  app running.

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

## ▶ YOU ARE HERE — 2026-06 · `design-refresh/10.0-qa-refactor-3` (stacked on `…-qa-refactor-2`)

**Render split started (2026-06-26):** extracted the modal/overlay layer into
`AppOverlays` (first piece). The remaining render-split pieces (the grid / table /
split **content region**) overlap with the content-region wrapper that's part of the
on-hold **#9 (solo)** — so they wait on that discussion. The **frozen default cell
name (#3)** shipped with your decisions (unpadded, inspector live #N).

**Workspace persistence epic (2026-06-26): COMPLETE.** Phases 1, 2a, 2b, 3 + the
save-options/passwords flow all shipped (425 tests, clean build). A v2 workspace file
is now a full portable snapshot — per-cell state, view/table layout, Tier-1 settings —
and Export lets you pick exactly what travels (all on by default, remembered) incl. an
opt-in cleartext **proxy-passwords** option. README + user guide + qa-log updated.
**Open questions batched for the owner** (passwords default-on?, Save-vs-Export flow,
dialog visual fidelity, end-to-end round-trip unverified here). Still held: **#9 (solo)**
+ its content-region render split.


Everything below this line is done. Everything above is queued.

**Autonomous pass (2026-06-26, user away):** cleared every actionable queued fix —
search URL-match, search clear X, error UI → Chromium defaults (+ remove error-badge),
table status/result, grid-sizing dropdown, location-always-shows. Two items left in the
queue are **deferred on purpose** (flagged inline above): _default cell name_ (persisted-
data change + open product decisions) and _solo/content-region_ (coordinated main+renderer
visual change needing the app running). Also finished the App.tsx hooks decomposition (16
hooks, 2106→1564) and split `tableRows.ts` out of TableView. All green (typecheck + 409
tests + clean build), committed + pushed. The App.tsx **render split** (JSX → view
components) is the remaining refactor — deferred for your review of the component
boundaries.

---

## Done (newest first)

### design-refresh/10.0-qa-refactor — current branch (stacked on parking-rework)
- **Default cell name = frozen position-at-creation; inspector shows live #N (2026-06-26).**
  An unnamed cell takes its display position (#) AT CREATION as its name, frozen — it no
  longer follows the live position, so after deletes two cells can share a default name, told
  apart by their live #. Decisions (yours): **unpadded** format ("1"), inspector shows the
  **live #N** (the old static "SLOT NN" badge now reads the live position). main captures the
  position once into `defaultLabelBySlot` and sends it as a separate `CellInfo.defaultName`
  (kept apart from `label` so **'dash' mode still shows '–'**); `cellName` + the table Label +
  the inspector use it. **In-memory** like inline renames (labels aren't persisted to the
  session file today — cross-session persistence would be a separate schema change; flag if you
  want it). typecheck green, 415 tests pass. _Couldn't exercise live create/delete here —
  worth a quick manual check of the freeze-after-delete behaviour._
- **Location always shows, including direct/no-proxy cells (2026-06-26).** A no-proxy cell
  with a URL showed "No proxy" for its location; now any URL-bearing cell shows the detected
  location (proxy exit, or the direct IP's location) or "Verifying…" until it lands. "Proxy
  down" is reserved for an actual dead proxy; an idle cell reads "No location". Inspector Geo
  row now always lists (like Exit IP) with a Verifying…/dash fallback ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx) footerGeo,
  [LiveView.tsx](src/renderer/src/shell/inspector/LiveView.tsx)). Pairs with the direct-IP Exit-IP fix. _Live no-proxy cell unverified here;
  standing gap: the re-verify loop still skips no-proxy cells._
- **Grid Sizing dropdown matches the auto-grown grid (2026-06-26).** In Fit mode the grid
  auto-grows rows to ceil(N/cols) above the stored R, so 11 cells in 3 cols showed a 3×4 grid
  while the dropdown read 3×3. The Rows stepper now shows that effective count in Fit (floored
  at the fit requirement; increasing still lifts the window); Pages/Snap-scroll keep the true
  per-screen R. Threaded `gridCount` App→AppShell→ViewBar→GridSizingControl; no stored-pref
  mutation. AppShell regression tests added. 409 tests pass.
- **Table: failed cells read "error", real Result not "Dead"/200 (2026-06-26).** statusLabel
  maps dead/error → "error" (collapsed the filter's dead/error chips into one). Result derives
  from `cell.loadError` — the HTTP code for a 4xx/5xx (e.g. 502), a dash for a net-level
  failure (negative Chromium code) — never the stale nav 200 ([TableView.tsx](src/renderer/src/table/TableView.tsx),
  [FilterControl.tsx](src/renderer/src/table/FilterControl.tsx)). Regression tests added.
- **Error UI → Chromium defaults; crash overlay kept (2026-06-26).** Load failures now fall
  through to Chromium's own error page (or the server's 4xx/5xx page) — removed the floating
  `cell-tile__error-badge`, the full-body load-error overlay, and the `setBodyVisible(false)`
  hide for load errors; the body is hidden ONLY on a crashed renderer, which still gets the
  DOM overlay + recovery UI. main: dropped `showCellErrorPage`/`removeCellErrorPage` (the
  injected in-cell "can't be reached" page) for both net-level and HTTP-error finishes, plus
  the dead `describeLoadError` import + error-badge/`error-icon-dead` CSS. Status bookkeeping
  unchanged. CellTile 4b tests updated to the new contract. typecheck green, 405 tests pass.
  _Couldn't run a live failed-load here — confirm Chromium's native page shows in an embedded
  cell (the old code claimed it's "often blank for proxy failures inside an embedded view")._
- **Search clear (X) button now visible (2026-06-26).** `.search__clear` used `var(--faint)`,
  near-invisible against the field ("looks missing"). Bumped to a dim 13px X (brightening on
  hover) on an 18px circle ([appshell.css](src/renderer/src/shell/appshell.css)).
- **Search dropdown: URL match leads with the URL (2026-06-26).** In `SearchResultRow`, a
  url-badge row now shows the highlighted URL as its primary line with status + label in the
  meta (was label-leads, url-in-meta) ([SearchBox.tsx](src/renderer/src/shell/topbar/SearchBox.tsx)).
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
- **App.tsx decomposition — hooks phase done (2026-06-26).** Extracted App.tsx's
  state/effects into 16 focused `hooks/`, one safe pure-move slice per commit (typecheck +
  tests green each): `useGridKeyboardNav`, `useWindowChrome`, `useCellServerState`,
  `useResourceStats`, `useSettingsHelpDialogs`, `useMirrorState`, `useSidePanels`,
  `useViewToggles`, `useEmulationState`, `useGridSizing`, `useSoloState`, `useGridSearch`,
  `useExportDialogs`, `useProxyCredentials`, `useGridSelection`, `useSplitDivider`,
  `useTableColumns`. **App.tsx 2106 → 1564 lines (−26%).** Remaining state is coupled
  (`appSettings`↔onboarding, `viewMode`↔inspector) or trivial — left in place. _Next phase
  (deferred for review):_ the render split (JSX → view components, content-region wrapper).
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
