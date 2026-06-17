export interface GridPreset {
  label:       string   // e.g. "2×3"
  rows:        number
  cols:        number
  description: string   // shown in tooltip
  tag?:        string   // optional badge (e.g. "default", "bulk")
}

/**
 * Common grid presets for proxy QA work.
 * Ordered by cell count — small / focused first, bulk at the end.
 */
export const GRID_PRESETS: GridPreset[] = [
  { label: '1×1', rows: 1, cols: 1, description: 'Single browser — focused testing' },
  { label: '1×2', rows: 1, cols: 2, description: '2 cells side-by-side — quick A/B' },
  { label: '2×2', rows: 2, cols: 2, description: '4 cells — small comparison grid' },
  { label: '2×3', rows: 2, cols: 3, description: '6 cells — default layout', tag: 'default' },
  { label: '2×4', rows: 2, cols: 4, description: '8 cells' },
  { label: '3×4', rows: 3, cols: 4, description: '12 cells — standard QA spread' },
  { label: '4×5', rows: 4, cols: 5, description: '20 cells — medium bulk test' },
  { label: '5×6', rows: 5, cols: 6, description: '30 cells — large proxy batch', tag: 'bulk' },
]
