# Panoptly — UX review screenshots (Round 2)

Captured by `tests/e2e/ux-screens-round2.spec.ts` (extends the Round 1 spec; ALL
states are re-shot from the post-fix build — Round 1 images are archived and not
reused). The offline IP-echo stub returns a fixed `203.0.113.7 · San Francisco`;
proxy-failure states are produced by pushing the production `cell:proxy-verified`
IPC from main; the crashed-cell state is injected via `grid:state-update`; the
MissingCredsDialog is triggered via `proxy:missing-creds-push`.

> **Capture scope:** live-cell BODIES read blank. Native `WebContentsView` page
> content is composited above the renderer by the OS and is *not* captured by a
> renderer screenshot. Everything under review here — toolbar, config panel, popovers,
> dialogs, per-cell chrome strip, status dots, IP badges, mirror rings — is renderer
> DOM and renders faithfully.

Window: 1600×1000, animations disabled for stable frames.

## First run / onboarding

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| First-run StarterDialog | `onboarding-01-starter-dialog.png` | 0 | Launch app (genuine first run) | Auto-opens on first launch (no affordance to trigger); re-summonable later via File ▸ New session… |
| Default state after onboarding (advanced panel gated OFF) | `onboarding-02-default-collapsed.png` | 1 | First run → StarterDialog → click "Start blank" | Visible button ("Start blank"). New users land on the simple URL-first launch bar; the per-cell "Advanced" table stays collapsed. |

- _onboarding-01-starter-dialog.png_: Three on-ramps (Same URL × tabs / A list of URLs / Advanced). The per-cell Advanced table is intentionally collapsed behind this.
- _onboarding-02-default-collapsed.png_: Contrast with happy-path config-panel-open: the "Advanced" toggle (right of the launch bar) reveals the gated table.

