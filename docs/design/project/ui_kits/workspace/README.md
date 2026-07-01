# Panoptly Workspace — UI Kit

High-fidelity, click-through-fidelity recreations of the Panoptly desktop application's real views. Each
screen is a self-contained HTML file built from the design-system tokens and the component vocabulary. Open
any file directly in a browser.

These are *recreations of the current shipped product*, reconciled against the React implementation — use
them as the visual source of truth when building or extending Panoptly. Icons are the app's **Lucide**
semantic set (inline SVGs), not the retired Unicode-glyph convention.

## Screens

| File | View | Shows |
|------|------|-------|
| `index.html` | **Workspace (grid)** | The default view — a grid of cells across every status (live, loading, idle, dead/Error, crashed, mirror LEADER/follower, muted, and a leak cell), the toolbar (brand menu, Launch split button, icon-only batch ops, Emul/Mirror pills), the **View Bar** (Grid/Split/Table + grid-sizing + Select + the inline status legend with Leak/parked counts), the left rail, and the right inspector. The starting point. |
| `table-view.html` | **Table view** | Dense sortable rows — Browser status, URL, proxy-status badge (VERIFIED/LEAK/DOWN/CHECKING/DIRECT), latency, geo, exit IP, device, page title, and Lucide row actions; a parked row with Activate/Delete. |
| `split-view.html` | **Split view** | Table pane on top + cell grid below, separated by a draggable horizontal divider. Both panes share the rail, inspector, and status bar. |
| `solo-view.html` | **Solo view** | A single cell full-screen with browser chrome (identity, proxy, back/forward/reload, URL bar, live status); the page area is the live-window placeholder. |
| `inspector.html` | **Inspector** | The right inspector across states — a Live cell with the **Proxy verification** block in all five states (WORKING / DIRECT / REAL IP EXPOSED / DOWN / VERIFYING…) plus the ⓘ explainer, the Live page / Proxy / Identity & emulation / Session & resources sections, and the Placeholder / Parked / empty states. |
| `search-dropdown.html` | **Search dropdown** | The toolbar search → live-filter dropdown: empty (field chips + Try examples), typing (result rows + match badges + "N of M cells"), and no-match, plus the footer KeyHints. |
| `select-mode.html` | **Select mode** | Grid with the bulk-action bar docked above the status bar — selection count, quick-pick (All/Live/Dead/Crashed/Muted), and bulk Reload/Mute/Verify/Park/Close + Done. Selected cells show an accent checkbox + ring; unselected dim. |
| `import-sheet.html` | **Launch from list** | The paste-a-list launch sheet — GRID mode (Keep current / R × C + per-screen chip), three line-numbered paste columns (Labels · URLs · Proxies) with header tooltips, the parsed preview table (# · LABEL · URL · PROXY · TYPE · GEO · STATUS), and the footer summary + **Verify proxies** action. |
| `grid-sizing-dropdown.html` | **Grid sizing & scroll** | The View-Bar `Fit ▾` dropdown — the three whole-cell viewing modes (**Fit / Pages / Snap-scroll**), Columns/Rows steppers, and the Direction toggle (Vertical / Horizontal). See `../../grid-sizing-redesign.md`. |
| `grid-picker.html` | **Grid picker** | The Custom… modal — **Auto fit** (cell-count → best fit) or **R × C** (manual cols × rows), saved presets, Apply. Sets the per-screen window (never orphans cells). |
| `column-visibility.html` | **Columns** | Table-column show/hide + drag-to-reorder — grip, checkbox, label, Reset to default, Done. |
| `status-legend.html` | **Status legend** | All cell states (Live · Loading · Idle · Dead · Crashed · Parked · Direct/leak) with dot + description, plus the Persistent / Ephemeral session legend. |
| `onboarding.html` | **Onboarding (Starter)** | First-run welcome with the four start paths — Same URL · all cells / Import list / Set up proxies first (RECOMMENDED) / Start blank — and the credential-store guarantee. |
| `settings.html` | **Settings** | Full settings modal — Appearance, Defaults, Launch, Privacy (incl. the DANGER direct-fallback), Crash recovery, Memory governor, Verification endpoint, Credential store, user-guide link. |
| `export-data.html` | **Export Results** | Results-table export — column checkboxes, Only-live-cells, Format (CSV/TSV/JSON), the cleartext-credentials warning, Save to file…. |
| `export-workspace.html` | **Export Workspace** | Workspace export — grouped chip toggles (Cells & layout / App settings), the red **Passwords** DANGER chip + cleartext warning, preview line. |
| `missing-credentials.html` | **Missing credentials** | Re-enter proxy passwords for a shared workspace — per-proxy password inputs, credential-store note, Skip / Save passwords. |
| `proxy-edit.html` | **Edit proxy** | The single-field proxy editor for a cell — mono input, format hint, error, Cancel / Save & relaunch. |
| `reset-grid.html` | **Reset grid** | The Launch-menu → Reset grid confirm — closes every cell, leaves everything else untouched; Cancel / Reset grid (danger). |
| `workspaces.html` | **Workspace menu** | The toolbar workspace brand menu — New session, Save / Save As…, Open…, Export Workspace… / Export Results…, and the utility actions. |
| `no-url-cell.html` | **No-URL cell state** | The dormant cell with no URL assigned — the dashed "NO URL SET" tile, the inspector Live-page placeholder, and how it differs from idle. |
| `light-theme.html` | **Workspace · Light** | The grid view rendered in the light theme (`data-theme="light"`), validating the light token set end-to-end. |
| `grid-shrink-confirm.html` | **Removed flow** | Reference note: this confirm no longer exists — the grid is a per-screen window that never orphans cells. The only destructive grid dialog is **Reset grid** (`reset-grid.html`). |

*The three view modes (Grid / Split / Table) are the segmented control at the left of the View Bar; the
grid-sizing pill beside it opens the sizing & scroll modes.*

## Notes
- Screens are intentionally static (no JS interactivity) — pixel-fidelity references, not the live app.
- Colors/spacing/type trace back to `../../tokens/`; the light-theme screen demonstrates the
  `data-theme="light"` remap.
- For the click-by-click behavior of every control, see `../../interaction-map.md`; for the functional
  spec, `../../engineering-handoff.md`.
