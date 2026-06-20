# Panoptly UX Findings - Pass 4

Scope rules used here:

- Visual findings are anchored to `qa/ux-screens/manifest.json` and the PNGs in `qa/ux-screens/`.
- Blank live-cell page bodies are ignored. They are a `WebContentsView` capture limitation, not an app defect.
- Items that depend on hover, keyboard behavior, animation, native dialogs, or post-click results are marked `needs live verification`.
- Lenses: `Cold first-timer` means a technical user with proxies and a URL, no docs. `Daily power user` means a user running 20-30 cell batches repeatedly.

## Coverage Audit

Captured: first-run starter dialog, default collapsed grid, Advanced config table, launch-bar proxy popover, grid preset popover, General/Privacy settings tabs, File/View menus, 1x1 live grid, 3x4 live verified grid, per-cell chrome, reload/relaunch menu, overflow menu, mirror rings, proxy auth/timeout failure states, error tooltip, failure table state, Close All armed state, no-results filtering, malformed proxy import/table states, parked dock/drawer, 5x6 table, and light-theme config/empty/live/settings states.

Not captured, although the app surface exists in README/CLAUDE/source:

| State, control, menu, or flow not captured | Why it is invisible to this pass |
|---|---|
| Launch dropdown and `Open a list of URLs` dialog | Starter card is visible, but the list dialog and launch dropdown menu are not captured. |
| Advanced `URLs` import popover | Only the Advanced `Proxies` import popover is shown. |
| Proxy pool `Save as...` expanded state, saved-pool `Load` menu with entries, pool delete menu, and persistence across restart | The Pool toolbar appears inside the malformed-proxy popover, but saved-pool states are not shown. Needs live verification. |
| Successful proxy-test results and `Testing...` spinner | The screenshot only captures malformed-line failures. |
| File -> Workspaces submenu save/load/delete states | File menu shows the parent item only. |
| File -> Export submenu | Parent item only; CSV/TSV/JSON/copy choices are not visible. |
| Top `Grid`, `Edit`, and `Help` menus | File and View are captured; the Grid popover is captured, but not the top menu versions. |
| Help/User Guide dialog | Exists in source and README, not in manifest. |
| Settings `Verification` tab and Settings save/error states | General and Privacy & perf tabs are captured only. |
| View -> Table columns submenu and reset-column state | Parent item visible only. |
| Active states for Proxy Labels, Cell Browser Bars off, Throttle inactive cells on, theme after toggling back, fullscreen | View menu shows the toggles but not their post-click states. |
| Viewport picker menu, custom viewport entry, active non-Auto viewport | Toolbar trigger is visible; popover and active state are not captured. |
| Location picker menu and active city state | Toolbar trigger is visible; city list/active override not captured. |
| Mobile/Desktop emulation active states | Toolbar icons are visible but not toggled. |
| Per-cell `Cell viewport...` and `Cell zoom...` submenus | Overflow parent menu is visible; nested submenus are not. |
| Per-cell URL editing/focus, navigation loading/stop state, and back/forward enabled variants | Static live chrome is captured, not these interaction states. |
| Per-cell muted state and muted grid badge | Mute buttons are visible; muted state/badge is not captured. |
| Browser page-load error badge | Proxy failures are captured; page load errors are not. |
| Proxy labels shown on grid cells | Label fields and View toggle exist; labeled grid tiles are not captured. |
| Mirror ghost cursor, mirrored scroll/click/type, follower input-lock, follower-click promotion, and auto-exit | Static rings and Lead buttons are captured; dynamic behavior needs live verification. |
| 1x2, 2x2, 4x5/20-cell layouts | Manifest covers 1x1, 2x3 empty, 3x4 live, and 5x6 table. |
| Parked remount/destroy post-click states, auto-remount on grid grow, no-empty-slot error | Dock and drawer are captured only before action. |
| Native Save/Load Session dialogs and parked-save confirmation | Native dialogs are outside screenshot scope. |
| Restore-last-session startup flow | Not captured; coverage map already notes behavior needs product decision. |
| Toasts for launch/apply/export/copy/verify/reload success/failure | No toast state is captured. |
| Light-theme failure, mirror, import, and parked states | Light theme is captured only for config/empty/live/settings. |
| Column resize/reorder interaction and focus states | Table shows resize handles but no drag/focus state. |
| Window minimize/maximize/fullscreen/close results | Buttons are visible; OS-level results are not captured. |

## Task Trace Friction

**Cold start to a working, verified grid**

