// Data models shared between main process and renderer.

/** How a launched cell's session is partitioned. */
export type SessionMode = 'persistent' | 'fresh'

/**
 * Persistent app settings (stored as JSON under userData). The foundation for
 * defaults and the launch pipeline; privacy/perf toggles land in a later
 * milestone and will extend this shape.
 */
export interface AppSettings {
  ipEchoUrl: string
  defaultUrl: string
  defaultRows: number
  defaultCols: number
  defaultSessionMode: SessionMode
  /** Cell + table density (Settings → Defaults). */
  cellDensity: import('./density').CellDensity
  launchConcurrency: number
  launchDelayMs: number
  /** Prevent WebRTC from leaking the real IP around the proxy (recommended). */
  disableWebRtc: boolean
  /** If a cell's proxy fails, fall back to a DIRECT connection.
   *  OFF by default: the app stays strictly fail-closed (a failed proxy blocks,
   *  never egresses on the real IP). Opt-in for users who want a direct fallback. */
  proxyFallbackDirect: boolean
  /** Loudly flag direct/leaking cells (red ⚠ DIRECT) instead of a quiet amber
   *  label. Off by default; for users who rely on strict proxy isolation. */
  proxyEnforcementWarn: boolean
  /** Start every launch with no cookies. */
  clearCookiesOnLaunch: boolean
  /** Block image/media requests for speed (matters at 20–30 cells). */
  blockImages: boolean
  /** Reopen the last session's arrangement (parked) on next launch. */
  restoreOnStartup: boolean
  /** Auto-reload a crashed cell (ON by default), bounded by the retries. */
  crashAutoRecover: boolean
  /** Max auto-reload attempts before leaving a cell crashed (avoids a crash loop). */
  crashMaxRetries: number
  /** Base delay before the first auto-reload; doubles each subsequent attempt (backoff). */
  crashRetryDelayMs: number
  /** Memory governor: cap awake cells + warn on RAM. Off by default. */
  memGovernorEnabled: boolean
  /** When the governor is on, auto-park the excess once live cells exceed this. */
  memMaxAwakeCells: number
  /** Warn (toast) when total app RAM crosses this many MB; 0 = off. */
  memRamWarnMb: number
  /** Soft total-app RAM budget (MB); auto-park to ease back under it. 0 = off. */
  memRamBudgetMb: number
  /** Auto-park when system memory use exceeds this percent. 0 = off. */
  memSystemPct: number
  /** App-global: whether the first-run starter has been shown. */
  onboardingSeen: boolean
  /** Default display when a cell has no user-set label: 'number' = "01", "02"…;
   *  'dash' = "–" (minimal). */
  newCellLabelMode: 'number' | 'dash'
  /** Name shown in the inspector header for a live cell: 'hostname' = domain;
   *  'title' = page title reported by the browser. */
  activeCellNameMode: 'hostname' | 'title'
}

export type AppSettingsPatch = Partial<AppSettings>

/**
 * Boot-time conditions the renderer surfaces as a one-line toast on first
 * mount. Both are otherwise silent: a corrupt settings file is reset to defaults
 * (the user may think they lost config), and a missing OS credential backend
 * means proxy passwords can't persist (the user may expect them to).
 */
export interface StartupNotices {
  /** An existing settings file was unreadable and was reset to defaults. */
  settingsReset: boolean
  /** No OS credential backend (safeStorage) — proxy passwords won't persist. */
  credStoreUnavailable: boolean
  /** Credential blob was corrupt/unreadable at startup — all saved passwords lost. */
  credsReset: boolean
}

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
  /** M-13: per-cell location override (a built-in location id), if the cell was
   *  manually pinned to a city instead of auto-matching its proxy. */
  locationOverride?: string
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
  gridSizing?: { mode: import('./layout').LayoutMode; dir: import('./layout').GridDir }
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
   *  and the global location-override id. */
  emulation?: { mode?: EmulationMode; viewportWidth?: number; locationId?: string | null }
}