## Happy path

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Config (Advanced) panel open — empty grid | `happy-01-config-panel-open.png` | 0 | Launch app (seeded) — the Advanced panel is open by default for returning users | Default-open for a returning user; toggled by the "Advanced" button right of the launch bar. |
| Empty grid (advanced collapsed) | `happy-02-empty-grid.png` | 1 | Launch app (seeded) → click "Advanced" to collapse the panel | Visible toggle ("Advanced"). The first empty slot shows an onboarding hint + a per-cell Launch (+) affordance. |
| Proxies popover (launch bar) | `happy-03-proxies-popover.png` | 1 | Launch app → click "Proxies" in the launch bar | Visible button ("Proxies", row 2) → popover with a one-proxy-per-line textarea + ProxyPoolBar (Load / Save as / Import file / Export file / Test). |
| Grid layout & presets popover | `happy-04-grid-popover.png` | 1 | Launch app → click the "R×C" grid button in the launch bar | Visible icon+label button (shows current rows×cols) → popover with rows/cols spinners + named presets. |
| Settings dialog (General tab) | `happy-05-settings-general.png` | 2 | Launch app → click "Edit" menu → click "Settings…" | Menu bar ▸ Edit ▸ Settings… (also a gear button in the toolbar actions, and Ctrl+,). General tab: default URL, grid size, session mode, concurrency, delay, "Restore last session on startup" toggle. |
| Settings dialog (Privacy & perf tab) | `happy-06-settings-privacy.png` | 3 | Launch app → Edit ▸ Settings… → click "Privacy & perf" tab | Tab inside the Settings dialog. |
| File menu open | `happy-07-file-menu.png` | 1 | Launch app → click "File" menu | Menu bar ▸ File. Now shows: New session / Save Workspace (Ctrl+S) / Open Workspace (Ctrl+O) / Export / Share Workspace ▸ (3 presets) / Workspaces ▸ / Export ▸ / Quit. |
| View menu open | `happy-08-view-menu.png` | 1 | Launch app → click "View" menu | Menu bar ▸ View (Proxy Labels, Cell Browser Bars, Throttle inactive cells, Table columns submenu, theme toggle, Toggle Fullscreen). |
| Grid at 1×1 (single full-window cell) | `happy-16-grid-1x1.png` | 2 | Launch app → set grid 1×1 (Grid ▸ "1×1 Grid" / Ctrl+1) → enter a URL + proxy → Launch | Grid preset (Ctrl+1) or the grid popover spinners. One cell fills the entire grid area with its chrome strip + verified IP badge. |
| Live 3×4 grid (12 cells, verified proxies) | `happy-09-live-grid-3x4.png` | 3 | Launch app → set grid 3×4 → enter URL + proxies → Launch | Primary "Launch" button (or per-cell +). Each cell shows its chrome strip: browser-status dot (distinct shape) + URL bar + proxy-verified IP badge + re-verify button (shield-checkmark) + mute + ⋯ + close. |
| Cell chrome — reload / relaunch menu open | `happy-10-cell-reload-menu.png` | 1 | Live grid → right-click the reload button in a cell's chrome | Split control: right-click (or the chevron trigger) on the reload button. Holds BOTH reload modes (normal/hard/clear) and relaunch (fresh/reuse session). |
| Cell chrome — overflow ("More actions") menu open | `happy-11-cell-overflow-menu.png` | 1 | Live grid → click the "More actions" (⋯) button in a cell's chrome | Overflow (⋯) button — also opened by right-clicking the chrome strip. Copy proxy/IP, DevTools, expand/solo, per-cell viewport & zoom, relaunch, close. |
| Mirror / Co-pilot mode — leader + followers | `happy-12-mirror-mode.png` | 1 | Live grid (≥2 cells) → click the Mirror toggle (cursor icon) in the toolbar; click "Lead" on a follower to switch leader | Toolbar toggle (cursor icon), disabled below 2 live cells. Leader = solid brand ring + "LEADER" pill (in chrome flow, not floating). Followers = "Lead" button. Back/Forward broadcast buttons appear beside the toggle. |
| Parked tray dock (cells parked by shrinking the grid) | `happy-13-parked-dock.png` | 1 | Live grid → shrink the grid so live cells exceed the slots | Auto-appears as a bottom dock (MessageBar) when cells are parked. "Manage" opens the drawer. |
| Parked cells management drawer | `happy-14-parked-drawer.png` | 1 | Parked dock → click "Manage" | Visible "Manage" button on the dock. Drawer lists slot / partition / last URL / session badge with Remount + Destroy per row. |
| Slot table at 5×6 (30 slots, bulk) | `happy-15-slot-table-5x6.png` | 2 | Set grid to 5×6 (Grid ▸ "5×6 Grid (bulk)" / Ctrl+6) → open Advanced panel → drag the panel taller | Grid preset + Advanced toggle; the panel height is drag-resizable. Sticky header, sortable / filterable / reorderable columns. |

- _happy-16-grid-1x1.png_: Cell body blank (native view not captured) — see manifest header.
- _happy-09-live-grid-3x4.png_: Cell BODIES are blank: native WebContentsView content is not captured by a renderer screenshot.

## Failure / edge states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Failure — auth-failed (cell 1) & timed-out (cell 2) proxy status in the grid | `fail-01-proxy-status-grid.png` | 0 | Live grid → deterministic auth=407 on cell 1, timeout on cell 2 | No affordance — status is pushed by the verifier. Failed cells get a red chrome strip + a shield-prohibited badge. The IP/geo text is replaced by a short error label ("Auth failed" / "Timed out"). |
| Failure — proxy status column in the config table | `fail-03-proxy-status-table.png` | 1 | Open Advanced panel → proxy status column reflects the same auth/timeout failures | Advanced table "Proxy" column shows "Auth failed" / "Timed out" (red); hover gives the 3-line detail. Mirrors the grid chrome exactly. |
| Close All — two-click confirmation (armed) | `fail-04-close-all-confirm.png` | 1 | Open Advanced panel → click "Close All" once (arms it) | Advanced toolbar button. The first click flips it to "Confirm Close (N)" in danger tokens (red background, not blue); blurring or a 2nd click resolves it. |
| Empty / no-results — filtered table with zero matches | `edge-05-table-no-results.png` | 4 | Advanced ▸ filter "Proxy Status" → verified, then filter "Browser" → empty (disjoint sets) | Two filter dropdowns in the Advanced toolbar. Header shows "N of M slots" (brand colour) with a "clear" affordance; table body is empty. |
| Malformed proxy lines flagged in the import box (Test results) | `fail-07-import-malformed-test.png` | 2 | Advanced ▸ "Proxies" import → paste malformed lines → click "Test" | Behind the Advanced ▸ Proxies import popover. Each line gets ✓/✗ with a reason; malformed lines flag as ✗ in the results panel. |
| Malformed proxy lines flagged inline in the table | `fail-07b-table-invalid-proxies.png` | 1 | Advanced ▸ Proxies import → "Apply to Table" | Invalid proxy inputs turn red with an "Invalid proxy format" tooltip; the toolbar shows a ✓/✗ valid/invalid count. |

