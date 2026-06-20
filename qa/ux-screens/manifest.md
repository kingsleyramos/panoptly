# Panoptly — UX review screenshots

Captured by `tests/e2e/ux-screens.spec.ts` (reuses the E2E harness). All shots are
**deterministic**: the offline IP-echo stub returns a fixed `203.0.113.7 · San Francisco`,
so every verified badge reads identically; the two proxy-failure states (auth / timeout)
are produced by pushing the production `cell:proxy-verified` IPC from main.

> **Capture scope:** live-cell BODIES read blank. Native `WebContentsView` page content is
> composited above the renderer by the OS and is *not* captured by a renderer screenshot.
> Everything under review here — toolbar, config panel, popovers, dialogs, per-cell chrome
> strip, status dots, IP badges, mirror rings — is renderer DOM and renders faithfully.

Window: 1600×1000, animations disabled for stable frames. "Clicks" counts pointer
clicks from a cold start; keyboard shortcuts are noted where they exist.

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
| Proxies popover (launch bar) | `happy-03-proxies-popover.png` | 1 | Launch app → click "Proxies" in the launch bar | Visible button ("Proxies", row 2) → popover with a one-proxy-per-line textarea. |
| Grid layout & presets popover | `happy-04-grid-popover.png` | 1 | Launch app → click the "R×C" grid button in the launch bar | Visible icon+label button (shows current rows×cols) → popover with rows/cols spinners + named presets. |
| Settings dialog (General tab) | `happy-05-settings-general.png` | 2 | Launch app → click "Edit" menu → click "Settings…" | Menu bar ▸ Edit ▸ Settings… (also a gear button in the toolbar actions, and Ctrl+,). |
| Settings dialog (Privacy & perf tab) | `happy-06-settings-privacy.png` | 3 | Launch app → Edit ▸ Settings… → click "Privacy & perf" tab | Tab inside the Settings dialog. |
| File menu open | `happy-07-file-menu.png` | 1 | Launch app → click "File" menu | Menu bar ▸ File (New session, Save/Load Session, Workspaces submenu, Export submenu, Quit). |
| View menu open | `happy-08-view-menu.png` | 1 | Launch app → click "View" menu | Menu bar ▸ View (Proxy Labels, Cell Browser Bars, Throttle, Table columns submenu, theme toggle, Fullscreen). |
| Grid at 1×1 (single full-window cell) | `happy-16-grid-1x1.png` | 2 | Launch app → set grid 1×1 (Grid ▸ "1×1 Grid" / Ctrl+1) → enter a URL + proxy → Launch | Grid preset (Ctrl+1) or the grid popover spinners. One cell fills the entire grid area with its chrome strip + verified IP badge. |
| Live 3×4 grid (12 cells, verified proxies) | `happy-09-live-grid-3x4.png` | 3 | Launch app → set grid 3×4 (Grid menu / popover) → enter URL + proxies → Launch | Primary "Launch" button (or per-cell +). Each cell shows its chrome strip + verified IP badge (203.0.113.7 · San Francisco). |
| Cell chrome — reload / relaunch menu open | `happy-10-cell-reload-menu.png` | 1 | Live grid → right-click the reload button in a cell's chrome (left-click just reloads) | Split control: right-click (or the menu trigger) on the reload button. Holds BOTH reload modes (normal/hard/clear) and relaunch (fresh/reuse session). |
| Cell chrome — overflow ("More actions") menu open | `happy-11-cell-overflow-menu.png` | 1 | Live grid → click the "More actions" (⋯) button in a cell's chrome (or right-click the chrome strip) | Overflow (⋯) button — also opened by right-clicking the chrome strip. Copy proxy/IP, DevTools, expand/solo, per-cell viewport & zoom, relaunch, close. |
| Mirror / Co-pilot mode — leader + followers | `happy-12-mirror-mode.png` | 1 | Live grid (≥2 cells) → click the Mirror toggle (cursor icon) in the toolbar; click "Lead" on a follower to switch leader | Toolbar toggle (cursor icon), disabled below 2 live cells. Leader = solid brand ring + "LEADER" pill; followers = dashed ring + "Lead" button. Back/Forward broadcast buttons appear beside the toggle. |
| Parked tray dock (cells parked by shrinking the grid) | `happy-13-parked-dock.png` | 1 | Live grid → shrink the grid (Grid menu/popover or Tabs spinner) so live cells exceed the slots | Auto-appears as a bottom dock (MessageBar) when cells are parked (sessions preserved/dormant). "Manage" opens the drawer. |
| Parked cells management drawer | `happy-14-parked-drawer.png` | 1 | Parked dock → click "Manage" | Visible "Manage" button on the dock. Drawer lists slot / partition / last URL / session badge with Remount + Destroy per row. |
| Slot table at 5×6 (30 slots, bulk) | `happy-15-slot-table-5x6.png` | 2 | Set grid to 5×6 (Grid ▸ "5×6 Grid (bulk)" / Ctrl+6) → open Advanced panel → drag the panel taller | Grid preset + Advanced toggle; the panel height is drag-resizable. Sticky header, sortable / filterable / reorderable columns. |

- _happy-16-grid-1x1.png_: Cell body blank (native view not captured) — see manifest header.
- _happy-09-live-grid-3x4.png_: Cell BODIES are blank: native WebContentsView content is not captured by a renderer screenshot. Chrome strips, status dots and IP badges are renderer DOM and render faithfully.

