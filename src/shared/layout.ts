// §3 rule 3: single source of truth for cell rectangles. Both the main process
// (native WebContentsView bounds) and the renderer (DOM tiles) call the same
// function with the same inputs so they can never drift apart.

export interface CellRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Compute the rectangle for every slot of a uniform/weighted grid.
 * Coordinates are relative to the top-left of the available area (no toolbar
 * offset). Kept for the unit tests and any simple uniform-grid consumer.
 */
export function computeLayout(
  columnWeights: number[],
  rowWeights: number[],
  gap: number,
  availableWidth: number,
  availableHeight: number,
): CellRect[] {
  const cols = columnWeights.length
  const rows = rowWeights.length
  if (cols === 0 || rows === 0 || availableWidth <= 0 || availableHeight <= 0) return []

  const totalColWeight = columnWeights.reduce((s, w) => s + w, 0)
  const totalRowWeight = rowWeights.reduce((s, w) => s + w, 0)

  const usableW = Math.max(0, availableWidth - gap * (cols - 1))
  const usableH = Math.max(0, availableHeight - gap * (rows - 1))

  const rects: CellRect[] = []
  let y = 0

  for (let r = 0; r < rows; r++) {
    const h = Math.round((rowWeights[r] / totalRowWeight) * usableH)
    let x = 0
    for (let c = 0; c < cols; c++) {
      const w = Math.round((columnWeights[c] / totalColWeight) * usableW)
      rects.push({ x, y, width: w, height: h })
      x += w + gap
    }
    y += h + gap
  }

  return rects
}

export function defaultWeights(count: number): number[] {
  return Array<number>(count).fill(1)
}

// ── Grid sizing & scroll (the ▦ Fit ▾ menu) ──────────────────────────────────
// Whole-cell guarantee: a cell is shown WHOLE or NOT AT ALL. A native
// WebContentsView can't be clipped (no clip rect), only positioned or hidden —
// so every mode either shows a cell at a complete-cell rect or hides its view.
// No mode ever needs a partial view. Three modes:
//   fit    — every cell on one screen; rows auto-grow to ceil(N/C). No scroll.
//   pages  — flip whole C×R screens at a time (a pager; never a partial cell).
//   scroll — snap-scroll: the tile size is derived so exactly R rows (vertical)
//            or C columns (horizontal) fill the view, and scroll snaps to whole
//            lines. C×R is the per-screen WINDOW; the cell count N is independent.
export type LayoutMode = 'fit' | 'pages' | 'scroll'
export type GridDir = 'vertical' | 'horizontal'

export interface GridLayoutInput {
  mode: LayoutMode
  /** Reading order + scroll/page axis (pages & scroll only; fit ignores it). */
  dir: GridDir
  /** C — per-screen columns. */
  cols: number
  /** R — per-screen rows. */
  rows: number
  /** N — total cells that exist (active + not-yet-launched placeholders). */
  count: number
  gap: number
  areaW: number
  areaH: number
  /** Current page (pages mode); clamped to [0, pageCount-1]. */
  page: number
  /** Scroll offset along the scroll axis (scroll mode); clamped to content. */
  scroll: number
}

/** One rendered tile — either a real cell or a trailing EMPTY pad. */
export interface GridSlot extends CellRect {
  /** Cell index (0..count-1), or the would-be index for an empty pad (≥count). */
  index: number
  /** Fully inside the visible area (drives native-view + DOM show/hide). */
  visible: boolean
  /** True = non-interactive EMPTY pad (index ≥ count). */
  empty: boolean
}

