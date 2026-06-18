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
| Visual diff across windows | ❌ **New** — backlog (pairs with screenshots, on hold) |
| Console / network error surfacing | ◐ **Partial** — load failures → `dead` ✅; **JS console + failed-request** surfacing → M11 |
| Fingerprint controls (UA/timezone/locale matched to proxy region) | ◐ **Partial** — UA ✅, locale ✅ (M8); timezone = M8 follow-up; **auto-match to proxy region** = new |
| WebRTC / DNS leak protection | ✅ **Mostly** — WebRTC block ✅ (M4); **DNS leak** hardening to verify/add |
| One-click clear (cookies/cache per cell or grid) | ✅ **Have** — reload "hard-clear-cookies" / "clear-all", per cell + all |
| Proxy manager + **pre-launch** health testing | ◐ **Partial** — store/label ✅ (M9); verify is **post-launch** today → pre-launch test = new |
| Network throttling (slow / 3G per window) | ❌ **New** — backlog (CDP `emulateNetworkConditions`, debugger constraint) |
| Templates + export/import config | ⏳ **Planned** — export/import à la carte (backlog) + named workspaces (M19) |
| Auto-restore on startup | ❌ **New** — backlog (pairs with M19) |
| Multi-monitor | ⏳ **Planned** — M13 |
| Per-window zoom | ◐ **Partial** — global zoom ✅; **per-cell zoom** → M15 |
| Audio mute | ✅ **Have** — per-cell + mute all |
| Resource indicators | ✅ **Have** — global CPU/RAM + per-cell RAM/CPU columns |
| Persistent profiles (save logins across sessions) | ✅ **Mostly** — persistent `persist:` partitions keep logins (Reuse session); **named** profiles = M10 |

**Reads as:** 5 already done, 6 partial (extend M8/M11/M15/M16), 4 genuinely new
(visual diff, network throttling, pre-launch proxy testing, auto-restore) — all
captured under "Differentiators" below.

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
- **M18 — Proxy schemes (SOCKS5 / HTTPS).** Support `socks5://` / `https://` /
  `http://` prefixes in the proxy line and pass the scheme through to
  `setProxy({ proxyRules })`, with auth. Scheme-aware `proxyParser` + tests.
- **M19 — Named workspaces (one-click).** Save the whole arrangement (grid size,
  per-cell proxy/URL/overrides, layout) under a name and reopen it in one click —
  the lightweight, in-app sibling of the file-based Save/Load (M2) and the full
  profiles/scheduling system (M10). Pairs with export/import.
- **M20 — Layout presets 2×2 / 3×3** _(small)_. Add the two missing square
  presets to the grid preset picker.
- **M3.x — Dock the config panel left/right** _(parallel track; not a core gap)_.
  Generalises the layout from "panel = top strip" to a panel inset on any of three
  edges; shared by the main-process bounds math and the renderer overlay.

## Backlog

### Table / observability

- **Per-cell network speed (down/up) columns.** Extend the shipped per-cell
  stat columns (RAM/CPU) with download/upload throughput. Harder than RAM/CPU:
  Electron has no per-`WebContents` byte meter, so it needs a CDP `Network`
  debugger attached per cell to sum `encodedDataLength` over an interval. That
  **conflicts with the cell's "Open DevTools"** (one debugger client) — needs a
  detach/reattach dance or an opt-in "stats vs devtools" mode. **Pair this with
  the M8 timezone follow-up**, which has the same one-debugger-client constraint.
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

### Cells (deferred from M6)

- Selection + bulk actions, keyboard grid navigation, drag-to-move a cell.
  (Free-form per-cell label → folded into **M15**; mirror input → **M16**.)

### Differentiators (advanced / phase 2)

New items surfaced from the phase-2 wishlist that aren't yet tracked elsewhere:

- **Pre-launch proxy health testing.** Today verification runs _after_ a cell
  launches (fetches the IP-echo URL through the live session). Add a
  test-before-launch path: spin a throwaway `session.fromPartition` per proxy,
  `setProxy`, `session.fetch` the echo URL, report ✓/✗/latency — so the **Proxies
  ▾** pool manager can vet a list before committing cells. Builds on M9.
- **Fingerprint auto-match to proxy region.** After a proxy verifies (we already
  get its exit-IP geo), optionally auto-set that cell's **location + locale +
  timezone** to match the exit region, so the browser story and the IP story
  agree without manual picking. Sits on top of M8 + M15.
- **Network throttling (slow / 3G / offline) per cell.** CDP
  `Network.emulateNetworkConditions` per cell — shares the one-debugger-client
  constraint with per-cell network stats + the M8 timezone override, so build the
  debugger attach/detach manager once and reuse it for all three.
- **Console / network error surfacing.** Flag JS console errors and failed
  requests per cell (a small badge + a drill-in list). Part of **M11
  Observability**; the cheap first slice is `console-message` + `did-fail-load`
  counts without a full debugger.
- **Visual diff across cells.** Capture each cell and highlight rendering
  differences (e.g. against a reference cell). Depends on **screenshot capture**
  (currently on hold), so it stays parked until that resumes.
- **Auto-restore on startup.** Reopen the last workspace (grid + per-cell config)
  on launch — the natural pairing with **M19 named workspaces**.
- **DNS leak hardening.** Verify DNS resolution rides the proxy (esp. SOCKS5 from
  M18) and add a guard / indicator if the real resolver could leak. Extends the
  M4 WebRTC-leak protection.

### Larger milestones

- **M8 follow-ups** *(global geolocation + locale shipped — see M8 part 1; the
  per-cell override is folded into M15)*.
  - **Timezone override** — make `Date`/`Intl` report the city's zone. Needs
    `Emulation.setTimezoneOverride` over the cell debugger, which conflicts with
    the cell's "Open DevTools" — same constraint as per-cell network stats; pair
    the two efforts.
  - **Geocode free text** — type a real "city, state, country" and geocode it to
    lat/long instead of choosing from the built-in city list.
- **M10 — Profiles + scheduling + helpers** (saved launch profiles, scheduled
  runs, helper automations). Superset of the M19 named-workspace quick win.
- **M11 — Observability** (richer stats, history, export) — parent of the
  per-cell live-stats columns listed under "Table / observability" above.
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
