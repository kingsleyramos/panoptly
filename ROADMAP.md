# Panoptly Roadmap

Living backlog. Milestones ship one branch at a time, branch-chained off the
previous. This file is the source of truth for what's done, what's next, and
what's parked. (The app is pre-release, so back-compat breaks are acceptable.)

## Core feature set (v1 product bar)

The v1 "must-have" set, mapped to status. Note: in product language a "window" =
one **cell** in our grid (the grid _is_ the multi-instance view), so most
"per-window" items are **per-cell** features — which raises the priority of
per-cell overrides (M15) and lowers the urgency of true multi-OS-window (M13).

| #   | Feature | Status |
| --- | ------- | ------ |
| 1 | Grid multi-instance view | ✅ **Have** — a `WebContentsView` per cell |
| 2 | Layout presets (2×2, 3×3, auto-arrange) | ✅ **Mostly** — presets 1×1/2×3/3×4/5×6 + auto-size; add literal 2×2/3×3 (M20, small) |
| 3 | Session isolation (cookies/cache/storage per window) | ✅ **Have** — one `session.fromPartition()` per cell |
| 4 | Per-window proxy/location + HTTP/HTTPS/**SOCKS5** + auth | ◐ **Partial** — per-cell proxy + auth ✅; global location ✅ (M8); SOCKS5 → **M18**; per-cell location → **M15** |
| 5 | Bulk import (paste URLs + proxies, grid spins up) | ✅ **Have** — M2 launch plan + auto grid-size |
| 6 | Navigate / reload all | ✅ **Have** — reload/verify/relaunch all + "open URL in all cells" |
| 7 | **Synchronized interaction** (scroll/click mirror) — _hero_ | ⏳ **Planned → M16** |
| 8 | Saved workspaces (named, one-click reopen) | ◐ **Partial** — file Save/Load ✅; named one-click → **M19** |
| 9 | Per-window viewport (mobile/tablet/desktop) | ◐ **Partial** — global viewport ✅ (M12); per-cell + tablet → **M15** |
| 10 | Per-window labels | ◐ **Partial** — proxy nickname on cell ✅; free-form per-cell label → **M15** |
| 11 | Screenshot capture (single / whole grid) | ⏸ **On hold** (deprioritized by request) |
| 12 | **Resource management** (suspend/throttle inactive) — _non-negotiable_ | ◐ **Partial** — park-on-shrink ✅; active throttle → **M17** |

**Reads as:** 6 of 12 essentially done. The remaining gaps are sequenced as
M15–M20 under "Next up" — most collapse into **per-cell overrides (M15)**, plus
the two flagged-critical builds: **synchronized interaction (M16)** and
**resource throttling (M17)**. Screenshots (#11) are parked.

## Advanced / phase-2 feature set

The differentiator / polish set, mapped to status. Several are already done; the
genuinely new ones are tracked under "Differentiators" in the backlog.

| Feature | Status |
| ------- | ------ |
| Sync interaction (advanced): typing + subset/group targeting | ⏳ **M16+** — typing is in M16; **subset/group targeting** is an advanced layer on it |
| Mirrored navigation (type a URL once, all follow) | ◐ **Partial** — "open URL in all cells" ✅; live per-keystroke mirror = M16 |
| Device emulation: touch + device-pixel-ratio | ◐ **Partial** — mobile mode enables touch; **DPR + explicit touch toggle** → M15 |
| Visual diff across windows | ⏸ **On hold** — depends on screenshots (#11) |
| Console / network error surfacing | ◐ **Partial → M25** — load failures → `dead` ✅; JS console + failed-request surfacing new |
| Fingerprint controls (UA/timezone/locale matched to proxy region) | ◐ **Partial → M26** — UA ✅, locale ✅ (M8); timezone via M22; auto-match = M26 |
| WebRTC / DNS leak protection | ✅ **Mostly** — WebRTC block ✅ (M4); DNS-leak hardening → M18 |
| One-click clear (cookies/cache per cell or grid) | ✅ **Have** — reload "hard-clear-cookies" / "clear-all", per cell + all |
| Proxy manager + **pre-launch** health testing | ◐ **Partial → M21** — store/label ✅ (M9); pre-launch test = M21 |
| Network throttling (slow / 3G per window) | **M23** — CDP `emulateNetworkConditions` via the M22 debugger manager |
| Templates + export/import config | ⏳ **Planned** — export/import à la carte (backlog) + named workspaces (M19) |
| Auto-restore on startup | **M27** — pairs with M19 |
| Multi-monitor | ⏳ **Planned** — M13 |
| Per-window zoom | ◐ **Partial** — global zoom ✅; **per-cell zoom** → M15 |
| Audio mute | ✅ **Have** — per-cell + mute all |
| Resource indicators | ✅ **Have** — global CPU/RAM + per-cell RAM/CPU columns |
| Persistent profiles (save logins across sessions) | ✅ **Mostly** — persistent `persist:` partitions keep logins (Reuse session); **named** profiles = M10 |

**Reads as:** 5 already done, 6 partial (extend M8/M15/M16), and the rest
sequenced as **M21–M27** under "phase-2 differentiators" (pre-launch proxy
testing, a shared per-cell debugger manager, network throttling, network stats,
error surfacing, fingerprint auto-match, auto-restore). Visual diff stays parked
behind screenshots.

## Shipped

- **M1 — Persistence & settings.** Settings store (`settings.json`), window-state
  store, settings schema/validation, tabbed Settings dialog.
- **M2 — Accessible launch.** URL-first launch bar, `buildLaunchPlan`
  (URL×proxy pairing), auto grid-sizing, first-run starter, "open a list of URLs".
- **M4 — Launch hardening.** WebRTC leak block, clear-cookies-on-launch,
  image/media blocking (all opt-in, per-cell at launch).
- **M5 — Toolbar IA.** Two-row chrome, action cluster, menus, status/stats.
- **M6 — Cell interaction.** Per-cell overflow menu, Open DevTools, solo/expand.
- **M7.1 — Table columns.** Configurable (show/hide) + resizable columns,
  persisted prefs.
- **M7.2 — Grid resize.** Resizable grid rows/cols (weight model) + reset.
- **Emulation modes.** Force mobile / desktop / off (UA + device metrics).
- **QA pass 1.** Launch crash fix (device-emulation on fresh WebContents),
  launch-affordance hardening, tabs-spinner down-step, field sizing, settings
  tooltips.
- **QA pass 2.** "Open URL in all cells" launch option, larger table field text,
  per-row actions menu, full-width table with grid-style adjacent-border column
  resizing (measured-px widths), pinned "#" column.
- **Startup splash.** No white flash on launch — window deferred to
  `ready-to-show` over a dark background, with a themed inline splash
  (wordmark + spinner) removed once React mounts.
- **Table mini-milestone.** Drag-to-reorder columns (# pinned first, Actions
  last; persisted) and optional per-cell **RAM/CPU** stat columns (sampled in
  main via `getAppMetrics` + each cell's pid; off by default). Column show/hide
  lives in **View ▸ Table columns** (moved out of the table header) with a
  **Reset table columns** (width · order · visibility). Column prefs lifted to
  App so the menu and table share one state. Network down/up speed deferred.
- **M9 — Saved proxy pool + file import.** Reusable named proxy sets in the
  **Proxies ▾** popover: load a pool into the import box, **Save as…** (overwrites
  a same-named pool), **Import file…** / **Export file** a `.txt`/`.csv`
  (`#`/`//` comments). De-duplicated, persisted in localStorage. Pure helpers
  (`lib/proxyPools.ts`) unit-tested.
- **M12 — Viewport emulation & scaling.** A toolbar **Viewport** picker
  (Auto / presets / custom) renders each cell at a target width and scales the
  page to fit (`scale = cellWidth ÷ targetWidth`, capped at 1), recomputed on
  cell resize. Unified with the existing mobile/desktop emulation through one
  bounds-aware `syncCellEmulation` in main; scale math is pure + unit-tested
  (`shared/emulation.ts`). Global default, persisted. _Per-cell override → M15._
- **M8 (part 1) — Location override.** A toolbar **Location** picker spoofs every
  cell's browser **geolocation** (`navigator.geolocation` overridden per page
  load — debugger-free, so it doesn't fight DevTools) and **locale**
  (`Accept-Language` header) to a built-in city. Global default, persisted; pure
  city table + injection builder unit-tested (`shared/locations.ts`). _Timezone
  override, per-cell override (→ M15), and geocoding free text remain._

## Next up — closing the v1 core gaps (sequenced)

Recommended order. The two **critical** flags (hero / non-negotiable) are M16 and
M17; M15 is the foundation that closes the most "partial" rows at once.

- **M15 — Per-cell overrides.** A per-cell override layer on top of the global
  defaults for **location, viewport, and label** (per-cell _proxy_ already
  exists), set from each cell's overflow menu / its table row. Closes core #4
  (per-cell location), #9 (per-cell viewport + a tablet preset), and #10
  (free-form per-cell label). Folds in the old M8/M12 per-cell follow-ups and the
  M6 free-form-label item. Per-slot state in main + persisted; the emulation/geo
  resolvers already read per-cell bounds, so this extends them to per-cell config.
  Also absorbs **per-cell zoom** (`wc.setZoomFactor`) and the **touch / DPR**
  device-emulation toggles (`screenScaleFactor`, mobile `screenPosition` enables
  touch) — same per-cell config surface.
- **M16 — Synchronized interaction (the hero).** A toggle that broadcasts one
  "leader" cell's interactions to every cell — scroll, clicks, focus, typing —
  replicated with the same target/coordinates/keystrokes. Needs an input-capture
  + replay channel per `WebContents` (`sendInputEvent` / DOM event mirroring) and
  a clear on/off + leader-cell model. Off by default. _"Why people switch."_
  **Advanced layer (M16+):** typing sync, **subset/group targeting** (mirror to a
  chosen group of cells, not all), and **mirrored navigation** (type a URL once in
  the leader, every cell follows).
- **M17 — Resource management: throttle/suspend inactive cells (non-negotiable).**
  Today cells only suspend when **parked** (grid shrink). Add opt-in throttling of
  cells that aren't focused/visible: `wc.setBackgroundThrottling(true)`, pause
  media, lower frame rate, or park-and-restore on demand when offscreen/idle.
  Surface the RAM/CPU pressure we already sample + a "suspend inactive" toggle.
  _Reviews tank without this at scale._
- **M18 — Proxy schemes (SOCKS5 / HTTPS) + DNS-leak hardening.** Support
  `socks5://` / `https://` / `http://` prefixes in the proxy line and pass the
  scheme through to `setProxy({ proxyRules })`, with auth. Scheme-aware
  `proxyParser` + tests. Also verify DNS resolution rides the proxy (esp. SOCKS5)
  and add a guard / indicator if the real resolver could leak — extends the M4
  WebRTC-leak protection.
- **M19 — Named workspaces (one-click).** Save the whole arrangement (grid size,
  per-cell proxy/URL/overrides, layout) under a name and reopen it in one click —
  the lightweight, in-app sibling of the file-based Save/Load (M2) and the full
  profiles/scheduling system (M10). Pairs with export/import.
- **M20 — Layout presets 2×2 / 3×3** _(small)_. Add the two missing square
  presets to the grid preset picker.
- **M3.x — Dock the config panel left/right** _(parallel track; not a core gap)_.
  Generalises the layout from "panel = top strip" to a panel inset on any of three
  edges; shared by the main-process bounds math and the renderer overlay.

## Then — phase-2 differentiators (sequenced)

These build on the v1 gaps above. Key theme: **M22 builds the per-cell CDP
debugger manager once** (attach/detach a single `webContents.debugger` client per
cell — it conflicts with "Open DevTools"), and M23, M24, and the M8 timezone
override all reuse it instead of each re-solving the one-client problem.

- **M21 — Pre-launch proxy health testing + proxy-health view.** Vet a proxy list
  _before_ committing cells: a throwaway `session.fromPartition` per proxy →
  `setProxy` → `session.fetch` the echo URL → ✓/✗/latency in the **Proxies ▾**
  pool manager. Builds on M9; no debugger needed, so it can land early. _(Feature
  feedback)_ Also add a **dead-proxy quick-filter + "relaunch only the dead ones"**
  action in the live table — the proxy-health dashboard for a running grid.
- **M22 — Per-cell CDP debugger manager.** Shared infrastructure: attach/detach
  one `webContents.debugger` client per cell with reference counting, so stats /
  throttling / timezone share it and cleanly yield to "Open DevTools". Unlocks
  M23, M24, and the M8 timezone override.
- **M23 — Network throttling per cell** (slow / 3G / offline). CDP
  `Network.emulateNetworkConditions` via M22; per-cell + global presets.
- **M24 — Per-cell network-speed (down/up) columns.** Sum `encodedDataLength` over
  an interval via M22; optional inline sparkline. _(Promoted from the table
  backlog.)_
- **M25 — Console / network error surfacing.** Per-cell badge + drill-in list of
  JS console errors / failed requests. Cheap first slice via `console-message` +
  `did-fail-load` (no debugger); richer detail later via M22. Feeds M11.
- **M26 — Fingerprint auto-match to proxy region.** After a proxy verifies (we
  already read its exit-IP geo), offer to auto-set that cell's location + locale +
  timezone to match — so the browser story and the IP story agree. Sits on
  M8 (+ timezone) and M15.
- **M27 — Auto-restore on startup.** Reopen the last workspace (grid + per-cell
  config) on launch; the natural pairing with **M19 named workspaces**.
- **M28 — UX polish pass** _(from UX feedback)_. A bundle of smaller interaction /
  visual refinements. **Two of these should ride with M15**, since per-cell
  controls crowd the toolbar further:
  - **Consolidate the action cluster** — fold Mobile · Desktop · Viewport ·
    Location into a single **Emulation ▾** popover with the active state
    summarised on the trigger (the row overflows on narrow windows today). _Do
    with/before M15._
  - **Active-override indicator** — a persistent chip near the stats
    (e.g. `🌍 Tokyo · 1440px`) so a global override set earlier is obvious. _Pairs
    with M15._
  - **Location type-ahead** — a filter at the top of the Location menu (24+
    cities today; grows with geocoding).
  - **Manage-pools surface** — inline rename/delete for saved proxy pools
    (completes M9; the data layer already supports rename).
  - **Discoverability** — a one-time coach-mark or first-run-starter line pointing
    out Viewport + Location ("make every cell appear in another city").
  - **Icon-first triggers** — give the Viewport/Location triggers an icon with the
    value as secondary text, for visual rhythm with the icon-only buttons.
  - **Regression check** — confirm the splash spinner still animates under
    `prefers-reduced-motion` after the toolbar changes.

## Backlog

### Table / observability

- **Per-cell network speed (down/up) columns** → promoted to **M24** (under
  "phase-2 differentiators"); reuses the M22 debugger manager.
- **Reconcile the two proxy-entry surfaces.** The Row-2 "Proxies" popover and
  the Config table's import overlap; decide on one canonical path / clearer split.

### Import / export

- **Export & import layout + config (à la carte).** A file-based export/import
  with a dialog to choose _what_ to include:
    - **Config** — app settings, the proxy list, and the URL list (per-cell or
      bulk). Exporting just proxies+URLs is a first-class option.
    - **Layout** — visible/ordered/resized table columns, grid rows×cols, the
      row/column/cell weights (resized dividers), panel state, and any other
      layout settings.
    - Either bundle writes to a single file; import reads it back and applies the
      chosen parts. Round-trips cleanly, tolerates partial files. Pairs with the
      saved proxy pool (M9), named workspaces (M19), and profiles (M10).

### On hold

- **Screenshot capture (single cell / whole grid).** `webContents.capturePage()`
  per cell → PNG; "capture all" stitches or zips the grid; native save dialog,
  pairs with the export pipeline. **Parked by request — revisit after M15–M19.**
- **Visual diff across cells.** Capture each cell and highlight rendering
  differences against a reference cell. **Depends on screenshot capture above, so
  it stays parked until that resumes.**

### Cells (deferred from M6)

- Selection + bulk actions, keyboard grid navigation, drag-to-move a cell.
  (Free-form per-cell label → folded into **M15**; mirror input → **M16**.)

### Larger milestones

- **M8 follow-ups** *(global geolocation + locale shipped — see M8 part 1; the
  per-cell override is folded into M15)*.
  - **Timezone override** — make `Date`/`Intl` report the city's zone. Needs
    `Emulation.setTimezoneOverride` over the cell debugger; **reuses the M22
    debugger manager** rather than re-solving the one-client conflict.
  - **Geocode free text** — type a real "city, state, country" and geocode it to
    lat/long instead of choosing from the built-in city list.
- **M10 — Profiles + scheduling + helpers** (saved launch profiles, scheduled
  runs, helper automations). Superset of the M19 named-workspace quick win.
- **M11 — Observability** (richer stats, history, export) — parent of the
  per-cell live-stats columns listed under "Table / observability" above.
  _(Feature feedback)_ Add a **results-snapshot export** that includes the
  per-cell RAM/CPU + IP/geo alongside proxy/URL/status, so a whole test run is
  captured in one file (extends the existing CSV/TSV/JSON export).
- **M12 follow-ups** *(global viewport shipped; per-cell override folded into
  M15)*. Extend the preset/custom + scale model to **mobile** device metrics
  (replacing the hard-coded 390×844).
- **M13 — Multi-window foundation** _(promoted out of the M3 pass; lowered in
  priority — the grid already delivers the "multi-instance view," so true
  multi-OS-window is a power-user extra, not a core gap)_. Per-window refactor of
  the main process (module globals → a per-window context resolved from
  `event.sender`); New Window + Duplicate Window; window-namespaced partitions;
  per-window pollers; native-menu actions targeting the focused window. Touches
  every IPC handler — dedicated branch + E2E verification.
- **M14 — Free-form cell layout** _(promoted out of the M3 pass; the "resize
  individual cell borders" item)_. Drag the border _between two specific cells_,
  not just whole rows/columns. Requires replacing the separable
  `columnWeights[] × rowWeights[]` model with a true per-cell layout (offsets or
  a split tree), shared by `computeLayout`, the main bounds math, the renderer
  overlay, and persistence — a layout-engine change. Default = whole row/col;
  hold **Shift** = single border. Plus a keyboard shortcut to reset the grid.

### Docs

- Deep settings explanations in the User Guide / HelpDialog (tooltips are the
  concise version; manual is the in-depth version).
