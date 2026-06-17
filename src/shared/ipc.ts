export const IPC = {
  PING: 'ping',

  // Cell launch / close / relaunch (renderer -> main, invoke)
  CELL_LAUNCH: 'cell:launch',
  CELL_CLOSE: 'cell:close',

  // Per-cell nav (renderer -> main, invoke)
  CELL_NAVIGATE_BACK: 'cell:navigate-back',
  CELL_NAVIGATE_FORWARD: 'cell:navigate-forward',
  CELL_RELOAD: 'cell:reload',
  CELL_LOAD_URL: 'cell:load-url',

  // Main -> renderer pushes
  CELL_STATUS_UPDATE: 'cell:status-update',
  CELL_NAV_STATE: 'cell:nav-state',
  CELL_PROXY_VERIFIED: 'cell:proxy-verified',

  // Proxy verification (renderer -> main, invoke)
  VERIFY_CELL: 'cell:verify',
  SET_IP_ECHO_URL: 'set-ip-echo-url',

  // Grid layout (renderer -> main, invoke)
  GRID_SET_SIZE: 'grid:set-size',

  // Grid state push (main -> renderer)
  GRID_STATE_UPDATE: 'grid:state-update',

  // Config panel drawer (renderer -> main, invoke)
  PANEL_HEIGHT_CHANGE: 'panel:height-change',

  // Parked-cell tray (main -> renderer push)
  PARKED_TRAY_UPDATE: 'parked:tray-update',

  // Parked-cell actions (renderer -> main, invoke)
  PARKED_REMOUNT: 'parked:remount',
  PARKED_DESTROY: 'parked:destroy',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
