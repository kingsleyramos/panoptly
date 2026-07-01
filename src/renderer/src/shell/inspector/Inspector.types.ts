import type {
  CellNavStatePayload,
  CellProxyVerifiedPayload,
  CellStatus,
  EmulationMode,
  IdentityConfig,
  ResolvedIdentity,
  ParkReason,
  ProxyConfig,
} from '../../../../shared/types'

export interface InspectorCell {
  slotIndex: number
  isLive: boolean
  /** Configured-but-not-launched placeholder (no browser yet). */
  isPlaceholder?: boolean
  /** Parked (suspended) cell holding its slot. */
  isParked?: boolean
  /** Why the cell was parked (the parked view's "why" line). */
  parkReason?: ParkReason
  /** The specific governor condition behind an auto-park (cap / breached threshold). */
  parkDetail?: string
  /** Parked cell's session partition (Activate/Delete target). */
  partition?: string
  /** Label / persona (used for the placeholder header). */
  label?: string
  /** Frozen default name (position # at creation) — the 'number'-mode fallback. */
  defaultName?: string
  /** Live display position (1-based #) — shown alongside the name in the inspector. */
  pos?: number
  status?: CellStatus
  url?: string
  navState?: CellNavStatePayload
  proxyVerified?: CellProxyVerifiedPayload
  proxy?: ProxyConfig
  hasProxy: boolean
  muted: boolean
  soloed: boolean
  isLeader: boolean
  /** Session mode — true = Persistent (cookies survive), false = Fresh. */
  persistent?: boolean
  /** Active per-cell emulation override (viewport / zoom / device), if any. */
  override?: { viewportWidth?: number; zoomFactor?: number; device?: EmulationMode }
  /** M-13: per-cell identity override (absent ⇒ inherits global / AUTO-match proxy). */
  identityOverride?: IdentityConfig
  /** The fully-resolved identity actually applied (override > global > auto), for display. */
  effectiveIdentity?: ResolvedIdentity
  /** A short human label for the effective identity, e.g. "Spoof · Tokyo · fr-FR". */
  effectiveIdentityLabel?: string
  /** ISO country of the spoofed GEO location (geo-matches-proxy telltale). */
  geoCountry?: string
}

export interface InspectorProps {
  cell: InspectorCell | null
  mirroring: boolean
  disableWebRtc: boolean
  emulationMode: EmulationMode
  viewportWidth: number
  /** Per-cell CPU/RAM for the SESSION & RESOURCES section (live; data-novisual). */
  stats?: { cpuPercent: number; ramMb: number }
  onCollapse: () => void
  /** Controls the fallback name for cells with no user-set label. */
  newCellLabelMode?: 'number' | 'dash'
  /** Controls the live-cell header name: domain or page title. */
  activeCellNameMode?: 'hostname' | 'title'
  /** Activate (remount) the inspected parked cell into its slot. */
  onActivateParked?: (slotIndex: number, partition?: string) => void
  /** Delete the inspected parked cell's saved session (with an Undo window). */
  onDeleteParked?: (partition?: string) => void
}
