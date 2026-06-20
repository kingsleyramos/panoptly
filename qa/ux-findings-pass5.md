# Panoptly UX Findings - Pass 5

Scope: `qa/ux-screens/manifest.md`, `qa/ux-screens/manifest.json`, the PNGs in `qa/ux-screens/`, `tests/e2e/ux-screens.spec.ts`, `README.md`, `CLAUDE.md`, and a source accessibility pass through the renderer controls. Blank live-cell page bodies are excluded because the manifest documents the WebContentsView capture limitation.

## Coverage Audit: Invisible To This Pass

These app surfaces exist in README/source but are not captured in `qa/ux-screens/`, or are only captured at the parent menu level. Visual UX cannot be assessed for them from this pass.

| Surface / flow not captured | Evidence of existence | What is invisible |
|---|---|---|
| Edit menu open | Manifest reaches Settings via `Edit -> Settings...`, but no screenshot of the Edit menu itself | Whether the menu communicates Settings and shortcuts before opening the dialog |
| Grid menu open | README lists Grid menu verify/reload/preset actions; source `AppShell.tsx` has Grid menu items | Top-level Grid menu labels, reset-grid placement, and shortcut presentation |
| File -> Workspaces submenu | README "Named workspaces"; source `WorkspacesMenu.tsx` | Empty vs saved workspace states, save-name input, delete submenu, restore feedback |
| File -> Export submenu | README "Exporting results"; source `AppShell.tsx` export menu | CSV/TSV/JSON/copy options, disabled/error states, save-dialog handoff |
| Save Session / Load Session native dialogs | README save/load sessions | File dialog UX, parked-cell save confirmation, load failure states |
| Open a list of URLs dialog | Source `OpenUrlListDialog.tsx`; manifest only shows launch overflow menu item indirectly | URL-list textarea, grid-size preview, launch confirmation |
| Help -> User Guide dialog | Source `HelpDialog.tsx`; README shortcut F1 | Help content layout, searchability, keyboard use |
| Settings -> Verification tab | Source `SettingsDialog.tsx` has a Verification tab and IP Echo URL field | IP Echo URL editing, reset-to-default affordance |
| Toolbar Viewport menu and custom width row | README rendering emulation; source `ViewportPicker` | Auto/preset/custom choices, active custom state |
| Toolbar Location menu and active city state | README Location override; source `LocationPicker` | City list usability, warning that IP geo still follows proxy |
| Mobile/Desktop active states beyond the icon buttons | README rendering emulation; source top toolbar toggles | Whether active mode is visible enough during a run |
| View -> Table columns submenu | README optional RAM/CPU columns; source table column menu | Column checkbox labels, hidden/visible state, reset affordance |
| Optional RAM/CPU columns visible | README resource management | Per-cell stat column density and usefulness |
| Proxy pool save/load happy path | README Saved proxy pools; source `ProxyPoolBar.tsx` | Save-as name row, saved pool load menu, next-session persistence, delete flow |
| Proxy test successful results | README Test probes exit-IP/latency; screenshot only malformed failures | Success formatting and mixed success/failure scanability |
| Per-cell viewport and zoom submenus | README per-cell override; source `CellActionItems.tsx` | Nested menu contents and selected/inherited state |
| Non-solo overflow label "Expand to fill" | Screenshot shows the overflow menu while expanded, where it reads "Exit expanded view" | Normal state discoverability for expanding one cell |
| Browser page-load error badge | Source `CellTile.tsx` has load-error chip | Browser-error distinction from proxy-error states |
| Actual Mirror page-body interactions | README cursor/scroll/click/type mirroring; manifest captures only rings/chrome | Ghost cursor, scroll sync, click/type delivery, follower input lock. Needs live verification |
| Audio muted state in a cell/grid | README audio controls; screenshots show speaker controls but not a muted state | Muted badge, global toggle after muting, per-cell muted visual |
| Grid/panel/table resize interactions | Source drag handles and grid resizers | Keyboard access, focus treatment, live resizing feedback |
| Second click after Close All confirmation | Screenshot captures only the armed state | Success feedback, accidental double-click handling |