Manifest paths used: `Launch app (genuine first run)` -> `First run -> StarterDialog -> click "Start blank"` -> `Launch app -> click "Proxies" in the launch bar` -> `Launch app -> set grid 3x4 (Grid menu / popover) -> enter URL + proxies -> Launch`.

Friction:

- `onboarding-02-default-collapsed.png` lands with `https://example.com` already filled and `Launch` enabled; a first-timer can launch direct, non-proxied cells before noticing the separate `Proxies` affordance.
- `happy-03-proxies-popover.png` is a quick proxy textarea only. The richer proxy pool/test/save controls are elsewhere in Advanced `Proxies`, so the "paste proxies + verify" path forks early.
- `happy-09-live-grid-3x4.png` shows verified IP badges, but the top success/status badges are browser-live counts, not proxy-health counts. A user must inspect badges or open Advanced to confirm failures.

**Spot one dead proxy and relaunch only it**

Manifest paths used: `Live grid -> a proxy fails verification`, `Failed proxy -> hover the cell's IP/geo badge in its chrome strip`, `Open Advanced panel -> proxy status column reflects the same auth/timeout failures`, and `Live grid -> right-click the reload button in a cell's chrome`.

Friction:

- `fail-01b-auth-chrome-closeup.png` and `fail-01c-timeout-chrome-closeup.png` show red chrome plus a shield icon, but not the reason text. Reason is hover-only (`fail-02-ip-badge-error-tooltip.png`) or in the Advanced table (`fail-03-proxy-status-table.png`).
- The single-cell relaunch route is hidden in a right-click reload menu (`happy-10b-cell-reload-menu-closeup.png`) or the overflow menu (`happy-11b-cell-overflow-menu-closeup.png`). Static shots do not prove the keyboard path to that menu; needs live verification.
- The batch `Relaunch dead proxies` command exists in source under Advanced `Reload / Relaunch`, but that menu state is not captured.

**Save a vetted proxy set and bring it back next session**

Manifest path used: `Advanced -> "Proxies" import -> paste malformed lines -> click "Test"` as the only screenshot containing the Pool toolbar.

Friction:

- `fail-07-import-malformed-test.png` proves `Load`, `Save as...`, `Import file...`, `Export file`, and `Test` exist in the Advanced Proxies popover.
- The actual `Save as...` name entry, saved `Load` menu, delete flow, and next-session persistence are not captured. Needs live verification.
- The launch-bar `Proxies` popover (`happy-03-proxies-popover.png`) has no pool controls, so a user who pasted proxies through the cold simple path has to discover a second Proxies surface to save the vetted set.

**Enter Mirror mode, drive one cell, hand leadership to another**

Manifest path used: `Live grid (>=2 cells) -> click the Mirror toggle (cursor icon) in the toolbar; click "Lead" on a follower to switch leader`.

Friction:

- `happy-12-mirror-mode.png` clearly shows leader/follower rings and Lead pills.
- Driving one cell, ghost cursor behavior, mirrored scroll/click/type, and follower-click promotion cannot be validated from these static shots because cell bodies are blank by capture limitation. Needs live verification.

**Switch to a 30-cell layout and manage audio/throttling**

Manifest paths used: `Set grid to 5x6 (Grid -> "5x6 Grid (bulk)" / Ctrl+6) -> open Advanced panel -> drag the panel taller` and `Launch app -> click "View" menu`.

Friction:

- `happy-15-slot-table-5x6.png` keeps `Mute All` visible in Advanced, so global audio is reachable when the panel is open.
- `Throttle inactive cells` is only visible in `happy-08-view-menu.png`; the 30-cell screen with CPU/RAM visible has no throttle state or toggle near the performance readout.

## Prioritized Findings

