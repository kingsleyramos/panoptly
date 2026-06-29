# CLAUDE.md

> Architecture overview and key invariants live in [ARCHITECTURE.md](ARCHITECTURE.md).
> This file is the AI-onboarding supplement — code structure, testing, and conventions.

Panoptly — Electron app showing a grid of independently-proxied Chromium browsers.
Main process ([src/main/index.ts](src/main/index.ts)) owns every `WebContentsView` and
per-cell `Session`; the renderer sends intents over IPC only (channels in
[src/shared/ipc.ts](src/shared/ipc.ts), bridged in [src/preload/index.ts](src/preload/index.ts)
as `window.panoptly`). A cell is a `WebContentsView` on `session.fromPartition(...)`;
launch/navigate go through `IPC.CELL_LAUNCH` / `CELL_LOAD_URL`. Proxy verification fetches
the IP-echo URL (default `https://ipapi.co/json/`, override via `settings.setIpEchoUrl`) with the
API-client headers in [echoFetch.ts](src/shared/echoFetch.ts) (`ECHO_HEADERS`) — **never a browser
UA**: ipapi.co sits behind Cloudflare, which 403s browser-like UAs on the echo endpoint and left the
direct Exit IP blank. The response is normalized by [echoParse.ts](src/shared/echoParse.ts)
(`parseEchoResponse`), tolerant of the ipapi.co / kingsleyramos / ip-api.com shapes (direct cells echo
the real exit IP). `npm run probe:echo` empirically checks the live endpoint against the app's headers.

## Tests

- `npm run test:run` — unit/component suite (Vitest, no Electron). Co-located in
  `__tests__/` folders next to the code under test; globs `src/**/__tests__/**`.
- `npm run test:e2e` — build, then Playwright E2E (`tests/e2e`).
- `npm run test:e2e:run` — Playwright against the existing `out/` (skip rebuild).

E2E **requires a build first** (`npm run build`) — it launches the built `out/main/index.js`,
not the dev server.

## Visual regression ([tests/e2e/visual.spec.ts](tests/e2e/visual.spec.ts))

`toHaveScreenshot` baselines of the key states (onboarding, empty grid, Cells sheet, Settings dialog,
Help overlay, live grid, cell chrome, parked tray, Select mode, 5×6 table, Split view, plus the grid
sizing modes — Pages with its pager + Snap-scroll + trailing empty pads, and the Reset-grid confirm)
in **both
themes**, at a
fixed 1600×1000 viewport with offline mock data. NOTE: these baselines predate the grid-sizing
redesign (grid-sizing-redesign.md, incl. §15) and need a regen pass — see that doc's §15.9. Baselines live in
[tests/e2e/visual.spec.ts-snapshots/](tests/e2e/visual.spec.ts-snapshots/) (one PNG per state×theme,
platform-suffixed e.g. `-win32`) and **are committed** — they are the regression reference.

- `npm run test:visual` — build, then compare against baselines (fails on unintended visual change).
- `npm run test:visual:run` — compare against the existing `out/` (skip rebuild).
- **`npm run test:visual:update`** — build, then **rewrite** the baselines (`playwright test visual
  --update-snapshots`). Run this when a UI change is **intentional**, then commit the updated PNGs —
  otherwise a deliberate change reads as a failure. Review the regenerated images before committing.

