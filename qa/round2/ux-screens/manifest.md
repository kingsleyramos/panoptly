# Panoptly — UX review screenshots (Round 2)

Captured by `tests/e2e/ux-screens-round2.spec.ts` (extends the Round 1 spec; ALL
states are re-shot from the post-redesign build). The offline IP-echo stub returns a
fixed `203.0.113.7 · San Francisco`; proxy-failure states are produced by pushing the
production `cell:proxy-verified` IPC from main; the crashed-cell state is injected via
`grid:state-update`; the MissingCredsDialog is triggered via `proxy:missing-creds-push`.

> **Capture scope:** live-cell BODIES read blank. Native `WebContentsView` page
> content is composited above the renderer by the OS and is *not* captured by a
> renderer screenshot. Everything under review here — toolbar, view bar, table, rail,
> inspector, dialogs, per-cell chrome strip, status dots, IP badges, mirror rings — is
> renderer DOM and renders faithfully.

Window: 1600×1000, animations disabled for stable frames.

## First run / onboarding

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Default state on first launch (empty grid, no auto-modal) | `onboarding-02-default-collapsed.png` | 0 | Launch app (genuine first run) | Fresh userData lands on the empty grid (the redesign does NOT auto-open a starter modal). |
| StarterDialog (Welcome to Panoptly) | `onboarding-01-starter-dialog.png` | 2 | Workspace menu ▸ New session | Summoned from the workspace brand menu ("New session"). Four on-ramp cards. |

- _onboarding-01-starter-dialog.png_: No longer auto-opens on first launch; it is an explicit on-ramp.

## Happy path

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Empty grid (default view) | `happy-02-empty-grid.png` | 0 | Launch app (seeded) | Default view for a returning user. The first empty slot hints at the toolbar Launch button. |
| Table view — per-cell roster (replaces the old config table) | `happy-01-config-panel-open.png` | 1 | Launch app → view bar ▸ Table | The 3-way view segmented control (Grid / Split / Table). Table is the dense per-cell roster with click-to-edit Label / Proxy / URL cells. |
| Launch from list (Import sheet) | `happy-03-proxies-popover.png` | 1 | Launch app → click "Launch" in the toolbar | Three line-numbered paste columns (Labels · Proxies · URLs) + a preview/verify table. Replaces the old launch-bar Proxies popover. |
| Grid layout & presets popover | `happy-04-grid-popover.png` | 1 | Launch app → view bar ▸ "Custom…" (Grid presets) | The view-bar grid presets + a "Custom…" popover with rows/cols spinners. |
| Settings dialog | `happy-05-settings-general.png` | 1 | Launch app → click the gear (Settings) in the toolbar | A single scrollable column of sections: Defaults / Launch / Privacy / Crash recovery / Memory governor / Verification endpoint. |
| Workspace menu open | `happy-07-file-menu.png` | 1 | Launch app → click the workspace name (brand menu) | New session / Save / Save As… / Open Workspace… / Export Workspace… / Export Results… / Copy exit IPs + view toggles + Help / Quit. |
| Grid at 1×1 (single full-window cell) | `happy-16-grid-1x1.png` | 2 | Launch app → set grid 1×1 → Launch a URL + proxy | One cell fills the entire grid area with its chrome strip + verified IP badge. |
| Live 3×4 grid (12 cells, verified proxies) | `happy-09-live-grid-3x4.png` | 3 | Launch app → set grid 3×4 → Launch URLs + proxies | Each cell shows its chrome strip: status dot + nick + reload / solo / mute / park / close + verified IP badge in the footer. |
| Inspector — focused cell (re-verify / proxy / emulation moved here) | `happy-10-cell-reload-menu.png` | 1 | Live grid → click a cell to focus it | The right Inspector reflects the focused cell. Per-cell controls that used to live in the cell-chrome overflow/reload menus now live here. |
| Mirror / Co-pilot mode — leader + followers | `happy-12-mirror-mode.png` | 1 | Live grid (≥2 cells) → click the Mirror toggle in the toolbar | Toolbar Mirror pill, disabled below 2 live cells. Leader = solid brand ring + "LEADER"; followers = "SYNC" / "Lead". Back/Forward broadcast buttons appear beside the pill. |
| Parked tray in the WorkspaceRail | `happy-13-parked-dock.png` | 1 | Live grid → shrink the grid so live cells exceed the slots | Parked cells collect in the left WorkspaceRail "Parked" section, each with Restore + Discard. Replaces the old bottom MessageBar dock. |
| Slot table at 5×6 (30 slots, bulk) | `happy-15-slot-table-5x6.png` | 2 | Set grid to 5×6 → view bar ▸ Table | Sticky header, sortable columns, click-to-edit Label / Proxy / URL cells. |

