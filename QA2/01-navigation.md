# 01 · Navigation & information architecture

Scope: toolbar, view bar, bottom status bar, left rail, right inspector (as chrome), all menus, and how features are distributed across them. Per-screen content issues live in [02-screens/](02-screens/).

The chrome is a solid frame: two-row top chrome, collapsible side panels with drag+keyboard resize, and one consistent bottom bar. The problems below are almost all about **where features live and whether the paths actually lead anywhere**, not about the frame itself.

---

### NAV-01 · Proxy pools are a dead end (the "launch box" they depend on doesn't exist)
- **Severity**: Blocker
- **Location**: [ProxyPoolsSection.tsx](../src/renderer/src/shell/rail/ProxyPoolsSection.tsx) L30–45; state owned in [App.tsx](../src/renderer/src/App.tsx) L123 (`proxyText`); starter card routing [App.tsx](../src/renderer/src/App.tsx) L613–619
- **Problem**: The rail's pool actions read and write a piece of state (`proxyText`, the old launch bar's text) that **no visible control renders anymore**. In practice: clicking a saved pool shows a toast "Loaded 5 proxies" and *nothing on screen changes* — the proxies go into invisible state that nothing consumes. Clicking "+ New pool…" and naming it always fails with "Add proxies to the launch box, then name the pool" — there is no launch box anywhere in the app. This is a fully broken loop, and the first-run starter's **RECOMMENDED** card ("Set up proxies first") routes brand-new users straight into it. Verified by code trace: the only consumers of `proxyText` are the pool section itself and localStorage persistence.
- **Recommendation** *(decided 2026-07-02, [Q3](QUESTIONS.md): approved, and the concept grows into **Launch presets**)*: replace proxy-only pools with named **Launch presets** — each preset stores all three columns (labels + proxies + URLs) — saved **inside the workspace file**, not the global `proxy-pools.json`. Concretely: (1) the rail section becomes "Launch presets"; clicking one opens the Launch sheet with all three columns filled from it; (2) the Launch sheet footer gains "Save as preset…" (snapshots the current columns under a name) and a "Load preset ▾" menu; (3) workspace schema gains `presets[]` (same password-stripping rules as cell proxies; export chip like the other fields); (4) migrate existing global pools into the workspace as proxy-only presets on first run; (5) delete the `proxyText`/`getSavedProxyText` plumbing and reword the starter card's toast to the working flow.
- **Effort**: M–L (grew with the preset scope; the dead-end removal itself is still M)

### NAV-02 · Two "workspace" menus with different contents
- **Severity**: Major
- **Location**: [Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx) L89–132 (brand menu) vs [WorkspaceSection.tsx](../src/renderer/src/shell/rail/WorkspaceSection.tsx) L51–80 (rail menu)
- **Problem**: The toolbar brand button and the rail's "Workspace" button both open a workspace menu, but they drifted: only the rail menu lists **saved workspaces** (the one-click reopen feature); only the brand menu has Export/Copy IPs/View toggles/Help/Quit. A user who learns "workspace things live under the title" never discovers saved workspaces, and vice versa. The rail button also always says "Workspace / N saved" while the brand shows the actual workspace name — two different identities for the same concept.
- **Recommendation**: Make the rail section a *list*, not a second menu: render saved workspaces as rows (like proxy pools) with click-to-open, keeping New/Save/Save As/Open in the brand menu only. Add the saved-workspaces list to the brand menu too if the rail is collapsed-by-default in future. One menu owns commands; the rail owns browsing/recency.
- **Effort**: M

### NAV-03 · Features that exist only in the invisible native menu (keyboard-only on Windows)
- **Severity**: Major
- **Location**: [src/main/index.ts](../src/main/index.ts) L844–1021 (application menu); frameless window = no visible menu bar on Windows
- **Problem**: The window is frameless, so on Windows the native application menu is never displayed — it exists only as an accelerator table. Anything that lives *only* there is effectively a hidden feature: the **grid presets** (Ctrl+1/2/3/6), zoom controls, and DevTools. A PM-level symptom: the README advertises a preset picker ("1×1 … 5×6, Custom…") that no in-window UI has; the `GRID_PRESETS` catalog in the renderer is referenced only by tests.
- **Recommendation**: Surface presets in the grid-sizing popover ([GridSizingControl.tsx](../src/renderer/src/shell/viewbar/GridSizingControl.tsx)) as a row of preset chips (1×1 · 2×2 · 3×4 · 4×5 · 5×6) above the steppers, sourced from `GRID_PRESETS` so tests, shortcuts, and UI share one list. Keep the native menu as the macOS/menu-bar path.
- **Effort**: S–M

