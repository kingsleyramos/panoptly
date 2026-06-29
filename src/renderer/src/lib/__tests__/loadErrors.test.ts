import { describe, it, expect } from 'vitest'
import { browserStatusTip, proxyStatusTip } from '../loadErrors'

describe('browserStatusTip', () => {
  it('returns success copy for "live"', () => {
    expect(browserStatusTip('live')).toMatch(/loaded successfully/i)
  })

  it('returns loading copy for "loading"', () => {
    expect(browserStatusTip('loading')).toMatch(/loading/i)
  })

  it('returns idle copy for "idle"', () => {
    expect(browserStatusTip('idle')).toMatch(/no page/i)
  })

  it('returns crashed copy for "crashed"', () => {
    expect(browserStatusTip('crashed')).toMatch(/crash/i)
  })

  it('returns generic failure copy for "dead" with no error', () => {
    expect(browserStatusTip('dead')).toMatch(/failed to load/i)
  })

  it('returns detailed failure copy for "error" with a loadError', () => {
    const tip = browserStatusTip('error', { code: 404, description: 'HTTP 404' })
    expect(tip).toMatch(/Page not found/i)
    expect(tip).toContain('HTTP 404')
  })

  it('returns empty-slot copy for "empty"', () => {
    expect(browserStatusTip('empty')).toMatch(/no browser/i)
  })

  it('returns empty-slot copy for unknown keys', () => {
    expect(browserStatusTip('unknown-key')).toMatch(/no browser/i)
  })
})

describe('proxyStatusTip', () => {
  it('returns no-proxy copy when hasProxy is false', () => {
    const tip = proxyStatusTip({ hasProxy: false, checking: false })
    expect(tip).toMatch(/no proxy/i)
  })

  it('uses failMessage when dead and failMessage is provided', () => {
    const tip = proxyStatusTip({ hasProxy: true, checking: false, dead: true, failMessage: 'Auth failed' })
    expect(tip).toBe('Auth failed')
  })

  it('falls back to generic dead copy when no failMessage', () => {
    const tip = proxyStatusTip({ hasProxy: true, checking: false, dead: true })
    expect(tip).toMatch(/could not be reached/i)
  })

  it('includes ip and geo when verified', () => {
    const tip = proxyStatusTip({
      hasProxy: true,
      checking: false,
      verified: { ip: '1.2.3.4', geo: 'US' },
    })
    expect(tip).toContain('1.2.3.4')
    expect(tip).toContain('US')
  })

  it('omits the separator when only ip is present', () => {
    const tip = proxyStatusTip({ hasProxy: true, checking: false, verified: { ip: '5.6.7.8' } })
    expect(tip).toContain('5.6.7.8')
    expect(tip).not.toContain('·')
  })

  it('returns reachable copy when verified but geo/ip both empty', () => {
    const tip = proxyStatusTip({ hasProxy: true, checking: false, verified: {} })
    expect(tip).toMatch(/verified and reachable/i)
  })

  it('returns checking copy while checking', () => {
    const tip = proxyStatusTip({ hasProxy: true, checking: true })
    expect(tip).toMatch(/verifying/i)
  })

  it('returns not-checked copy as final fallback', () => {
    const tip = proxyStatusTip({ hasProxy: true, checking: false })
    expect(tip).toMatch(/not checked/i)
  })
})
