// Typed IPC channel names shared between main process and renderer.
// Import from both sides to keep the contract in sync.

export const IPC = {
  // Lifecycle
  PING: 'ping',

  // Cell launch (renderer -> main, invoke)
  CELL_LAUNCH: 'cell:launch',

  // Per-cell navigation controls (renderer -> main, invoke)
  CELL_NAVIGATE_BACK: 'cell:navigate-back',
  CELL_NAVIGATE_FORWARD: 'cell:navigate-forward',
  CELL_RELOAD: 'cell:reload',
  CELL_LOAD_URL: 'cell:load-url',

  // Cell status push (main -> renderer, send)
  CELL_STATUS_UPDATE: 'cell:status-update',

  // Cell navigation state push (main -> renderer, send)
  CELL_NAV_STATE: 'cell:nav-state',

  // Grid layout (renderer -> main, invoke)
  GRID_SET_SIZE: 'grid:set-size',

  // Grid state push (main -> renderer, send)
  GRID_STATE_UPDATE: 'grid:state-update',

  // Config panel drawer height (renderer -> main, invoke)
  PANEL_HEIGHT_CHANGE: 'panel:height-change',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