## Task Traces From Manifest Paths

| Task | Manifest click paths used | Friction observed |
|---|---|---|
| Cold start to a working, verified grid | `Launch app (genuine first run)` -> `First run -> StarterDialog -> click "Start blank"` (`onboarding-01`, `onboarding-02`); `Launch app -> click "Proxies" in the launch bar` (`happy-03`); `Launch app -> set grid 3x4 (Grid menu / popover) -> enter URL + proxies -> Launch` (`happy-09`); verified badge close-up (`happy-09b`) | The cold path is stitched from separate manifest states, not captured end-to-end. Proxy entry for the simple launch path is available but not part of the first-run card. Verified IPs are visible, but geo is truncated in dense cells. |
| Spot one dead proxy and relaunch only it | `Live grid -> a proxy fails verification` (`fail-01`); `Failed proxy -> hover the cell's IP/geo badge` (`fail-02`); `Open Advanced panel -> proxy status column reflects failures` (`fail-03`); `Live grid -> right-click the reload button in a cell's chrome` (`happy-10`) | Failure is visually clear, but recovery is not attached to the failure state. The per-cell relaunch path depends on a tiny reload icon/right-click menu or overflow menu. Relaunch success needs live verification; the visibility problem is screenshot-backed. |
| Save a vetted proxy set and bring it back next session | `Advanced -> "Proxies" import -> paste malformed lines -> click "Test"` (`fail-07`); no captured `Save as...`, saved pool, Load menu, or next-session state | The pool controls are visible only in the Advanced proxy popover. The quick launch-bar Proxies popover has no save/load pool controls, and the next-session restore path is a coverage gap. |
| Enter Mirror mode, drive one cell, hand leadership to another | `Live grid (>=2 cells) -> click the Mirror toggle; click "Lead" on a follower to switch leader` (`happy-12`, `happy-12b`) | Rings and Lead chips are visible. The actual drive/click/type behavior is inside cell bodies and needs live verification. The Lead chips are very small in a 12-cell grid. |
| Switch to a 30-cell layout and manage audio/throttling | `Set grid to 5x6 (Grid -> "5x6 Grid (bulk)" / Ctrl+6) -> open Advanced panel -> drag the panel taller` (`happy-15`, `happy-15b`); `Launch app -> click "View" menu` (`happy-08`) | The 30-cell table is usable but bulk management is split: Mute All is in the Advanced toolbar, while Throttle inactive cells is buried under View. There is no single always-visible bulk performance/audio cluster. |

## Source Accessibility Pass

| Check | Result |
|---|---|
| Discernible names | Most visible buttons have text. Many icon-only Fluent buttons use `aria-label` or `Tooltip relationship="label"`: Mirror (`src/renderer/src/shell/AppShell.tsx:639`), mobile/desktop (`:654`, `:658`), verify/reload/settings (`:663-669`), More launch options (`:771-772`), cell mute/more/close (`src/renderer/src/CellChrome.tsx:280`, `:290`, `:311`), tables (`src/renderer/src/config/ProxyTable.tsx:558`, `src/renderer/src/ParkedTray.tsx:161`). |
| Missing or fragile names | Reload/stop icon buttons rely on `title` rather than explicit text/`aria-label` in cell chrome and table rows (`src/renderer/src/CellChrome.tsx:197`, `src/renderer/src/config/ProxyTable.tsx:246`). Window caption buttons also rely on `title` only (`src/renderer/src/shell/AppShell.tsx:674-683`). |
| Duplicate launch names | The known pair is real: launch-bar tooltip labels the primary button as `Launch / navigate all N cells from the URL (and any proxies)` (`src/renderer/src/shell/AppShell.tsx:764-765`), while the Advanced toolbar button is `Launch / Navigate All` (`src/renderer/src/config/ConfigToolbar.tsx:350-352`). The E2E helper has to disambiguate exact name matching (`tests/e2e/helpers.ts:27-31`). They are not redundant: the first uses launch-bar URL/proxy text; the second applies table rows. They are confusing for screen-reader users because the scope difference is not in the accessible name. |
| Tab order | No positive `tabIndex` was found. Focusable status text uses `tabIndex={0}` only for tooltip access. Menus and dialogs use Fluent primitives, so tab order is likely sane, but this was not live-tested with keyboard traversal. |
| Shortcuts and visible equivalents | Documented shortcuts have visible menu equivalents in File/Grid/View/Help. The right-click reload/relaunch menu has no visible keyboard equivalent in the static chrome and should be treated as a discoverability/accessibility issue. |
| Pointer-only controls | Panel resize uses a mouse-only `div` (`src/renderer/src/App.tsx:900-901`); table column resize uses a `span` with `title="Drag to resize"` (`src/renderer/src/config/ProxyTable.tsx:635`). These need keyboard semantics. |

