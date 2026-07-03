import type { CellInfo, CellStatus, ReloadMode, ProxyConfig } from './cell';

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

/** Progress of a staggered batch launch (main → renderer). `active` false clears the banner. */
export interface LaunchProgressPayload {
  total: number
  done: number
  active: boolean
}

export interface CellProxyVerifiedPayload {
  slotIndex: number
  ip: string
  /** Combined human geo (e.g. "San Francisco, California, United States"). */
  geo: string
  /** 2-letter ISO country code (e.g. "US"); '' when the echo didn't expose one. */
  countryCode?: string
  /** City alone (e.g. "San Francisco"); '' when unknown. Footer/table split. */
  city?: string
  /** Rich, DISPLAY-ONLY exit-IP fields for the inspector's Exit IP section (opt-in
   *  per-field). Proxy-controllable like every echo field, so never used for leak
   *  detection — only shown. Absent → omitted. */
  ipVersion?: string
  region?: string
  postal?: string
  latitude?: number | null
  longitude?: number | null
  timezone?: string
  org?: string
  asn?: string
  continentCode?: string
  inEu?: boolean | null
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
export interface GridSetSizingArgs { mode: import('../layout').LayoutMode; dir: import('../layout').GridDir }
/** Current page for Pages mode. */
export interface GridSetPageArgs { page: number }
export interface GridSetScrollArgs { scrollLeft: number; scrollTop: number }

export interface GridStatePayload { rows: number; cols: number; gap: number; cells: CellInfo[] }

export interface PanelHeightArgs { panelHeight: number }
export interface SideInsetsArgs { left: number; right: number; bottom: number }
export interface SetBodyVisibleArgs { slotIndex: number; visible: boolean }
export interface SetIpEchoUrlArgs { url: string }
export interface VerifyCellArgs { slotIndex: number }
export interface ReloadAllArgs { mode: ReloadMode }
export interface ReloadManyArgs { slots: number[]; mode: ReloadMode }

/** A press inside a cell's web body (main → renderer). `shift`/`meta` carry the
 *  modifier state so select mode can range-select from the anchor cell. */
export interface CellSelectedPayload { slot: number; shift: boolean; meta: boolean }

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

// Satisfy importers that pull ProxyConfig via this re-export path
export type { ProxyConfig }
