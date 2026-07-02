# Panoptly UI/UX audit — 00 · Stack & complete UI inventory

Audit branch: `qa/ux-audit` (off `design/sync-to-implementation`). Date: 2026-07-01.
Method: full renderer code read + the **built app run locally** (offline, stub IP-echo + content servers, same harness pattern as the E2E suite). 68 screenshots of every reachable state in **both themes** are in [screenshots/](screenshots/) (`_manifest.json` lists them). Live cell *bodies* are native `WebContentsView`s and never appear in renderer screenshots; everything else is the real rendered UI.

---

## Stack (what recommendations must fit)

| Layer | Technology |
|---|---|
| Shell | Electron 42 (frameless window, custom window controls), electron-vite / Vite 6 |
| UI | React 18 + TypeScript (strict) |
| Headless components | Radix UI primitives (Dialog, DropdownMenu, Popover, Select, Tooltip, Switch, Slider, Checkbox, RadioGroup, ToggleGroup, Tabs*) wrapped in a local kit at `src/renderer/src/ui/` |
| Styling | Plain **global CSS with BEM class names**, one `.css` file per component, over **design-token CSS custom properties** in [tokens.css](../src/renderer/src/theme/tokens.css) (canonical `--color-*`/`--space-*`/`--text-*` set + a legacy bridge: `--page`, `--chrome`, `--dim`, `--accent`…). Dark default, light via `<html data-theme="light">` |
| Icons | `lucide-react` via a semantic registry ([ui/icons/index.ts](../src/renderer/src/ui/icons/index.ts)) — never imported directly |
| Fonts | System UI stack + IBM Plex Mono (bundled via @fontsource) |
| Toasts | Custom store + renderer ([toast/Toaster.tsx](../src/renderer/src/toast/Toaster.tsx)) |
| Architecture constraint | Main process owns every browser cell; the renderer is chrome only, talking over IPC (`window.panoptly.*`). **Native cell views composite above the DOM**, so any overlay (menu, dialog, popover) must hide the cells while open — this shapes several UX behaviors (cells blink out under menus). |

Note for recommendations: no Tailwind, no CSS-in-JS, no component library skins. Fixes should be expressed as BEM class + token changes, Radix props, or small component edits.

\* `Tabs` and `Textarea` exist in the kit but are currently unused by the app.

---

## 1. Views (main content area)

| View | What it is | Source |
|---|---|---|
| **Grid** (default) | Packed browser tiles + trailing empty pads; lead pad carries "+ Add cell". Sizing modes **Fit / Pages / Snap-scroll** × direction. Solo = one cell fills the grid (overlay state, Esc exits) | [CellGrid.tsx](../src/renderer/src/cells/CellGrid.tsx), [useGridSizing.ts](../src/renderer/src/hooks/useGridSizing.ts) |
| **Split** | Table pane over the live grid, draggable/keyboard divider (15–85%) | [App.tsx](../src/renderer/src/App.tsx) ~L1023–1088 |
| **Table** | Full-area table, one row per cell, 15 columns (2 hidden by default), inline edit of Label/Proxy/URL | [TableView.tsx](../src/renderer/src/table/TableView.tsx) |
| Launch splash | Pre-React wordmark + spinner, min 2500 ms | [index.html](../src/renderer/index.html) L85–88, [main.tsx](../src/renderer/src/main.tsx) |

Switched by a 3-segment control in the view bar. First run pins Grid. `viewMode`, split ratio, panel sizes all persist.

## 2. App chrome

**Toolbar (52px), left → right** — [Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx): brand/workspace menu button (`● Untitled ⌄`) · **Launch** split-button (primary; chevron menu) · 3 icon-only batch buttons (Verify all / Reload-all⇄Cancel / Mute-all) · **Search cells…** (hero, flex-grows) · **Emul** pill (device/viewport/location popover) · **Mirror** pill (+ ← → nav while on) · Settings gear · Full-screen · window controls.

**View bar (36px)** — [ViewBar.tsx](../src/renderer/src/shell/viewbar/ViewBar.tsx): Grid/Split/Table segmented · **Export…** (context-aware: results in Table view, workspace elsewhere) · **⊞ Fit ⌄** grid-sizing popover (hidden in Table) · **Filter ⌄** popover · committed-search scope chip (`⌕ N of M ✕`) · **Columns ⌄** (hidden in Grid) · **Select** toggle · spacer · status legend (always-on counts: Live/Loading/Idle/Dead/Crashed + conditional Proxy fail/Leak/parked) · ⓘ legend dialog.

