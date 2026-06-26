# Panoptly — UX review screenshots

Captured by `tests/e2e/ux-screens.spec.ts` (reuses the E2E harness). All shots are
**deterministic**: the offline IP-echo stub returns a fixed `203.0.113.7 · San Francisco`,
so every verified badge reads identically; the two proxy-failure states (auth / timeout)
are produced by pushing the production `cell:proxy-verified` IPC from main.

> **Capture scope:** live-cell BODIES read blank. Native `WebContentsView` page content is
> composited above the renderer by the OS and is *not* captured by a renderer screenshot.
> Everything under review here — toolbar, view bar, table, rail, inspector, dialogs, per-cell
> chrome strip, status dots, IP badges, mirror rings — is renderer DOM and renders faithfully.

Window: 1600×1000, animations disabled for stable frames. "Clicks" counts pointer
clicks from a cold start; keyboard shortcuts are noted where they exist.

## First run / onboarding

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Default state on first launch (empty grid, no auto-modal) | `onboarding-02-default-collapsed.png` | 0 | Launch app (genuine first run) | Fresh userData lands on the empty grid (the redesign does NOT auto-open a starter modal). The first empty slot hints to use the Launch button. |
| StarterDialog (Welcome to Panoptly) | `onboarding-01-starter-dialog.png` | 2 | Workspace menu ▸ New session | Summoned from the workspace brand menu ("New session"). Four on-ramp cards: Same URL · all cells / Import list / Set up proxies first / Start blank. |

- _onboarding-02-default-collapsed.png_: The per-cell launch flow lives behind the toolbar Launch button (Import sheet) and the left WorkspaceRail.
- _onboarding-01-starter-dialog.png_: No longer auto-opens on first launch; it is an explicit on-ramp.

## Happy path

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Empty grid (default view) | `happy-02-empty-grid.png` | 0 | Launch app (seeded) | Default view for a returning user. The first empty slot shows an onboarding hint pointing at the toolbar Launch button. |
| Table view — per-cell roster (replaces the old config table) | `happy-01-config-panel-open.png` | 1 | Launch app → view bar ▸ Table | The 3-way view segmented control (Grid / Split / Table). Table is the dense per-cell roster with click-to-edit Label / Proxy / URL cells. |
| Launch from list (Import sheet) | `happy-03-proxies-popover.png` | 1 | Launch app → click "Launch" in the toolbar | Primary "Launch" button. Three line-numbered paste columns (Labels · Proxies · URLs) + grid policy + a preview/verify table. Replaces the old launch-bar Proxies popover. |
| Grid layout & presets popover | `happy-04-grid-popover.png` | 1 | Launch app → view bar ▸ "Custom…" (Grid presets) | The view-bar grid presets (1×1 / 2×2 / 3×3 / 6×4) + a "Custom…" popover with rows/cols spinners. |
| Settings dialog | `happy-05-settings-general.png` | 1 | Launch app → click the gear (Settings) in the toolbar | Toolbar gear button (also Ctrl+,). A single scrollable column of sections: Defaults / Launch / Privacy / Crash recovery / Memory governor / Verification endpoint. |
| Workspace menu open | `happy-07-file-menu.png` | 1 | Launch app → click the workspace name (brand menu) | The workspace brand menu (replaces the old File/View/Edit menu bar). Holds New session / Save / Save As… / Open Workspace… / Export Workspace… / Export Results… / Copy exit IPs + the Cell-address-bars / Proxy-labels view toggles + Help / Quit. |
| Grid at 1×1 (single full-window cell) | `happy-16-grid-1x1.png` | 2 | Launch app → set grid 1×1 (view-bar preset) → Launch a URL + proxy | Grid preset (1×1) or the Custom popover spinners. One cell fills the entire grid area with its chrome strip + verified IP badge. |
| Live 3×4 grid (12 cells, verified proxies) | `happy-09-live-grid-3x4.png` | 3 | Launch app → set grid 3×4 → Launch URLs + proxies | Each cell shows its chrome strip + verified IP badge (203.0.113.7 · San Francisco). |
| Inspector — focused cell (re-verify / proxy / emulation moved here) | `happy-10-cell-reload-menu.png` | 1 | Live grid → click a cell to focus it | The right Inspector reflects the focused cell. The per-cell re-verify ("Re-test"), proxy edit, per-cell device/viewport/zoom and session/resources controls that used to live in the cell chrome overflow menu now live here. |
| Mirror / Co-pilot mode — leader + followers | `happy-12-mirror-mode.png` | 1 | Live grid (≥2 cells) → click the Mirror toggle in the toolbar; click "Lead" on a follower to switch leader | Toolbar Mirror pill (cursor icon), disabled below 2 live cells. Leader = solid brand ring + "LEADER"; followers = "SYNC" / "Lead". Back/Forward broadcast buttons appear beside the pill. |
| Parked tray in the WorkspaceRail (cells parked by shrinking the grid) | `happy-13-parked-dock.png` | 1 | Live grid → shrink the grid so live cells exceed the slots | Parked cells (sessions preserved/dormant) collect in the left WorkspaceRail "Parked" section, each with Restore + Discard. Replaces the old bottom MessageBar dock. |
| Slot table at 5×6 (30 slots, bulk) | `happy-15-slot-table-5x6.png` | 2 | Set grid to 5×6 (view-bar Custom) → view bar ▸ Table | Grid preset + Table view. Sticky header, sortable columns, click-to-edit Label / Proxy / URL cells. |

