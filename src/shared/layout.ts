// §3 rule 3: single source of truth for cell rectangles.
// Both main process (setBounds calls) and renderer (visual overlay) call this
// function with the same inputs so they can never drift apart.

export interface CellRect {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Compute the rectangle for every grid slot.
 * Coordinates are relative to the top-left of the available area (no toolbar offset).
 * The caller is responsible for adding the toolbar offset before calling setBounds.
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

// ── Grid sizing modes (the ⛶ menu) ──────────────────────────────────────────
// Fit       — every cell fits one screen (the weight-distributed default).
// Horizontal— lock column width, scroll sideways.
// Vertical  — lock row height, scroll down.
// Free      — lock both, scroll both axes.
export type GridSizingMode = 'fit' | 'horizontal' | 'vertical' | 'free'

export const CELL_SIZE_MIN = 160
export const CELL_SIZE_MAX = 1200

export interface GridLayoutInput {
  mode: GridSizingMode
  cols: number
  rows: number
  columnWeights: number[]
  rowWeights: number[]
  /** Locked cell width / height (px) used by the fixed modes. */
  cellW: number
  cellH: number
  gap: number
  areaW: number
  areaH: number
  scrollLeft: number
  scrollTop: number
}

export interface GridLayout {
  /** Slot rects, already offset by the (clamped) scroll, relative to the area. */
  rects: CellRect[]
  /** Virtual content size — drives the scroll container + scrollbar extent. */
  contentW: number
  contentH: number
  /** Per-slot: is the rect fully inside the visible area (drives native-view show/hide). */
  visible: boolean[]
  /** The scroll actually applied after clamping to [0, content - area]. */
  scrollLeft: number
  scrollTop: number
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v))
}

/**
 * The single source of truth for grid layout across all sizing modes. `fit`
 * delegates to computeLayout (byte-identical to the legacy path); the fixed
 * modes lay cells out at a locked size and offset them by the clamped scroll.
 * Both the renderer (DOM tiles) and main (native view bounds) call this with
 * the same inputs so they never drift.
 */
export function computeGridLayout(input: GridLayoutInput): GridLayout {
  const { mode, cols, rows, columnWeights, rowWeights, cellW, cellH, gap, areaW, areaH } = input
  if (mode === 'fit' || cols === 0 || rows === 0) {
    const rects = computeLayout(columnWeights, rowWeights, gap, areaW, areaH)
    return { rects, contentW: areaW, contentH: areaH, visible: rects.map(() => true), scrollLeft: 0, scrollTop: 0 }
  }
  const lockW = mode === 'horizontal' || mode === 'free'
  const lockH = mode === 'vertical' || mode === 'free'
  const colW = lockW ? cellW : Math.max(1, Math.floor((areaW - gap * (cols - 1)) / cols))
  const rowH = lockH ? cellH : Math.max(1, Math.floor((areaH - gap * (rows - 1)) / rows))
  const contentW = lockW ? cols * colW + gap * (cols - 1) : areaW
  const contentH = lockH ? rows * rowH + gap * (rows - 1) : areaH
  const sl = lockW ? clamp(input.scrollLeft, 0, Math.max(0, contentW - areaW)) : 0
  const st = lockH ? clamp(input.scrollTop, 0, Math.max(0, contentH - areaH)) : 0
  const rects: CellRect[] = []
  const visible: boolean[] = []
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = c * (colW + gap) - sl
      const y = r * (rowH + gap) - st
      rects.push({ x, y, width: colW, height: rowH })
      // Fully inside the visible area (small epsilon for rounding).
      visible.push(x >= -0.5 && y >= -0.5 && x + colW <= areaW + 0.5 && y + rowH <= areaH + 0.5)
    }
  }
  return { rects, contentW, contentH, visible, scrollLeft: sl, scrollTop: st }
}
