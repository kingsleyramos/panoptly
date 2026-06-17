// Typed IPC channel names shared between main process and renderer.
// Import from both sides to keep the contract in sync.

export const IPC = {
  // Lifecycle
  PING: 'ping',

  // Cell operations (renderer -> main, invoke/handle)
  CELL_LAUNCH: 'cell:launch',

  // Cell status push (main -> renderer, send/on)
  CELL_STATUS_UPDATE: 'cell:status-update',

  // Grid layout (renderer -> main, invoke/handle)
  GRID_SET_SIZE: 'grid:set-size',

  // Grid state push (main -> renderer, send/on)
  GRID_STATE_UPDATE: 'grid:state-update',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