- _fail-01-proxy-status-grid.png_: Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism.

## Hover / focus states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| IP badge hover — full proxy error detail tooltip | `fail-02-ip-badge-error-tooltip.png` | 0 | Failed proxy → hover the cell's IP/geo badge in its chrome strip | Hover-only (tooltip). The compact "Auth failed" in the strip expands to a 3-line actionable message (cause + fix). |
| Hover — table row → cell highlight sync (glow) | `hover-06-row-to-cell-glow.png` | 0 | Open Advanced panel → hover a table row | Hover-only. The hovered row gets a brand background + outline; the matching grid cell simultaneously gets a brand ring + shadow. |


## Theme (light)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Config panel open — light theme | `theme-01-config-panel-light.png` | 2 | Launch app → View ▸ "Switch to light theme" | Menu bar ▸ View ▸ theme toggle (persisted in localStorage; default theme is dark). |
| Empty grid — light theme | `theme-02-empty-grid-light.png` | 3 | Launch app → View ▸ Switch to light theme → collapse Advanced | Theme toggle + "Advanced" toggle. |
| Live grid — light theme | `theme-03-live-grid-light.png` | 4 | Light theme → set 2×3 → Launch | Launch button. |
| Settings dialog — light theme | `theme-04-settings-light.png` | 4 | Light theme → Edit ▸ Settings… | Menu bar ▸ Edit ▸ Settings… |

- _theme-03-live-grid-light.png_: Cell bodies blank (native views not captured) — see manifest header.

## Workspace save / export / share (Round 2)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| File ▸ Export / Share Workspace submenu — 3 selective-export presets | `new-workspace-export-submenu.png` | 1 | File menu → hover "Export / Share Workspace" | File ▸ Export / Share Workspace ▸ reveals: "Share-safe (layout + URLs)" / "Whole setup (layout + URLs + endpoints)" / "Proxies only (reusable endpoint set)". No password ever leaves the machine. |
| File ▸ Workspaces submenu — saved workspace listed | `new-workspaces-submenu-saved.png` | 1 | File → hover "Workspaces" (after saving a workspace via the name input) | File ▸ Workspaces ▸. Saved workspaces appear as menu items (click to restore, secondary content shows cell count). Below: Delete… submenu + Save-current-as input + Save button. |
| File ▸ Workspaces submenu — empty state (no saved workspaces) | `new-workspaces-submenu-empty.png` | 1 | File → hover "Workspaces" (no workspaces saved) | File ▸ Workspaces ▸. Empty state: "No saved workspaces" placeholder. Save-current-as input + Save button always visible below the divider. |
| MissingCredsDialog — re-enter passwords after opening a shared workspace | `new-missing-creds-dialog.png` | 2 | File ▸ Open Workspace… → select a shared workspace file that carries proxy endpoints but no passwords | Auto-shown when a workspace open (or restore) leaves proxies without a stored password. Each proxy host:user pair gets an inline password input. "Skip" leaves cells parked; "Save passwords" stores each in the OS keychain. |

- _new-missing-creds-dialog.png_: Injected via proxy:missing-creds-push (the production IPC event main sends after a workspace restore). Passwords are stored in the OS keychain, never in the workspace file (proxy endpoints only travel in the file).

