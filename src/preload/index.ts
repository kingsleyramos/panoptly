import { contextBridge, ipcRenderer } from 'electron'
import type { IpcRendererEvent } from 'electron'
import { IPC } from '../shared/ipc'
import type {
  CellLaunchArgs, CellLaunchResult, CellStatusUpdatePayload, LaunchProgressPayload,
  CellNavArgs, CellReloadArgs, CellLoadUrlArgs, CellCloseArgs,
  CellNavStatePayload, CellProxyVerifiedPayload, CellSelectedPayload,
  GridSetSizeArgs, GridSetSizingArgs, GridSetPageArgs, GridSetScrollArgs, GridStatePayload, ReloadMode,
  PanelHeightArgs, SetIpEchoUrlArgs, VerifyCellArgs,
  ParkedTrayPayload, ParkedRemountArgs, ParkedDestroyArgs,
  StatsPayload, MemWarningPayload, CellStatsPayload, SetEmulationModeArgs, EmulationModeStatePayload, EmulationMode,
  SetViewportWidthArgs, ViewportStatePayload,
  SetLocationArgs, LocationStatePayload,
  ProxyTestResult, ProxiesTestArgs, CellOverridePatch,
  MirrorStatePayload, MirrorSetModeArgs, MirrorSetLeaderArgs, MirrorNavArgs,
  ReloadAllArgs, ReloadManyArgs, ExportResultsArgs, CellSetMutedArgs, CellSetLabelArgs,
  CellCreatePlaceholderArgs, CellPlaceholderSetArgs,
  CellsLaunchBatchArgs, AppSettings, AppSettingsPatch,
  SessionFile, WorkspaceRestoreArgs, WorkspaceExportArgs, WorkspaceExportSelectionArgs, WorkspaceUiState,
  WorkspaceSaveArgs, WorkspaceDeleteArgs,
  LaunchPreset, PresetSaveArgs, PresetSaveCurrentArgs, PresetDeleteArgs,
  StartupNotices,
} from '../shared/types'
import type { ExportPreset, WorkspaceExportSelection } from '../shared/workspaceExport'
import type { Workspace } from '../shared/workspaces'

