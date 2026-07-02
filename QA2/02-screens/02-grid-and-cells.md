# 02-screens · 02 Grid view & cell tiles

Evidence: [16-live-grid--dark.png](../screenshots/16-live-grid--dark.png), [17-cell-tile--dark.png](../screenshots/17-cell-tile--dark.png), [08-placeholder-cells--dark.png](../screenshots/08-placeholder-cells--dark.png), [25-parked-grid--dark.png](../screenshots/25-parked-grid--dark.png), [23-pages-pager--dark.png](../screenshots/23-pages-pager--dark.png), [21-mirror--dark.png](../screenshots/21-mirror--dark.png), [22-solo--dark.png](../screenshots/22-solo--dark.png).

The grid is the product. Tile anatomy: 28px chrome strip (dot · name · badges · 5 action icons) + native browser body + 22px footer (geo · MUTE · IP · MOB/DSK). The layout engine (Fit/Pages/Snap-scroll) is genuinely good. The issues are density, redundancy, and a few dead or misleading affordances.

---

### GRID-01 · Five always-visible action icons per cell don't scale
- **Severity**: Major
- **Location**: [CellChrome.tsx](../../src/renderer/src/cells/CellChrome.tsx) L111–139; [cellchrome.css](../../src/renderer/src/cells/cellchrome.css)
- **Problem**: Every live cell permanently shows Reload / Solo / Mute / Park / Close. On a 12-cell grid that's 60 identical 14px icons; on the advertised 30-cell grid, 150. They compete with the page content for attention, shrink the space for the cell name, and make every tile read as "chrome" rather than "browser". Close (destructive, no confirm) sits flush with the harmless actions.
- **Recommendation**: Reveal the action row on tile hover / keyboard focus only (CSS: `.cell-chrome__actions { opacity: 0; } .cell-tile:hover .cell-chrome__actions, .cell-tile:focus-within .cell-chrome__actions { opacity: 1; }` + a `transition` token). Keep the status dot, name, and leak badge persistent. This is the standard pattern for dense grids (Figma layers, tab strips) and instantly halves the visual noise. Mockup: [mockups/03-cell-chrome.html](../mockups/03-cell-chrome.html).
- **Effort**: S