## Proxy pool save / export / import (Round 2)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Proxies popover with ProxyPoolBar — empty (no saved pools, no text) | `new-proxy-pool-bar-empty.png` | 1 | Advanced collapsed → click "Proxies" button in the launch bar (row 2) | Proxies popover. Top section: textarea for proxy lines. Bottom section: ProxyPoolBar with "Pools:" label + "Load" dropdown + "Save as…" + "Import file…" + "Export file ▸" + "Test" button. Load/Save/Export are disabled until text is entered. |
| Proxies popover with ProxyPoolBar — proxy text entered (controls enabled) | `new-proxy-pool-bar-filled.png` | 1 | Proxies popover → type proxy lines | Proxies popover. With proxy lines entered, "Save as…", "Export file" and "Test" become active (not disabled). "Load" stays disabled until a pool is saved. |
| ProxyPoolBar — Save-as name row expanded | `new-proxy-pool-save-row.png` | 2 | Proxies popover → click "Save as…" | Clicking "Save as…" expands an inline name input + "Save N" primary button below the bar. Press Enter or click Save to persist to userData/proxy-pools.json (keychain-redacted). |
| ProxyPoolBar — Load pool menu with saved pool | `new-proxy-pool-load-menu.png` | 3 | Proxies popover → save a pool → click "Load (1)" | Load dropdown shows named pool items (click to load the proxy lines into the textarea). Secondary content shows proxy count. "Delete a pool…" submenu at the bottom. |
| ProxyPoolBar — Export file submenu (txt / csv) | `new-proxy-pool-export-menu.png` | 2 | Proxies popover (with proxy text) → click "Export file ▸" | Menu opens below the Export button with two items: "Export as .txt" (one proxy per line, plain text) and "Export as .csv" (same + header row, text/csv type). File downloaded immediately — no dialog. |