## Prioritized Findings

| Finding | Lens | Heuristic | Severity | Effort | Confidence | Concrete fix |
|---|---|---|---|---|---|---|
| Invalid edited proxies can still sit next to stale live verification. In `fail-07b-table-invalid-proxies.png`, red invalid proxy inputs such as `not-a-proxy` and `just some words` still show verified IP/status in the same rows. That makes the table say "invalid" and "verified" at once. | Cold first-timer; Daily power user | Visibility of system status; Error prevention | Major | Medium | High | When the proxy input no longer parses or no longer matches the live cell's launched proxy, replace IP/Geo and Proxy Status with `Invalid format` or `Edited, not launched`; clear stale verification for edited rows; show a skipped/invalid summary before `Launch / Navigate All`. |
| Relaunching only one dead proxy is not recoverable from the error state itself. `fail-01-proxy-status-grid.png` and `fail-02-ip-badge-error-tooltip.png` show clear red/auth/timeout states, but no visible recovery action; the relaunch path is hidden in the small reload right-click menu (`happy-10-cell-reload-menu.png`) or overflow menu. | Cold first-timer; Daily power user | Help users recognize, diagnose, and recover from errors; Recognition rather than recall | Major | Medium | High | Add a visible `Relaunch this cell` / `Retry with same proxy` action on failed cell chrome and in the table row. Convert reload into a visible split button with a chevron and explicit `aria-label`s for default reload vs reload/relaunch options. |
| Saved proxy pools are separated from the quick proxy-entry path. `happy-03-proxies-popover.png` has only the launch-bar proxy textarea, while pool save/load/import/export/test exists only in the Advanced `Proxies` popover (`fail-07-import-malformed-test.png`). A user who verifies proxies through quick launch has to switch mental modes to save the vetted set. | Cold first-timer; Daily power user | Flexibility and efficiency of use; Consistency and standards | Major | Medium | High | Reuse the pool controls in the launch-bar Proxies popover, or add `Load pool` and `Save current proxies...` there with the same saved-pool count. Keep Advanced as the detailed table workflow, not the only persistence entry point. |
| 30-cell performance/audio controls are split across distant surfaces. In `happy-15-slot-table-5x6.png`, `Mute All` is only in the Advanced toolbar; `Throttle inactive cells` appears under View in `happy-08-view-menu.png`. In collapsed live grids like `happy-09-live-grid-3x4.png`, no global audio/throttle cluster is visible. | Daily power user | Flexibility and efficiency of use; Visibility of system status | Major | Medium | High | Add an always-visible compact bulk controls cluster near CPU/RAM: `Mute All/Unmute All`, `Throttle inactive`, and active state badges. Keep menu items as secondary equivalents. |
| The two "launch all" controls have near-identical accessible meanings but different scopes. `happy-01-config-panel-open.png` shows both a top `Launch` and Advanced `Launch / Navigate All`; source labels differ only by extra scope text. This is not redundant, but it is ambiguous for screen-reader users and risky for keyboard users moving through both controls. | Cold first-timer | Match between system and real world; Consistency and standards | Minor | Small | High | Rename by scope: launch bar `Launch toolbar URL to all tabs`; Advanced button `Apply table rows to grid` or `Launch table rows`. Use the same scoped names for visible text, tooltip, and `aria-label`. |
| Mirror leadership handoff is a tiny repeated target in dense grids. `happy-12-mirror-mode.png` and `happy-12b-mirror-rings-closeup.png` show small `Lead` chips tucked into every follower's top-left corner, competing with the cell chrome. The manifest says clicking a follower can promote it, but that behavior needs live verification. | Daily power user | User control and freedom; Recognition rather than recall | Minor | Medium | Medium | Add a Mirror toolbar leader selector (`Leader: #1`) and enlarge follower `Lead` chips or expose them on the chrome strip with a stronger hit target. If body-click promotion stays, show a visible hint while Mirror is active. |
| Resize/reorder affordances are pointer-only and weakly named. The panel drag handle is a mouse-only `div` (`App.tsx:900-901`), and table column resize handles use only `title="Drag to resize"` (`ProxyTable.tsx:635`). In screenshots such as `happy-01-config-panel-open.png` and `happy-15b-slot-table-closeup.png`, these handles are visible but not keyboard-operable. | Daily power user | Flexibility and efficiency of use; Consistency and standards | Minor | Medium | High | Use `role="separator"` with `aria-orientation`, `aria-label`, and keyboard arrow resizing for panel/table handles. Add a visible reset option near the handle or keep the View reset menu as the keyboard equivalent. |