export interface SessionFile {
  /** 1 = original; 2 = workspace snapshot (per-cell label/name/mute/override + the
   *  view/table/emulation state). Readers accept both; writers emit 2. */
  version: 1 | 2
  layout: GridLayout
  mobileEmulation: boolean
  /** The view/table chrome state (snapshot v2). Absent in v1 / partial saves. */
  ui?: WorkspaceUiState
  /** Tier-1 (behavioral) app settings that travel with the workspace, applied on
   *  Open (cascade over app defaults). Machine-resource settings (governor RAM
   *  limits, restore-on-startup, onboarding) are deliberately excluded — see
   *  TIER2_SETTING_KEYS. Absent when the user unticks "App settings" on save. */
  settings?: Partial<AppSettings>
  cells: Array<
    Pick<
      Cell,
      | 'id' | 'slotIndex' | 'state' | 'partition' | 'persistent' | 'proxy' | 'url'
      | 'parkReason' | 'parkDetail' | 'label' | 'defaultName' | 'muted' | 'override'
      | 'locationOverride'
    >
  >
}

/** Restore a named workspace from a previously-snapshotted SessionFile. */
export interface WorkspaceRestoreArgs { file: SessionFile }
export interface WorkspaceExportArgs { preset: import('./workspaceExport').ExportPreset }
/** Export Workspace modal: the per-field selection the user ticked. */
export interface WorkspaceExportSelectionArgs { selection: import('./workspaceExport').WorkspaceExportSelection }
export interface WorkspaceSaveArgs { name: string; data: SessionFile }
export interface WorkspaceDeleteArgs { id: string }
export interface PoolSaveArgs { name: string; proxies: string[] }
export interface PoolRenameArgs { id: string; name: string }
export interface PoolDeleteArgs { id: string }

/** A proxy whose password isn't in the keychain (e.g. a shared workspace). */
export interface ProxyCredNeed { host: string; port: number; username: string }
export interface ProxySetCredArgs { host: string; port: number; username: string; password: string }

// ── IPC payload types ──────────────────────────────────────────────────────

export interface CellLaunchArgs { slotIndex: number; proxyLine: string; url: string; reuseSession?: boolean }
export interface CellLaunchResult { cellId: string }
export interface CellStatusUpdatePayload { cellId: string; status: CellStatus }
export interface CellNavArgs { slotIndex: number }
export interface CellReloadArgs { slotIndex: number; mode: ReloadMode }
export interface CellLoadUrlArgs { slotIndex: number; url: string }
export interface CellCloseArgs { slotIndex: number }

export interface CellNavStatePayload {
  slotIndex: number; url: string
  canGoBack: boolean; canGoForward: boolean; isLoading: boolean
  /** Main-frame HTTP response status of the last navigation (the table's
   *  Request-result column). Undefined until the first did-navigate; stays at the
   *  last completed navigation's code while reloading. */
  httpStatus?: number
  /** Current document title of the live page (the inspector's Live Page line).
   *  Read from webContents.getTitle(); may equal the URL before the page sets a
   *  <title>. Updates on navigation, load, and page-title-updated. */
  pageTitle?: string
}

export type ProxyErrorType = 'timeout' | 'network' | 'auth' | 'http'

