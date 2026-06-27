# Panoptly — Grid Sizing & Scroll Redesign (Whole-Cell Viewing)

> **What this is.** A complete, build-ready spec for how Panoptly's cell grid is sized and scrolled. It replaces the old free-resize / free-scroll behaviour with a model where **a browser cell is always shown whole or not shown at all** — never a partially-clipped cell. Hand this to an engineer or an AI as the single source of truth. Where it references the reference build it names the file (`Panoptly Workspace.dc.html`) and the function.
>
> Supersedes the grid-sizing rows of `engineering-handoff.md` (§6.2/§6.4/§7.2/§7.3) and `interaction-map.md` (§3).

---

## 1. The problem being solved

The grid previously offered four modes — **Fit / Horizontal / Vertical / Free**. In the three non-Fit modes cells were a fixed pixel size and the container free-scrolled, which produced **partial cells** two ways: (1) you could scroll to any pixel offset, clipping a row/column at the viewport edge; (2) cell-size × count rarely divides the viewport, so the trailing row/column clipped even at scroll 0. Cells were also drag-resizable, making (2) trivial to hit.

**New requirement:** a cell must be **entirely in view, or not in view at all.**

---

## 2. The model — three modes

The dropdown (the `▦ Fit ▾` button in the scope bar, Grid & Split views) lists three modes:

| Mode | Icon | One-liner | Scrolls? | Partial cell possible? |
|------|------|-----------|----------|------------------------|
| **Fit** | `▦` | Everything on one screen — cells shrink to fit. No scrolling. | No | No (shrinks to fit) |
| **Pages** | `▭` | Whole cells only — flip a full screen at a time. | No (pages) | **No** (hard guarantee) |
| **Snap-scroll** | `↕` | Whole cells only — scroll, snapping to complete rows/columns. | Yes (snapping) | No (always lands on whole lines) |

**Default mode is `fit`** (unchanged, so existing saved layouts behave identically). Modelled on CCTV / NVR video walls: Pages is the bulletproof option (nothing scrolls → a partial is structurally impossible) and keeps cell positions stable; Snap-scroll is the fluid option that always settles on whole rows/columns.

---

## 3. Grid dimensions now mean "per-screen window"

Grid **columns × rows** (scope-bar presets `1×1 / 3×3 / 4×4 / 6×5` and the `Custom…` picker) previously meant *total slot capacity*. **It now means the per-screen tile layout.** Total cell count **N** is independent (however many sessions exist).

- **Fit** — uses **C**; rows auto-grow to `ceil(N/C)` so all cells fit on one screen.
- **Pages** — uses **C and R**; one page = `C×R` tiles; page count = `ceil(N/(C·R))`.
- **Snap-scroll vertical** — uses **C** (columns) and **R** (rows visible per screen); scroll through `ceil(N/C)` rows.
- **Snap-scroll horizontal** — uses **R** (rows) and **C** (columns visible per screen); scroll through `ceil(N/R)` columns.

### Consequence — auto-parking is removed everywhere
Because the grid is a *window*, not a *capacity*, a smaller grid never orphans cells — they spread across more pages / a longer scroll. So **remove auto-parking entirely**:
- **Remove** the **Grid shrink confirm** modal and its trigger — grid resizes apply immediately.
- **Remove** the import sheet's **GROW TO FIT** toggle, the **IF OVER CAPACITY · Park / Expand** policy, and the amber overflow warning banner.
- Cells are **never** auto-parked by layout. **Manual ⏸ Park** (per-cell + bulk) is unchanged.

---

## 4. The "whole cell" guarantee — exact layout math

`C`=columns, `R`=rows, `N`=displayed cells (after filter/sort), `gap`=12px. The grid lives in a scroll **box** (`gridWrapStyle`) holding an inner CSS grid (`gridInnerStyle`). The scroll box is wrapped in a static **pad wrapper** (`gridPadStyle`, a `padding:14px` flex box that supplies the breathing room without padding the scroll box itself), and that pair sits in a flex box whose direction follows the scroll axis (`gridAreaDir`, see §7).