### NAV-04 · One "Export…" button that silently changes meaning per view
- **Severity**: Major
- **Location**: [ViewBar.tsx](../src/renderer/src/shell/viewbar/ViewBar.tsx) L57–70
- **Problem**: The same view-bar button exports the **workspace** (config: proxies, URLs, credentials policy) in Grid/Split view but the **results table** (data) in Table view. Identical label, very different output and stakes; the only cue is a tooltip. A user who learned "Export… gives me the results CSV" in Table view will get a workspace JSON in Grid view (or vice versa), and may share a file containing proxy endpoints they never meant to share.
- **Recommendation**: Label it dynamically — `Export results…` in Table view, `Export workspace…` elsewhere (the strings already exist in the tooltips); or make it a small menu with both items always available. Keep both commands in the brand menu as today.
- **Effort**: S

### NAV-05 · Always-visible zero-count status legend is noise
- **Severity**: Minor
- **Location**: [StatusLegend.tsx](../src/renderer/src/shell/viewbar/StatusLegend.tsx) L8–41
- **Problem**: The view bar permanently shows five colored tallies — on an empty grid it reads "0 Live · 0 Loading · 0 Idle · 0 Dead · 0 Crashed", seven dots of color communicating nothing. It trains users to ignore the very area that later carries real alerts ("Leak", "Proxy fail").
- **Recommendation**: Render a tally only when its count > 0 (the code already does this for Proxy fail/Leak/parked — extend the same rule to the base five, always keeping Live visible as the anchor). Reserve the space with `min-width` to avoid layout shift.
- **Effort**: S

### NAV-06 · "Emul" — an abbreviation as a primary toolbar label
- **Severity**: Minor
- **Location**: [EmulationControl.tsx](../src/renderer/src/shell/topbar/EmulationControl.tsx) L46–47
- **Problem**: The pill reads `EMUL Auto ⌄`. "Emul" is not a word users know; the popover then mixes three distinct concepts (device class, viewport width, location spoof). First-time users cannot predict what's behind it.
- **Recommendation** *(PM review 2026-07-02: direction is to move Emulation **out of the top bar entirely** — destination pending, the review note was cut off; see [QUESTIONS.md](QUESTIONS.md) "Still open")*: candidates by fit: the **view bar** (emulation changes how cells render, same family as grid sizing), the **inspector's Identity & emulation section** (a "Global defaults" row above the per-cell overrides — one place for the whole concept), or **Settings ▸ Defaults**. Whatever the destination, keep one popover with the three labeled groups, and spell the trigger "Emulation" (or icon + current value), never "EMUL".
- **Effort**: S–M (depends on destination)