| Finding | Lens | Nielsen heuristic | Severity | Effort | Confidence | Concrete fix |
|---|---|---|---|---|---|---|
| Status/count signals can overstate success. In `fail-03-proxy-status-table.png`, the app shows `12 live` and `12 ok` while rows 1-2 are `Auth failed` and `Timed out`; in `edge-05-table-no-results.png`, `0 of 12 slots` sits beside `12 ok`; in `fail-07b-table-invalid-proxies.png`, `8 ok / 4 invalid` is format validity, not proxy health. A proxy tester can read these as "all proxies good." | Cold first-timer; Daily power user | Visibility of system status; Match between system and real world; Error prevention | major | small | high | Rename the compact validity count to `12 valid lines` / `4 invalid lines`, and add a separate proxy-health summary near the live count, e.g. `10 verified / 2 failed / 0 checking`. Keep browser-live and proxy-verified concepts visually separate. |
| Two visible launch-all controls have near-identical accessible names but different data sources. `happy-01-config-panel-open.png` shows toolbar `Launch` and Advanced `Launch / Navigate All` simultaneously; source labels the toolbar action with `Launch / navigate all 6 cells...` (`src/renderer/src/shell/AppShell.tsx`) and the table action as `Launch / Navigate All` (`src/renderer/src/config/ConfigToolbar.tsx`). Screen-reader users can confuse "launch from URL bar/proxy list" with "apply the per-slot table." | Cold first-timer; Daily power user | Consistency and standards; Error prevention | major | small | high | Rename visible and accessible labels to make scope explicit: `Launch from URL bar` / `Launch all from quick setup` and `Apply table to grid`. Add `aria-label`s that include the source: toolbar URL/proxy list vs per-slot table. |
| Cold start makes direct launch too easy for a proxy-checking user. `onboarding-02-default-collapsed.png` lands on a prefilled URL with an enabled `Launch` button and no visible "direct/no proxy" warning. The proxy paste surface is a separate `Proxies` button (`happy-03-proxies-popover.png`), and the proxy-focused Advanced card is lower priority in the starter dialog (`onboarding-01-starter-dialog.png`). | Cold first-timer | Error prevention; Recognition rather than recall | major | small | high | On first run, treat "URL + proxies" as a primary on-ramp for this product, or warn on `Launch` when no proxies are configured: `Launch 6 direct sessions without proxies?`. Also label the quick proxy button as `Proxies (optional)` only after the no-proxy risk is explicit. |
| Throttling is buried away from the 20-30 cell workflow. `happy-15-slot-table-5x6.png` shows the bulk screen with CPU/RAM visible but no throttle toggle or state; `Throttle inactive cells` only appears under View in `happy-08-view-menu.png`. Daily users managing 30 cells have to remember a menu path instead of acting next to the performance readout. | Daily power user | Flexibility and efficiency of use; Visibility of system status | major | small | high | Add a toolbar throttle toggle/indicator near CPU/RAM, e.g. `Throttle off/on`, while keeping the View menu item. Consider auto-surfacing it when grid size is >= 12 or CPU/RAM crosses a threshold. |
| Failed proxy chrome does not show the failure reason or a direct recovery action. `fail-01b-auth-chrome-closeup.png` and `fail-01c-timeout-chrome-closeup.png` show a red strip and shield icon only; the reason appears only on hover (`fail-02-ip-badge-error-tooltip.png`) or after opening Advanced (`fail-03-proxy-status-table.png`). Relaunch is hidden under right-click reload (`happy-10b-cell-reload-menu-closeup.png`) or overflow (`happy-11b-cell-overflow-menu-closeup.png`). | Cold first-timer; Daily power user | Visibility of system status; Help users recognize, diagnose, and recover from errors; Recognition rather than recall | major | medium | high | Render short failure text in the cell badge (`Auth failed`, `Timed out`) and add an inline recovery action such as `Relaunch` or `Fix proxy` on failed chrome/table rows. In Advanced, expose `Relaunch dead (2)` as a visible button when dead proxies exist, not only inside a menu. |
| Invalid proxy edits can coexist with stale verified IP/status. In `fail-07b-table-invalid-proxies.png`, red invalid proxy values such as `not-a-proxy` and `just some words` still appear beside prior `203.0.113.7` and `Verified` status in some rows. That mixed signal can make a bad proxy set look vetted. | Cold first-timer; Daily power user | Error prevention; Visibility of system status | major | medium | high | Clear or mark verification stale whenever the table proxy text differs from the launched proxy. Invalid input should override stale status with `Invalid format` in the Proxy Status column, and the old IP should move behind a `last verified` label if retained at all. |
| The two `Proxies` surfaces have different capabilities but the same name. `happy-03-proxies-popover.png` has only a quick textarea; `fail-07-import-malformed-test.png` shows Advanced `Proxies` with Pools, Save as, Import/Export, and Test. A user who starts in the quick path cannot save or pre-test the pasted set there, which slows the "save vetted proxy set" task. | Cold first-timer; Daily power user | Consistency and standards; Recognition rather than recall | major | medium | high | Either share the same proxy-pool/test controls in both proxy popovers, or rename/scope them: `Quick proxies` in the launch bar and `Proxy pools/import` in Advanced. Add a bridge action from quick proxies: `Open in Advanced to test/save`. |
| Several core text inputs rely on placeholder, title, or visual table context rather than explicit programmatic labels. Source examples include the launch URL input (`AppShell.tsx`), launch-bar proxy textarea, Starter URL input, Open URL List textarea, Advanced import textareas, and per-row proxy/URL inputs (`ProxyTable.tsx`). This is a source-level accessibility issue for the same cold-start proxy/URL task. | Cold first-timer | Recognition rather than recall; Consistency and standards | major | medium | high | Add persistent labels via `Field`, `aria-label`, or `aria-labelledby`: `Launch URL`, `Quick proxy list`, `Proxy import list`, `Slot 3 proxy`, `Slot 3 URL`, etc. Do not depend on placeholder text as the accessible name. |
| The single-cell reload/relaunch menu has no visible dropdown affordance and advertises "right-click for more." `happy-09b-cell-chrome-verified-closeup.png` shows a reload icon only; `happy-10b-cell-reload-menu-closeup.png` reveals important relaunch and clear-cookie actions after right-click. This is especially costly when relaunching one dead proxy. Keyboard access to this menu needs live verification. | Daily power user | Recognition rather than recall; Flexibility and efficiency of use | major | medium | medium | Use a real split button or visible chevron for reload/relaunch in cell chrome and table rows. Add `aria-haspopup="menu"` / explicit labels such as `Reload options for cell 2`, and document/implement keyboard opening. |
| The 30-cell table adds non-action status stops into the keyboard path. Source sets `tabIndex={0}` on every Proxy Status label and Browser status row (`ProxyTable.tsx`), which can add 60 extra stops at 30 slots before counting inputs/actions. Static screenshots cannot prove tab order behavior, but source shows the focusable elements. | Daily power user | Flexibility and efficiency of use; Aesthetic and minimalist design | minor | small | medium | Keep status text readable to assistive tech without adding every status as a tab stop. Use row-level details, `aria-describedby`, or focus only statuses that have actionable error details. Needs live keyboard verification after change. |
| Column resize/reorder is pointer-first and lacks an obvious keyboard equivalent. `happy-15b-slot-table-closeup.png` shows draggable/resizable table headers, and source uses pointer/drag handlers plus a title-only resize span. This matters less than launch/verification, but it affects daily users customizing dense tables. | Daily power user | Flexibility and efficiency of use; Consistency and standards | minor | medium | high | Add column actions to the View -> Table columns menu or header menu: move left/right, reset width, hide column. Give resize handles a role/name only if they become keyboard-operable. |