### 4.1 Fit
```
wrap:  flex:1; min-width:0; min-height:0; position:relative; overflow:hidden;   /* padding is on the outer pad wrapper */
inner: display:grid; gap:12px;
       grid-template-columns: repeat(C, minmax(0,1fr));
       grid-template-rows:    repeat(ceil(N/C), minmax(0,1fr));
       height:100%;
```

### 4.2 Pages
```
per   = C·R ;  pages = ceil(N/per) ;  page = clamp(currentPage, 0, pages-1)
shown = cells.slice(page*per, page*per+per)        // only this page renders
wrap:  …; overflow:hidden;   /* 14px breathing room is on the outer pad wrapper, not here */
inner: display:grid; gap:12px;
       grid-template-columns: repeat(C, minmax(0,1fr));
       grid-template-rows:    repeat(R, minmax(0,1fr));
       height:100%;
       grid-auto-flow: column;                     // ONLY when direction = horizontal
```
Each page fills the viewport at 1fr/1fr. No scroll → **a partial cell is impossible.**

### 4.3 Snap-scroll — vertical
**Cells fill the section — no manual size.** Exactly **R rows are visible**, the row height *derived from the measured viewport so R rows divide it precisely* (no flooring → no leftover sliver where the next row peeks). The scroll box itself has **no scroll-axis padding** (padding inside a scroll box offsets the fit and reveals a partial row); the 14px breathing room lives on an **outer pad wrapper** (`gridPadStyle`, a static flex box). The pad wrapper omits padding on the scrollbar edge (**right** for vertical) so the scroll box reaches the grid edge and the scrollbar sits flush; the scroll box adds a matching `padding-right:14px` (cross-axis — doesn't affect the row fit) so cells stay clear of the scrollbar.
```
avail = scroll box clientHeight (ResizeObserver; the box has no padding)
rowH  = (avail − (R−1)·gap) / R            // EXACT fractional value — do not floor
wrap:  …; overflow-y:auto; overflow-x:hidden; scroll-snap-type:y mandatory;
inner: display:grid; gap:12px;
       grid-template-columns: repeat(C, minmax(0,1fr));   // columns flex to fill width
       grid-auto-rows: {rowH}px;                          // exactly R rows fill the view
```

### 4.4 Snap-scroll — horizontal
Symmetric: exactly **C columns visible**, column width derived from the measured width. The pad wrapper omits **bottom** padding so the horizontal scrollbar sits flush at the grid's bottom edge; the scroll box adds `padding-bottom:14px` so cells clear it.
```
avail = scroll box clientWidth
colW  = (avail − (C−1)·gap) / C            // exact, not floored
wrap:  …; overflow-x:auto; overflow-y:hidden; scroll-snap-type:x mandatory;
inner: display:grid; gap:12px;
       grid-template-rows: repeat(R, minmax(0,1fr));       // rows flex to fill height
       grid-auto-columns: {colW}px;
       grid-auto-flow: column; height:100%; width:max-content;
```
Measure the wrapper with a `ResizeObserver` (attached via a callback ref) and recompute `rowH`/`colW` on every size change so the fit stays exact. **Verify:** `R·rowH + (R−1)·gap === clientHeight` (slack must be 0).

### 4.5 Snapping — immediate, every input method
Each cell + empty tile carries `scroll-snap-align:start` and `scroll-snap-stop:always`. On top of CSS snap, the scroll wrapper has JS handlers (Snap-scroll only):
- **Wheel:** `preventDefault()` + jump to the next/previous whole-line boundary **instantly** (`scrollTo({behavior:'auto'})`), throttled (~70ms) so one notch = one line. A *discrete snap, not an animated scroll.*
- **Scroll (scrollbar drag / touch / momentum):** debounced (~110ms) snap to the nearest whole line once movement settles — so dragging the scrollbar also lands on whole cells, not just the wheel.
- The step is `rowH+gap` / `colW+gap`, read from the inner grid's computed `grid-auto-rows`/`grid-auto-columns`.

Because the derived size divides the viewport exactly, **no partial cell appears at any scroll position.**

---

## 5. Trailing empty tiles

When **N doesn't fill the rectangle**, leftover slots render as faint **EMPTY** tiles, always at the **end** (last page / last row / last column), keeping the grid rectangular so positions stay stable.

Empty count: **Fit** `ceil(N/C)·C − N` · **Pages** `(C·R) − shown.length` (last page only) · **Snap-scroll vert** `ceil(N/C)·C − N` · **Snap-scroll horiz** `ceil(N/R)·R − N`.

Render real cells first, then empty tiles, in DOM order — CSS grid auto-placement drops them into the trailing slots (works for row and column flow).

**Empty tile:** `border:1px dashed var(--border); border-radius:9px; background:var(--page,#0e1014); opacity:.5; scroll-snap-align:start; scroll-snap-stop:always;` centered "EMPTY" label (8.5px IBM Plex Mono, `--faint`). Non-interactive — distinct from an **idle** cell (real, "click to launch") and a **no-URL** cell (real).

---

## 6. Direction toggle = reading order (one lever)

For **Pages** and **Snap-scroll** a **Direction** segmented control appears in the dropdown: **`↓ Vertical`** (default) / **`→ Horizontal`**. There is deliberately **no separate row-major/column-major switch** — direction *is* the order, so they can't contradict.

| Direction | Fill / reading order | Page / scroll axis |
|-----------|----------------------|--------------------|
| **↓ Vertical** (default) | Left → right, wrap **down** (row-major). Matches slot numbering. | Down |
| **→ Horizontal** | Top → bottom, wrap **right** (column-major). | Sideways |

Column-major uses `grid-auto-flow:column` (+ fixed R) — **don't reorder the cell array**; DOM order stays 1,2,3… Fit ignores direction (always row-major; toggle hidden).

---

## 7. The pager — an axis-following page scrollbar (Pages only)

The pager **never covers a cell** and shows **only in Pages mode when `pages > 1`** (Snap-scroll has no pager — just its native stepped scrollbar). It sits **in normal flow**: the grid + pager live in a flex box whose direction follows the scroll axis (`gridAreaDir`), so the cell area shrinks to make room.

- **Vertical direction → right rail.** Flex box is a `row`; the pager is a narrow vertical strip on the **right** (`border-left`), segments stacked top→bottom. To save width, its cluster is stacked: **up chevron over down chevron**, then the count **typed vertically and upright** (`current` over `/` over `total`).
- **Horizontal direction → bottom strip.** Flex box is a `column`; the pager is a horizontal strip **below** (`border-top`), segments left→right, cluster in a row.

Within the pager: a **flex:1 segment track** (one segment per page; current page accent-filled = the “thumb”, others `rgba(120,130,145,.28)`; click any segment to jump) then a **grouped cluster** — the **chevrons next to each other, then the `{page+1} / {pages}` count**. Chevrons dim (`--faint`) at the ends. Strip background `var(--chrome,#1b1e24)`.

- Page index is **clamped** to `[0, pages-1]` at render, so changing N/C/R/mode never strands you on a missing page.

---

## 8. No manual cell-size control

**No size stepper in any mode** — cells always fill the section; density is controlled by the grid **columns × rows** alone (Fit derives both to fit all on one screen; Pages fills the page at 1fr/1fr; Snap-scroll derives the scroll-axis extent so exactly R rows / C columns show while the cross-axis flexes). **Drag-to-resize on cell edges/corners is removed.** The dropdown shows no size controls and no explanatory blurb — for Pages & Snap-scroll it ends at the Direction toggle.

---

## 9. Keyboard

A single `window` keydown listener (ignores events targeting `INPUT`/`TEXTAREA`/`contentEditable`; `preventDefault()`s only when it acts):
- **Pages:** `→`/`↓`/`PageDown` → next page; `←`/`↑`/`PageUp` → prev page. (`Ctrl` is ignored, so Ctrl+Arrow works too.)
- **Snap-scroll:** along the scroll axis — vertical: `↓`/`PageDown` next row, `↑`/`PageUp` prev row; horizontal: `→` next column, `←` prev column. Uses the same one-line instant step as the wheel.

---

## 10. The dropdown menu

Width 266px, `background:#181b20`, `border:1px solid #2a2f37`, `border-radius:10px`, opens under the trigger. Top to bottom:
1. Header caps label `GRID SIZING & SCROLL`.
2. **Three mode rows** (Fit / Pages / Snap-scroll): 16px icon, 12.5px name + 10.5px description, accent `●` on the active row (which also gets `background:rgba(59,155,255,.12)` + a 2px accent left-border). Clicking sets the mode and closes the menu.
3. **Direction row** (mode ≠ fit): "Direction" label + the `↓ Vertical / → Horizontal` segmented control.
4. *Nothing further* — no per-page info, no size stepper, no scroll hint.

The scope-bar **trigger** shows the active mode's icon + name + `▾` (e.g. `▭ Pages ▾`).

---

## 11. State & methods (reference DC)

State: `layoutMode` (`fit|pages|scroll`, default `fit`), `gridDir` (`vertical|horizontal`, default `vertical`), `gridPage` (int ≥0), `gridViewH`/`gridViewW` (measured wrapper size). **Removed:** `pendingGrid`, `resizing`, the import `grow`/`importOverflow` policy state, and the manual `cellPxW`/`cellPxH` size state.

Methods:
- `setLayoutMode(mode)` / `setGridDir(dir)` → set + **reset `gridPage:0`** + persist.
- `gridRef(el)` (callback ref) → `_observeGrid()`: attaches a `ResizeObserver` (stores size in `gridViewH/gridViewW`), a non-passive `wheel` listener (immediate one-line step), and a debounced `scroll` listener (snap on settle). `_stepScroll(d)` / `_snapScroll()` do the math. All torn down on unmount.
- `doGridChange(cols, rows, preset)` → applies grid + **reset `gridPage:0`**. `requestGridChange` is now a thin alias (no park gate).
- **Removed:** `beginResize` (drag-to-resize) + size-stepper handlers.

Persistence: `localStorage['panoptly.layout'] = { mode, dir }`, validated on mount.

---

## 12. Reference-implementation change list (`Panoptly Workspace.dc.html`)

**Template:** dropdown mode rows → 3, added Direction control, removed the drag hint / per-page info / scroll hint. Grid area: wrapped scroll container + pager in a flex box keyed to the scroll axis (`gridAreaDir`); removed the resize tooltip and the `colHandles`/`rowHandles`/`cornerHandles` drag loops; added the `emptySlots` loop, the **axis-following page-scrollbar** (right rail vertical / bottom horizontal; chevrons grouped with the count; vertical stacks the count; never over a cell), a `ref` on the wrapper, and `scroll-snap-align:start`+`scroll-snap-stop:always` on cell + empty tiles. Import sheet: removed GROW TO FIT + over-capacity controls + overflow banner. Removed the Grid shrink confirm modal.

**Logic:** rewrote the grid-sizing IIFE (emits `gridCells` page slice, `emptySlots`, `gridWrapStyle`+`gridAreaDir`, `gridInnerStyle`, 3 `layoutModes`, Direction keys, `gridRef`, and pager keys `showPager`/`pageSegs`/`pageCur`/`pageTot`/`pagePrev`/`pageNext`/`pager*Style`/`pager*Arrow`); Snap-scroll extents derive from `gridViewH/gridViewW`. `decorate()` no longer computes `autoParked`. Added `_observeGrid`/`_stepScroll`/`_snapScroll`; unified the keydown handler for both modes; simplified `doGridChange`/`requestGridChange`; removed `beginResize`.

---

## 13. Edge cases

- **N = 0:** the existing "No cells match" empty state shows; the math yields 0 rows/empties safely.
- **Filter/sort happen before paging,** so the pager and empties track the filtered set.
- **Page clamp** every render → never stranded on a missing page.
- **Split view** uses the same grid in its bottom pane — all modes + pager work there.
- **Measurement timing:** before the first `ResizeObserver` callback, a fallback viewport (~560/900) is used; the observer corrects it on first layout and on every resize/panel-collapse, so the exact-fit holds dynamically.

---

## 14. Acceptance checklist

- [ ] Dropdown shows **Fit / Pages / Snap-scroll**; trigger reflects the active mode; no size stepper / info text anywhere.
- [ ] **Fit:** all N cells on one screen, no scroll, trailing remainder as EMPTY tiles.
- [ ] **Pages:** exactly C×R whole cells per screen; the page-scrollbar appears when `pages > 1` on the **right rail** (vertical, stacked cluster) / **bottom strip** (horizontal), chevrons grouped beside the count, **never covering a cell**; segment/arrow click + arrows/PageUp-Down flip pages (arrows ignore typing); last page shows EMPTY tiles; **no clipped cell ever**.
- [ ] **Snap-scroll:** exactly the visible rows/columns fill the section with **zero slack** (no peeking row/column); plain stepped scrollbar (no page numbering); wheel + keyboard jump one whole line **instantly**; dragging the scrollbar snaps to whole lines on release.
- [ ] **Direction** toggle present for Pages & Snap-scroll, hidden in Fit.
- [ ] **No auto-parking:** grid-shrink confirm gone; import Grow/Over-capacity + overflow banner gone; shrinking the grid re-pages. Manual ⏸ Park still works.
- [ ] **No drag-to-resize handles**; scrollbars remain (Snap-scroll).
- [ ] Mode + direction persist across reload.

---

## 15. Addendum — cell model & cell management (QA round, 2026-06-25)

Decisions made and shipped after §1–14, refining how cells are created, edited,
ordered, and cleared once C×R became a per-screen window. All implemented on
branch `design-refresh/10.0-grid-sizing-redo`.

### 15.1 Cell-state model
A grid position is **empty** or **active** — nothing else.
- **Empty** = a dashed **pad**. It has no name, proxy, or URL, and **only ever
  appears at the end** (after the last active cell). It can never sit between two
  active cells. The pads are layout fillers, not data.
- **Active** = a real cell, in one of **three** sub-states:
  - **No URL** — a launched-but-blank cell with a (default) label, no proxy, not
    navigated. Renders as a normal cell tile (`state: 'placeholder'` in code).
  - **Has URL** — a navigated/live cell.
  - **Parked** — a suspended cell holding its slot (`state: 'parked'`), keep-in-place.

Because a **parked cell is still active**, every "all cells" / close path treats it
as one: a per-cell **Close**, a bulk **Close**, and **Reset grid** (§15.5) all drop a
parked cell's session, and parked cells **list in the Table view** (with a `parked`
status + their last-known info). The only things that DON'T touch a parked cell are
saving (it's persisted) and the **Activate / Delete** card actions.

### 15.2 Compaction (packing)
Cells render in **display order** (main emits `cellOrder()` = sorted slot
indices, gaps removed; the renderer lays out `gridState.cells[p]` at position p).
Closing a **middle** cell shifts the rest **forward** (`CELL_CLOSE` →
`layoutAllCells()`), so empties only ever trail. A cell's `slotIndex` stays its
identity (no reindex → its nav/verify/stats data stays valid); roving arrow-nav
and Alt+1–9 move through the packed order.

### 15.3 Adding cells — always append
New cells land at the **end** (slot = max existing + 1); they never overwrite an
existing cell or fill a closed gap.
- **Lead pad "+ Add cell"** (the first trailing pad) and **`Ctrl+Enter`** add one
  active no-URL cell with a default label (`Cell N`) and focus it (edit it in the
  inspector). **`Ctrl+Shift+Enter`** adds a whole row.
- **Launch / the Cells sheet** also append (see §15.4).

### 15.4 The Cells sheet (was "Launch from list")
The Launch button opens the **Cells** sheet, now **pre-filled from the current
grid** — one line per cell, in grid order, across the three columns
(Labels · Proxies · URLs). It is both the "see my cells" view and the bulk editor.

**Apply** reconciles line-by-line (`alignEditLines` → `handleApplyGrid`):
- **Line i edits cell i in place**, only the fields that changed: an untouched
  (redacted) proxy keeps its credentials; a changed proxy **relaunches**; a
  URL-only change **navigates**; a label change **renames**.
- **Extra lines at the bottom append** new cells (batched with the launch
  concurrency/delay).
- **Blank lines:** an **interior** blank line (content on a later line) is an
  **active no-URL cell with a default label** — `Cell N`, no proxy/URL — so
  **row N ↔ line N** (positions never shift up). **Trailing** all-blank lines are
  dropped (they become the trailing empty pads). Example: URLs on lines 1–2, then
  3/4/5 blank → two active cells + empty pads at 3/4/5.
- **Never deletes:** a blank/removed line never closes a cell (close from the
  grid). To clear a field you delete its line and move the rows up.
- **"Clear all"** empties the sheet's text only — it does not touch the grid.
- Button label is **Apply**.

### 15.5 Reset grid
The Launch button is a **split button**: the chevron opens a menu whose
**"Reset grid…"** item closes **every active cell** behind a confirm modal —
live, no-URL, **and parked** (parked is an active cell, §15.1), so the grid ends
up truly empty. It closes cells **only**: it does **not** touch the workspace
name, settings, or saved-session files. (`CELLS_CLOSE_ALL` disposes every live +
parked session and clears placeholders + per-slot state, so no gap/parked cells
linger.)

### 15.6 Scrollbar spacing
A unified `scrollGutter` reserves a strip **plus a spacing gap** for the Pages
pager and the Snap-scroll indicator (both directions), so neither touches the
cells. (`snapScrollable` is area-independent: overflow ⇔ more lines than the
window.)

### 15.7 Auto-hide chrome (overlay airspace)
Native cell views composite above the DOM, so every overlay must hide them first.
This is now built into the overlay **primitives** (`Dialog`, `Popover`, `Menu`,
`Select`) via `useOverlayChrome` / `useHideCellsWhileOpen` — every modal/dropdown
hides the cells automatically (ref-counted in main; nests safely). New call sites
get it for free; no per-surface wiring.

### 15.8 New `data-testid`s
- `launch-menu` — the Launch split-button's chevron (opens Reset grid…).
- `empty-pad` — each trailing empty pad ([App.tsx](src/renderer/src/App.tsx));
  the lead one carries `data-lead="true"` (the + quick-add).

### 15.9 Still open
Remaining E2E-spec reconciliation; visual-baseline regen; whether **no-URL**
active cells should also list in the **Table view** (it currently filters them
out); the pre-existing `App.tsx` vs `AppShell` `MenuId` mismatch (separate task).

**E2E reconciliation TODO — add a "placeholder cell in Table view" visual state.**
A placeholder (no-URL active) cell is pure DOM with no native view to hide, so in
full Table view the (otherwise-collapsed) grid overlay used to leak its tile over
the status bar. Fixed by gating the grid overlay on `!tableOpen` (App.tsx), but
unit tests can't catch this class of CSS-overflow / absolute-position leak — only
a visual baseline can. When regenerating baselines, include a Table-view state
that has at least one placeholder cell present so a regression here is caught.