## Red-Team Check On Kept Top Findings

| Finding challenged | Counterargument | Why it stays |
|---|---|---|
| Stale verification beside invalid proxies | The live cell may still be running the old proxy, so "Verified" could refer to the active session, not the edited field. | That is exactly the UX risk: the table row visually binds the edited proxy field to the status columns. The screenshot shows no "edited/not launched" distinction. |
| Dead-proxy recovery hidden | Technical users can right-click reload or use Advanced `Reload / Relaunch`. | The task is "spot one dead proxy and relaunch only it." The screenshot-backed error surface gives diagnosis but no recovery affordance, and the manifest itself has to explain the right-click path. |
| Pool controls absent from launch-bar proxy popover | Advanced is the power-user workflow, so pools living there may be intentional. | The launch bar is also a proxy-entry workflow. The task asks to save a vetted proxy set after verification; the screenshot shows quick-entry proxies and pool persistence split across two different popovers named `Proxies`. |
| 30-cell controls split | View menu is a normal place for throttle, and Advanced is open in the 30-cell screenshot. | The 20-30 cell daily workflow is exactly where CPU/audio controls become frequent. The screenshot shows CPU/RAM visible but not a control beside it; throttle state is only discoverable by opening View. |

## Considered, Dropped

| Dropped item | Reason |
|---|---|
| Blank live-cell page bodies are a defect | Dropped by rule and manifest: WebContentsView content is not captured; only Panoptly chrome is under review. |
| The Advanced table is too dense overall | Dropped. The target users tolerate density, and the table remains scannable in `happy-15-slot-table-5x6.png`; only specific stale status, bulk-action, and accessibility issues are defensible. |
| The first-run dialog must include a proxy field in the "Same URL across tabs" card | Dropped. `onboarding-01-starter-dialog.png` has an explicit `Advanced: URLs x proxies` card, and `onboarding-02-default-collapsed.png` exposes the toolbar `Proxies` button. The screenshot does not prove a stall. |
| Close All confirmation is unsafe | Dropped. `fail-04-close-all-confirm.png` and close-up show an armed `Confirm Close` state with warning styling. No screenshot proves accidental completion or unclear scope. |
| No-results table state is confusing | Dropped. `edge-05-table-no-results.png` shows active filter pills, `0 of 12 slots`, and a clear action. That is enough for technical users. |
| IP/Geo truncation alone is a finding | Dropped. `happy-09b-cell-chrome-verified-closeup.png` shows the IP remains visible; full geo truncation is expected in dense cells and has tooltip/copy behavior. |
| Mirror mode cannot be assessed because page bodies are blank | Dropped as a visual finding. Body-level mirroring needs live verification, but rings, leader/follower chrome, and Lead affordances are renderer DOM and valid to review. |
| Light theme contrast is globally problematic | Dropped. `theme-01-config-panel-light.png` and `theme-03-live-grid-light.png` do not show a defensible contrast failure from static review. |
