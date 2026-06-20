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

/**
 * Menu accelerators that jump straight to a grid size (mirrors the Grid menu's
 * CmdOrCtrl+1/2/3/6 registered in the main process). Surfaced on the grid-popover
 * presets so the keyboard shortcuts are discoverable (#25).
 */
const GRID_SHORTCUTS: Record<string, string> = {
  '1x1': 'Ctrl+1',
  '2x3': 'Ctrl+2',
  '3x4': 'Ctrl+3',
  '5x6': 'Ctrl+6',
}

/** The Ctrl+N accelerator that jumps to a given grid size, if one exists. */
export function gridShortcut(rows: number, cols: number): string | undefined {
  return GRID_SHORTCUTS[`${rows}x${cols}`]
}
