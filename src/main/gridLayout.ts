/**
 * Native-view positioning: cell ordering, grid-layout compute, per-cell/solo
 * bounds, and the main layoutAllCells() relayout pass.
 *
 * Two dependency-injection hooks are needed to avoid circular imports:
 *  - registerGetMainWindow: provides a live read of the BrowserWindow ref that
 *    stays in index.ts.  Call once at startup with `() => mainWindow`.
 *  - registerSyncCellEmulation: provides the post-layout emulation re-sync call
 *    (syncCellEmulation lives in index.ts pending the cellEmulation split).
 *    Call once after syncCellEmulation is defined with `(wc,b,i) => syncCellEmulation(wc,b,i)`.
 */

import type {BrowserWindow, WebContents} from 'electron';
import type Electron from 'electron';
import {computeGridLayout, scrollGutter} from '../shared/layout';
import {densityMetrics} from '../shared/density';
import {getSettings} from './settingsStore';
import {
    activeCells, placeholderCells, parkedCells, errorHiddenSlots,
} from './cellRegistry';
import {
    gridCols, gridRows, gap,
    gridSizingMode, gridDir, gridPage, gridScrollLeft, gridScrollTop,
    panelHeight, sideInsetLeft, sideInsetRight, sideInsetBottom,
    cellChromeVisible, soloedSlot,
} from './gridState';
import {
    CHROME_HEIGHT,
    GRID_DRAG_HANDLE_HEIGHT, GRID_TOP_PAD, GRID_OUTER_PAD, STATUS_BAR_HEIGHT,
    GRID_PAGER_THICKNESS, GRID_SCROLLBAR_THICKNESS, GRID_SCROLL_GAP,
} from '../shared/constants';

// ── Dependency injection ──────────────────────────────────────────────────

type GetMainWindow = () => BrowserWindow | null;
type SyncEmulationFn = (wc: WebContents, b: Electron.Rectangle | null, slotIndex: number) => void;

let _getMainWindow: GetMainWindow = () => null;
let _syncCellEmulation: SyncEmulationFn = () => {};

/** Register a live getter for the main BrowserWindow.  Pass `() => mainWindow`. */
export function registerGetMainWindow(fn: GetMainWindow): void { _getMainWindow = fn; }
/** Register the post-layout emulation re-sync callback.
 *  Pass `(wc, b, i) => syncCellEmulation(wc, b, i)`. */
export function registerSyncCellEmulation(fn: SyncEmulationFn): void { _syncCellEmulation = fn; }

// ── Cell ordering ─────────────────────────────────────────────────────────

/** The existing cells (active + not-yet-launched placeholders) in display order
 *  (ascending slot index). Cells are PACKED to the front: a closed middle cell
 *  drops out and the rest shift forward, so empties only ever sit at the end.
 *  C×R is just the per-screen window, so the count is independent of it. */
export function cellOrder(): number[] {
    // Active, placeholder, AND parked cells each occupy a slot. A parked cell stays
    // in place (its originalSlotIndex) instead of being packed away, so it's part of
    // the display order. Dedup via a Set so a slot can never be emitted twice.
    const slots = new Set<number>();
    for (const i of activeCells.keys()) slots.add(i);
    for (const i of placeholderCells.keys()) slots.add(i);
    for (const pk of parkedCells.values()) slots.add(pk.originalSlotIndex);
    return [...slots].sort((a, b) => a - b);
}

/** Number of cells that exist (the packed display count) — active + placeholder + parked. */
export function cellCount(): number {
    return cellOrder().length;
}

// ── Layout compute ────────────────────────────────────────────────────────

/** Area-relative grid layout (rects already page/scroll-offset + per-slot
 *  visibility), via the same computeGridLayout the renderer uses so the two
 *  never drift. */
