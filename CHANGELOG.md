# Changelog

All notable changes to Panoptly are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
Panoptly uses [Semantic Versioning](https://semver.org/).

---

## [0.2.0] — 2026-06-29

### Added
- **Mirror mode** — designate a leader cell; all followers replicate its URL, scroll, and clicks in real-time (Playwright-driven agent injection into each follower).
- **Table view** — sortable data table of all cell rows (URL, proxy endpoint, verified IP, geo, status, label) with CSV/JSON/clipboard export.
- **Split view** — table pane over the live grid divided by a draggable separator; both views active simultaneously.
- **Grid-sizing redesign** — three modes: Fit (cells fill the window), Pages (fixed grid per screen with a page control), Snap-scroll (horizontal or vertical continuous scroll with empty trailing pads).
- **Select mode** — multi-select cells for bulk close/park/mute/unmute; quick-pick keys: All, Live, Dead, Crashed, Muted.
- **Parked cell tray** — cells that exceed the memory governor cap or are manually parked appear in a restorable tray; close destroys them.
- **Named workspaces** — save/load/delete named arrangements in `userData/workspaces.json`; workspace files are shareable (credentials stay in the keychain).
- **Workspace export presets** — Full / Share-safe (no proxy endpoints) / Proxies-only; per-field selection modal.
- **Proxy pool store** — save/load proxy line lists from `userData/proxy-pools.json`; lines are stored keychain-redacted.
- **Auto-restore on startup** — last-session snapshot written on quit, reopened on next launch (opt-in).
- **Viewport emulation** — per-cell or global custom viewport width; mobile/desktop UA override.
- **Geo + locale spoofing** — inject latitude/longitude/Accept-Language via a location library; works alongside proxy for consistent IP-vs-geo identity.
- **Inspector panel** — per-cell right rail showing proxy endpoint, verified IP/geo, status, session mode, CPU/RAM, and resource meter.
- **Solo / expand mode** — maximize one cell to the full content area.
- **Cell chrome** — optional in-cell URL bar, nav buttons, and status badge; toggleable.
- **Credential store** — proxy passwords stored in the OS keychain (`safeStorage`); never written to disk in cleartext.
- **WebRTC disable option** — prevent browser from leaking the real IP over WebRTC.
- **Onboarding flow** — first-launch setup screen.
- **Help overlay** — F1 in-app reference guide.
- **Observability logger** — structured `log.ts` with redaction deny-list (no credentials in log output).

### Changed
- UI redesigned from Radix/Fluent to a custom design language — plain global CSS with BEM class names over design-token CSS vars.
- Shell reorganized into `topbar/`, `viewbar/`, `rail/`, `inspector/`, `statusbar/` sub-folders.
- `ConfigPanel` deleted; settings migrated to a dedicated Settings dialog.
- Cell layout uses a single `computeGridLayout()` allocation per tick (no per-cell geometry).

### Fixed
- **C-2**: hover poll wrongly compared X-distance to window HEIGHT (off-axis out-of-bounds miss); fixed to compare relX to window width.
- **PERF-M1–M5**: coalescing flush (single `flushDirty` microtask ordering layout before state), O(N) slot-to-position lookup, `setBounds`/`setVisible` diffing, stats poll guard (skip minimized), hover poll early-out.
- **PERF-M6**: `httpStatusBySlot` / `errorHiddenSlots` now explicitly deleted on `CELL_CLOSE` / `CELLS_CLOSE_ALL`.
- **PERF-R2–R4**: `CellTile` wrapped in `React.memo` with stable `(slot: number) => void` callback props; `computeGridLayout` wrapped in `useMemo`; `useCellServerState` Map-clone guard.
- **M-6**: imported workspace partition names validated against `^(?:persist:)?cell-\d+(-r\d+)?$`; invalid names reminted.
- **M-7**: renderer-supplied `slotIndex` validated as a non-negative integer ≤ 1000 at every IPC handler.
- **M-11**: `restorableSettings()` now applied uniformly inside `restoreSessionFile` so all restore paths (file-dialog, named-workspace, auto-restore) behave identically.
- **L-6**: `readLastSession` gates on `isValidSessionFile`; `saveWorkspace` re-runs `redactProxy` as defense-in-depth.
- **L-7**: imported per-cell `override` objects clamped through the same bounds as the live `SET_CELL_OVERRIDE` path.

### Developer
- ESLint flat config (`typescript-eslint` + `react-hooks`), `verify` script, `.editorconfig`, `.nvmrc`.
- GitHub Actions CI (`windows-latest`): typecheck → lint → test:run → `npm audit`.
- Dependabot: weekly npm + Actions updates, patch PRs batched.
- `.vscode/` launch configs (Electron main + renderer attach + Vitest).
- `ARCHITECTURE.md`, `CONTRIBUTING.md`, `docs/user-guide.md` added.
- `docs/qa-log.md` — running audit program with findings, done/in-progress/backlog.
- Unit test suite expanded from ~499 to 539 tests; Tier-2 audit coverage added.

---

## [0.1.0] — initial release

- Multi-cell proxy grid browser (Electron + React).
- Per-cell `Session` isolation via `session.fromPartition()`.
- Proxy verification via IP-echo URL (`ipapi.co`), leak detection (`evaluateEgress`).
- Basic cell controls: launch, close, reload, navigate, mute.
- Settings panel: proxy fallback, launch concurrency/delay, memory governor.