### GRID-02 · The exit IP renders twice on every direct cell
- **Severity**: Major
- **Location**: quiet-leak badge [CellChrome.tsx](../../src/renderer/src/cells/CellChrome.tsx) L102–106 + footer IP button [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L118–129
- **Problem**: A no-proxy cell shows the same IP as an amber chrome badge *and* as the footer IP — 24 amber `203.0.113.7` instances on a 12-cell direct grid (see live-grid screenshot). The duplication dilutes the one case where the amber badge matters (a *configured proxy* that's leaking). Amber also stops reading as "warning" when it's on every healthy cell.
- **Recommendation**: Let the footer own the IP (it already tints red for direct cells via `.cell-tile__ip--real`). In the chrome strip keep only: loud red `⚠ ip` when a configured proxy leaks (existing `leakLoud`), and drop the `leakQuiet` badge for the intentional no-proxy case (the info lives in the footer + inspector DIRECT box). One-line change in `CellChrome` (`leakQuiet = !parked && configuredLeak && !proxyEnforce` — remove the `!hasProxy && direct` arm).
- **Effort**: S

### GRID-03 · Pages-mode pager is nearly invisible
- **Severity**: Major
- **Location**: [GridPager.tsx](../../src/renderer/src/cells/GridPager.tsx) L30–109, [gridPager.css](../../src/renderer/src/cells/gridPager.css)
- **Problem**: In Pages mode the pager renders as a sliver of ~7px page segments on the grid's far edge with a tiny rotated "1 / 3" (see screenshot 23). Nothing announces "there are more cells on other pages"; a user who resized to 2×2 with 12 cells can believe 8 cells vanished. The click targets are also far below any reasonable size.
- **Recommendation** *(revised per PM review 2026-07-02 — hard constraint: **nothing may overlay the native cell views** (composited above the DOM; already tried), and cell content must stay unobstructed regardless; the floating-pill idea is withdrawn)*: keep the pager in **reserved DOM space**, made legible:
  1. **View-bar pager (cheap, always visible)**: when Pages mode is active, render `‹ Page 1 / 3 ›` in the view bar next to the grid-sizing pill — pure chrome, no overlay, and it doubles as the "there are more pages" announcement that's currently missing.
  2. **Reserved bottom strip (the full fix)**: dock a full-width 28px pager bar *below* the grid using the existing bottom-inset mechanism (the bulk bar already reserves space this way via `layout.setSideInsets`) — cells shrink by 28px in Pages mode, nothing is covered, targets get real sizes, and the per-page dot segments survive.
  Either path keeps PageUp/Down, arrows, and the `aria-live` count unchanged. Mockup: [mockups/04-pager.html](../mockups/04-pager.html) (updated to the reserved-strip + view-bar design).
- **Effort**: M

### GRID-04 · Placeholder tile tells you to click a control that isn't there
- **Severity**: Minor
- **Location**: [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L333–339 ("NO URL SET" / "click URL to add one")
- **Problem**: The no-URL tile's hint says "click URL to add one", but the tile has no URL element — the real flow is *click the tile → type in the inspector's Live page field*. The strip above it even shows Reload/Solo/Mute icons that do nothing for a browserless cell (GRID-05). New users click around the tile and nothing happens.
- **Recommendation**: Best: make the placeholder body an inline URL input (a mono `Input` that calls `cell.loadUrl` on Enter — the same code path the inspector uses). Cheapest: fix the copy to "Select this cell and set a URL in the inspector" and make the whole tile's hover cursor `pointer` (it already focuses on click).
- **Effort**: S (copy) / M (inline input)

### GRID-05 · Dead controls on placeholder-cell chrome
- **Severity**: Minor
- **Location**: [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L320–332 renders full `CellChrome` for placeholders
- **Problem**: A configured-but-never-launched cell shows Reload, Solo, Mute, and Park buttons that can't do anything (there's no browser). They look enabled and silently no-op — teaching users that buttons in this app sometimes just don't work.
- **Recommendation**: In `CellChrome`, when `browserStatus === 'idle' && !navState` (placeholder), render only the Close action (and keep the dot+name). Alternatively pass a `placeholder` prop mirroring the existing `parked` suppression, which already does exactly this for parked cells.
- **Effort**: S

### GRID-06 · No right-click menu anywhere on a cell
- **Severity**: Major
- **Location**: [CellChrome.tsx](../../src/renderer/src/cells/CellChrome.tsx) L70 (`onContextMenu={(e) => e.preventDefault()}`)
- **Problem**: Right-click on the cell strip is explicitly suppressed and offers nothing, while the features power users need per-cell (hard reload variants, re-verify, edit proxy, viewport/zoom override, copy IP/URL) are split between the inspector's menus and dropdowns. On a 20-cell grid, driving each cell through the right-hand inspector is a lot of mouse travel. The Help guide even claims "right-click for hard reload / clear-cookies / relaunch" — an interaction that doesn't exist.
- **Recommendation**: Add a per-cell context menu (Radix DropdownMenu opened from `onContextMenu` on the tile, using the existing hide-native-cells overlay hook). Contents: Reload ▸ (4 modes) · Re-verify · Edit proxy… · Solo · Mute · Park · Close. This also makes the Help text true.
- **Effort**: M

### GRID-07 · Crashed-cell overlay: icon and verbs don't match
- **Severity**: Minor
- **Location**: [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L294–318
- **Problem**: The crash overlay uses `LiveIcon` (the "activity/zap" glyph used for healthy status) tinted purple, the body text says "Relaunch to recover", and the button says "Reload" — three mismatched signals in one small card. 
- **Recommendation**: Use `WarningIcon` (already in the registry), and align verb: button "Relaunch" (it calls `cell.launch`, which *is* a relaunch, not a reload).
- **Effort**: S

### GRID-08 · MOB/DSK badge repeats a global setting on every cell
- **Severity**: Minor
- **Location**: [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L130–133
- **Problem**: Every footer carries a `DSK` (or `MOB`) badge. When all cells inherit the global mode — the overwhelmingly common case — this repeats one fact N times in 8px caps, and "DSK" is an unexplained abbreviation (tooltip only).
- **Recommendation**: Show the badge only when the cell's *effective* device differs from the global default (the override data is already on the cell). The global mode is already visible in the toolbar's emulation pill.
- **Effort**: S

### GRID-09 · Non-lead empty pads whisper "EMPTY" in near-invisible text
- **Severity**: Polish
- **Location**: [CellGrid.tsx](../../src/renderer/src/cells/CellGrid.tsx) L242–259; [celltile.css](../../src/renderer/src/cells/celltile.css) empty-pad rules
- **Problem**: Trailing pads print a centered 9px letter-spaced "EMPTY" in `--faint` (≈3.3:1 contrast). It's neither readable nor useful — the dashed border already communicates "empty slot".
- **Recommendation**: Remove the text (keep `aria-label`), or reserve it for hover. Keep the lead pad's "+ Add cell" as the one affordance.
- **Effort**: S

### GRID-10 · Solo mode has no visible exit affordance
- **Severity**: Polish
- **Location**: [CellGrid.tsx](../../src/renderer/src/cells/CellGrid.tsx) L292–299 (solo tile), exit = Esc or the chrome's unsolo icon
- **Problem**: When a cell is soloed it fills the grid with no banner saying you're in a mode; the exit paths are Esc (undiscoverable) or the same small icon that entered it. Screenshot 22 shows a full-bleed cell that looks like "the app now has one cell".
- **Recommendation** *(adjusted for the no-overlay constraint — see GRID-03)*: indicate the mode in **chrome**, not over the cell: show a `Solo · Esc to exit` chip in the view bar (same slot family as the committed-search scope chip, which already demonstrates the pattern), plus keep the cell's unsolo icon. One conditional element in ViewBar.
- **Effort**: S

### GRID-11 · Mirror follower badge says "SYNC", other surfaces say Lead/Leader/Promote
- **Severity**: Minor
- **Location**: [CellChrome.tsx](../../src/renderer/src/cells/CellChrome.tsx) L88–95 (`SYNC`), [CellTile.tsx](../../src/renderer/src/cells/CellTile.tsx) L246–261 (`Lead` button), [LiveView.tsx](../../src/renderer/src/shell/inspector/LiveView.tsx) L262 ("Promote to leader"), Help ("Take lead")
- **Problem**: Four different words for the two mirror roles. "SYNC" especially doesn't communicate "this cell follows the leader; click to take over".
- **Recommendation**: Standardize on **Leader / Follower** for the state and **Lead** for the action: chrome badge `FOLLOWER`, tile fallback button `Lead`, inspector button `Lead from this cell`, Help updated to match. (Full terminology matrix in [05-copy.md](../05-copy.md) COPY-02.)
- **Effort**: S