const api = {
  ping: (): Promise<string> => ipcRenderer.invoke(IPC.PING),

  window: {
    minimize:    (): Promise<void>    => ipcRenderer.invoke(IPC.WINDOW_MINIMIZE),
    maximize:    (): Promise<void>    => ipcRenderer.invoke(IPC.WINDOW_MAXIMIZE),
    toggleFullScreen: (): Promise<void> => ipcRenderer.invoke(IPC.WINDOW_TOGGLE_FULLSCREEN),
    close:       (): Promise<void>    => ipcRenderer.invoke(IPC.WINDOW_CLOSE),
    isMaximized: (): Promise<boolean> => ipcRenderer.invoke(IPC.WINDOW_IS_MAXIMIZED),
    showMenu:    (name: string): Promise<void> => ipcRenderer.invoke(IPC.WINDOW_SHOW_MENU, name),
  },

  getGridState: (): Promise<GridStatePayload> => ipcRenderer.invoke(IPC.GET_GRID_STATE),
  openHelp: (): Promise<void> => ipcRenderer.invoke(IPC.OPEN_HELP),
  // Call before opening any React popover/dropdown so cells don't render on top
  hideCells: (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_HIDE),
  showCells: (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_SHOW),

  // Export results to a file via native save dialog
  exportResults: (args: ExportResultsArgs): Promise<string | null> => ipcRenderer.invoke(IPC.EXPORT_RESULTS, args),
  revealPath: (path: string): Promise<void> => ipcRenderer.invoke(IPC.REVEAL_PATH, path),

  // Boot-time notices (settings reset / no credential store), pulled once on mount
  getStartupNotices: (): Promise<StartupNotices> => ipcRenderer.invoke(IPC.STARTUP_NOTICES),

  // Pre-launch proxy health test
  testProxies: (lines: string[]): Promise<ProxyTestResult[]> =>
    ipcRenderer.invoke(IPC.PROXIES_TEST, { lines } as ProxiesTestArgs),

  // Staggered batch launch
  launchBatch: (args: CellsLaunchBatchArgs): Promise<void> => ipcRenderer.invoke(IPC.CELLS_LAUNCH_BATCH, args),
  cancelLaunchBatch: (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_LAUNCH_CANCEL),

  // Cell chrome strip visibility
  setCellChromeVisible: (visible: boolean): Promise<void> =>
    ipcRenderer.invoke(IPC.SET_CELL_CHROME_VISIBLE, { visible }),

  // Push the current view/table UI state so main can fold it into any workspace save.
  pushUiState: (ui: WorkspaceUiState): void => ipcRenderer.send(IPC.UI_STATE_PUSH, ui),

  // Audio mute controls
  muteAll:   (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_MUTE_ALL),
  unmuteAll: (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_UNMUTE_ALL),

  // Batch operations across all live cells
  verifyAll: (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_VERIFY_ALL),
  reloadAll: (mode: ReloadMode): Promise<void> => ipcRenderer.invoke(IPC.CELLS_RELOAD_ALL, { mode } as ReloadAllArgs),
  reloadMany: (slots: number[], mode: ReloadMode): Promise<void> => ipcRenderer.invoke(IPC.CELLS_RELOAD_MANY, { slots, mode } as ReloadManyArgs),
  stopAll:   (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_STOP_ALL),
  closeAll:  (): Promise<void> => ipcRenderer.invoke(IPC.CELLS_CLOSE_ALL),

  cell: {
    launch: (slotIndex: number, proxyLine: string, url: string, reuseSession = false): Promise<CellLaunchResult> =>
      ipcRenderer.invoke(IPC.CELL_LAUNCH, { slotIndex, proxyLine, url, reuseSession } as CellLaunchArgs),
    close: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_CLOSE, { slotIndex } as CellCloseArgs),
    navigateBack: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_NAVIGATE_BACK, { slotIndex } as CellNavArgs),
    navigateForward: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_NAVIGATE_FORWARD, { slotIndex } as CellNavArgs),
    reload: (slotIndex: number, mode: ReloadMode): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_RELOAD, { slotIndex, mode } as CellReloadArgs),
    loadUrl: (slotIndex: number, url: string): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_LOAD_URL, { slotIndex, url } as CellLoadUrlArgs),
    verify: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.VERIFY_CELL, { slotIndex } as VerifyCellArgs),
    setMuted: (slotIndex: number, muted: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_SET_MUTED, { slotIndex, muted } as CellSetMutedArgs),
    setLabel: (slotIndex: number, label: string): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_SET_LABEL, { slotIndex, label } as CellSetLabelArgs),
    createPlaceholder: (args: CellCreatePlaceholderArgs): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_CREATE_PLACEHOLDER, args),
    setPlaceholder: (args: CellPlaceholderSetArgs): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_PLACEHOLDER_SET, args),
    park: (slotIndex: number): Promise<void> => ipcRenderer.invoke(IPC.CELL_PARK, slotIndex),
    openDevTools: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_OPEN_DEVTOOLS, { slotIndex }),
    solo: (slotIndex: number | null): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_SOLO, { slotIndex }),
    setOverride: (patch: CellOverridePatch): Promise<void> =>
      ipcRenderer.invoke(IPC.SET_CELL_OVERRIDE, patch),
    setLocation: (slotIndex: number, locationId: string | null): Promise<void> =>
      ipcRenderer.invoke(IPC.SET_CELL_LOCATION, { slotIndex, locationId }),
    setBodyVisible: (slotIndex: number, visible: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.CELL_SET_BODY_VISIBLE, { slotIndex, visible }),
  },

  grid: {
    setSize: (rows: number, cols: number): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_SIZE, { rows, cols } as GridSetSizeArgs),
    setWeights: (columnWeights: number[], rowWeights: number[]): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_WEIGHTS, { columnWeights, rowWeights }),
    setSizing: (mode: GridSetSizingArgs['mode'], dir: GridSetSizingArgs['dir']): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_SIZING, { mode, dir } as GridSetSizingArgs),
    setPage: (page: number): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_PAGE, { page } as GridSetPageArgs),
    setScroll: (scrollLeft: number, scrollTop: number): Promise<void> =>
      ipcRenderer.invoke(IPC.GRID_SET_SCROLL, { scrollLeft, scrollTop } as GridSetScrollArgs),
  },

  panel: {
    setHeight: (panelHeight: number): Promise<void> =>
      ipcRenderer.invoke(IPC.PANEL_HEIGHT_CHANGE, { panelHeight } as PanelHeightArgs),
  },

  layout: {
    setSideInsets: (insets: { left: number; right: number; bottom: number }): Promise<void> =>
      ipcRenderer.invoke(IPC.SIDE_INSETS_CHANGE, insets),
  },

  settings: {
    getAll: (): Promise<AppSettings> => ipcRenderer.invoke(IPC.SETTINGS_GET),
    set: (patch: AppSettingsPatch): Promise<AppSettings> => ipcRenderer.invoke(IPC.SETTINGS_SET, patch),
    setIpEchoUrl: (url: string): Promise<void> =>
      ipcRenderer.invoke(IPC.SET_IP_ECHO_URL, { url } as SetIpEchoUrlArgs),
    setEmulationMode: (mode: EmulationMode): Promise<void> =>
      ipcRenderer.invoke(IPC.SET_EMULATION_MODE, { mode } as SetEmulationModeArgs),
    setViewportWidth: (width: number): Promise<void> =>
      ipcRenderer.invoke(IPC.SET_VIEWPORT_WIDTH, { width } as SetViewportWidthArgs),
    setLocation: (locationId: string | null): Promise<void> =>
      ipcRenderer.invoke(IPC.SET_LOCATION, { locationId } as SetLocationArgs),
  },

  // Mirror / Co-pilot mode
  mirror: {
    setMode: (enabled: boolean): Promise<void> =>
      ipcRenderer.invoke(IPC.MIRROR_SET_MODE, { enabled } as MirrorSetModeArgs),
    setLeader: (slotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.MIRROR_SET_LEADER, { slotIndex } as MirrorSetLeaderArgs),
    nav: (args: MirrorNavArgs): Promise<void> =>
      ipcRenderer.invoke(IPC.MIRROR_NAV, args),
  },

  session: {
    // Standard document commands. save = Save (current file), saveAs always
    // prompts, newSession forgets the bound file (next Save prompts).
    save: (): Promise<void> => ipcRenderer.invoke(IPC.SESSION_SAVE),
    saveAs: (): Promise<void> => ipcRenderer.invoke(IPC.SESSION_SAVE_AS),
    load: (): Promise<void> => ipcRenderer.invoke(IPC.SESSION_LOAD),
    newSession: (): Promise<void> => ipcRenderer.invoke(IPC.SESSION_NEW),
    // Named in-app workspaces
    snapshot: (): Promise<SessionFile> => ipcRenderer.invoke(IPC.WORKSPACE_SNAPSHOT),
    restore: (file: SessionFile): Promise<boolean> =>
      ipcRenderer.invoke(IPC.WORKSPACE_RESTORE, { file } as WorkspaceRestoreArgs),
    // Back-compat: export the workspace to a file with a content preset
    exportWorkspace: (preset: ExportPreset): Promise<void> =>
      ipcRenderer.invoke(IPC.WORKSPACE_EXPORT, { preset } as WorkspaceExportArgs),
    // Export the workspace with the per-field selection from the modal
    exportWorkspaceSelection: (selection: WorkspaceExportSelection): Promise<void> =>
      ipcRenderer.invoke(IPC.WORKSPACE_EXPORT_SELECTION, { selection } as WorkspaceExportSelectionArgs),
    // Save As with the per-field selection (prompts for a path + binds it)
    saveWorkspaceAsSelection: (selection: WorkspaceExportSelection): Promise<void> =>
      ipcRenderer.invoke(IPC.WORKSPACE_SAVE_AS_SELECTION, { selection } as WorkspaceExportSelectionArgs),
    // Auto-restore: the last auto-saved session, or null
    getLast: (): Promise<SessionFile | null> => ipcRenderer.invoke(IPC.SESSION_GET_LAST),
  },

  // Named-workspace store: main-owned userData/workspaces.json
  workspace: {
    list: (): Promise<Workspace[]> => ipcRenderer.invoke(IPC.WORKSPACE_LIST),
    save: (name: string, data: SessionFile): Promise<Workspace[]> =>
      ipcRenderer.invoke(IPC.WORKSPACE_SAVE, { name, data } as WorkspaceSaveArgs),
    delete: (id: string): Promise<Workspace[]> =>
      ipcRenderer.invoke(IPC.WORKSPACE_DELETE, { id } as WorkspaceDeleteArgs),
  },

  // Launch presets (NAV-01): label+proxy+URL snapshots stored in the workspace file.
  preset: {
    list: (): Promise<LaunchPreset[]> => ipcRenderer.invoke(IPC.PRESET_LIST),
    save: (name: string, labels: string, urls: string, proxies: string): Promise<LaunchPreset[]> =>
      ipcRenderer.invoke(IPC.PRESET_SAVE, { name, labels, urls, proxies } as PresetSaveArgs),
    saveCurrent: (name: string): Promise<LaunchPreset[]> =>
      ipcRenderer.invoke(IPC.PRESET_SAVE_CURRENT, { name } as PresetSaveCurrentArgs),
    delete: (id: string): Promise<LaunchPreset[]> =>
      ipcRenderer.invoke(IPC.PRESET_DELETE, { id } as PresetDeleteArgs),
  },

  parked: {
    remount: (partition: string, targetSlotIndex: number): Promise<void> =>
      ipcRenderer.invoke(IPC.PARKED_REMOUNT, { partition, targetSlotIndex } as ParkedRemountArgs),
    destroy: (partition: string): Promise<void> =>
      ipcRenderer.invoke(IPC.PARKED_DESTROY, { partition } as ParkedDestroyArgs),
  },

  on: {
    cellStatusUpdate: (cb: (d: CellStatusUpdatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellStatusUpdatePayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_STATUS_UPDATE, l); return () => ipcRenderer.removeListener(IPC.CELL_STATUS_UPDATE, l)
    },
    cellNavState: (cb: (d: CellNavStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellNavStatePayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_NAV_STATE, l); return () => ipcRenderer.removeListener(IPC.CELL_NAV_STATE, l)
    },
    cellProxyVerified: (cb: (d: CellProxyVerifiedPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellProxyVerifiedPayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_PROXY_VERIFIED, l); return () => ipcRenderer.removeListener(IPC.CELL_PROXY_VERIFIED, l)
    },
    cellSelected: (cb: (d: CellSelectedPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellSelectedPayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_SELECTED, l); return () => ipcRenderer.removeListener(IPC.CELL_SELECTED, l)
    },
    gridStateUpdate: (cb: (d: GridStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: GridStatePayload): void => cb(d)
      ipcRenderer.on(IPC.GRID_STATE_UPDATE, l); return () => ipcRenderer.removeListener(IPC.GRID_STATE_UPDATE, l)
    },
    presetsUpdate: (cb: (d: LaunchPreset[]) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: LaunchPreset[]): void => cb(d)
      ipcRenderer.on(IPC.PRESETS_UPDATE, l); return () => ipcRenderer.removeListener(IPC.PRESETS_UPDATE, l)
    },
    launchProgress: (cb: (d: LaunchProgressPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: LaunchProgressPayload): void => cb(d)
      ipcRenderer.on(IPC.LAUNCH_PROGRESS, l); return () => ipcRenderer.removeListener(IPC.LAUNCH_PROGRESS, l)
    },
    parkedTrayUpdate: (cb: (d: ParkedTrayPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: ParkedTrayPayload): void => cb(d)
      ipcRenderer.on(IPC.PARKED_TRAY_UPDATE, l); return () => ipcRenderer.removeListener(IPC.PARKED_TRAY_UPDATE, l)
    },
    statsUpdate: (cb: (d: StatsPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: StatsPayload): void => cb(d)
      ipcRenderer.on(IPC.STATS_UPDATE, l); return () => ipcRenderer.removeListener(IPC.STATS_UPDATE, l)
    },
    memWarning: (cb: (d: MemWarningPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: MemWarningPayload): void => cb(d)
      ipcRenderer.on(IPC.MEM_WARNING, l); return () => ipcRenderer.removeListener(IPC.MEM_WARNING, l)
    },
    cellStatsUpdate: (cb: (d: CellStatsPayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: CellStatsPayload): void => cb(d)
      ipcRenderer.on(IPC.CELL_STATS_UPDATE, l); return () => ipcRenderer.removeListener(IPC.CELL_STATS_UPDATE, l)
    },
    emulationMode: (cb: (d: EmulationModeStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: EmulationModeStatePayload): void => cb(d)
      ipcRenderer.on(IPC.EMULATION_MODE_STATE, l); return () => ipcRenderer.removeListener(IPC.EMULATION_MODE_STATE, l)
    },
    viewportState: (cb: (d: ViewportStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: ViewportStatePayload): void => cb(d)
      ipcRenderer.on(IPC.VIEWPORT_STATE, l); return () => ipcRenderer.removeListener(IPC.VIEWPORT_STATE, l)
    },
    locationState: (cb: (d: LocationStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: LocationStatePayload): void => cb(d)
      ipcRenderer.on(IPC.LOCATION_STATE, l); return () => ipcRenderer.removeListener(IPC.LOCATION_STATE, l)
    },
    mirrorState: (cb: (d: MirrorStatePayload) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: MirrorStatePayload): void => cb(d)
      ipcRenderer.on(IPC.MIRROR_STATE, l); return () => ipcRenderer.removeListener(IPC.MIRROR_STATE, l)
    },
    cellSoloState: (cb: (d: { slotIndex: number | null }) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: { slotIndex: number | null }): void => cb(d)
      ipcRenderer.on(IPC.CELL_SOLO_STATE, l); return () => ipcRenderer.removeListener(IPC.CELL_SOLO_STATE, l)
    },
    showHelp: (cb: () => void): (() => void) => {
      const l = (): void => cb()
      ipcRenderer.on('show-help', l); return () => ipcRenderer.removeListener('show-help', l)
    },
    showSettings: (cb: () => void): (() => void) => {
      const l = (): void => cb()
      ipcRenderer.on(IPC.OPEN_SETTINGS, l); return () => ipcRenderer.removeListener(IPC.OPEN_SETTINGS, l)
    },
    // Native File menu asks the renderer to open the export modals.
    openExportWorkspace: (cb: () => void): (() => void) => {
      const l = (): void => cb()
      ipcRenderer.on(IPC.OPEN_EXPORT_WORKSPACE, l); return () => ipcRenderer.removeListener(IPC.OPEN_EXPORT_WORKSPACE, l)
    },
    openSaveWorkspaceAs: (cb: () => void): (() => void) => {
      const l = (): void => cb()
      ipcRenderer.on(IPC.OPEN_SAVE_WORKSPACE_AS, l); return () => ipcRenderer.removeListener(IPC.OPEN_SAVE_WORKSPACE_AS, l)
    },
    openExportResults: (cb: () => void): (() => void) => {
      const l = (): void => cb()
      ipcRenderer.on(IPC.OPEN_EXPORT_RESULTS, l); return () => ipcRenderer.removeListener(IPC.OPEN_EXPORT_RESULTS, l)
    },
    toggleProxyLabels: (cb: () => void): (() => void) => {
      const l = (): void => cb()
      ipcRenderer.on(IPC.TOGGLE_PROXY_LABELS, l); return () => ipcRenderer.removeListener(IPC.TOGGLE_PROXY_LABELS, l)
    },
    cellHover: (cb: (d: { slotIndex: number | null }) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: { slotIndex: number | null }): void => cb(d)
      ipcRenderer.on(IPC.CELL_HOVER, l); return () => ipcRenderer.removeListener(IPC.CELL_HOVER, l)
    },
    windowMaximizedChange: (cb: (maximized: boolean) => void): (() => void) => {
      const l = (_: IpcRendererEvent, maximized: boolean): void => cb(maximized)
      ipcRenderer.on(IPC.WINDOW_MAXIMIZED_CHANGE, l); return () => ipcRenderer.removeListener(IPC.WINDOW_MAXIMIZED_CHANGE, l)
    },
    windowFullScreenChange: (cb: (fullscreen: boolean) => void): (() => void) => {
      const l = (_: IpcRendererEvent, fullscreen: boolean): void => cb(fullscreen)
      ipcRenderer.on(IPC.WINDOW_FULLSCREEN_CHANGE, l); return () => ipcRenderer.removeListener(IPC.WINDOW_FULLSCREEN_CHANGE, l)
    },
    chromeVisibleChange: (cb: (d: { visible: boolean }) => void): (() => void) => {
      const l = (_: IpcRendererEvent, d: { visible: boolean }): void => cb(d)
      ipcRenderer.on(IPC.CHROME_VISIBLE_CHANGE, l); return () => ipcRenderer.removeListener(IPC.CHROME_VISIBLE_CHANGE, l)
    },
    applyUiState: (cb: (ui: WorkspaceUiState) => void): (() => void) => {
      const l = (_: IpcRendererEvent, ui: WorkspaceUiState): void => cb(ui)
      ipcRenderer.on(IPC.UI_STATE_APPLY, l); return () => ipcRenderer.removeListener(IPC.UI_STATE_APPLY, l)
    },
    triggerExport: (cb: (format: string) => void): (() => void) => {
      const l = (_: IpcRendererEvent, format: string): void => cb(format)
      ipcRenderer.on(IPC.TRIGGER_EXPORT, l); return () => ipcRenderer.removeListener(IPC.TRIGGER_EXPORT, l)
    },
  },
}

// Test-only: seed the theme before the page's own scripts run, so E2E can
// deterministically start in a given theme without racing a post-load
// reload against the app's onboarding effect (see tests/e2e/a11y-helpers.ts).
// No-op unless PANOPTLY_INITIAL_THEME is set (never set in production).
if (process.env.PANOPTLY_INITIAL_THEME) {
  try {
    localStorage.setItem('panoptly.theme', process.env.PANOPTLY_INITIAL_THEME)
  } catch {
    // ignore — worst case the app falls back to its default theme
  }
}

export type PanoptlyAPI = typeof api
contextBridge.exposeInMainWorld('panoptly', api)
