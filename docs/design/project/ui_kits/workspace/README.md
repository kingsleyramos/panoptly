# Panoptly Workspace — UI Kit

High-fidelity, click-through-fidelity recreations of the Panoptly desktop application's real views. Each screen is a self-contained HTML file built from the design-system tokens and the component vocabulary, sized to the app's native **1400×860** window (1440×900 frame). Open any file directly in a browser.

These are *recreations of the existing product*, not new designs — use them as the visual source of truth when building or extending Panoptly.

## Screens

| File | View | Shows |
|------|------|-------|
| `index.html` | **Workspace (grid)** | The default view — 16 cells in a 4×4 grid across every status (live, loading, idle, dead, crashed, mirror leader/follower, muted), left rail (pools + parked), scope bar, toolbar, right inspector. The starting point. |
| `table-view.html` | **Table view** | Dense sortable/inspectable rows — status, request result, nickname, proxy, type, exit IP, geo, latency, CPU/RAM meters, quick actions. |
| `solo-view.html` | **Solo view** | A single cell full-screen as a real browser (chrome bar: identity, proxy, nav, URL, live status) rendering an actual seller-dashboard page. |
| `select-mode.html` | **Select mode** | Grid with the bulk-action bar docked at the bottom — selection count, quick-pick chips, bulk reload/mute/verify/park/close. |
| `import-sheet.html` | **Launch / import** | The paste-a-list launch sheet over the dimmed workspace — paste area, grid sizing, overflow policy, parsed preview, fail-closed note. |
| `settings.html` | **Settings** | Full settings modal — defaults, launch tuning, privacy toggles (incl. the DANGER direct-fallback), crash recovery, memory governor, verification endpoint. |
| `onboarding.html` | **Onboarding** | First-run welcome with the four start paths + credential-store guarantee. |
| `export-workspace.html` | **Export workspace** | Export modal with field pickers and the green "passwords excluded" credential reassurance. |
| `light-theme.html` | **Workspace · Light** | The grid view rendered in the light theme (`data-theme="light"`), to validate the light token set end-to-end. |

## Notes
- Screens are intentionally static (no JS interactivity) — they are pixel-fidelity references, not the live app.
- Colors/spacing/type all trace back to `../../tokens/` via the design-system values; the light-theme screen demonstrates the `data-theme="light"` remap.
- For the click-by-click behavior of every control in these screens, see `../../interaction-map.md`; for the functional spec, `../../engineering-handoff.md`.
