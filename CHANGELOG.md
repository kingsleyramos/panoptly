# Changelog

All notable changes to Panoptly are documented here.
Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

---

## [Unreleased]

### Changed
- Extract `TABLE_COL_DEFS` / `TableColDef` / `seedTableColumnPrefs` from `TableView.tsx` into `table/tableColumns.ts`; delete dead `config/tableColumns.ts` (B-2, B-6)
- Fix `vitest.config.ts` coverage paths to use directory globs (E-3)
- Comment accuracy: fix stale `(default)` label in `echoParse.ts`; rename cryptic locals in `LiveView.tsx`; annotate magic numbers; clarify `FAILCLOSED_PROXY` and legacy drag path in `App.tsx` (C-1 comment, C-3, C-4, C-5, C-6)
- Add `"license": "MIT"` to `package.json`; add `LICENSE` file (D-1)
- Remove deprecated `.npmrc` `allow-scripts` option (DEP-4)

### Added
- Pure-function unit tests: `loadErrorCatalog`, `loadErrors`, `cellName`, `density`, `tableColumns` (TC-U2, TC-U3, TC-U5, TC-U8)
- `.github/` issue and PR templates (D-8)
- `docs/README.md` index (D-8)

---

## [0.1.0] — pre-changelog baseline

The following major features shipped before this changelog was started (2026-06).

### Core app
- Grid of independently-proxied Chromium `WebContentsView` cells, each on its own `session.fromPartition` (true per-cell isolation)
- Per-cell proxy configuration: HTTP/HTTPS/SOCKS5, auth credentials stored in OS keychain via Electron `safeStorage`
- Fail-closed proxy routing: invalid proxies route to a dead loopback; no silent fallback to direct unless explicitly opted in
- Real-IP leak detection: `verifyProxy` fetches the IP-echo endpoint through the cell's own session and compares the exit IP against the machine's real IP (`evaluateEgress`)

### Grid & layout
- Configurable grid (columns, rows, density), Snap-scroll, Pages, and Free-scroll sizing modes
- Solo mode, Mirror mode (broadcast one cell to all)
- Select mode with bulk actions (park, close, launch all)
- Split view (table pane + live grid) and Table-only view

### Persistence
- v2 workspace file: portable snapshot of per-cell state + view layout + Tier-1 settings
- Save As / Export with field-selection dialog (opt-in proxy-password export)
- Auto-restore on startup; named workspace list in the rail

### Emulation
- Per-cell viewport width, zoom, and device (mobile/desktop) overrides
- Global location/locale spoofing (`Accept-Language` + geolocation coordinates)

### Developer tooling
- Vitest unit suite (449 tests at baseline) + Playwright E2E + visual regression baselines
- Full TypeScript strict mode on both `tsconfig.node` and `tsconfig.web`
- `npm run typecheck` as a mandatory pre-commit gate