export function gridLayout(): ReturnType<typeof computeGridLayout> {
    const count = cellCount();
    const base = {
        mode: gridSizingMode,
        dir: gridDir,
        cols: gridCols,
        rows: gridRows,
        count,
        gap,
        page: gridPage,
        scroll: gridDir === 'horizontal' ? gridScrollLeft : gridScrollTop,
    };
    const win = _getMainWindow();
    if (!win || win.isDestroyed()) {
        return computeGridLayout({ ...base, areaW: 0, areaH: 0 });
    }
    const [w, h] = win.getContentSize();
    const gridTopOffset = (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    // Reserve a strip (+ spacing) for the pager (Pages) / snap indicator (Snap-
    // scroll) so a native view never sits under or flush against it. Same helper
    // the renderer uses → aligned.
    const sg = scrollGutter(gridSizingMode, gridDir, count, gridCols, gridRows, GRID_PAGER_THICKNESS, GRID_SCROLLBAR_THICKNESS, GRID_SCROLL_GAP);
    return computeGridLayout({
        ...base,
        areaW: w - GRID_OUTER_PAD * 2 - sideInsetLeft - sideInsetRight - sg.right,
        areaH: h - CHROME_HEIGHT - panelHeight - gridTopOffset - GRID_OUTER_PAD - STATUS_BAR_HEIGHT - sideInsetBottom - sg.bottom,
    });
}

/** Per-slot rects (offset to window coords) + visibility, indexed by slot. */
export function getSlotRects(): Array<{ x: number; y: number; width: number; height: number; visible: boolean }> {
    // getContentSize() throws on a destroyed window; the null check alone misses
    // the destroyed-but-non-null case a queued teardown event can hit.
    const win = _getMainWindow();
    if (!win || win.isDestroyed()) return [];
    const gridTopOffset = (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    return gridLayout().cells.map((r) => ({
        x: r.x + GRID_OUTER_PAD + sideInsetLeft,
        y: r.y + gridTopOffset,
        width: r.width,
        height: r.height,
        visible: r.visible,
    }));
}

/** Px the native cell view is inset on each border-bearing edge so it never sits
 *  over the cell tile's 1px (rounded) border. See getCellViewBounds. */
const CELL_VIEW_INSET = 2;

// ── Cell bounds ───────────────────────────────────────────────────────────

export function getCellViewBounds(slotIndex: number): Electron.Rectangle | null {
    // Cells are packed to the front, so a slot's native view sits at its display
    // POSITION (its rank in the sorted order), not at its raw slot index.
    const pos = cellOrder().indexOf(slotIndex);
    if (pos < 0) return null;
    const rects = getSlotRects();
    const rect = rects[pos];
    if (!rect) return null;
    const dm = densityMetrics(getSettings().cellDensity);
    const cch = cellChromeVisible ? dm.chromeH : 0;
    const cfh = cellChromeVisible ? dm.footerH : 0;
    // Inset CELL_VIEW_INSET (2px) on every border-bearing edge. The cell tile has a
    // 1px border + rounded corners; a single-px inset left the square native view
    // poking over the (rounded) border on fractional-DPI displays. 2px guarantees a
    // hairline of cell background between the border and the web content. The top is
    // cleared by the chrome when visible (max(cch,2)); the footer clears the bottom.
    const topOff = Math.max(cch, CELL_VIEW_INSET)
    return {
        x: rect.x + CELL_VIEW_INSET,
        y: rect.y + CHROME_HEIGHT + panelHeight + topOff,
        width: Math.max(0, rect.width - CELL_VIEW_INSET * 2),
        height: Math.max(0, rect.height - topOff - cfh - CELL_VIEW_INSET),
    };
}

/** Full grid-area bounds for the soloed (expanded) cell — one cell filling everything. */
export function getSoloViewBounds(): Electron.Rectangle | null {
    // getContentSize() throws on a destroyed window (twin of getSlotRects).
    const win = _getMainWindow();
    if (!win || win.isDestroyed()) return null;
    const [w, h] = win.getContentSize();
    const gridTopOffset =
        (panelHeight > 0 ? GRID_DRAG_HANDLE_HEIGHT : 0) + GRID_TOP_PAD;
    const dm = densityMetrics(getSettings().cellDensity);
    const cch = cellChromeVisible ? dm.chromeH : 0;
    const cfh = cellChromeVisible ? dm.footerH : 0;
    const areaW = w - GRID_OUTER_PAD * 2 - sideInsetLeft - sideInsetRight;
    const areaH = h - CHROME_HEIGHT - panelHeight - gridTopOffset - GRID_OUTER_PAD - STATUS_BAR_HEIGHT - sideInsetBottom;
    const topOff = Math.max(cch, CELL_VIEW_INSET)
    return {
        x: GRID_OUTER_PAD + sideInsetLeft + CELL_VIEW_INSET,
        y: CHROME_HEIGHT + panelHeight + gridTopOffset + topOff,
        width: Math.max(0, areaW - CELL_VIEW_INSET * 2),
        height: Math.max(0, areaH - topOff - cfh - CELL_VIEW_INSET),
    };
}

// ── Relayout pass ─────────────────────────────────────────────────────────

export function layoutAllCells(): void {
    const solo = soloedSlot !== null && activeCells.has(soloedSlot);
    // One layout pass for visibility (a fixed sizing mode hides cells scrolled
    // partly off-screen — Electron WebContentsViews have no clip rect, so a
    // partially-visible native view would otherwise spill over the chrome/rail).
    const layout = solo ? null : gridLayout();
    const order = solo ? [] : cellOrder();
    for (const cell of activeCells.values()) {
        const i = cell.slotIndex;
        // Cells are packed: a view sits at its display POSITION. Off-page (Pages)
        // or scrolled-off (Snap-scroll) → hide it (a native view can't be clipped).
        const pos = order.indexOf(i);
        const scrolledOff = layout != null && (pos < 0 || layout.cells[pos]?.visible !== true);
        if ((solo && i !== soloedSlot) || errorHiddenSlots.has(i) || scrolledOff) {
            cell.view.setVisible(false); // soloed-away, showing a DOM error, or scrolled off
        } else {
            cell.view.setVisible(true);
            const b = solo ? getSoloViewBounds() : getCellViewBounds(i);
            if (b) {
                cell.view.setBounds(b);
                // Re-sync device metrics + zoom: viewport scale depends on cell size.
                _syncCellEmulation(cell.view.webContents, b, i);
            }
        }
    }
}