## New / updated status & health visuals (Round 2)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Settings dialog (Verification tab) | `new-settings-verification.png` | 3 | Launch app → Edit ▸ Settings… → click "Verification" tab | Tab inside the Settings dialog. Shows the IP Echo URL field (endpoint fetched through each cell's proxy to detect exit IP). Reset-to-default button. |
| Always-visible bulk cluster — Mute-all + Throttle (close-up) | `new-bulk-cluster-closeup.png` | 0 | Live grid (any cells running) | Auto-appears in toolbar row 1 once cells are live (#23 — always-on shortcut for the big-grid workflow). Mute-all toggle (speaker icon) + Throttle-inactive toggle (gauge icon), no menu needed. |
| Toolbar status — browser-live vs proxy-dead split (#14 — separate health signals) | `new-proxy-dead-count.png` | 0 | Live grid → proxy verifications fail (2 cells get auth-fail) | Injected via cell:proxy-verified IPC. Toolbar row 1 status row shows "N live" (browser count) and "N proxy-dead" (separate danger badge, filled color). Both are tooltipped. |
| In-chrome per-cell re-verify button (shield-checkmark, close-up) | `new-reverify-button-closeup.png` | 0 | Live cell (verified) → no user action required | Always-visible shield-checkmark (✓ icon) beside the IP/geo badge (#27). One-click re-verifies THIS cell's proxy without relaunching it. Active for any cell that has a proxy configured. |
| Network/DNS error cell — "Unreachable" label (errorType: network) | `new-fail-network-grid.png` | 0 | Live grid → proxy verification fails with a network error (DNS / connection refused) | Verifier push with errorType: "network". Distinct label "Unreachable" (vs "Auth failed" for 407, "Timed out" for timeout). Different root cause + fix displayed on hover. |
| Crashed-cell chrome — inline Relaunch button (errorType: browser crash) | `new-fail-crashed-grid.png` | 0 | A cell's renderer process crashes (injected via grid:state-update) | Render-process crash signal (#5). The browser-status dot shows a dismiss-circle (same danger color as "dead"), but ALSO an inline "Relaunch" button appears in the chrome strip — because a crashed cell can't use the standard Reload. |

- _new-proxy-dead-count.png_: Browser-load and proxy-health are distinct signals: a page can show as live while the proxy is dead. The proxy-dead badge is a separate headline datum (filled color vs tint).
- _new-fail-network-grid.png_: A third distinct proxy-failure label. The detailed tooltip names the specific error code (ERR_NAME_NOT_RESOLVED).
- _new-fail-crashed-grid.png_: Crashed cells cannot reload; the inline Relaunch button (ArrowClockwise icon) is the only recovery path. It launches a fresh WebContentsView preserving the proxy and URL.

## Dense-area close-ups

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| StarterDialog — on-ramp cards (close-up) | `onboarding-01b-starter-cards-closeup.png` | 0 | Launch app (genuine first run) | Auto-opens on first launch. |
| Config toolbar — imports / filters / batch actions (close-up) | `happy-01b-config-toolbar-closeup.png` | 0 | Launch app (seeded) | Top strip of the Advanced panel. |
| Empty cell tile — launch (+) affordance & hint (close-up) | `happy-02b-empty-cell-closeup.png` | 1 | Launch app (seeded) → collapse Advanced | First empty slot. |
| Export / Share Workspace submenu (close-up) | `new-workspace-export-submenu-closeup.png` | 1 | File ▸ Export / Share Workspace hover | Nested submenu. Three presets: share-safe / whole setup / proxies-only. |
| Per-cell chrome strip — verified proxy (close-up) | `happy-09b-cell-chrome-verified-closeup.png` | 3 | Live 3×4 grid | Top strip of a live cell. Left→right: Back/Fwd/Reload · browser-status dot (shape+color, new #16) · URL bar · IP/geo badge · re-verify (shield-checkmark, new #27) · mute · ⋯ · close. |
| Toolbar status badges — live / loading / dead / proxy-dead (close-up) | `new-status-badges-closeup.png` | 0 | Live grid → proxy failures | Toolbar row 1 status cluster. Each badge is independently tooltipped. |
| Reload / relaunch menu (close-up) | `happy-10b-cell-reload-menu-closeup.png` | 1 | Live grid → right-click reload button | Split control / right-click. |
| Overflow menu (close-up) | `happy-11b-cell-overflow-menu-closeup.png` | 1 | Live grid → ⋯ overflow | Overflow (⋯) button. |
| Mirror leader + follower rings/badges (close-up) | `happy-12b-mirror-rings-closeup.png` | 1 | Mirror mode on | Toolbar mirror toggle. |
| Auth-failed cell chrome — "Auth failed" label + shield-prohibited (close-up) | `fail-01b-auth-chrome-closeup.png` | 0 | Failed proxy (auth) on cell 1 | Verifier push. Short label "Auth failed" beside the prohibited-shield icon; hover for 3-line actionable tooltip. |
| Timed-out cell chrome — "Timed out" label + shield-prohibited (close-up) | `fail-01c-timeout-chrome-closeup.png` | 0 | Failed proxy (timeout) on cell 2 | Verifier push. |
| Network-error cell chrome — "Unreachable" label (close-up) | `new-fail-network-closeup.png` | 0 | Failed proxy (network error) on cell 3 | Verifier push errorType: "network". |
| Crashed cell chrome — dismiss-circle dot + "Relaunch" button (close-up) | `new-fail-crashed-closeup.png` | 0 | Cell 4 crash injected | Grid:state-update push with status: "crashed". |
| Close All confirm button (close-up) | `fail-04b-close-all-confirm-closeup.png` | 1 | Advanced ▸ Close All (1st click) | Advanced toolbar button. |
| Slot table — header + rows (close-up) | `happy-15b-slot-table-closeup.png` | 2 | Slot table at 5×6 | Advanced panel. |
| Workspaces submenu with saved workspace (close-up) | `new-workspaces-submenu-saved-closeup.png` | 1 | File ▸ Workspaces hover (workspace saved) | Nested submenu. |
| Workspaces submenu empty state (close-up) | `new-workspaces-submenu-empty-closeup.png` | 1 | File ▸ Workspaces hover (no workspaces) | Nested submenu. |
| ProxyPoolBar Save-as row (close-up) | `new-proxy-pool-save-row-closeup.png` | 2 | Proxies popover → "Save as…" | The save row. |
| Export file submenu (close-up) | `new-proxy-pool-export-menu-closeup.png` | 2 | Proxies popover → Export file menu | The export format picker. |
| MissingCredsDialog (close-up) | `new-missing-creds-dialog-closeup.png` | 2 | Open shared workspace → missing creds prompt | Dialog surface. |


