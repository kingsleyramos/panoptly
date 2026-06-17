// Data models shared between main process and renderer.
// These are plain data types — no Electron imports allowed here.

export type CellStatus = 'idle' | 'loading' | 'live' | 'dead' | 'error'
export type CellState = 'empty' | 'live' | 'parked'

export interface ProxyConfig {
  host: string
  port: number
  username?: string
  password?: string
  raw: string       // original input line
  valid: boolean    // false if the line failed to parse
}

export interface Cell {
  id: string
  slotIndex: number
  state: CellState
  partition: string          // e.g. "persist:cell-3" or ephemeral id
  persistent: boolean
  proxy?: ProxyConfig
  url?: string
  status: CellStatus
  resolvedIp?: string        // from proxy verification (milestone 6)
  resolvedGeo?: string
}

export interface GridLayout {
  columnWeights: number[]    // all 1s by default (even spacing)
  rowWeights: number[]
  gap: number                // px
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
}

export interface CellLaunchResult {
  cellId: string
}

export interface CellStatusUpdatePayload {
  cellId: string
  status: CellStatus
}

export interface GridSetSizeArgs {
  rows: number
  cols: number
}

/** Per-slot summary pushed from main to renderer in every grid state update. */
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