- _happy-05-settings-general.png_: Settings is no longer tabbed — it is one scrolling dialog.
- _happy-16-grid-1x1.png_: Cell body blank (native view not captured) — see manifest header.
- _happy-09-live-grid-3x4.png_: Cell BODIES are blank: native WebContentsView content is not captured by a renderer screenshot.

## Failure / edge states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Failure — auth-failed (cell 1) & timed-out (cell 2) proxy status in the grid | `fail-01-proxy-status-grid.png` | 0 | Live grid → deterministic auth=407 on cell 1, timeout on cell 2 | No affordance — status is pushed by the verifier. Failed cells get a red status dot + "Proxy down" in the footer. |
| Failure — proxy status column in the Table view | `fail-03-proxy-status-table.png` | 1 | View bar ▸ Table → the Proxy-status column reflects the same auth/timeout failures | The Table "Proxy status" column shows DOWN (red); hover gives the reason. Mirrors the grid chrome exactly. |
| Table select-mode bulk bar (replaces "Close All") | `fail-04-close-all-confirm.png` | 3 | View bar ▸ Table → Select → check "Select all" | Select mode + "Select all" reveals the bulk-action bar (Verify / Reload / Mute / Close) — the new home of the old "Close All". |
| Empty / no-results — filtered Table with zero matches | `edge-05-table-no-results.png` | 1 | Table view → type a query that matches no cell → Enter | The toolbar live-search filters the Table; a no-match query shows the empty state with a "Clear filter" affordance. |
| Malformed proxy lines flagged in the Import sheet preview | `fail-07-import-malformed-test.png` | 1 | Launch → paste malformed proxy lines | The Import sheet preview table flags each malformed line as "invalid"; the footer tallies them. "Verify proxies" probes the valid ones. |

- _fail-01-proxy-status-grid.png_: Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism.

## Hover / focus states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Failed-cell footer — proxy error label | `fail-02-ip-badge-error-tooltip.png` | 0 | Failed proxy → hover the cell | A failed cell's footer reads "Proxy down" in place of the IP/geo; the Inspector and Table carry the full categorised reason. |
| Hover — table row → cell highlight sync (glow) | `hover-06-row-to-cell-glow.png` | 1 | View bar ▸ Split → hover a table row | Hover-only. The hovered row gets a brand background; the matching grid cell gets a brand ring + shadow (IPC hover sync). Split shows the table over the live grid. |


## Theme (light)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Table view — light theme | `theme-01-config-panel-light.png` | 2 | Launch app → toolbar theme ▸ Light → view bar ▸ Table | Toolbar theme toggle (persisted in localStorage; default theme is dark). |
| Empty grid — light theme | `theme-02-empty-grid-light.png` | 2 | Launch app → theme ▸ Light → view bar ▸ Grid | Theme toggle + view bar. |
| Live grid — light theme | `theme-03-live-grid-light.png` | 3 | Light theme → set 2×3 → Launch | launchBatch. |
| Settings dialog — light theme | `theme-04-settings-light.png` | 3 | Light theme → toolbar gear (Settings) | Toolbar gear button. |

- _theme-03-live-grid-light.png_: Cell bodies blank (native views not captured) — see manifest header.

