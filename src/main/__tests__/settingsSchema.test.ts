import { describe, it, expect } from 'vitest'
import { sanitizeSettings, mergeSettings, clampInt } from '../settingsSchema'
import { DEFAULT_APP_SETTINGS } from '../../shared/constants'

describe('clampInt', () => {
  it('rounds then clamps to range', () => {
    expect(clampInt(2.6, 1, 10)).toBe(3)
    expect(clampInt(-5, 1, 10)).toBe(1)
    expect(clampInt(999, 1, 10)).toBe(10)
  })
})

describe('sanitizeSettings', () => {
  it('returns empty for non-objects', () => {
    expect(sanitizeSettings(null)).toEqual({})
    expect(sanitizeSettings(undefined)).toEqual({})
    expect(sanitizeSettings('nope')).toEqual({})
  })

  it('drops unknown keys', () => {
    expect(sanitizeSettings({ foo: 1, ipEchoUrl: 'https://x' })).toEqual({ ipEchoUrl: 'https://x' })
  })

  it('ignores wrong-typed values', () => {
    expect(
      sanitizeSettings({ ipEchoUrl: 42, onboardingSeen: 'yes', defaultSessionMode: 'bogus' }),
    ).toEqual({})
  })

  it('accepts a valid session mode', () => {
    expect(sanitizeSettings({ defaultSessionMode: 'fresh' })).toEqual({ defaultSessionMode: 'fresh' })
  })

  it('accepts a valid cell density and drops a bogus one', () => {
    expect(sanitizeSettings({ cellDensity: 'roomy' })).toEqual({ cellDensity: 'roomy' })
    expect(sanitizeSettings({ cellDensity: 'huge' })).toEqual({})
  })

  it('accepts the proxy-enforcement-warning toggle', () => {
    expect(sanitizeSettings({ proxyEnforcementWarn: true })).toEqual({ proxyEnforcementWarn: true })
    expect(sanitizeSettings({ proxyEnforcementWarn: 'yes' })).toEqual({})
  })

  it('accepts the privacy/perf booleans', () => {
    expect(
      sanitizeSettings({ disableWebRtc: false, clearCookiesOnLaunch: true, blockImages: true }),
    ).toEqual({ disableWebRtc: false, clearCookiesOnLaunch: true, blockImages: true })
  })

  it('accepts the proxy direct-fallback toggle (#9)', () => {
    expect(sanitizeSettings({ proxyFallbackDirect: true })).toEqual({ proxyFallbackDirect: true })
    expect(sanitizeSettings({ proxyFallbackDirect: 'yes' })).toEqual({})
  })

  it('accepts the restore-on-startup boolean', () => {
    expect(sanitizeSettings({ restoreOnStartup: true })).toEqual({ restoreOnStartup: true })
    expect(sanitizeSettings({ restoreOnStartup: 'yes' })).toEqual({})
  })

  it('N19/S4 — accepts http(s) ipEchoUrl/defaultUrl, drops non-web schemes', () => {
    expect(sanitizeSettings({ ipEchoUrl: 'https://ipapi.co/json/' }).ipEchoUrl).toBe('https://ipapi.co/json/')
    expect(sanitizeSettings({ ipEchoUrl: 'http://127.0.0.1:9000/echo' }).ipEchoUrl).toBe('http://127.0.0.1:9000/echo')
    expect(sanitizeSettings({ defaultUrl: 'https://example.com' }).defaultUrl).toBe('https://example.com')
    // A poisoned settings value must not become a local-file read or a call-home.
    for (const bad of ['file:///etc/passwd', 'chrome://gpu', 'javascript:1', 'data:text/html,x', 'ftp://h/f', 'not-a-url']) {
      expect(sanitizeSettings({ ipEchoUrl: bad }), bad).toEqual({})
      expect(sanitizeSettings({ defaultUrl: bad }), bad).toEqual({})
    }
  })

  it('accepts the crash-recovery settings, clamping the numbers (D8)', () => {
    expect(sanitizeSettings({ crashAutoRecover: false })).toEqual({ crashAutoRecover: false })
    expect(sanitizeSettings({ crashAutoRecover: 'yes' })).toEqual({})
    expect(sanitizeSettings({ crashMaxRetries: 99 }).crashMaxRetries).toBe(10)
    expect(sanitizeSettings({ crashRetryDelayMs: -5 }).crashRetryDelayMs).toBe(0)
    expect(sanitizeSettings({ crashRetryDelayMs: 999999 }).crashRetryDelayMs).toBe(60000)
  })

  it('accepts the memory-governor settings, clamping the numbers (D6)', () => {
    expect(sanitizeSettings({ memGovernorEnabled: true })).toEqual({ memGovernorEnabled: true })
    expect(sanitizeSettings({ memMaxAwakeCells: 0 }).memMaxAwakeCells).toBe(1)
    expect(sanitizeSettings({ memRamWarnMb: -5 }).memRamWarnMb).toBe(0)
    // RAM budget + system-% triggers.
    expect(sanitizeSettings({ memRamBudgetMb: -5 }).memRamBudgetMb).toBe(0)
    expect(sanitizeSettings({ memSystemPct: 200 }).memSystemPct).toBe(100)
    expect(sanitizeSettings({ memSystemPct: 85 }).memSystemPct).toBe(85)
  })

  it('clamps numeric ranges', () => {
    expect(sanitizeSettings({ defaultRows: 999 }).defaultRows).toBe(20)
    expect(sanitizeSettings({ defaultCols: 0 }).defaultCols).toBe(1)
    expect(sanitizeSettings({ launchConcurrency: 0 }).launchConcurrency).toBe(1)
    expect(sanitizeSettings({ launchConcurrency: 999 }).launchConcurrency).toBe(10)
    expect(sanitizeSettings({ launchDelayMs: -5 }).launchDelayMs).toBe(0)
    expect(sanitizeSettings({ launchDelayMs: 99999 }).launchDelayMs).toBe(5000)
    expect(sanitizeSettings({ notificationLimit: 1 }).notificationLimit).toBe(5)
    expect(sanitizeSettings({ notificationLimit: 999 }).notificationLimit).toBe(100)
    expect(sanitizeSettings({ notificationLimit: 25 }).notificationLimit).toBe(25)
    expect(sanitizeSettings({ reloadConcurrency: 0 }).reloadConcurrency).toBe(1)
    expect(sanitizeSettings({ reloadConcurrency: 999 }).reloadConcurrency).toBe(10)
    expect(sanitizeSettings({ reloadDelayMs: -5 }).reloadDelayMs).toBe(0)
    expect(sanitizeSettings({ reloadDelayMs: 99999 }).reloadDelayMs).toBe(5000)
  })
})

describe('mergeSettings', () => {
  it('returns defaults for empty/invalid input', () => {
    expect(mergeSettings({})).toEqual(DEFAULT_APP_SETTINGS)
    expect(mergeSettings(null)).toEqual(DEFAULT_APP_SETTINGS)
  })

  it('overlays a valid patch on the defaults', () => {
    expect(mergeSettings({ defaultSessionMode: 'fresh', onboardingSeen: true })).toEqual({
      ...DEFAULT_APP_SETTINGS,
      defaultSessionMode: 'fresh',
      onboardingSeen: true,
    })
  })
})