export interface GridLayout {
  /** Real-cell rects indexed by cell index (0..count-1). Cells on another page
   *  or scrolled out carry visible:false (their native view is hidden). The
   *  main process reads cells[slotIndex]. */
  cells: Array<CellRect & { visible: boolean }>
  /** Trailing EMPTY pads (renderer-only padding), in DOM order. */
  empties: GridSlot[]
  /** Cell index the lead quick-launch (+) pad sits at (=== count) when an empty
   *  pad is currently visible, else -1. */
  leadEmptyIndex: number
  /** Virtual content size — drives the scroll extent (scroll mode). */
  contentW: number
  contentH: number
  /** Derived exact tile size (no floor) — the snap step is size+gap. */
  colW: number
  rowH: number
  /** Pages mode. */
  page: number
  pageCount: number
  /** Scroll mode — the applied offset after clamping. */
  scroll: number
  /** Does this layout page or scroll (drives the pager + wheel/snap handlers). */
  scrollable: boolean
}

const EPS = 0.5
const clampN = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v))

/** Page count for Pages mode (independent of pixel area). 1 for other modes. */
export function pagesCount(mode: LayoutMode, count: number, cols: number, rows: number): number {
  if (mode !== 'pages') return 1
  const per = Math.max(1, Math.floor(cols)) * Math.max(1, Math.floor(rows))
  return Math.max(1, Math.ceil(Math.max(0, count) / per))
}

/** Whether Snap-scroll overflows its window (area-independent: the tile size is
 *  derived so exactly R rows / C columns fill the view, so overflow ⇔ more
 *  lines than the window). */
export function snapScrollable(dir: GridDir, count: number, cols: number, rows: number): boolean {
  const C = Math.max(1, Math.floor(cols))
  const R = Math.max(1, Math.floor(rows))
  return dir === 'horizontal' ? Math.ceil(count / R) > C : Math.ceil(count / C) > R
}

/** Strip (px) reserved from the grid area for the scrollbar — the Pages pager or
 *  the Snap-scroll indicator — PLUS a spacing gap, so neither covers/touches a
 *  cell. Vertical → right rail; horizontal → bottom strip. Computed by BOTH main
 *  and renderer (identical inputs) so the DOM tiles and native views stay aligned. */
export function scrollGutter(
  mode: LayoutMode,
  dir: GridDir,
  count: number,
  cols: number,
  rows: number,
  pagerThickness: number,
  scrollbarThickness: number,
  gap: number,
): { right: number; bottom: number } {
  let thick = 0
  if (mode === 'pages' && pagesCount(mode, count, cols, rows) > 1) thick = pagerThickness + gap
  else if (mode === 'scroll' && snapScrollable(dir, count, cols, rows)) thick = scrollbarThickness + gap
  if (thick === 0) return { right: 0, bottom: 0 }
  return dir === 'horizontal' ? { right: 0, bottom: thick } : { right: thick, bottom: 0 }
}

/**
 * The single source of truth for grid layout across all three sizing modes.
 * Produces explicit rects (not CSS-grid auto-flow) so the renderer's DOM tiles
 * and the main process's native view bounds stay byte-aligned.
 */