## Red-Team Cull: Considered, Dropped

| Dropped item | Reason |
|---|---|
| Blank live-cell page bodies | Explicitly excluded by the prompt and manifest; caused by `WebContentsView` capture, not Panoptly chrome. |
| "The app is too dense" as a general complaint | The target users are technical and the 12/30-cell screenshots show density that serves the workflow. Findings above only flag density when it hides state, slows frequent action, or creates ambiguity. |
| Mirror `Lead` pills are too small | The visual target is small in `happy-12-mirror-mode.png`, but the source gives each button a slot-specific aria label. Static shots do not show actual handoff speed or misclick rate. Needs live verification before scoring. |
| Close All confirmation is insufficient | `fail-04-close-all-confirm.png` shows a clear two-click armed state with a warning icon and `Confirm Close`; no screenshot evidence that users would accidentally complete it. |
| Parked drawer is too dense | `happy-14-parked-drawer.png` has clear columns and per-row `Remount`/destroy controls. No captured friction for the reviewed tasks. |
| 30-cell tiles are too small to inspect page content | Page bodies are out of scope for these shots, and the product intentionally supports bulk overview. No chrome-specific defect is visible solely from tile size. |
| Light theme contrast failure | `theme-01-config-panel-light.png`, `theme-02-empty-grid-light.png`, `theme-03-live-grid-light.png`, and `theme-04-settings-light.png` do not provide enough evidence of a concrete readability failure. |
| Restore-on-startup default mismatch from the Settings screenshot | The harness seeded `restoreOnStartup: false`; this screenshot should not be used to judge the product default. The behavioral mismatch is already tracked in `qa/coverage-map.md`, outside this visual pass. |
| Help text says `Quick Launch` while the button says `Launch` | Source shows the wording mismatch in `HelpDialog.tsx`, but the Help dialog is not captured in `qa/ux-screens/`. Keep it as a coverage gap unless a future screenshot proves user-facing confusion. |
