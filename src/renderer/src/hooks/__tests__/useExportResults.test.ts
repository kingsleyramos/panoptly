import { describe, it, expect } from 'vitest'
import { deriveProxyStatusKey } from '../useExportResults'

// TC-U4: proxyStatusKey leak classification — the security invariant is that
// a leak (proxy configured but exit IP equals the real IP) must export as
// 'leak', never 'verified'. This pure function is the single classification
// point; a regression here silently hides real-IP exposure in the export table.

describe('deriveProxyStatusKey (TC-U4)', () => {
  // ── No-proxy cases ────────────────────────────────────────────────────────

  it("returns 'none' when there is no proxy configured", () => {
    expect(deriveProxyStatusKey('', undefined, true)).toBe('none')
    expect(deriveProxyStatusKey('', undefined, false)).toBe('none')
  })

  it("returns 'none' for a non-live cell with a proxy and no verification yet", () => {
    expect(deriveProxyStatusKey('host:1080', undefined, false)).toBe('none')
  })

  // ── Unreachable (dead proxy) ──────────────────────────────────────────────

  it("returns 'unreachable' when the proxy is dead", () => {
    expect(deriveProxyStatusKey('host:1080', { dead: true }, true)).toBe('unreachable')
    expect(deriveProxyStatusKey('host:1080', { dead: true, direct: true }, true)).toBe('unreachable')
  })

  // ── Leak (highest-priority security case) ────────────────────────────────

  it("returns 'leak' when direct===true regardless of other fields", () => {
    // direct===true means the exit IP equals the real IP — a leak.
    expect(deriveProxyStatusKey('host:1080', { dead: false, direct: true }, true)).toBe('leak')
  })

  it("never returns 'verified' when direct===true (the security invariant)", () => {
    const result = deriveProxyStatusKey('host:1080', { direct: true }, true)
    expect(result).not.toBe('verified')
    expect(result).toBe('leak')
  })

  // ── Verified ─────────────────────────────────────────────────────────────

  it("returns 'verified' when verification exists and proxy is working", () => {
    expect(deriveProxyStatusKey('host:1080', { dead: false, direct: false }, true)).toBe('verified')
    expect(deriveProxyStatusKey('host:1080', { dead: false, direct: false }, false)).toBe('verified')
  })

  // ── Checking (in-flight) ──────────────────────────────────────────────────

  it("returns 'checking' for a live cell with proxy but no verification yet", () => {
    expect(deriveProxyStatusKey('host:1080', undefined, true)).toBe('checking')
  })

  // ── Status ladder ordering ────────────────────────────────────────────────

  it('prioritises dead over direct (dead proxy never showed a direct IP)', () => {
    // dead===true takes precedence — a dead proxy can't have a verified leak.
    expect(deriveProxyStatusKey('host:1080', { dead: true, direct: true }, true)).toBe('unreachable')
  })
})
