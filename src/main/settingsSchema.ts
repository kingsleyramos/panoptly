import { DEFAULT_APP_SETTINGS } from '../shared/constants'
import type { AppSettings, AppSettingsPatch } from '../shared/types'
import { isHttpUrl } from '../shared/urlSafety'

/**
 * Pure settings validation — kept free of Electron/fs so it is unit-testable.
 * `settingsStore` owns the IO and caching; this owns "what is a valid value."
 */

export function clampInt(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(Math.round(n), max))
}

/**
 * Whitelist + type-guard incoming data so a hand-edited or stale settings file
 * (or an out-of-range patch) can never poison the in-memory state. Unknown keys
 * are dropped; wrong-typed values are ignored (falling back to the current/default).
 */
export function sanitizeSettings(raw: unknown): AppSettingsPatch {
  if (!raw || typeof raw !== 'object') return {}
  const o = raw as Record<string, unknown>
  const out: AppSettingsPatch = {}
  // N19/S4 — these URLs are fetched (ipEchoUrl on every verify) or navigated
  // to (defaultUrl); a non-http(s) value would read a local file or call home.
  // Drop anything that isn't http/https (falls back to the current/default).
  if (isHttpUrl(o.ipEchoUrl)) out.ipEchoUrl = o.ipEchoUrl
  if (isHttpUrl(o.defaultUrl)) out.defaultUrl = o.defaultUrl
  if (Number.isFinite(o.defaultRows)) out.defaultRows = clampInt(o.defaultRows as number, 1, 20)
  if (Number.isFinite(o.defaultCols)) out.defaultCols = clampInt(o.defaultCols as number, 1, 30)
  if (o.defaultSessionMode === 'persistent' || o.defaultSessionMode === 'fresh')
    out.defaultSessionMode = o.defaultSessionMode
  if (o.cellDensity === 'compact' || o.cellDensity === 'cozy' || o.cellDensity === 'roomy')
    out.cellDensity = o.cellDensity
  if (typeof o.proxyEnforcementWarn === 'boolean') out.proxyEnforcementWarn = o.proxyEnforcementWarn
  if (Number.isFinite(o.launchConcurrency)) out.launchConcurrency = clampInt(o.launchConcurrency as number, 1, 50)
  if (Number.isFinite(o.launchDelayMs)) out.launchDelayMs = clampInt(o.launchDelayMs as number, 0, 10000)
  if (typeof o.disableWebRtc === 'boolean') out.disableWebRtc = o.disableWebRtc
  if (typeof o.proxyFallbackDirect === 'boolean') out.proxyFallbackDirect = o.proxyFallbackDirect
  if (typeof o.clearCookiesOnLaunch === 'boolean') out.clearCookiesOnLaunch = o.clearCookiesOnLaunch
  if (typeof o.blockImages === 'boolean') out.blockImages = o.blockImages
  if (typeof o.restoreOnStartup === 'boolean') out.restoreOnStartup = o.restoreOnStartup
  if (typeof o.crashAutoRecover === 'boolean') out.crashAutoRecover = o.crashAutoRecover
  if (Number.isFinite(o.crashMaxRetries)) out.crashMaxRetries = clampInt(o.crashMaxRetries as number, 0, 10)
  if (Number.isFinite(o.crashRetryDelayMs)) out.crashRetryDelayMs = clampInt(o.crashRetryDelayMs as number, 0, 60000)
  if (typeof o.memGovernorEnabled === 'boolean') out.memGovernorEnabled = o.memGovernorEnabled
  if (Number.isFinite(o.memMaxAwakeCells)) out.memMaxAwakeCells = clampInt(o.memMaxAwakeCells as number, 1, 600)
  if (Number.isFinite(o.memRamWarnMb)) out.memRamWarnMb = clampInt(o.memRamWarnMb as number, 0, 1000000)
  if (Number.isFinite(o.memRamBudgetMb)) out.memRamBudgetMb = clampInt(o.memRamBudgetMb as number, 0, 1000000)
  if (Number.isFinite(o.memSystemPct)) out.memSystemPct = clampInt(o.memSystemPct as number, 0, 100)
  if (typeof o.onboardingSeen === 'boolean') out.onboardingSeen = o.onboardingSeen
  return out
}

/** Merge sanitized input over the defaults to produce a complete settings object. */
export function mergeSettings(raw: unknown): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...sanitizeSettings(raw) }
}
