export const IPC = {
  PING: 'ping',

  CELL_LAUNCH: 'cell:launch',
  CELL_NAVIGATE_BACK: 'cell:navigate-back',
  CELL_NAVIGATE_FORWARD: 'cell:navigate-forward',
  CELL_RELOAD: 'cell:reload',
  CELL_LOAD_URL: 'cell:load-url',

  CELL_STATUS_UPDATE: 'cell:status-update',
  CELL_NAV_STATE: 'cell:nav-state',

  // §4 proxy verification (main -> renderer push after fetch through cell session)
  CELL_PROXY_VERIFIED: 'cell:proxy-verified',

  // Manually re-trigger verification for a specific cell (renderer -> main, invoke)
  VERIFY_CELL: 'cell:verify',

  // Change the IP-echo URL (renderer -> main, invoke)
  SET_IP_ECHO_URL: 'set-ip-echo-url',

  GRID_SET_SIZE: 'grid:set-size',
  GRID_STATE_UPDATE: 'grid:state-update',

  PANEL_HEIGHT_CHANGE: 'panel:height-change',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
