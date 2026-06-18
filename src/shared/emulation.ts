// Viewport emulation math (M12) — single source of truth for the device-toolbar
// style "render at a target viewport width, scale the page to fit the cell"
// transform. Pure + unit-tested; the main process feeds the result straight into
// `webContents.enableDeviceEmulation`.

/** Standard desktop viewport-width presets (CSS px) offered in the picker. */
export const VIEWPORT_PRESETS = [1280, 1366, 1440, 1920] as const

/** Hard bounds for a custom viewport width (px). */
export const VIEWPORT_MIN = 320
export const VIEWPORT_MAX = 4096

export interface ViewportEmulation {
  /** Emulated CSS viewport width the page believes it has. */
  width: number
  /** Emulated CSS viewport height (cell height ÷ scale, so it fills the cell). */
  height: number
  /** Render scale applied to fit the emulated viewport into the cell (≤ 1). */
  scale: number
}

/**
 * Compute the emulation transform for a cell asked to render at `viewportWidth`.
 * The page is laid out at the target width and scaled down to fit the cell — so
 * a full 1440-px desktop layout can be previewed inside a 480-px tile.
 *
 * Returns `null` when no viewport is requested (≤ 0) or the cell has no area.
 * Scale is capped at 1: we only ever shrink a wider viewport into a smaller
 * cell, never magnify (magnifying would just blur the page).
 */
export function computeViewportEmulation(
  viewportWidth: number,
  cellWidth: number,
  cellHeight: number,
): ViewportEmulation | null {
  if (!(viewportWidth > 0) || !(cellWidth > 0) || !(cellHeight > 0)) return null
  const scale = Math.min(1, cellWidth / viewportWidth)
  const height = Math.round(cellHeight / scale)
  return { width: Math.round(viewportWidth), height, scale }
}

/** Clamp a requested custom width to the supported range (0 passes through = auto). */
export function clampViewportWidth(width: number): number {
  if (!Number.isFinite(width) || width <= 0) return 0
  return Math.max(VIEWPORT_MIN, Math.min(Math.round(width), VIEWPORT_MAX))
}
