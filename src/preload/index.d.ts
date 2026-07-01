import type {
  CellLaunchResult,
  CellStatusUpdatePayload,
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  GridStatePayload,
  ReloadMode,
  ParkedTrayPayload,
  StatsPayload,
  CellStatsPayload,
  EmulationMode,
  EmulationModeStatePayload,
  ViewportStatePayload,
  IdentityStatePayload,
  IdentityConfig,
  CityHit,
  ProxyTestResult,
  CellOverridePatch,
  MirrorStatePayload,
  MirrorNavArgs,
  ExportResultsArgs,
  CellsLaunchBatchArgs,
  AppSettings,
  AppSettingsPatch,
  SessionFile,
  WorkspaceUiState,
} from '../shared/types'

export interface PanoptlyAPI {
  ping: () => Promise<string>
  getGridState: () => Promise<GridStatePayload>
  openHelp: () => Promise<void>
  hideCells: () => Promise<void>
  showCells: () => Promise<void>
  exportResults: (args: ExportResultsArgs) => Promise<string | null>
  revealPath: (path: string) => Promise<void>
  getStartupNotices: () => Promise<import('../shared/types').StartupNotices>
  testProxies: (lines: string[]) => Promise<ProxyTestResult[]>
  setCellChromeVisible: (visible: boolean) => Promise<void>
  pushUiState: (ui: WorkspaceUiState) => void
  launchBatch: (args: CellsLaunchBatchArgs) => Promise<void>
  muteAll: () => Promise<void>
  unmuteAll: () => Promise<void>
  verifyAll: () => Promise<void>
  reloadAll: (mode: ReloadMode) => Promise<void>
  stopAll: () => Promise<void>
  closeAll: () => Promise<void>
  window: {
    minimize: () => Promise<void>
    maximize: () => Promise<void>
    toggleFullScreen: () => Promise<void>
    close: () => Promise<void>
    isMaximized: () => Promise<boolean>
    showMenu: (name: string) => Promise<void>
  }
  cell: {
    launch: (slotIndex: number, proxyLine: string, url: string, reuseSession?: boolean) => Promise<CellLaunchResult>
    close: (slotIndex: number) => Promise<void>
    navigateBack: (slotIndex: number) => Promise<void>
    navigateForward: (slotIndex: number) => Promise<void>
    reload: (slotIndex: number, mode: ReloadMode) => Promise<void>
    loadUrl: (slotIndex: number, url: string) => Promise<void>
    verify: (slotIndex: number) => Promise<void>
    setMuted: (slotIndex: number, muted: boolean) => Promise<void>
    setLabel: (slotIndex: number, label: string) => Promise<void>
    createPlaceholder: (args: { slotIndex: number; proxyLine?: string; label?: string; url?: string }) => Promise<void>
    setPlaceholder: (args: { slotIndex: number; url?: string; proxyLine?: string; label?: string }) => Promise<void>
    park: (slotIndex: number) => Promise<void>
    openDevTools: (slotIndex: number) => Promise<void>
    solo: (slotIndex: number | null) => Promise<void>
    setOverride: (patch: CellOverridePatch) => Promise<void>
    setIdentity: (slotIndex: number, identity: IdentityConfig | null) => Promise<void>
    setBodyVisible: (slotIndex: number, visible: boolean) => Promise<void>
  }
  grid: {
    setSize: (rows: number, cols: number) => Promise<void>
    setWeights: (columnWeights: number[], rowWeights: number[]) => Promise<void>
    setSizing: (mode: 'fit' | 'pages' | 'scroll', dir: 'vertical' | 'horizontal') => Promise<void>
    setPage: (page: number) => Promise<void>
    setScroll: (scrollLeft: number, scrollTop: number) => Promise<void>
  }
  panel: {
    setHeight: (panelHeight: number) => Promise<void>
  }
  layout: {
    setSideInsets: (insets: { left: number; right: number; bottom: number }) => Promise<void>
  }
  settings: {
    getAll: () => Promise<AppSettings>
    set: (patch: AppSettingsPatch) => Promise<AppSettings>
    setIpEchoUrl: (url: string) => Promise<void>
    setEmulationMode: (mode: EmulationMode) => Promise<void>
    setViewportWidth: (width: number) => Promise<void>
    setIdentity: (identity: IdentityConfig) => Promise<void>
    searchCities: (query: string, limit?: number) => Promise<CityHit[]>
  }
  mirror: {
    setMode: (enabled: boolean) => Promise<void>
    setLeader: (slotIndex: number) => Promise<void>
    nav: (args: MirrorNavArgs) => Promise<void>
  }
  session: {
    save: () => Promise<void>
    saveAs: () => Promise<void>
    load: () => Promise<void>
    newSession: () => Promise<void>
    snapshot: () => Promise<SessionFile>
    restore: (file: SessionFile) => Promise<boolean>
    exportWorkspace: (preset: import('../shared/workspaceExport').ExportPreset) => Promise<void>
    exportWorkspaceSelection: (selection: import('../shared/workspaceExport').WorkspaceExportSelection) => Promise<void>
    saveWorkspaceAsSelection: (selection: import('../shared/workspaceExport').WorkspaceExportSelection) => Promise<void>
    getLast: () => Promise<SessionFile | null>
  }
  workspace: {
    list: () => Promise<import('../shared/workspaces').Workspace[]>
    save: (name: string, data: SessionFile) => Promise<import('../shared/workspaces').Workspace[]>
    delete: (id: string) => Promise<import('../shared/workspaces').Workspace[]>
  }
  proxyPool: {
    list: () => Promise<import('../shared/proxyPools').ProxyPool[]>
    save: (name: string, proxies: string[]) => Promise<import('../shared/proxyPools').ProxyPool[]>
    rename: (id: string, name: string) => Promise<import('../shared/proxyPools').ProxyPool[]>
    delete: (id: string) => Promise<import('../shared/proxyPools').ProxyPool[]>
  }
  proxy: {
    missingCreds: () => Promise<import('../shared/types').ProxyCredNeed[]>
    setCred: (host: string, port: number, username: string, password: string) => Promise<void>
  }
  parked: {
    remount: (partition: string, targetSlotIndex: number) => Promise<void>
    destroy: (partition: string) => Promise<void>
  }
  on: {
    cellStatusUpdate: (cb: (d: CellStatusUpdatePayload) => void) => () => void
    cellNavState: (cb: (d: CellNavStatePayload) => void) => () => void
    cellProxyVerified: (cb: (d: CellProxyVerifiedPayload) => void) => () => void
    cellSelected: (cb: (slot: number) => void) => () => void
    gridStateUpdate: (cb: (d: GridStatePayload) => void) => () => void
    parkedTrayUpdate: (cb: (d: ParkedTrayPayload) => void) => () => void
    statsUpdate: (cb: (d: StatsPayload) => void) => () => void
    memWarning: (cb: (d: import('../shared/types').MemWarningPayload) => void) => () => void
    cellStatsUpdate: (cb: (d: CellStatsPayload) => void) => () => void
    proxyMissingCreds: (cb: (d: import('../shared/types').ProxyCredNeed[]) => void) => () => void
    emulationMode: (cb: (d: EmulationModeStatePayload) => void) => () => void
    viewportState: (cb: (d: ViewportStatePayload) => void) => () => void
    identityState: (cb: (d: IdentityStatePayload) => void) => () => void
    mirrorState: (cb: (d: MirrorStatePayload) => void) => () => void
    cellSoloState: (cb: (d: { slotIndex: number | null }) => void) => () => void
    showHelp: (cb: () => void) => () => void
    showSettings: (cb: () => void) => () => void
    openExportWorkspace: (cb: () => void) => () => void
    openSaveWorkspaceAs: (cb: () => void) => () => void
    openExportResults: (cb: () => void) => () => void
    toggleProxyLabels: (cb: () => void) => () => void
    cellHover: (cb: (d: { slotIndex: number | null }) => void) => () => void
    windowMaximizedChange: (cb: (maximized: boolean) => void) => () => void
    windowFullScreenChange: (cb: (fullscreen: boolean) => void) => () => void
    chromeVisibleChange: (cb: (d: { visible: boolean }) => void) => () => void
    applyUiState: (cb: (ui: WorkspaceUiState) => void) => () => void
    triggerExport: (cb: (format: string) => void) => () => void
  }
}

declare global {
  interface Window {
    panoptly: PanoptlyAPI
  }
}
