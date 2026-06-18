# Panoptly Roadmap

Living backlog. Milestones ship one branch at a time, branch-chained off the
previous. This file is the source of truth for what's done, what's next, and
what's parked. (The app is pre-release, so back-compat breaks are acceptable.)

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

## Next up — the "M3 pass" (one bounds-math rewrite, do together)

These all rewrite the same native-view bounds math
(`getSlotRects` / `getCellViewBounds`), so they're sequenced together after
runtime verification of the current stack.

- **M3 — Multi-window foundation.** Per-window refactor of the single-window
  main process (globals → per-window contexts); New Window + Duplicate Window;
  window-namespaced partitions.
- **M3.x — Dock the config panel left/right** (ultra-wide monitors; was M7.3).
- **M3.x — Individual cell-border resize.** Drag the border *between two
  specific cells*, not just whole rows/columns. Default = whole row/col;
  hold **Shift** = individual border. Plus a keyboard shortcut to reset the grid.
  *(This is the "resize individual cell borders" item — it lives here.)*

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
  with a dialog to choose *what* to include:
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
- **Mirror input to all cells.** A toggle that broadcasts one cell's
  interactions to every cell — scroll, clicks, focus, and typing are replicated
  with the same target/coordinates/keystrokes across the grid (intended for when
  all cells show the same page). Needs an input-capture + replay channel per
  `WebContents` (e.g. `sendInputEvent` / DOM event mirroring) and a clear
  on/off + "leader cell" model. Off by default.

### Larger milestones
- **M8 — Locale + timezone + geolocation** overrides per cell ("appear to be
  somewhere else"). Includes a **per-cell geolocation mock**: type a place
  (city / state / country), geocode it to lat/long, and override the browser's
  Geolocation API for that cell (`Emulation.setGeolocationOverride` via the cell
  debugger, or `session`/permission hooks), ideally auto-pairing the matching
  timezone + locale. Note: this spoofs the *browser* location signal — IP-based
  geolocation still follows the proxy's exit IP. Per-cell override on a global
  default, persisted. *(Captured here so the idea isn't lost.)*
- **M9 — Saved proxy pool + file import** (reusable named proxy sets).
- **M10 — Profiles + scheduling + helpers** (saved launch profiles, scheduled
  runs, helper automations).
- **M11 — Observability** (richer stats, history, export) — parent of the
  per-cell live-stats columns listed under "Table / observability" above.
- **M12 — Viewport emulation & scaling.** Decouple the *rendered viewport
  width* from the cell's pixel size, like the DevTools device toolbar. Today
  emulation only swaps the user-agent (and, for mobile, a fixed device metric);
  this lets a cell request a chosen viewport and scale the page to fit.
  - **Default:** request the cell's own width (current behaviour).
  - **Desktop:** pick a target viewport — standard presets (e.g. 1280/1440/
    1920) or a **custom width** — and scale the rendered page down to fit the
    cell, so you see a full desktop layout shrunk into the tile.
  - **Mobile:** extend the existing device metrics with the same
    preset/custom + scale model (replacing today's hard-coded 390×844).
  - **Global default with a per-cell override** (a cell can emulate its own
    viewport on top of the global setting), persisted.
  - Implementation: `webContents.enableDeviceEmulation` with explicit
    `screenSize` + `scale` (scale = cellWidth / targetWidth), recomputed on cell
    resize. Builds directly on the emulation foundation already shipped.
  - *Recommendation: this is a self-contained milestone (clear scope, depends
    only on the existing emulation code), not loose backlog — hence M12.*

### Docs
- Deep settings explanations in the User Guide / HelpDialog (tooltips are the
  concise version; manual is the in-depth version).
