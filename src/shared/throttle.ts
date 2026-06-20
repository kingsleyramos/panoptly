/**
 * Pure throttle-decision logic for "Throttle inactive cells" (#45).
 *
 * The old implementation relied on `webContents.setFrameRate`, which only takes
 * effect under offscreen rendering — so it did nothing for the visible
 * WebContentsViews Panoptly uses, and throttle-on vs -off measured within noise.
 * The effective lever for visible renderers is the CDP
 * `Emulation.setCPUThrottlingRate` multiplier; this module decides which rate a
 * given cell should run at so the main process can apply it (and so the decision
 * is unit-testable without Electron).
 */

/** CPU multiplier for the active (hovered/soloed) cell and when throttle is off. */
export const ACTIVE_CPU_RATE = 1
/** CPU multiplier applied to idle cells while throttling (≈Nx slower JS/animation). */
export const THROTTLED_CPU_RATE = 4

export interface ThrottleDecision {
  /** The "Throttle inactive cells" toggle. */
  enabled: boolean
  /** Mirror/co-pilot mode pauses throttling (followers must stay glassy). */
  mirror: boolean
  /** The currently active slot (soloed, else hovered); null = none. */
  activeSlot: number | null
  /** The slot being decided. */
  cellSlot: number
}

/**
 * The CDP CPU-throttling rate a cell should run at: 1 (full speed) for the
 * active cell, when the feature is off, or while mirroring; otherwise the
 * throttled multiplier.
 */
export function throttleRateFor(p: ThrottleDecision): number {
  const throttling = p.enabled && !p.mirror
  if (!throttling) return ACTIVE_CPU_RATE
  return p.cellSlot === p.activeSlot ? ACTIVE_CPU_RATE : THROTTLED_CPU_RATE
}
