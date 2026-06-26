# Panoptly Workspace — UI Kit

High-fidelity, click-through-fidelity recreations of the Panoptly desktop application's real views. Each screen is a self-contained HTML file built from the design-system tokens and the component vocabulary, sized to the app's native **1400×860** window (1440×900 frame). Open any file directly in a browser.

These are *recreations of the existing product*, not new designs — use them as the visual source of truth when building or extending Panoptly.

## Screens

| File | View | Shows |
|------|------|-------|
| `index.html` | **Workspace (grid)** | The default view — 16 cells in a 4×4 grid across every status (live, loading, idle, dead, crashed, mirror leader/follower, muted), left rail (pools + parked), scope bar, toolbar, right inspector. The starting point. |
| `table-view.html` | **Table view** | Dense sortable/inspectable rows — status, request result, nickname, proxy, type, exit IP, geo, latency, CPU/RAM meters, quick actions. |
| `split-view.html` | **Split view** | Table on top + grid below, separated by a draggable horizontal divider (the `◫ Split` view mode). Both panes share the rail, inspector, and status bar. |
| `solo-view.html` | **Solo view** | A single cell expanded full-screen with browser chrome (identity, proxy, back/forward/reload, URL bar, live status); the page area is the live-window placeholder. |
| `search-dropdown.html` | **Search dropdown** | The toolbar search → live-filter dropdown in all three states (focused/empty tips, typing results with match highlighting + scope badge, no-match) plus an interactions reference. |
| `select-mode.html` | **Select mode** | Grid with the bulk-action bar docked at the bottom — selection count, quick-pick chips (All/Live/Dead/None), bulk Reload/Hard-reload/Verify/Assign-proxy/Park/Close. Selected cells show an accent checkbox + ring; unselected cells dim. |
| `import-sheet.html` | **Launch / import** | The paste-a-list launch sheet over the dimmed workspace — toolbar (grid mode + live → N×M chip), three line-numbered paste columns (Labels · Proxies · URLs) with resize handles + header tooltips, parsed preview table (# · Label · Proxy · URL · Type · Geo · Status), and the footer summary + **Verify proxies** action (shown post-verify with live/slow/unreachable statuses). *(Grow-to-fit / over-capacity policy removed — grid size is now a per-screen window, never a cap.)* |
| `grid-picker.html` | **Grid size** | Modal for setting the cell grid — **Auto fit** (cell count input + best-fit chip) and **R × C** (manual cols × rows inputs), saved presets with delete, ⊞ Save as preset, Apply grid. |
| `grid-sizing-dropdown.html` | **Grid sizing & scroll** | The `▦ Fit ▾` dropdown — the three whole-cell viewing modes (**Fit / Pages / Snap-scroll**), the Direction toggle (↓ Vertical / → Horizontal = reading order), the axis-following **page-scrollbar** (right rail vertical / bottom strip horizontal, chevrons grouped with the count), trailing **EMPTY** tiles, and how each mode lays out. **Supersedes free-resize/scroll**; see `../../grid-sizing-redesign.md`. |
| `grid-shrink-confirm.html` | **Shrink confirm** *(removed)* | ⚠️ Legacy reference only — this flow no longer exists. Grid size is now a per-screen window (cells page/scroll, never auto-parked), so shrinking the grid never orphans cells. Kept for history; do not build. |
| `column-visibility.html` | **Columns** | Table-column show/hide and drag-to-reorder panel — ⠿ grip, checkbox, label, "visible" badge, Reset to default, Done. |
| `workspaces.html` | **Workspaces** | Workspace manager — New workspace / New window / Import file actions, named workspace list (current highlighted, others with ⧉ and ✕), Export/Share + Duplicate cards, missing-credentials warning banner. |
| `status-legend.html` | **Cell states** | All 7 cell states (Live · Loading · Idle · Dead · Crashed · Parked · ⚠ Direct) with dot, name, description, plus Persistent ⚷ / Ephemeral ◌ session-type legend at the bottom. |
| `new-pool.html` | **New proxy pool** | Create a named proxy pool — pool name input, default proxy type segmented control (HTTP/HTTPS/SOCKS4/SOCKS5), proxies paste textarea with line count, credential-store footnote. |
| `export-data.html` | **Export cell data** | Results-table export — format (CSV/TSV/JSON), scope (All/Live/Selected), column chip toggles, row × column preview, plaintext-credentials warning, Reveal in Finder. |
| `missing-credentials.html` | **Missing credentials** | Re-enter proxy passwords for a shared workspace — per-proxy password inputs with Show toggle, system-credential-store reassurance banner, Keep parked / Save & restore CTAs. |
| `no-url-cell.html` | **No-URL cell state** | The dormant cell state for a cell with no URL assigned — in-grid context, the dashed ⊘ "NO URL SET" grid tile, the inspector LIVE PAGE placeholder ("No URL — click to set one" / "New tab — no page loaded"), the idle-vs-no-URL distinction, and why it isn't `about:blank`. |
| `settings.html` | **Settings** | Full settings modal — defaults, launch tuning, privacy toggles (incl. the DANGER direct-fallback), crash recovery, memory governor, verification endpoint. |
| `onboarding.html` | **Onboarding** | First-run welcome with the four start paths + credential-store guarantee. |
| `export-workspace.html` | **Export workspace** | Export modal with field pickers and the green "passwords excluded" credential reassurance. |
| `light-theme.html` | **Workspace · Light** | The grid view rendered in the light theme (`data-theme="light"`), to validate the light token set end-to-end. |

*The three view modes (`⊞ Grid` / `◫ Split` / `☰ Table`) are selected from the segmented control at the left of the scope bar; the `⛶ Fit ▾` button beside the grid presets opens grid-sizing & scroll modes.*

## Notes
- Screens are intentionally static (no JS interactivity) — they are pixel-fidelity references, not the live app.
- Colors/spacing/type all trace back to `../../tokens/` via the design-system values; the light-theme screen demonstrates the `data-theme="light"` remap.
- For the click-by-click behavior of every control in these screens, see `../../interaction-map.md`; for the functional spec, `../../engineering-handoff.md`.
