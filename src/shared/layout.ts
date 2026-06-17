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