## Workspace save / export / share (Round 2)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Export Workspace — field-selection modal | `new-workspace-export-submenu.png` | 1 | Workspace menu → Export Workspace… | Export Workspace… opens a modal: tick Cell URLs / Proxy endpoints / Mobile emulation. The grid layout + cells always travel; passwords never leave. |
| Rail Workspace menu — saved workspace listed | `new-workspaces-submenu-saved.png` | 1 | WorkspaceRail → Workspace menu (after saving "My Project") | The rail's Workspace menu lists saved workspaces as menu items (click to restore), below New session / Save / Save As… / Open Workspace…. |
| Rail Workspace menu — empty state (no saved workspaces) | `new-workspaces-submenu-empty.png` | 1 | Rail → Workspace menu (no workspaces saved) | With no saved workspaces the menu shows only the file actions (New session / Save / Save As… / Open Workspace…); the "Saved workspaces" group is omitted. |
| MissingCredsDialog — re-enter passwords after opening a shared workspace | `new-missing-creds-dialog.png` | 2 | Open Workspace… → a shared workspace file that carries proxy endpoints but no passwords | Auto-shown when a workspace open/restore leaves proxies without a stored password. Each proxy host:user pair gets an inline password input. "Skip" leaves cells parked; "Save passwords" stores each in the OS keychain. |

- _new-missing-creds-dialog.png_: Injected via proxy:missing-creds-push (the production IPC event). Passwords are stored in the OS keychain, never in the workspace file.

## Proxy pools (Round 2)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Proxy pools in the WorkspaceRail — empty (no saved pools) | `new-proxy-pool-bar-empty.png` | 0 | Launch app (seeded) — the rail "Proxy pools" section | The left WorkspaceRail "Proxy pools" section. Empty state: "No saved pools yet." + a "New pool…" affordance. (Replaces the old in-popover ProxyPoolBar.) |
| Proxy pools — name row expanded | `new-proxy-pool-save-row.png` | 1 | Rail ▸ Proxy pools → "New pool…" | Clicking "New pool…" reveals an inline name input + Save. Save persists the launch-box proxies to a named pool (keychain-redacted) in userData. |
| Proxy pools — name entered, ready to save | `new-proxy-pool-load-menu.png` | 2 | Rail ▸ Proxy pools ▸ New pool… → type a name | With a name typed, "Save" persists the pool; saved pools then list with a coloured dot + proxy count + a delete control. (The old separate Load menu / .txt/.csv export submenu were not carried into the redesign — loading a pool is a single click on its row.) |

- _new-proxy-pool-load-menu.png_: Pool save requires proxies in the launch box; this capture shows the ready-to-save name row.

## New / updated status & health visuals (Round 2)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Settings — Verification endpoint section | `new-settings-verification.png` | 1 | Launch app → Settings → scroll to "Verification endpoint" | The Verification-endpoint section: the IP-echo URL fetched through each cell's proxy to detect the exit IP, with a "Reset to default" link. |
| Always-visible bulk cluster — Verify/Reload/Mute-all (close-up) | `new-bulk-cluster-closeup.png` | 0 | Live grid (any cells running) | The toolbar carries always-on Verify all / Reload all / Mute all buttons (no menu needed) for the big-grid workflow. |
| View-bar status legend — browser-live vs proxy-fail split | `new-proxy-dead-count.png` | 0 | Live grid → proxy verifications fail (2 cells get auth-fail) | Injected via cell:proxy-verified IPC. The view-bar status legend shows the always-on tallies (Live / Loading / Idle / Dead / Crashed) plus a "Proxy fail" item that appears only when non-zero. Each carries title="N <label>". |
| In-Inspector per-cell re-verify ("Re-test", close-up) | `new-reverify-button-closeup.png` | 1 | Live cell (verified) → focus it → Inspector ▸ Proxy verification | The Inspector's "Proxy verification" section carries a "Re-test" action (shown for any cell with a proxy). One click re-verifies THIS cell's proxy without relaunching it. (The old in-chrome shield-checkmark moved here.) |
| Network/DNS error cell — network errorType | `new-fail-network-grid.png` | 0 | Live grid → proxy verification fails with a network error (DNS / connection refused) | Verifier push with errorType: "network". A distinct failure category from auth (407) and timeout; the detail names the specific error code (ERR_NAME_NOT_RESOLVED). |
| Crashed-cell chrome — inline Relaunch overlay | `new-fail-crashed-grid.png` | 0 | A cell's renderer process crashes (injected via grid:state-update) | Render-process crash signal: the cell shows a crash overlay (Zap icon) with an inline "Reload" (relaunch) button — a crashed cell can't use the standard reload, so relaunch is the recovery path. |