Determinism (keep these if you touch the spec, or baselines go flaky): animations/caret frozen
([awaitReady](tests/e2e/a11y-helpers.ts)), the live `CPU·RAM` toolbar stat **and the inspector's
SESSION & RESOURCES CPU/RAM meters** are `data-novisual` (`display:none`d), live
**cell bodies are masked** (native `WebContentsView`s aren't captured by a renderer screenshot), the
cell-chrome URL (random content-server port) is masked, and the verified badge is a fixed injected
`cell:proxy-verified`. Tolerance: `maxDiffPixelRatio: 0.01` in [playwright.config.ts](playwright.config.ts).

## E2E harness ([tests/e2e/](tests/e2e/))

[playwright.config.ts](playwright.config.ts): `workers:1`, no Playwright-managed browser —
we launch Electron ourselves. Fixtures in [tests/e2e/fixtures.ts](tests/e2e/fixtures.ts).

**Launch + CDP.** The `electronApp` fixture boots Electron with
`--remote-debugging-port=9222`. Each cell `WebContentsView` shows up over CDP as a
`type=page` target, so `chromium.connectOverCDP('http://127.0.0.1:9222')` yields a real
Playwright `Page` per cell. Use **`mainWindow`** (the renderer, via `_electron`) and
`electronApp.evaluate()` for main-process state; use the **`cells`** fixture
(`.pages()` / `.waitForCell(urlSubstr)`) for in-cell assertions. Fixed port ⇒ single worker.

Two environment facts the fixture handles, keep them if you touch launch:
- `ELECTRON_RUN_AS_NODE=1` is set globally on this box; it's stripped from the child env or
  Electron boots as plain Node (`electron.app` undefined).
- The binary is `node_modules/electron/dist/electron.exe` (this install's `path.txt` is
  stale, so `require('electron')` resolves the wrong path).
- `PANOPTLY_USER_DATA` env var (read in [src/main/index.ts](src/main/index.ts) at startup)
  redirects `userData` to a temp dir per run — settings/sessions/cookies stay isolated.

**Offline — no test touches a real proxy or ipapi.co.** [tests/e2e/servers.ts](tests/e2e/servers.ts):
- `startIpEchoStub(body?, host?)` — local HTTP server returning fixed ipapi-shaped JSON
  (`STUB_ECHO`) and echoing the request's `Accept-Language` (for the location spec). The
  fixture points the app's IP Echo URL at it on every boot via `settings.setIpEchoUrl`.
- `startTaggingProxy(mode)` — a real HTTP/CONNECT proxy that records every request
  (`.requests`, proves traffic traversed it). Modes: `ok` (forwards + tags), `auth407`
  (→ app "auth failed"), `timeout` (never replies → app "timed out"). Get one via the
  `startProxy(mode)` fixture (auto-closed); paste `proxy.hostPort` into a Panoptly proxy line.
- `startContentServer()` — serves a fixed tall HTML page (button/input, `min-height:3000px`)
  for the Mirror + emulation specs; a `nobtn` path drops the button (divergent-content case).

**Proving traffic actually traverses the proxy.** Chromium bypasses configured proxies for
loopback, so an echo on `127.0.0.1` can't distinguish "through the proxy" from "direct hit."
The proxy-path / proxy-health specs bind the echo to `nonLoopbackHost()` ([helpers.ts](tests/e2e/helpers.ts))
— the first non-internal, non-link-local IPv4 — then assert `proxy.requests` saw the call.
**Skip guard:** `nonLoopbackHost()` returns `null` on a `--network none`/offline box; those
specs `test.skip()` with a reason rather than failing cryptically.

## E2E coverage map + manual passes

[tests/e2e/](tests/e2e/) automates the mockable cases (proxy parse/health,
viewport/location emulation, save/load, parked remount, **Mirror mechanism**, auto-restore).
Drive setup over `window.panoptly.*` IPC and assert per-cell over CDP; gate on real renderer
signals (e.g. an input's `title` flipping to "Press Enter to navigate" once a slot is live),
not arbitrary waits. The running QA history + backlog lives in [docs/qa-log.md](docs/qa-log.md)
(the E2E suite is stale post-redesign and pending a reconciliation pass).

## `data-testid` conventions

Styling is **plain global CSS with BEM class names** over design-token CSS vars (the app is
Fluent-free — Stage 8; the former CSS Modules were migrated to global `block__element` classes,
each component side-effect-importing its own `*.css`). Tests/E2E still **select by `data-testid`**,
not class names — added only where E2E needs stable hooks:
- `toolbar` — the top app chrome wrapper ([AppShell.tsx](src/renderer/src/shell/AppShell.tsx)). AppShell is a thin
  composer of two rows: [topbar/Toolbar.tsx](src/renderer/src/shell/topbar/Toolbar.tsx) over [viewbar/ViewBar.tsx](src/renderer/src/shell/viewbar/ViewBar.tsx). The
  shell folder is grouped by area: `topbar/` (Toolbar + SearchBox / EmulationControl /
  WindowControls), `viewbar/` (ViewBar + GridSizingControl / ColumnsControl /
  StatusLegend), `inspector/`, `rail/`, `statusbar/`; shared `drag`/`noDrag`/`isMac`/`w`
  in [chromeUtils.ts](src/renderer/src/shell/chromeUtils.ts) and the prop contract in [AppShell.types.ts](src/renderer/src/shell/AppShell.types.ts).
- `launch-button` — the primary Launch button ([topbar/Toolbar.tsx](src/renderer/src/shell/topbar/Toolbar.tsx)); it is a **split button** whose
  chevron is `launch-menu` (a dropdown → **Reset grid…** confirms then closes all cells, see grid-sizing §15.5).
- `cell-tile` — each **active** grid cell ([CellTile.tsx](src/renderer/src/cells/CellTile.tsx)), with
  `data-slot={slotIndex}` and `data-live={'true'|'false'}`. Cells are packed in display order (a closed
  middle cell shifts the rest forward); empty positions are not cell-tiles (see `empty-pad`).
- `empty-pad` — each trailing **empty** pad ([App.tsx](src/renderer/src/App.tsx)); only ever at the end,
  never between active cells. The lead pad (first after the last active cell) has `data-lead="true"` and
  carries the **+ Add cell** quick-add. (Cell model: empty pad vs **active**; active is no-URL /
  has-URL / **parked**. Parked is still active, so Close / bulk-Close / Reset-grid include it — grid-sizing §15.1.)
- `table-view` — the Table view container ([TableView.tsx](src/renderer/src/table/TableView.tsx));
  the view-bar 3-way `grid-toggle` / `split-toggle` / `advanced-toggle` segmented control switches
  views. **Split** view ([App.tsx](src/renderer/src/App.tsx)) shows the table pane over the live grid,
  divided by a draggable `role="separator"` bar — it reuses the `panelHeight` inset (table-pane height)
  so the native grid auto-confines below; cells are NOT hidden (unlike Table). `viewMode` +
  `splitRatio` persist in [uiState.ts](src/renderer/src/lib/uiState.ts).
- `status-bar` — the app-wide bottom status bar ([statusbar/BottomStatusBar.tsx](src/renderer/src/shell/statusbar/BottomStatusBar.tsx)).
- `inspector` — the right per-cell inspector ([inspector/Inspector.tsx](src/renderer/src/shell/inspector/Inspector.tsx)); a dispatcher over
  per-state views (Placeholder / Parked / Live) under `shell/inspector/`.

Add new ones at the same altitude (stable container / actionable control), not on styled leaf nodes.