**Bottom status bar (28px)** — [BottomStatusBar.tsx](../src/renderer/src/shell/statusbar/BottomStatusBar.tsx): "Memory **N[/cap]** running ⌃" governor button (+ 22px expand row) · "Relaunch N failed" (conditional) · "Fail-closed/Fail-open" chip · "WebRTC guard on/off" chip · CPU % · RAM MB + budget bar.

**Bulk action bar (50px, Select mode)** — [BulkActionBar.tsx](../src/renderer/src/shell/statusbar/BulkActionBar.tsx): "N selected" · quick-picks `pick: All Live Dead Crashed Muted` · Reload / Mute / Verify / Park / **Close** (danger) / **Done**.

**Left rail (collapsible, 212px default)** — [WorkspaceRail.tsx](../src/renderer/src/shell/rail/WorkspaceRail.tsx): header "Workspace" + collapse · **Workspace section** (menu: New session / Save / Save As… / Open Workspace… / saved-workspace list; inline "Save current as…" name field) · **Proxy pools section** (pool rows w/ colored dot + count + hover-delete; "New pool…" inline field; empty state "No saved pools yet."). Collapsed = 26px reopen strip.

**Right inspector (collapsible, 304px default)** — [Inspector.tsx](../src/renderer/src/shell/inspector/Inspector.tsx), 4 states:
- *Empty*: "Click a live cell to inspect its page, proxy, and identity."
- *Placeholder* (no-URL cell): `#N` + NO URL pill, editable name, Live page (URL input launches), optional Proxy.
- *Parked*: `#N` + PARKED pill, name, park reason, Activate/Delete.
- *Live* ([LiveView.tsx](../src/renderer/src/shell/inspector/LiveView.tsx)): `#N` + status pill (+LEADER/SYNC) · name · nav row (back/forward/reload+menu | solo/mute/park/close) · mirror control ("Start mirror from this cell" full-width primary / leading strip / "Promote to leader") · **Live page** (editable URL + title) · **Proxy verification** (state box WORKING/DIRECT/REAL IP EXPOSED/DOWN/VERIFYING… + ⓘ, Exit IP/Geo/Latency rows, ✓/✕ check list) · **Proxy** (+Edit) · **Identity & emulation** (Device/Viewport/Zoom/Location dropdowns w/ override marks, WebRTC guard) · **Session & resources** (Mode, CPU/RAM meters).

Both side panels have `role="separator"` drag+keyboard resizers.

## 3. Dialogs & sheets (11 renderer + native)

| Dialog | Trigger(s) | Contents (abridged) |
|---|---|---|
| **Settings** (720w) | gear; native File ▸ Settings… Ctrl+, | Single scroll column, 8 sections: Appearance (theme, applies live) · Defaults (Default URL, density, session mode, grid size, label modes, restore-on-startup) · Launch (concurrency, delay) · Privacy (WebRTC guard, clear cookies, block images, enforcement warnings, direct-fallback DANGER) · Crash recovery · Memory governor (4 sliders) · Verification endpoint · Credential store status. Footer Cancel / Save settings |
| **Help / user guide** (760w) | F1, app menu, Settings link | 14-section scrollable guide |
| **Launch from list** sheet (1240w) | **Launch** button; starter cards 1–2 | GRID row (Keep current / R×C + steppers) · three line-numbered paste columns **Labels · URLs · Proxies** (pre-filled from current grid) · drag divider · sortable 7-col preview table w/ per-row status chips · footer summary + Verify proxies / Clear all / Cancel / **Apply** |
| **Welcome starter** (680w) | app-menu "New session" (NOT auto on first run) | 2×2 cards: Same URL · all cells (accent) / Import list / Set up proxies first (RECOMMENDED) / Start blank |
| **Reset grid?** (440w) | Launch chevron ▸ Reset grid… | confirm; Cancel / danger Reset grid |
| **Export Workspace / Save Workspace As** (480w) | app menu, rail menu, ViewBar Export…, native File | grouped field chips (Nicknames/URLs/Proxies/Passwords⚠/Emulation/Session mode/App settings) + cleartext warning + "N cells × M fields" preview |
| **Export Results** (460w) | app menu, ViewBar Export… (Table), native File | column checkboxes ×8, "Only live cells", CSV/TSV/JSON radio, Save to file… |
| **Re-enter proxy passwords** (520w) | main push after restoring a shared workspace | per-proxy password inputs, Skip / Save passwords |
| **Edit proxy (cell N)** (460w) | inspector Proxy ▸ Edit | mono input + validation + "Saving relaunches this cell…" |
| **Status legend** (480w) | view-bar ⓘ | Browser status meanings ×7 + Session ×2 |
| **Columns** (360w) | ViewBar Columns ⌄ | drag-reorder + click-toggle rows, Reset to defaults / Done |
| Native dialogs | main process | Save As/Export/Open file pickers, parked-cells "Continue?" messageBox, 6 error boxes (save/export/load failures) |

