// Cell density (Settings → Defaults). Scales the cell chrome + the Table view.
// `cozy` is the current/default look, so its metrics are byte-identical to the
// pre-density CSS — only compact/roomy deviate.

export type CellDensity = 'compact' | 'cozy' | 'roomy'

export interface DensityMetrics {
  /** Cell header (chrome) height, px — main uses this for the native view bounds. */
  chromeH: number
  /** Cell footer height, px — main uses this for the native view bounds. */
  footerH: number
  /** Cell name font + header horizontal padding (px). */
  nameFont: number
  headerPad: number
  /** Cell footer font (px). */
  footerFont: number
  /** Table row height + body / header fonts (px). */
  tableRowH: number
  tableFont: number
  tableHeadFont: number
}

const METRICS: Record<CellDensity, DensityMetrics> = {
  compact: { chromeH: 22, footerH: 18, nameFont: 9, headerPad: 5, footerFont: 9.5, tableRowH: 28, tableFont: 11, tableHeadFont: 9 },
  cozy: { chromeH: 28, footerH: 22, nameFont: 10.5, headerPad: 8, footerFont: 11, tableRowH: 34, tableFont: 12.5, tableHeadFont: 10.5 },
  roomy: { chromeH: 34, footerH: 28, nameFont: 12, headerPad: 10, footerFont: 12.5, tableRowH: 46, tableFont: 14, tableHeadFont: 12 },
}

export function densityMetrics(d: CellDensity): DensityMetrics {
  return METRICS[d] ?? METRICS.cozy
}

/** CSS custom properties the renderer sets on the app root to drive density. */
export function densityVars(d: CellDensity): Record<string, string> {
  const m = densityMetrics(d)
  return {
    '--cell-header-h': `${m.chromeH}px`,
    '--cell-footer-h': `${m.footerH}px`,
    '--cell-name-font': `${m.nameFont}px`,
    '--cell-header-pad': `${m.headerPad}px`,
    '--cell-footer-font': `${m.footerFont}px`,
    '--table-row-h': `${m.tableRowH}px`,
    '--table-font': `${m.tableFont}px`,
    '--table-head-font': `${m.tableHeadFont}px`,
  }
}
