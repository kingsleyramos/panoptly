export const IPC = {
  PING: 'ping',

  CELL_LAUNCH: 'cell:launch',
  CELL_CLOSE: 'cell:close',
  CELL_NAVIGATE_BACK: 'cell:navigate-back',
  CELL_NAVIGATE_FORWARD: 'cell:navigate-forward',
  CELL_RELOAD: 'cell:reload',
  CELL_LOAD_URL: 'cell:load-url',

  CELL_STATUS_UPDATE: 'cell:status-update',
  CELL_NAV_STATE: 'cell:nav-state',
  CELL_PROXY_VERIFIED: 'cell:proxy-verified',

  VERIFY_CELL: 'cell:verify',
  SET_IP_ECHO_URL: 'set-ip-echo-url',

  GRID_SET_SIZE: 'grid:set-size',
  GRID_STATE_UPDATE: 'grid:state-update',

  PANEL_HEIGHT_CHANGE: 'panel:height-change',

  PARKED_TRAY_UPDATE: 'parked:tray-update',
  PARKED_REMOUNT: 'parked:remount',
  PARKED_DESTROY: 'parked:destroy',

  // Session file save/load (renderer -> main, invoke)
  SESSION_SAVE: 'session:save',
  SESSION_LOAD: 'session:load',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