### NAV-07 · Toolbar hierarchy: search dominates, Launch competes with 3 unlabeled icons
- **Severity**: Minor
- **Location**: [Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx) L137–229, [appshell.css](../src/renderer/src/shell/appshell.css) (`.search` flex)
- **Problem**: The search field flex-grows to fill all slack (≈700–800px at 1600w) — the largest element in the app's chrome — while the actual primary action (Launch) is a small button, and the three batch operations next to it are icon-only. On an empty first-run grid, a giant "Search cells…" over zero cells is the most prominent affordance on screen (see [screenshots/00-first-run--dark.png](screenshots/00-first-run--dark.png)).
- **Recommendation** *(PM review 2026-07-02: approved with a twist — **center it like VS Code's command center**)*: give `.search` a `max-width` (~420px, near the `--w-search: 360px` token) and center it in the toolbar between the left command cluster and the right controls cluster (`.toolbar` becomes a 3-zone flex: left group · centered search with `margin-inline: auto` · right group); the freed slack stays part of the window-drag region on both sides. Mockup: [mockups/01-toolbar-hierarchy.html](mockups/01-toolbar-hierarchy.html) (updated to the centered layout).
- **Effort**: S

### NAV-08 · Security posture chips look inert and go nowhere
- **Severity**: Minor
- **Location**: [BottomStatusBar.tsx](../src/renderer/src/shell/statusbar/BottomStatusBar.tsx) L69–74
- **Problem**: "Fail-closed" and "WebRTC guard on" are plain text spans whose meaning is only in a hover tooltip, and clicking them does nothing. These are the app's two most important safety guarantees; a PM demoing the app can't answer "what does Fail-closed mean / where do I change it?" without hunting through Settings.
- **Recommendation**: Make each chip a button that opens Settings scrolled to Privacy — the deep-link mechanism already exists and is unused (`SettingsDialog initialTab`, currently only 'general'|'performance'; add 'privacy'). Add underline-on-hover so they read as interactive.
- **Effort**: S

### NAV-09 · "Memory 12 running" phrasing + hidden governor panel
- **Severity**: Minor
- **Location**: [BottomStatusBar.tsx](../src/renderer/src/shell/statusbar/BottomStatusBar.tsx) L44–61, 94–128
- **Problem**: The status-bar button reads "Memory **12** running" — it's counting *cells*, not memory, and the expandable governor detail behind it is discoverable only via an 11px chevron. Grammatically and semantically off, and the most useful governor info (why cells got parked, what the cap is) hides behind it.
- **Recommendation**: Reword to `Cells: 12 running` (governor on: `Cells: 12/16 running`). Keep the expand, but also surface governor state as a word: `· governor off`. Copy-only change in the same component.
- **Effort**: S

### NAV-10 · Inspector defaults open even with nothing to inspect
- **Severity**: Minor
- **Location**: [App.tsx](../src/renderer/src/App.tsx) L942–982; [Inspector.tsx](../src/renderer/src/shell/inspector/Inspector.tsx) L30–35
- **Problem**: On first run the right 304px column is an empty panel with one sentence ("Click a live cell to inspect…"). Combined with the 212px rail, 32% of a 1600px window is chrome before any cell exists. The empty inspector earns its place only after cells exist.
- **Recommendation**: Start the inspector collapsed until the first cell is focused (auto-expand on first focus; the collapse state + reopen strip already exist, so this is a `useSidePanels` default + one effect). Keep the user's explicit choice sticky afterwards.
- **Effort**: S

### NAV-11 · Mirror's toolbar cluster reflows neighbors when toggled
- **Severity**: Polish
- **Location**: [Toolbar.tsx](../src/renderer/src/shell/topbar/Toolbar.tsx) L243–273
- **Problem**: Turning Mirror on injects two icon buttons (mirror back/forward) into the toolbar, shifting the settings/fullscreen cluster; turning it off shifts back. Small repeated layout jump on a mode users toggle often.
- **Recommendation**: Reserve the 2-button width in `.toolbar__mirror-group` (fixed min-width) or move mirror-nav into the mirror pill's own popover.
- **Effort**: S

### NAV-12 · Collapsed side-panel strips are unlabeled slivers
- **Severity**: Polish
- **Location**: [RailReopenButton.tsx](../src/renderer/src/shell/rail/RailReopenButton.tsx), `InspectorReopenButton` in [InspectorParts.tsx](../src/renderer/src/shell/inspector/InspectorParts.tsx)
- **Problem**: When collapsed, each panel is a 26px strip with a lone chevron. Fine once learned, but there's no hint of *what* reopens (workspace? inspector?), and the strips are easy to miss entirely.
- **Recommendation**: Add a vertical micro-label (rotated `WORKSPACE` / `INSPECTOR`, 9–10px caps — the pattern the design's rail header already uses) and a tooltip. CSS-only plus a word of copy.
- **Effort**: S

---

**Cross-references**: rail content details → [02-screens/04-workspace-rail.md](02-screens/04-workspace-rail.md); inspector content → [02-screens/03-inspector.md](02-screens/03-inspector.md); menu copy issues (labels, casing) → [05-copy.md](05-copy.md); keyboard reachability of menu/toolbar controls → [06-accessibility.md](06-accessibility.md).