export function computeGridLayout(input: GridLayoutInput): GridLayout {
  const { mode, dir, gap } = input
  const C = Math.max(1, Math.floor(input.cols))
  const R = Math.max(1, Math.floor(input.rows))
  const N = Math.max(0, Math.floor(input.count))
  const areaW = Math.max(0, input.areaW)
  const areaH = Math.max(0, input.areaH)

  // Cross-axis tile sizes that always divide the view exactly (no floor → no
  // leftover sliver). colW divides the width into C; rowH divides the height
  // into R. Both are exact fractional values.
  const colW = C > 0 ? (areaW - gap * (C - 1)) / C : areaW
  const rowH = R > 0 ? (areaH - gap * (R - 1)) / R : areaH

  const cells: Array<CellRect & { visible: boolean }> = Array.from({ length: N }, () => ({
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    visible: false,
  }))
  const empties: GridSlot[] = []
  const place = (g: number, rect: CellRect, visible: boolean): void => {
    if (g < N) cells[g] = { ...rect, visible }
    else empties.push({ ...rect, index: g, visible, empty: true })
  }

  let contentW = areaW
  let contentH = areaH
  let page = 0
  let pageCount = 1
  let scroll = 0
  let scrollable = false

  if (mode === 'fit') {
    // All N on one screen; rows auto-grow but never fall below the R window, so a
    // sparse/empty grid still shows the configured C×R of pads. Direction ignored.
    const rows = Math.max(R, Math.ceil(N / C))
    const fitRowH = rows > 0 ? (areaH - gap * (rows - 1)) / rows : areaH
    const total = rows * C
    for (let g = 0; g < total; g++) {
      const r = Math.floor(g / C)
      const c = g % C
      place(g, { x: c * (colW + gap), y: r * (fitRowH + gap), width: colW, height: fitRowH }, true)
    }
    return finish(cells, empties, N, areaW, areaH, colW, fitRowH, 0, 1, 0, false)
  }

  if (mode === 'pages') {
    const per = C * R
    pageCount = Math.max(1, Math.ceil(N / per))
    page = clampN(Math.floor(input.page || 0), 0, pageCount - 1)
    scrollable = pageCount > 1
    const start = page * per
    for (let local = 0; local < per; local++) {
      const g = start + local
      // Direction = fill order within the C×R page. Vertical wraps down
      // (row-major), horizontal wraps right (column-major).
      const lr = dir === 'horizontal' ? local % R : Math.floor(local / C)
      const lc = dir === 'horizontal' ? Math.floor(local / R) : local % C
      const rect = { x: lc * (colW + gap), y: lr * (rowH + gap), width: colW, height: rowH }
      place(g, rect, true)
    }
    return finish(cells, empties, N, areaW, areaH, colW, rowH, page, pageCount, 0, scrollable)
  }

  // mode === 'scroll' — snap-scroll. Derive the scroll-axis extent so exactly
  // R rows (vertical) / C columns (horizontal) fill the view; the cross-axis
  // flexes to fill. Cells scrolled partly off-screen are hidden (visible:false).
  if (dir === 'horizontal') {
    const totalCols = Math.max(C, Math.ceil(N / R))
    contentW = totalCols * colW + gap * (totalCols - 1)
    contentH = areaH
    const maxScroll = Math.max(0, contentW - areaW)
    scroll = clampN(input.scroll || 0, 0, maxScroll)
    scrollable = maxScroll > EPS
    const total = totalCols * R
    for (let g = 0; g < total; g++) {
      const c = Math.floor(g / R) // column-major
      const r = g % R
      const x = c * (colW + gap) - scroll
      place(g, { x, y: r * (rowH + gap), width: colW, height: rowH }, x >= -EPS && x + colW <= areaW + EPS)
    }
  } else {
    const totalRows = Math.max(R, Math.ceil(N / C))
    contentH = totalRows * rowH + gap * (totalRows - 1)
    contentW = areaW
    const maxScroll = Math.max(0, contentH - areaH)
    scroll = clampN(input.scroll || 0, 0, maxScroll)
    scrollable = maxScroll > EPS
    const total = totalRows * C
    for (let g = 0; g < total; g++) {
      const r = Math.floor(g / C) // row-major
      const c = g % C
      const y = r * (rowH + gap) - scroll
      place(g, { x: c * (colW + gap), y, width: colW, height: rowH }, y >= -EPS && y + rowH <= areaH + EPS)
    }
  }
  return finish(cells, empties, N, contentW, contentH, colW, rowH, 0, 1, scroll, scrollable)
}

function finish(
  cells: Array<CellRect & { visible: boolean }>,
  empties: GridSlot[],
  count: number,
  contentW: number,
  contentH: number,
  colW: number,
  rowH: number,
  page: number,
  pageCount: number,
  scroll: number,
  scrollable: boolean,
): GridLayout {
  // The lead quick-launch (+) pad is the first empty pad immediately after the
  // last active cell (global index === count), shown only when it's in view.
  const lead = empties.find((e) => e.index === count)
  const leadEmptyIndex = lead && lead.visible ? count : -1
  return { cells, empties, leadEmptyIndex, contentW, contentH, colW, rowH, page, pageCount, scroll, scrollable }
}
