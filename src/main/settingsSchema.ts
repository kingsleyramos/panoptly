import { DEFAULT_APP_SETTINGS } from '../shared/constants'
import type { AppSettings, AppSettingsPatch } from '../shared/types'
import { isHttpUrl, isTrustedEchoUrl } from '../shared/urlSafety'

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
  // These URLs are fetched (ipEchoUrl on every verify) or navigated to (defaultUrl).
  // M-5: the echo MUST be HTTPS (or a local/LAN host the proxy can't MITM) so a
  // transparent proxy can't rewrite the verification response to forge a "masked"
  // result; a public HTTP override is dropped (falls back to the HTTPS default).
  if (isTrustedEchoUrl(o.ipEchoUrl)) out.ipEchoUrl = o.ipEchoUrl
  // defaultUrl is only ever navigated to (sanitized again at loadURL), so http(s) is fine.
  if (isHttpUrl(o.defaultUrl)) out.defaultUrl = o.defaultUrl
  if (Number.isFinite(o.defaultRows)) out.defaultRows = clampInt(o.defaultRows as number, 1, 20)
  if (Number.isFinite(o.defaultCols)) out.defaultCols = clampInt(o.defaultCols as number, 1, 30)
  if (o.defaultSessionMode === 'persistent' || o.defaultSessionMode === 'fresh')
    out.defaultSessionMode = o.defaultSessionMode
  if (o.cellDensity === 'compact' || o.cellDensity === 'cozy' || o.cellDensity === 'roomy')
    out.cellDensity = o.cellDensity
  if (typeof o.proxyEnforcementWarn === 'boolean') out.proxyEnforcementWarn = o.proxyEnforcementWarn
  if (Number.isFinite(o.launchConcurrency)) out.launchConcurrency = clampInt(o.launchConcurrency as number, 1, 10)
  if (Number.isFinite(o.launchDelayMs)) out.launchDelayMs = clampInt(o.launchDelayMs as number, 0, 5000)
  if (Number.isFinite(o.reloadConcurrency)) out.reloadConcurrency = clampInt(o.reloadConcurrency as number, 1, 10)
  if (Number.isFinite(o.reloadDelayMs)) out.reloadDelayMs = clampInt(o.reloadDelayMs as number, 0, 5000)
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
  if (Number.isFinite(o.notificationLimit)) out.notificationLimit = clampInt(o.notificationLimit as number, 5, 100)
  return out
}

/** Merge sanitized input over the defaults to produce a complete settings object. */
export function mergeSettings(raw: unknown): AppSettings {
  return { ...DEFAULT_APP_SETTINGS, ...sanitizeSettings(raw) }
}
