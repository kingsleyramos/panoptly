import type { CellDensity } from '../density';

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
  cellDensity: CellDensity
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
  /** Default identity applied to newly launched cells (geo posture/source, locale,
   *  timezone, locks). Absent ⇒ new cells inherit the transient global / AUTO. */
  defaultIdentity?: import('./emulation').IdentityConfig
  /** Opt-in: augment the offline city search with an online geocoder for obscure
   *  places. OFF by default — enabling it sends typed queries to a third party. */
  cityGeocoderEnabled: boolean
  /** Geocoder endpoint (OSM Nominatim shape) used when cityGeocoderEnabled. */
  cityGeocoderUrl: string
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
