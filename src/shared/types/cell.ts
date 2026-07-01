import type { LayoutMode, GridDir } from '../layout';
import type { AppSettings } from './settings';
import type { EmulationMode, IdentityConfig, ResolvedIdentity } from './emulation';

/** What the cell chrome emphasizes as its label in a dense grid. */
export type CellLabelMode = 'url' | 'exitip' | 'both'

export type CellStatus = 'idle' | 'loading' | 'live' | 'dead' | 'error' | 'crashed'
/** 'placeholder' = a configured cell (proxy/label, maybe a URL) that is NOT
 *  launched — no browser. Used for a no-URL import row; assign a URL + launch. */
export type CellState = 'empty' | 'live' | 'parked' | 'placeholder'
export type ReloadMode = 'normal' | 'hard' | 'hard-clear-cookies' | 'clear-all'

/** Proxy connection scheme. Absent = plain HTTP (the historical default). */
export type ProxyScheme = 'http' | 'https' | 'socks5' | 'socks4'

export interface ProxyConfig {
  host: string
  port: number
  username?: string
  password?: string
  raw: string
  valid: boolean
  label?: string    // user-defined nickname e.g. "US West - Residential"
  /** Set only for a non-default scheme (socks5/socks4/https) parsed from a prefix. */
  scheme?: ProxyScheme
  /**
   * True when the colon format has a username but no password field at all
   * (e.g. `host:port:user`). Distinguishes "credential-less by design" from
   * "password missing from keychain" so the credential-prompt doesn't fire.
   */
  noPassword?: true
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
  /** Set only when `state === 'parked'`: why it was parked. Persisted in the
   *  SessionFile so a manually-parked cell comes back parked (with its reason)
   *  while live cells reopen live. */
  parkReason?: ParkReason
  /** Set only when `state === 'parked'` by an auto-park: the governor condition
   *  that triggered it, persisted alongside `parkReason`. */
  parkDetail?: string
  // ── Persisted per-cell state (workspace snapshot v2) ──────────────────────────
  /** Inline rename (the user's custom display name), if set. */
  label?: string
  /** Frozen default name (position # at creation), so it survives save/restore. */
  defaultName?: string
  /** Audio-mute state. */
  muted?: boolean
  /** Per-cell emulation override (viewport width / zoom / device), if it diverges
   *  from the global default. */
  override?: { viewportWidth?: number; zoomFactor?: number; device?: EmulationMode }
  /** M-13: per-cell identity override (geo posture/source, locale, timezone, locks),
   *  if the cell diverges from the global default / AUTO-match of its proxy. */
  identityOverride?: IdentityConfig
}

export interface GridLayout {
  columnWeights: number[]
  rowWeights: number[]
  gap: number
}

/** The view/table/layout chrome state — "where you left off" — carried in the
 *  workspace snapshot so opening a file on another machine reproduces the layout.
 *  All fields optional: a partial/old file just leaves those at the app default. */
export interface WorkspaceUiState {
  viewMode?: 'grid' | 'split' | 'table'
  splitRatio?: number
  gridSizing?: { mode: LayoutMode; dir: GridDir }
  cols?: number
  rows?: number
  railWidth?: number
  railCollapsed?: boolean
  inspectorWidth?: number
  inspectorCollapsed?: boolean
  panelHeight?: number | null
  chromeVisible?: boolean
  showProxyLabels?: boolean
  /** Config-table column prefs (hidden / order / widths). */
  table?: { hidden: string[]; order?: string[]; widths: Record<string, number> }
  /** Global emulation: render mode (off/mobile/desktop), viewport width (0 = auto),
   *  and the global identity default. `locationId` is a legacy field still read (and
   *  migrated) from older files; new files write `identity`. */
  emulation?: { mode?: EmulationMode; viewportWidth?: number; identity?: IdentityConfig; locationId?: string | null }
}

