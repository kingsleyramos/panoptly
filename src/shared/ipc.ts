export const IPC = {
  PING: 'ping',

  // Custom window controls (renderer → main, invoke)
  WINDOW_MINIMIZE: 'window:minimize',
  WINDOW_MAXIMIZE: 'window:maximize',
  WINDOW_TOGGLE_FULLSCREEN: 'window:toggle-fullscreen',
  WINDOW_CLOSE: 'window:close',
  WINDOW_IS_MAXIMIZED: 'window:is-maximized',
  WINDOW_SHOW_MENU: 'window:show-menu',
  // Main → renderer push: boolean (true=maximized / true=fullscreen)
  WINDOW_MAXIMIZED_CHANGE:  'window:maximized-change',
  WINDOW_FULLSCREEN_CHANGE: 'window:fullscreen-change',
  // Main → renderer push: {visible: boolean} when menu toggles browser bars
  CHROME_VISIBLE_CHANGE: 'chrome-visible-change',

  // Main → renderer push: cell under cursor ({slotIndex: number|null})
  // Used to sync table row highlight when cursor is over a WebContentsView viewport
  CELL_HOVER: 'cell:hover',

  CELL_LAUNCH: 'cell:launch',
  CELL_CLOSE: 'cell:close',
  CELL_NAVIGATE_BACK: 'cell:navigate-back',
  CELL_NAVIGATE_FORWARD: 'cell:navigate-forward',
  CELL_RELOAD: 'cell:reload',
  CELL_LOAD_URL: 'cell:load-url',

  CELL_STATUS_UPDATE: 'cell:status-update',
  CELL_NAV_STATE: 'cell:nav-state',
  CELL_PROXY_VERIFIED: 'cell:proxy-verified',
  // main → renderer push: a cell was clicked (incl. its live body) → select it
  CELL_SELECTED: 'cell:selected',

  // Per-cell devtools + solo/expand (renderer → main, invoke)
  CELL_OPEN_DEVTOOLS: 'cell:open-devtools',
  CELL_SOLO: 'cell:solo',
  // Main → renderer push: which slot is soloed ({slotIndex: number|null})
  CELL_SOLO_STATE: 'cell:solo-state',

  VERIFY_CELL: 'cell:verify',
  SET_IP_ECHO_URL: 'set-ip-echo-url',

  // Persistent app settings (renderer → main, invoke)
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',

  GRID_SET_SIZE: 'grid:set-size',
  // Per-row/column weights for resizable cells (renderer → main, invoke)
  GRID_SET_WEIGHTS: 'grid:set-weights',
  // Grid sizing mode + direction (the ▦ Fit ▾ menu) — renderer → main, invoke.
  GRID_SET_SIZING: 'grid:set-sizing',
  // Current page for Pages mode — renderer → main, invoke.
  GRID_SET_PAGE: 'grid:set-page',
  // Scroll offset for Snap-scroll mode — renderer → main, invoke.
  GRID_SET_SCROLL: 'grid:set-scroll',
  GRID_STATE_UPDATE: 'grid:state-update',
  GET_GRID_STATE: 'grid:get-state',
  OPEN_HELP: 'app:open-help',
  OPEN_SETTINGS: 'app:open-settings',
  TOGGLE_PROXY_LABELS: 'app:toggle-proxy-labels',
  // Temporarily hide/show all cells so React popovers render above them
  CELLS_HIDE: 'cells:hide',
  CELLS_SHOW: 'cells:show',

  // Export results to file (renderer → main, invoke)
  EXPORT_RESULTS: 'export:results',
  // Reveal a saved file in the OS file manager (renderer → main, invoke)
  REVEAL_PATH: 'shell:reveal-path',

  // Trigger export from native menu (main → renderer, send)
  TRIGGER_EXPORT: 'export:trigger',

  // Staggered batch launch (renderer → main, invoke)
  // Replaces N individual CELL_LAUNCH calls with a single coordinated launch
  // that respects a concurrency limit and inter-batch delay.
  CELLS_LAUNCH_BATCH: 'cells:launch-batch',

  // Toggle cell chrome strip height (renderer → main, invoke)
  // When hidden: WebContentsViews fill the full cell height (no 32px chrome offset)
  SET_CELL_CHROME_VISIBLE: 'cell-chrome:set-visible',

  // Renderer pushes its current view/table UI state (debounced) so main can fold it
  // into any workspace save. Main applies a restored file's UI back on Open.
  UI_STATE_PUSH:  'ui-state:push',   // renderer → main (send)
  UI_STATE_APPLY: 'ui-state:apply',  // main → renderer (send): apply this UI snapshot

  // Per-cell audio mute (renderer → main, invoke)
  CELL_SET_MUTED:   'cell:set-muted',
  // Per-cell label / nickname override (renderer → main, invoke). Independent of
  // the proxy label so a cell can be renamed inline even without a proxy.
  CELL_SET_LABEL:   'cell:set-label',
  // Configured-but-not-launched placeholder cells (renderer → main, invoke).
  // Create one (no-URL import row); update its config (assigning a URL launches it).
  CELL_CREATE_PLACEHOLDER: 'cell:create-placeholder',
  CELL_PLACEHOLDER_SET:    'cell:placeholder-set',
  // Manually park a live cell (renderer → main, invoke) — suspend to ~0 memory
  CELL_PARK:        'cell:park',
  // Hide/show a cell's native body so a designed DOM error state can cover it
  // (renderer → main, invoke). Hidden cells stay hidden across relayouts.
  CELL_SET_BODY_VISIBLE: 'cell:set-body-visible',
  // cell agent → main: the user pressed inside the cell's web body
  CELL_AGENT_CLICK: 'cell:agent-click',
  CELLS_MUTE_ALL:   'cells:mute-all',
  CELLS_UNMUTE_ALL: 'cells:unmute-all',

  // Batch operations across all live cells (renderer → main, invoke)
  CELLS_VERIFY_ALL: 'cells:verify-all',
  CELLS_RELOAD_ALL: 'cells:reload-all',
  // Reload a specific set of cells (bulk-select / relaunch-failed), staggered by
  // the reload concurrency + delay settings.
  CELLS_RELOAD_MANY: 'cells:reload-many',
  CELLS_STOP_ALL:   'cells:stop-all',
  CELLS_CLOSE_ALL:  'cells:close-all',

  PANEL_HEIGHT_CHANGE: 'panel:height-change',
  // Side insets reserved by the renderer for the left workspace rail and the
  // right inspector. { left, right } px — main shrinks/offsets the native cell
  // views so they never sit under those panels.
  SIDE_INSETS_CHANGE: 'layout:side-insets',

  PARKED_TRAY_UPDATE: 'parked:tray-update',
  PARKED_REMOUNT: 'parked:remount',
  PARKED_DESTROY: 'parked:destroy',

  // Workspace document commands (standard Save / Save As). SESSION_SAVE writes
  // the current file (prompts the first time); SESSION_SAVE_AS always prompts.
  // SESSION_NEW forgets the current file (so the next Save prompts).
  SESSION_SAVE: 'session:save',
  SESSION_SAVE_AS: 'session:save-as',
  SESSION_LOAD: 'session:load',
  SESSION_NEW: 'session:new',

  // Named in-app workspaces: snapshot current state / restore from data
  WORKSPACE_SNAPSHOT: 'workspace:snapshot',
  WORKSPACE_RESTORE: 'workspace:restore',
  // Export the current workspace to a shareable file with a content preset
  // (back-compat) or a per-field selection from the Export Workspace modal.
  WORKSPACE_EXPORT: 'workspace:export',
  WORKSPACE_EXPORT_SELECTION: 'workspace:export-selection',
  // Save As with the same field selection (binds the workspace path), renderer → main.
  WORKSPACE_SAVE_AS_SELECTION: 'workspace:save-as-selection',
  // main → renderer: open the Export Workspace / Export Results modals (from the
  // native menu), so both menus reach the same dialogs.
  OPEN_EXPORT_WORKSPACE: 'workspace:open-export',
  // main → renderer: open the same dialog in Save As mode (Ctrl+Shift+S).
  OPEN_SAVE_WORKSPACE_AS: 'workspace:open-save-as',
  OPEN_EXPORT_RESULTS: 'export:open-results',
  // Named-workspace store: userData/workspaces.json, main-owned
  WORKSPACE_LIST: 'workspace:list',
  WORKSPACE_SAVE: 'workspace:save',
  WORKSPACE_DELETE: 'workspace:delete',
  // Launch presets (NAV-01): label+proxy+URL snapshots stored in the workspace file
  // Cancel an in-progress staggered batch launch (stops the remaining waves).
  CELLS_LAUNCH_CANCEL: 'cells:launch-cancel',
  // main -> renderer batch-launch progress ({ total, done, active }).
  LAUNCH_PROGRESS: 'cells:launch-progress',
  PRESET_LIST: 'preset:list',
  PRESET_SAVE: 'preset:save',
  // Snapshot the current live grid into a preset (main embeds proxy passwords).
  PRESET_SAVE_CURRENT: 'preset:save-current',
  PRESET_DELETE: 'preset:delete',
  // main -> renderer push after presets change (a workspace restore, or save/delete)
  PRESETS_UPDATE: 'preset:update',
  // Auto-restore: renderer pulls the auto-saved last session on startup
  SESSION_GET_LAST: 'session:get-last',
  // renderer pulls boot-time notices (settings reset / no credential store)
  STARTUP_NOTICES: 'app:startup-notices',

  // Live resource stats push (main -> renderer, 2s interval)
  STATS_UPDATE: 'stats:update',
  CELL_STATS_UPDATE: 'cell-stats:update',
  // main -> renderer: app RAM crossed the user's warning threshold
  MEM_WARNING: 'mem:warning',

  // Rendering emulation: off / mobile / desktop (renderer -> main, invoke)
  SET_EMULATION_MODE: 'emulation:set',

  // Emulation mode state push (main -> renderer)
  EMULATION_MODE_STATE: 'emulation:state',

  // Viewport emulation: target render width, scaled to fit (renderer -> main)
  SET_VIEWPORT_WIDTH: 'viewport:set',
  // Viewport state push (main -> renderer): { width } (0 = auto)
  VIEWPORT_STATE: 'viewport:state',

  // Location override: spoof geolocation + locale to a city (renderer -> main)
  SET_LOCATION: 'location:set',
  // Location state push (main -> renderer): { locationId } (null = off)
  LOCATION_STATE: 'location:state',

  // Pre-launch proxy health test (renderer -> main, invoke): returns results[]
  PROXIES_TEST: 'proxies:test',

  // Per-cell override (viewport / zoom) on top of the global emulation defaults
  SET_CELL_OVERRIDE: 'cell:set-override',
  // Per-cell location override (M-13): a city id, or null to reset to AUTO/inherit.
  SET_CELL_LOCATION: 'cell:set-location',

  // ── Mirror / Co-pilot mode ────────────────────────────────────────────────
  // Enter/exit the mode + choose the leader (renderer -> main, invoke)
  MIRROR_SET_MODE: 'mirror:set-mode',
  MIRROR_SET_LEADER: 'mirror:set-leader',
  // Mode state push (main -> renderer): { enabled, leaderSlot }
  MIRROR_STATE: 'mirror:state',
  // Broadcast a nav action from the leader to every live cell (renderer -> main)
  MIRROR_NAV: 'mirror:nav',
  // Cursor stream from the leader cell agent -> main (cell agent -> main)
  MIRROR_CURSOR_IN: 'mirror:cursor-in',
  // Cursor stream relayed main -> every follower cell agent
  MIRROR_CURSOR_OUT: 'mirror:cursor-out',
  // Scroll stream leader -> main -> followers
  MIRROR_SCROLL_IN: 'mirror:scroll-in',
  MIRROR_SCROLL_OUT: 'mirror:scroll-out',
  // Click: leader -> main -> followers (element locator)
  MIRROR_CLICK_IN: 'mirror:click-in',
  MIRROR_CLICK_OUT: 'mirror:click-out',
  // A follower's resolved click point -> main delivers a trusted sendInputEvent
  MIRROR_CLICK_DELIVER: 'mirror:click-deliver',
  // Keystroke: leader -> main -> followers (focus by locator)
  MIRROR_KEY_IN: 'mirror:key-in',
  MIRROR_KEY_OUT: 'mirror:key-out',
  // A follower's keystroke -> main delivers a trusted sendInputEvent
  MIRROR_KEY_DELIVER: 'mirror:key-deliver',
  // Mode/leader pushed to a cell agent so it knows to capture or to follow
  MIRROR_AGENT_STATE: 'mirror:agent-state',
  // A cell agent reports its cell was clicked in mirror mode -> promote to leader
  MIRROR_AGENT_PROMOTE: 'mirror:agent-promote',
  // A freshly (re)injected cell agent asks main to resend its current role
  MIRROR_AGENT_READY: 'mirror:agent-ready',
} as const

export type IpcChannel = typeof IPC[keyof typeof IPC]