export interface CellProxyVerifiedPayload {
  slotIndex: number
  ip: string
  /** Combined human geo (e.g. "San Francisco, California, United States"). */
  geo: string
  /** 2-letter ISO country code (e.g. "US"); '' when the echo didn't expose one. */
  countryCode?: string
  /** City alone (e.g. "San Francisco"); '' when unknown. Footer/table split. */
  city?: string
  /** Round-trip ms of the verification fetch (proxy responsiveness). */
  latencyMs?: number
  dead: boolean
  /** True when the cell's traffic is egressing on the user's REAL public IP, i.e.
   *  `ip` is NOT masked. Two cases: (a) no proxy configured (intentional direct),
   *  distinguished by the consumer's `hasProxy`; (b) a proxy IS configured but the
   *  verified exit IP equals the real IP — a LEAK (proxy not actually masking).
   *  Determined by comparing the exit IP against the machine's real IP, not by
   *  config alone. The UI marks (a) as a caution and (b) as a security failure. */
  direct?: boolean
  /** Whether the exit-IP-vs-real-IP leak comparison was actually performed. False
   *  when the real IP couldn't be fetched (offline / echo down): a proxied cell
   *  then can't be *proven* leak-free, so the UI shows "could not verify" rather
   *  than a confident pass. Always true for a no-proxy cell (real IP by definition). */
  leakChecked?: boolean
  /** Categorised error type — only present when dead: true */
  errorType?:   ProxyErrorType
  /** Raw detail string (e.g. HTTP status, error message) */
  errorDetail?: string
  /** M-12: this result was served from the last-known cache because a fresh fetch
   *  failed — the value may be out of date (e.g. the network changed within the TTL),
   *  so the UI marks it "last known" rather than a freshly-confirmed reading. */
  stale?: boolean
  /** H-3: whether a real in-cell WebRTC ICE probe actually ran for this cell (needs a
   *  loaded frame). When false/undefined the "WebRTC no leak" check falls back to the
   *  guard setting; when true it reflects the measurement below. */
  webrtcChecked?: boolean
  /** H-3: any real (non-mDNS) IP a WebRTC ICE candidate exposed — empty means the
   *  probe surfaced no real address (the guard is masking). A non-empty list is a leak. */
  webrtcExposedIps?: string[]
  /** H-3: true when the WebRTC probe surfaced a real IP the proxy should have masked. */
  webrtcLeak?: boolean
  /** H-2: a "clear this slot's stale verdict" signal (NOT a real result). Sent at the
   *  start of a (re)launch and on close so the renderer drops the previous cell's
   *  verdict and reverts to "Verifying…" instead of showing a carried-over badge. */
  cleared?: boolean
}

export interface GridSetSizeArgs { rows: number; cols: number }
export interface GridSetWeightsArgs { columnWeights: number[]; rowWeights: number[] }
/** Grid sizing mode + reading/scroll direction (the ▦ Fit ▾ menu). */
export interface GridSetSizingArgs { mode: import('./layout').LayoutMode; dir: import('./layout').GridDir }
/** Current page for Pages mode. */
export interface GridSetPageArgs { page: number }
export interface GridSetScrollArgs { scrollLeft: number; scrollTop: number }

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
  /** M-13: per-cell location override id (absent ⇒ AUTO-match the proxy / inherit the
   *  global), and the label of the location actually applied (override>global>auto). */
  locationOverride?: string
  effectiveLocationLabel?: string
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

export interface GridStatePayload { rows: number; cols: number; gap: number; cells: CellInfo[] }

export interface PanelHeightArgs { panelHeight: number }
export interface SideInsetsArgs { left: number; right: number; bottom: number }
export interface SetBodyVisibleArgs { slotIndex: number; visible: boolean }
export interface SetIpEchoUrlArgs { url: string }
export interface VerifyCellArgs { slotIndex: number }
export interface ReloadAllArgs { mode: ReloadMode }

export interface BatchLaunchItem {
  slotIndex: number
  proxyLine: string
  url: string
  reuseSession?: boolean
}

export interface CellsLaunchBatchArgs {
  items:       BatchLaunchItem[]
  concurrency: number   // max simultaneous launches per wave (default 5)
  delayMs:     number   // ms to wait between waves (default 300)
}

