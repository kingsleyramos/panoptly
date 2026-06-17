// Data models shared between main process and renderer.

export type CellStatus = 'idle' | 'loading' | 'live' | 'dead' | 'error'
export type CellState = 'empty' | 'live' | 'parked'
export type ReloadMode = 'normal' | 'hard' | 'hard-clear-cookies' | 'clear-all'

export interface ProxyConfig {
  host: string
  port: number
  username?: string
  password?: string
  raw: string
  valid: boolean
}

export interface Cell {
  id: string
  slotIndex: number
  state: CellState
  partition: string
  persistent: boolean
  proxy?: ProxyConfig
  url?: string
  status: CellStatus
  resolvedIp?: string
  resolvedGeo?: string
}

export interface GridLayout {
  columnWeights: number[]
  rowWeights: number[]
  gap: number
}

export interface SessionFile {
  version: 1
  layout: GridLayout
  mobileEmulation: boolean
  cells: Array<Pick<Cell, 'id' | 'slotIndex' | 'state' | 'partition' | 'persistent' | 'proxy' | 'url'>>
}

// ── IPC payload types ──────────────────────────────────────────────────────

export interface CellLaunchArgs {
  slotIndex: number
  proxyLine: string
  url: string
  /** If true, reuse the existing persist: session; default false = fresh in-memory session. */
  reuseSession?: boolean
}

export interface CellLaunchResult { cellId: string }

export interface CellStatusUpdatePayload { cellId: string; status: CellStatus }

export interface CellNavArgs { slotIndex: number }
export interface CellReloadArgs { slotIndex: number; mode: ReloadMode }
export interface CellLoadUrlArgs { slotIndex: number; url: string }

export interface CellNavStatePayload {
  slotIndex: number
  url: string
  canGoBack: boolean
  canGoForward: boolean
  isLoading: boolean
}

export interface CellProxyVerifiedPayload {
  slotIndex: number
  ip: string
  geo: string
  dead: boolean
}

export interface CellCloseArgs { slotIndex: number }

export interface GridSetSizeArgs { rows: number; cols: number }

export interface CellInfo {
  slotIndex: number
  state: CellState
  status: CellStatus
}

export interface GridStatePayload {
  rows: number
  cols: number
  gap: number
  cells: CellInfo[]
}

export interface PanelHeightArgs { panelHeight: number }
export interface SetIpEchoUrlArgs { url: string }
export interface VerifyCellArgs { slotIndex: number }

/** Parked cell entry pushed to the renderer for the tray. */
export interface ParkedCellInfo {
  partition: string
  originalSlotIndex: number
  persistent: boolean
  lastUrl?: string
}

export interface ParkedTrayPayload {
  cells: ParkedCellInfo[]
}

export interface ParkedRemountArgs {
  partition: string
  targetSlotIndex: number
}

export interface ParkedDestroyArgs {
  partition: string
}