## Failure / edge states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Failure — auth-failed (cell 1) & timed-out (cell 2) proxy status in the grid | `fail-01-proxy-status-grid.png` | 0 | Live grid → a proxy fails verification (here: deterministic auth=407 on cell 1, timeout on cell 2) | No affordance — status is pushed by the verifier. Failed cells get a red chrome strip + a shield-prohibited badge; the IP/geo text is replaced by the error label. |
| Failure — proxy status column in the config table | `fail-03-proxy-status-table.png` | 1 | Open Advanced panel → proxy status column reflects the same auth/timeout failures | Advanced table "Proxy" column shows "Auth failed" / "Timed out" (red); hover gives the detail. Mirrors the grid chrome exactly. |
| Close All — two-click confirmation (armed) | `fail-04-close-all-confirm.png` | 1 | Open Advanced panel → click "Close All" once (arms it) — a second click actually closes | Advanced toolbar button. The first click flips it to a primary "Confirm Close" (warning icon); blurring or a 2nd click resolves it. |
| Empty / no-results — filtered table with zero matches | `edge-05-table-no-results.png` | 4 | Advanced ▸ filter "Proxy Status" → verified, then filter "Browser" → empty (disjoint sets) | Two filter dropdowns in the Advanced toolbar. Header shows "N of M slots" (brand colour) with a "clear" affordance; table body empty. |
| Malformed proxy lines flagged in the import box (Test results) | `fail-07-import-malformed-test.png` | 2 | Advanced ▸ "Proxies" import → paste malformed lines → click "Test" | Behind the Advanced ▸ Proxies import popover. Each line gets ✓/✗ with a reason; malformed lines flag as ✗ in the results panel. |
| Malformed proxy lines flagged inline in the table | `fail-07b-table-invalid-proxies.png` | 1 | Advanced ▸ Proxies import → "Apply to Table" | Invalid proxy inputs turn red with an "Invalid proxy format" tooltip; the toolbar shows a ✓/✗ valid/invalid count. |

- _fail-01-proxy-status-grid.png_: Auth/timeout verifications are injected via the production cell:proxy-verified IPC for determinism (no 12s timeout wait / no non-loopback dependency).

## Hover / focus states

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| IP badge hover — full proxy error detail tooltip | `fail-02-ip-badge-error-tooltip.png` | 0 | Failed proxy → hover the cell's IP/geo badge in its chrome strip | Hover-only (tooltip). The compact "Auth failed" in the strip expands to a 3-line actionable message (cause + fix). |
| Hover — table row → cell highlight sync (glow) | `hover-06-row-to-cell-glow.png` | 0 | Open Advanced panel → hover a table row | Hover-only. The hovered row gets a brand background + outline; the matching grid cell simultaneously gets a brand ring + shadow (IPC hover sync). |


## Theme (light)

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| Config panel open — light theme | `theme-01-config-panel-light.png` | 2 | Launch app → View ▸ "Switch to light theme" | Menu bar ▸ View ▸ theme toggle (persisted in localStorage; default theme is dark). |
| Empty grid — light theme | `theme-02-empty-grid-light.png` | 3 | Launch app → View ▸ Switch to light theme → collapse Advanced | Theme toggle + "Advanced" toggle. |
| Live grid — light theme | `theme-03-live-grid-light.png` | 4 | Light theme → set 2×3 → Launch | Launch button. |
| Settings dialog — light theme | `theme-04-settings-light.png` | 4 | Light theme → Edit ▸ Settings… | Menu bar ▸ Edit ▸ Settings… |

- _theme-03-live-grid-light.png_: Cell bodies blank (native views not captured) — see manifest header.

## Dense-area close-ups

| State | File | Clicks | Click path from cold start | Reached by |
|---|---|---|---|---|
| StarterDialog — on-ramp cards (close-up) | `onboarding-01b-starter-cards-closeup.png` | 0 | Launch app (genuine first run) | Auto-opens on first launch. |
| Config toolbar — imports / filters / batch actions (close-up) | `happy-01b-config-toolbar-closeup.png` | 0 | Launch app (seeded) | Top strip of the Advanced panel. |
| Empty cell tile — launch (+) affordance & hint (close-up) | `happy-02b-empty-cell-closeup.png` | 1 | Launch app (seeded) → collapse Advanced | First empty slot. |
| Per-cell chrome strip — verified proxy (close-up) | `happy-09b-cell-chrome-verified-closeup.png` | 3 | Live 3×4 grid | Top strip of a live cell (back/fwd/reload · status dot · URL · IP badge · mute · ⋯ · close). |
| Reload / relaunch menu (close-up) | `happy-10b-cell-reload-menu-closeup.png` | 1 | Live grid → right-click reload button | Split control / right-click. |
| Overflow menu (close-up) | `happy-11b-cell-overflow-menu-closeup.png` | 1 | Live grid → ⋯ overflow | Overflow (⋯) button. |
| Mirror leader + follower rings/badges (close-up) | `happy-12b-mirror-rings-closeup.png` | 1 | Mirror mode on | Toolbar mirror toggle. |
| Auth-failed cell chrome (close-up) | `fail-01b-auth-chrome-closeup.png` | 0 | Failed proxy on cell 1 | Verifier push. |
| Timed-out cell chrome (close-up) | `fail-01c-timeout-chrome-closeup.png` | 0 | Failed proxy on cell 2 | Verifier push. |
| Close All confirm button (close-up) | `fail-04b-close-all-confirm-closeup.png` | 1 | Advanced ▸ Close All (1st click) | Advanced toolbar button. |
| Slot table — header + rows (close-up) | `happy-15b-slot-table-closeup.png` | 2 | Slot table at 5×6 | Advanced panel. |


