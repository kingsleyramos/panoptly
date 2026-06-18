# Panoptly Roadmap

Living backlog. Milestones ship one branch at a time, branch-chained off the
previous. This file is the source of truth for what's done, what's next, and
what's parked. (The app is pre-release, so back-compat breaks are acceptable.)

## Core feature set (v1 product bar)

The v1 "must-have" set, mapped to status. Note: in product language a "window" =
one **cell** in our grid (the grid _is_ the multi-instance view), so most
"per-window" items are **per-cell** features — which raises the priority of
per-cell overrides and lowers the urgency of true multi-OS-window (M13).

| # | Feature | Status |
|---|---------|--------|
| 1 | Grid multi-instance view | ✅ **Have** — core (a `WebContentsView` per cell) |
| 2 | Layout presets (2×2, 3×3, auto-arrange) | ✅ **Have** — presets 1×1/2×3/3×4/5×6 + auto-size on bulk launch (add literal 2×2/3×3) |
| 3 | Session isolation (cookies/cache/storage per window) | ✅ **Have** — one `session.fromPartition()` per cell |
| 4 | Per-window proxy/location + HTTP/HTTPS/**SOCKS5** + auth | ◐ **Partial** — per-cell proxy + auth ✅; global location ✅ (M8); **SOCKS5 not yet** · **per-cell location not yet** |
| 5 | Bulk import (paste URLs + proxies, grid spins up) | ✅ **Have** — M2 launch plan + auto grid-size |
| 6 | Navigate / reload all | ✅ **Have** — reload/verify/relaunch all + "open URL in all cells" |
| 7 | **Synchronized interaction** (scroll/click mirror) — *hero* | ⏳ **Backlogged** — "Mirror input to all cells" (now elevated) |
| 8 | Saved workspaces (named, one-click reopen) | ◐ **Partial** — file Save/Load ✅; named one-click workspaces = M10 + export/import |
| 9 | Per-window viewport (mobile/tablet/desktop) | ◐ **Partial** — global viewport ✅ (M12); **per-cell + tablet preset not yet** |
| 10 | Per-window labels | ◐ **Partial** — proxy nickname shown on cell ✅; **free-form per-cell label not yet** (backlog) |
| 11 | **Screenshot capture** (single / whole grid) | ❌ **Not tracked** — added to backlog below |
| 12 | **Resource management** (suspend/throttle inactive) — *non-negotiable* | ◐ **Partial** — park-on-shrink suspends ✅; **active throttle of inactive cells not yet** (elevated) |

**Reads as:** 6 of 12 essentially done, 5 partial (mostly "make it per-cell"), 1
untracked (screenshots). The two flagged as critical — **synchronized
interaction** (hero) and **resource throttling** (non-negotiable) — are the real
gaps to close next.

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
  (`shared/emulation.ts`). Global default, persisted. _Per-cell override and a
  quick visual spot-check remain._
- **M8 (part 1) — Location override.** A toolbar **Location** picker spoofs every
  cell's browser **geolocation** (`navigator.geolocation` overridden per page
  load — debugger-free, so it doesn't fight DevTools) and **locale**
  (`Accept-Language` header) to a built-in city. Global default, persisted; pure
  city table + injection builder unit-tested (`shared/locations.ts`). _Timezone
  override (needs the cell debugger), per-cell overrides, and geocoding arbitrary
  "city, state, country" input remain — see M8 follow-ups._

## Next up — the "M3 pass"

The original M3 pass bundled three native-view-bounds changes. Two of them turned
out to be large, hard-to-verify rewrites that put the working single-window app at
risk, so they were **promoted to their own dedicated milestones** (M13, M14 below)
and the contained, verifiable piece — docking the panel — kept its M3.x slot.

- **M3.x — Dock the config panel left/right** (ultra-wide monitors; was M7.3).
  Generalises the layout from "panel = top strip" to a panel inset on any of three
  edges; shared by the main-process bounds math and the renderer overlay.

## Backlog

### Table / observability

- **Per-cell network speed (down/up) columns.** Extend the shipped per-cell
  stat columns (RAM/CPU) with download/upload throughput. Harder than RAM/CPU:
  Electron has no per-`WebContents` byte meter, so it needs a CDP `Network`
  debugger attached per cell to sum `encodedDataLength` over an interval. That
  **conflicts with the cell's "Open DevTools"** (one debugger client) — needs a
  detach/reattach dance or an opt-in "stats vs devtools" mode. Optional inline
  sparkline once values stream.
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
    - Either bundle (layout, config, or both) writes to a single file; import
      reads it back and applies the chosen parts. Should round-trip cleanly and
      tolerate partial files (e.g. a proxies-only export). Pairs with the saved
      proxy pool (M9) and profiles (M10).

### Cells (deferred from M6)

- Selection + bulk actions, keyboard grid navigation, drag-to-move a cell,
  free-form per-cell label.
- **Mirror input to all cells — *the hero feature* (synchronized interaction).**
  A toggle that broadcasts one "leader" cell's interactions to every cell —
  scroll, clicks, focus, and typing replicated with the same
  target/coordinates/keystrokes across the grid. Needs an input-capture + replay
  channel per `WebContents` (`sendInputEvent` / DOM event mirroring) and a clear
  on/off + leader-cell model. Off by default. **Elevated — this is the
  "why people switch" differentiator.**

### Capture, resource & connectivity

- **Screenshot capture (single cell / whole grid).** `webContents.capturePage()`
  per cell → PNG; "capture all" stitches or zips the grid. Native save dialog.
  Pairs with the existing export pipeline. *(Untracked v1 feature — added here.)*
- **Resource management — suspend / throttle inactive cells.** *Non-negotiable
  for reviews.* Today cells only suspend when **parked** (grid shrink). Add
  opt-in throttling of cells that aren't focused/visible: lower frame rate /
  background-throttle, or fully suspend (`wc.setBackgroundThrottling(true)`,
  pause media, or park-and-restore on demand) when a cell is offscreen or idle.
  Surface RAM/CPU pressure (we already sample it) and a "suspend inactive" toggle.
- **SOCKS5 / HTTPS proxy schemes + scheme-aware parsing.** Today `setProxy` uses
  `host:port` (HTTP). Support `socks5://` / `https://` / `http://` prefixes in
  the proxy line and pass the scheme through to `proxyRules`, with auth.

### Larger milestones

- **M8 follow-ups** *(global geolocation + locale shipped — see M8 part 1)*.
  - **Timezone override** — make `Date`/`Intl` report the city's zone. Needs
    `Emulation.setTimezoneOverride` over the cell debugger, which conflicts with
    the cell's "Open DevTools" (one debugger client) — same detach/reattach
    problem as per-cell network stats; pair the two efforts.
  - **Per-cell override** — let a single cell pick its own location on top of the
    global default (mirrors the M12 per-cell-viewport follow-up).
  - **Geocode free text** — type a real "city, state, country" and geocode it to
    lat/long instead of choosing from the built-in city list.
- **M10 — Profiles + scheduling + helpers** (saved launch profiles, scheduled
  runs, helper automations).
- **M11 — Observability** (richer stats, history, export) — parent of the
  per-cell live-stats columns listed under "Table / observability" above.
- **M12 follow-ups** *(M12 global viewport shipped)*. Add a **per-cell viewport
  override** on top of the global default, and extend the same preset/custom +
  scale model to **mobile** device metrics (replacing the hard-coded 390×844).
- **M13 — Multi-window foundation** _(promoted out of the M3 pass)_. Per-window
  refactor of the single-window main process (module globals → a per-window
  context resolved from `event.sender`); New Window + Duplicate Window;
  window-namespaced partitions so `persist:cell-0` in window A can't collide with
  window B; per-window cell-hover + stats pollers; native-menu actions targeting
  the focused window. _Why its own milestone:_ it touches every IPC handler and
  the payoff (cells across multiple monitors) only proves out under live
  multi-window interaction — it deserves a dedicated branch + E2E verification
  rather than riding along with smaller UI work.
- **M14 — Free-form cell layout** _(promoted out of the M3 pass; the "resize
  individual cell borders" item)_. Drag the border _between two specific cells_,
  not just whole rows/columns. Requires replacing the separable
  `columnWeights[] × rowWeights[]` model with a true per-cell layout (offsets or
  a split tree), which `computeLayout`, the main bounds math, the renderer
  overlay, and persistence all share — so it's a layout-engine change, not a
  handler tweak. Default = whole row/col; hold **Shift** = single border. Plus a
  keyboard shortcut to reset the grid.

### Docs ()

- Deep settings explanations in the User Guide / HelpDialog (tooltips are the
  concise version; manual is the in-depth version).