export interface ExportResultsArgs {
  content: string                    // fully-formatted string ready to write
  filename: string                   // suggested filename (without path)
  extension: 'csv' | 'tsv' | 'json'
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

/** Total CPU and RAM across all Electron processes, summed from app.getAppMetrics(). */
export interface StatsPayload {
  cpuPercent: number
  ramMb: number
}

/** App RAM crossed the user's warning threshold (memRamWarnMb), or the governor
 *  auto-parked a cell to ease memory pressure. */
export interface MemWarningPayload {
  ramMb: number
  thresholdMb: number
  /** Set when the governor just parked a cell (vs a passive warning). */
  autoParked?: boolean
}

/** Per-cell resource use, sampled from the cell's OS process via app.getAppMetrics(). */
export interface CellStat {
  slotIndex: number
  ramMb: number
  cpuPercent: number
}
export interface CellStatsPayload {
  stats: CellStat[]
}

/** Per-cell rendering emulation: off (default), force mobile, or force desktop. */
export type EmulationMode = 'off' | 'mobile' | 'desktop'
export interface SetEmulationModeArgs { mode: EmulationMode }
export interface EmulationModeStatePayload { mode: EmulationMode }

/** Viewport emulation: render cells at a target width, scaled to fit. */
export interface SetViewportWidthArgs { width: number } // 0 = auto (off)
export interface ViewportStatePayload { width: number }

/** Location override: spoof browser geolocation + locale to a city. */
export interface SetLocationArgs { locationId: string | null } // null = AUTO (per-cell match)
/** M-13: per-cell location override — a city id, or null to reset to AUTO/inherit. */
export interface CellSetLocationArgs { slotIndex: number; locationId: string | null }
export interface LocationStatePayload { locationId: string | null }

/** Pre-launch proxy health test: probe a proxy before committing a cell. */
export interface ProxyTestResult {
  line: string
  ok: boolean
  ip?: string
  geo?: string
  /** 2-letter ISO country code parsed from the probe ('' if unknown). */
  countryCode?: string
  latencyMs?: number
  /** 'invalid' | 'auth' | 'http' | 'timeout' | 'network' */
  error?: string
}
export interface ProxiesTestArgs { lines: string[] }

/**
 * Per-cell override patch. Overrides the global emulation defaults for one
 * cell. `viewportWidth`: null = inherit global, 0 = force auto, >0 = fixed width.
 * `zoomFactor`: page zoom (1 = reset). `device`: null = inherit global, otherwise
 * forces this cell's device class. Omitted keys are left unchanged.
 */
export interface CellOverridePatch {
  slotIndex: number
  viewportWidth?: number | null
  zoomFactor?: number
  device?: EmulationMode | null
}

// ── Mirror / Co-pilot mode ──────────────────────────────────────────────────

/** Mirror mode state, pushed to the renderer and to each cell agent. */
export interface MirrorStatePayload {
  enabled: boolean
  /** The cell whose interactions drive the others; null when no live leader. */
  leaderSlot: number | null
}
export interface MirrorSetModeArgs { enabled: boolean }
export interface MirrorSetLeaderArgs { slotIndex: number }

/**
 * Per-cell role pushed to that cell's injected agent. Main computes
 * `isLeader` so the agent never needs to know its own slot index.
 */
export interface MirrorAgentState {
  enabled: boolean
  isLeader: boolean
}

/** A nav action performed in mirror mode, broadcast to every live cell. */
export interface MirrorNavArgs {
  action: 'back' | 'forward' | 'reload' | 'load-url'
  url?: string
}

/**
 * One cursor sample from the leader cell's agent. Coordinates are
 * normalized (0..1) to the leader's own viewport so each follower can map them
 * onto its own size; `visible` false means the pointer left the page.
 */
export interface MirrorCursorSample {
  x: number
  y: number
  visible: boolean
}

/**
 * One scroll sample from the leader. Sent as a fraction (0..1) of each
 * axis's scrollable range, so followers with different content height / viewport
 * land at the same *relative* position rather than the same pixel offset.
 */
export interface MirrorScrollSample {
  x: number
  y: number
}

export type MirrorMouseButton = 'left' | 'right' | 'middle'

/**
 * A click on the leader, captured by element so each follower can
 * re-resolve it in its own layout: a CSS-path `locator` + where inside that
 * element's box the click landed (`relX`/`relY`, 0..1) + button & clickCount.
 */
export interface MirrorClickSample {
  locator: string
  relX: number
  relY: number
  button: MirrorMouseButton
  clickCount: number
}

/**
 * A follower's resolved click, sent to main to deliver as a *trusted* input
 * event (`sendInputEvent`) at the follower's own pixel point.
 */
export interface MirrorClickDeliver {
  x: number
  y: number
  button: MirrorMouseButton
  clickCount: number
}

/** sendInputEvent modifier names we forward (subset). */
export type MirrorKeyModifier = 'shift' | 'control' | 'alt' | 'meta'

/**
 * A keystroke on the leader into an editable element. The follower
 * focuses the same element (by locator) and replays the key as trusted input.
 * IME / composition is out of scope for v1.
 */
export interface MirrorKeySample {
  locator: string
  key: string
  code: string
  modifiers: MirrorKeyModifier[]
}

/** A follower's keystroke to deliver via main's trusted `sendInputEvent`. */
export interface MirrorKeyDeliver {
  key: string
  code: string
  modifiers: MirrorKeyModifier[]
}