- _new-proxy-dead-count.png_: Browser-load and proxy-health are distinct signals: a page can show as live while the proxy is dead.
- _new-fail-network-grid.png_: A third distinct proxy-failure category.
- _new-fail-crashed-grid.png_: The relaunch button launches a fresh WebContentsView preserving the proxy and URL.

## Dense-area close-ups

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| StarterDialog — on-ramp cards (close-up) | `onboarding-01b-starter-cards-closeup.png` | 2 | Workspace menu ▸ New session | The four on-ramp cards. |
| Empty cell tile — onboarding hint (close-up) | `happy-02b-empty-cell-closeup.png` | 0 | Launch app (seeded) | First empty slot. |
| Toolbar + view bar (close-up) | `happy-01b-config-toolbar-closeup.png` | 0 | Launch app (seeded) | The flat toolbar over the view bar. |
| Export Workspace modal (close-up) | `new-workspace-export-submenu-closeup.png` | 1 | Workspace menu ▸ Export Workspace… | Per-field checkboxes + a summary line of what is included. |
| Per-cell chrome strip — verified proxy (close-up) | `happy-09b-cell-chrome-verified-closeup.png` | 3 | Live 3×4 grid | Top strip of a live cell. |
| View-bar status legend (close-up) | `new-status-badges-closeup.png` | 0 | Live grid → proxy failures | The view-bar status legend cluster. |
| Inspector panel (close-up) | `happy-11-cell-overflow-menu.png` | 1 | Live grid → click a cell | The Inspector (Live page / Proxy verification / Proxy / Identity & emulation / Session & resources). |
| Mirror leader + follower rings/badges (close-up) | `happy-12b-mirror-rings-closeup.png` | 1 | Mirror mode on | Toolbar mirror toggle. |
| Auth-failed cell chrome (close-up) | `fail-01b-auth-chrome-closeup.png` | 0 | Failed proxy (auth) on cell 1 | Verifier push. |
| Timed-out cell chrome (close-up) | `fail-01c-timeout-chrome-closeup.png` | 0 | Failed proxy (timeout) on cell 2 | Verifier push. |
| Network-error cell chrome (close-up) | `new-fail-network-closeup.png` | 0 | Failed proxy (network error) on cell 3 | Verifier push errorType: "network". |
| Crashed cell tile — crash overlay + Reload (close-up) | `new-fail-crashed-closeup.png` | 0 | Cell 4 crash injected | Grid:state-update push with status: "crashed". |
| Bulk-action bar (close-up) | `fail-04b-close-all-confirm-closeup.png` | 3 | Table ▸ Select ▸ Select all | The table bulk bar. |
| WorkspaceRail — parked section (close-up) | `happy-14-parked-drawer.png` | 1 | Parked cells in the rail | The left WorkspaceRail. |
| Slot table — header + rows (close-up) | `happy-15b-slot-table-closeup.png` | 2 | Slot table at 5×6 | Table view. |
| Rail Workspace menu with saved workspace (close-up) | `new-workspaces-submenu-saved-closeup.png` | 1 | Rail ▸ Workspace menu (workspace saved) | The menu surface. |
| Rail Workspace menu empty state (close-up) | `new-workspaces-submenu-empty-closeup.png` | 1 | Rail ▸ Workspace menu (no workspaces) | The menu surface. |
| WorkspaceRail proxy-pools section — empty (close-up) | `new-proxy-pool-bar-filled.png` | 0 | Rail ▸ Proxy pools | The rail proxy-pools section. |
| Proxy-pools name row (close-up) | `new-proxy-pool-save-row-closeup.png` | 1 | Rail ▸ Proxy pools ▸ New pool… | The name row. |
| MissingCredsDialog (close-up) | `new-missing-creds-dialog-closeup.png` | 2 | Open shared workspace → missing creds prompt | Dialog surface. |