export interface CellInfo {
  slotIndex: number
  state: CellState
  status: CellStatus
  label?: string    // real display name: inline rename or proxy nickname
  /** Frozen default name — the cell's display position (#) AT CREATION, captured
   *  once. Used as the name only when `label` is unset and the label mode is
   *  'number' (so 'dash' mode can still show '–'). Two cells can share one after
   *  deletes; their live # tells them apart. */
  defaultName?: string
  proxy?: ProxyConfig
  /** Configured URL for a `placeholder` cell (a not-yet-launched cell). Live
   *  cells report their URL via CellNavStatePayload, not here. */
  url?: string
  muted?: boolean   // audio mute state
  /** Session mode for the cell's chrome badge (persistent vs fresh cookie store). */
  persistent?: boolean
  /** Last page-load failure (Chromium errorCode + description), if any. */
  loadError?: { code: number; description: string }
  /** Auto-recovery attempts made so far on a crashed cell (0..crashMaxRetries).
   *  Present only while `status === 'crashed'`; lets the overlay show "attempt N of
   *  M" vs "recovery failed" instead of a static message. */
  crashAttempt?: number
  /** Active per-cell emulation override (viewport width / page zoom / device),
   *  if the cell diverges from the global default. Absent = fully inherits global. */
  override?: { viewportWidth?: number; zoomFactor?: number; device?: EmulationMode }
  /** M-13: per-cell identity override (absent ⇒ inherits global / AUTO-match the proxy). */
  identityOverride?: IdentityConfig
  /** The fully-resolved identity actually applied (override>global>auto), for display. */
  effectiveIdentity?: ResolvedIdentity
  /** A short human label for the effective identity, e.g. "Spoof · Tokyo · fr-FR". */
  effectiveIdentityLabel?: string
  /** ISO country of the spoofed GEO location — for the geo-matches-proxy telltale
   *  (amber when it ≠ the proxy's exit country). Absent when no geo spoof is active. */
  geoCountry?: string
  /** Set only when `state === 'parked'`: why the cell was parked, so the in-grid
   *  parked card can explain manual vs governor (and which trigger). */
  parkReason?: ParkReason
  /** Set only when `state === 'parked'` by an auto-park: the specific governor
   *  condition that triggered it (cap value / breached RAM-system threshold). */
  parkDetail?: string
  /** Set only when `state === 'parked'`: the cell's session partition, so the
   *  parked card's Activate/Delete can target it via the parked.* IPC. */
  partition?: string
}

export interface CellSetMutedArgs {
  slotIndex: number
  muted: boolean
}

export interface CellSetLabelArgs {
  slotIndex: number
  /** New label; an empty/blank string clears the override (reverts to default). */
  label: string
}

/** Create a not-yet-launched placeholder cell (e.g. a no-URL import row). */
export interface CellCreatePlaceholderArgs {
  slotIndex: number
  proxyLine?: string
  label?: string
  url?: string
}

/** Update a placeholder's config in place (inline URL / proxy / label edit). */
export interface CellPlaceholderSetArgs {
  slotIndex: number
  url?: string
  proxyLine?: string
  label?: string
}

/** Why a cell was parked — surfaced on the parked tile so the user knows whether
 *  they did it or the memory governor did (and which governor trigger). A cell is
 *  ONLY ever parked for one of these reasons: closing/reopening the app never parks
 *  (live cells reopen live).
 *  'manual' = the user's park control; 'governor-cap' = the hard awake-cell cap;
 *  'governor-pressure' = the soft RAM-budget / system-% auto-park. */
export type ParkReason = 'manual' | 'governor-cap' | 'governor-pressure'

export interface ParkedCellInfo {
  partition: string; originalSlotIndex: number; persistent: boolean; lastUrl?: string
  reason: ParkReason
  /** The specific condition that triggered an auto-park (e.g. the cap value or the
   *  RAM/system threshold that was breached), so the card explains *why*, not just
   *  that the governor acted. Absent for a manual park. */
  detail?: string
}
export interface ParkedTrayPayload { cells: ParkedCellInfo[] }
export interface ParkedRemountArgs { partition: string; targetSlotIndex: number }
export interface ParkedDestroyArgs { partition: string }

// Re-export for barrel consumers that import these from this domain file
export type { AppSettings }