## 4. Menus & popovers

- **Brand app menu** (toolbar): Workspace label · New session · Save Ctrl+S · Save As… · Open Workspace… ─ Export Workspace… · Export Results… · Copy exit IPs Ctrl+Shift+I ─ View label · ☑ Cell address bars · ☑ Proxy labels · Full screen ─ Help · Quit (danger).
- **Launch chevron menu**: Activate parked (N) · Delete parked (N) ─ Reset grid… (danger).
- **Rail workspace menu**: New session · Save · Save As… · Open Workspace… · [Saved workspaces list].
- **Native application menu** (also exists, [main/index.ts](../src/main/index.ts) L844–1021): File / Cells / Layout (grid presets Ctrl+1/2/3/6) / View / Help.
- **Popovers**: Emulation (render mode, viewport width select+custom, location select ×24 cities) · Grid sizing (col/row steppers, 3 mode cards, direction) · Filter (status chips + 4 text facets) · Search dropdown (tips → results ×7 + "+N more", keyhints footer).
- **Inspector value menus**: Reload options (5 items) · Device · Viewport · Zoom · Location.
- **GridPager** (Pages mode): per-page segments + prev/next + "P / N" live count, right rail or bottom strip.

## 5. Per-cell UI (the tile)

- **Tile states**: `live` / `placeholder` ("NO URL SET / click URL to add one") / `parked` (host + reason + Activate/Delete card) / `empty pad` ("EMPTY"; lead pad "+ Add cell") / crashed overlay ("This cell crashed" + retry copy + Reload). Rings: focused/inspected (accent), bulk-selected, mirror leader (solid) / follower (dashed), leak alert (red).
- **Chrome strip (28px)**: status dot (pulse for live/loading; ⏸ when parked) · name (label → frozen default `#`/dash) · LEADER/SYNC badge · leak badge (loud red `⚠ ip` w/ enforcement, else quiet amber `ip`) · 5 icon actions: Reload ⇄Stop, Solo, Mute, Park, Close.
- **Footer (22px)**: `CC City` geo (or Proxy down/Parked/Verifying…/No location) · MUTE badge · exit-IP copy button (red-tinted when direct) · MOB/DSK badge.
- **Table row equivalent**: 15 columns (#, Status, Result, Label, Proxy, Type, Exit IP, Geo, City, Latency, Proxy status, URL, RAM†, CPU†, Actions) — † hidden by default; Label/Proxy/URL inline-editable; parked rows get Activate/Delete.

## 6. States catalogue (empty / loading / error / confirm / toast)

- **Empty**: empty grid pads; placeholder "NO URL SET"; inspector empty; inspector "No proxy on this cell."; rail "No saved pools yet."; search no-match; table no-match (text filter only); import preview empty prompt; empty table = header + "+ Add cell" row only.
- **Loading**: splash; loading dot pulse; toolbar reload→cancel with progress tooltip; VERIFYING…/CHECKING (inspector box, footer, table pill); import Verifying… button; toast `loading` kind; CPU/RAM meters.
- **Error/warning**: crashed overlay (3 message variants); native Chromium error page for load failures; proxy failure labels (Timed out / Auth failed / HTTP n / Unreachable / Failed) + long guidance strings; leak signalling (loud/quiet badge, red ring, legend "Leak", inspector REAL IP EXPOSED, table LEAK pill); DOWN verify box; proxy-edit inline validation; cleartext-password warning; cred-store-unavailable notices; 6 native error boxes; ~48 load-error catalog entries ([loadErrorCatalog.ts](../src/shared/loadErrorCatalog.ts)).
- **Confirms**: Reset grid dialog; native "N parked cells will be saved as parked. Continue?". **Not confirmed**: bulk Close, cell ✕, parked Delete, pool delete (see audit findings).
- **Toasts (17)**: governor parked / high memory / launched-without-proxy / pool guidance / no verified IPs / copied N IPs / muted (+Undo) / unmuted / no data to export / exported (+Show in folder) / opened-workspace / saved-workspace / loaded-pool / pool-error / saved-pool / 2 startup notices (settings unreadable, creds reset).

## 7. Keyboard shortcuts

Native: Ctrl+S / Ctrl+Shift+S / Ctrl+O · Ctrl+Shift+I copy IPs · Ctrl+, settings · Ctrl+Shift+E verify all · Ctrl+Shift+R reload all · Ctrl+Shift+F5 hard reload · Ctrl+1/2/3/6 grid presets (1×1, **2×2 default**, 3×4, 5×6) · F1 guide · zoom/fullscreen/devtools roles.
Renderer: Ctrl+Enter add cell · Ctrl+Shift+Enter add row · Alt+1–9 focus cell N · arrows/Home/End roving grid focus · arrows/PageUp/Down page-flip or snap-step · Esc (solo, search, dialogs, inline edits) · Enter (commit search/URL/rename/table edit/name fields/custom viewport) · separator keys on all three resizers.

## 8. Dead / vestigial UI found (wired-off or unreachable)

These exist in code but cannot be reached or do nothing — each is also a finding in the audit files:

1. Empty-slot hint "Use the Launch button in the top bar to add cells" — permanently gated off (`showHint={false}`, [CellGrid.tsx](../src/renderer/src/cells/CellGrid.tsx) ~L214).
2. **Default URL setting** — stored/sanitized but no code ever reads it to prefill anything (the "launch bar" it mentions was removed).
3. `proxyText` "launch box" state — pools read/write it, but **no input surface renders it** (see RAIL-01, Blocker).
4. "View ▸ Cell label" mode (`cellLabel` state) — no setter UI exists; comment references a menu item that isn't in any menu.
5. `GRID_PRESETS` list ([gridPresets.ts](../src/renderer/src/lib/gridPresets.ts)) — only tests reference it; the README's "preset picker with Custom…" doesn't exist (presets live only in the native Layout menu).
6. Settings `initialTab='performance'` deep-link — implemented but no caller passes it.
7. Legacy config-panel drag/resize path (`startDrag`/`nudgePanel` in App.tsx) — no longer affects layout.
8. `window.showMenu` IPC, `MenuId` hover-switch plumbing beyond 2 menus, `Tabs`/`Textarea`/`MenuSub` primitives, `ClearFilterIcon`/`ResetIcon` — exported, unused.
9. CellChrome reload button flips tooltip to "Stop" while loading but still calls plain reload — the stop behavior doesn't exist ([CellChrome.tsx](../src/renderer/src/cells/CellChrome.tsx) L113–117).

## 9. Coverage verification

- Code: every file under `src/renderer/src/` was read by the audit (components, hooks, lib, ui, css), plus main-process menus/dialogs and shared copy catalogs.
- Runtime: 68/68 planned state captures succeeded — see [screenshots/_manifest.json](screenshots/_manifest.json). States I could **not** stage live (audited from code only): Re-enter proxy passwords dialog (needs a cred-stripped workspace restore), crashed-cell overlay (needs a renderer kill), memory-governor parked card variants, macOS traffic lights, and true proxy DOWN verification (my offline stub is loopback, which Chromium exempts from proxying — the captured "REAL IP EXPOSED" state is a harness artifact, useful for reviewing leak visuals but not a product bug).
- Audit files: [01-navigation.md](01-navigation.md) · [02-screens/](02-screens/) · [03-components.md](03-components.md) · [04-visual-design.md](04-visual-design.md) · [05-copy.md](05-copy.md) · [06-accessibility.md](06-accessibility.md) · [SUMMARY.md](SUMMARY.md) · [DECISIONS.md](DECISIONS.md) · [QUESTIONS.md](QUESTIONS.md) · [mockups/](mockups/)