- _happy-05-settings-general.png_: Settings is no longer tabbed — it is one scrolling dialog.
- _happy-16-grid-1x1.png_: Cell body blank (native view not captured) — see manifest header.
- _happy-09-live-grid-3x4.png_: Cell BODIES are blank: native WebContentsView content is not captured by a renderer screenshot. Chrome strips, status dots and IP badges are renderer DOM and render faithfully.

## Failure / edge states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Failure — auth-failed (cell 1) & timed-out (cell 2) proxy status in the grid | `fail-01-proxy-status-grid.png` | 0 | Live grid → a proxy fails verification (here: deterministic auth=407 on cell 1, timeout on cell 2) | No affordance — status is pushed by the verifier. Failed cells get a red status dot + "Proxy down" in the footer; the IP/geo text is replaced by the error label. |
| Failure — proxy status column in the Table view | `fail-03-proxy-status-table.png` | 1 | View bar ▸ Table → the Proxy-status column reflects the same auth/timeout failures | The Table "Proxy status" column shows DOWN (red) for the failed cells; hover gives the detail. Mirrors the grid chrome exactly. |
| Table select-mode bulk bar (replaces "Close All") | `fail-04-close-all-confirm.png` | 3 | View bar ▸ Table → Select → check "Select all" | Select mode + "Select all" reveals the bulk-action bar (Verify / Reload / Mute / Close) — the new home of the old "Close All". |
| Empty / no-results — filtered Table with zero matches | `edge-05-table-no-results.png` | 1 | Table view → type a query in the toolbar search that matches no cell → Enter | The toolbar live-search filters the Table; a no-match query shows the empty state with a "Clear filter" affordance. |
| Malformed proxy lines flagged in the Import sheet preview | `fail-07-import-malformed-test.png` | 1 | Launch → paste malformed proxy lines | The Import sheet preview table flags each malformed line as "invalid" in its STATUS column; the footer tallies them. "Verify proxies" probes the valid ones. |

- _fail-01-proxy-status-grid.png_: Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism (no 12s timeout wait / no non-loopback dependency).

## Hover / focus states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Hover — table row → cell highlight sync (glow) | `hover-06-row-to-cell-glow.png` | 1 | View bar ▸ Split → hover a table row | Hover-only. The hovered row gets a brand background; the matching grid cell simultaneously gets a brand ring + shadow (IPC hover sync). Split shows the table over the live grid. |


## Theme (light)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Table view — light theme | `theme-01-config-panel-light.png` | 2 | Launch app → toolbar theme ▸ Light → view bar ▸ Table | Toolbar theme toggle (persisted in localStorage; default theme is dark). |
| Empty grid — light theme | `theme-02-empty-grid-light.png` | 2 | Light theme → view bar ▸ Grid | Theme toggle + view bar. |
| Live grid — light theme | `theme-03-live-grid-light.png` | 3 | Light theme → set 2×3 → Launch | launchBatch. |
| Settings dialog — light theme | `theme-04-settings-light.png` | 3 | Light theme → toolbar gear (Settings) | Toolbar gear button. |

- _theme-03-live-grid-light.png_: Cell bodies blank (native views not captured) — see manifest header.

## Dense-area close-ups

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| StarterDialog — on-ramp cards (close-up) | `onboarding-01b-starter-cards-closeup.png` | 2 | Workspace menu ▸ New session | The four on-ramp cards. |
| Empty cell tile — onboarding hint (close-up) | `happy-02b-empty-cell-closeup.png` | 0 | Launch app (seeded) | First empty slot. |
| Toolbar + view bar (close-up) | `happy-01b-config-toolbar-closeup.png` | 0 | Launch app (seeded) | The flat toolbar (row 1: workspace menu · Launch · Verify/Reload/Mute-all · search · emulation · mirror · settings · theme) over the view bar (row 2). |
| Per-cell chrome strip — verified proxy (close-up) | `happy-09b-cell-chrome-verified-closeup.png` | 3 | Live 3×4 grid | Top strip of a live cell (status dot · nick · reload · solo · mute · park · close). |
| Inspector panel (close-up) | `happy-11-cell-overflow-menu.png` | 1 | Live grid → click a cell | The Inspector (Live page / Proxy verification / Proxy / Identity & emulation / Session & resources). |
| Mirror leader + follower rings/badges (close-up) | `happy-12b-mirror-rings-closeup.png` | 1 | Mirror mode on | Toolbar mirror toggle. |
| Auth-failed cell chrome (close-up) | `fail-01b-auth-chrome-closeup.png` | 0 | Failed proxy on cell 1 | Verifier push. |
| Timed-out cell chrome (close-up) | `fail-01c-timeout-chrome-closeup.png` | 0 | Failed proxy on cell 2 | Verifier push. |
| Bulk-action bar (close-up) | `fail-04b-close-all-confirm-closeup.png` | 3 | Table ▸ Select ▸ Select all | The table bulk bar. |
| WorkspaceRail — parked section (close-up) | `happy-14-parked-drawer.png` | 1 | Parked cells in the rail | The left WorkspaceRail (Workspace / Proxy pools / Parked / Credential store). |
| Slot table — header + rows (close-up) | `happy-15b-slot-table-closeup.png` | 2 | Slot table at 5×6 | Table view. |


