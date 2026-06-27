import { describe, it, expect } from 'vitest'
import * as cellStatus from '../cellStatus'
import { STATUS_VAR, countProxyDead, countProxyLeak, countCrashed } from '../cellStatus'

describe('cellStatus palette', () => {
  // STATUS_COLOR / STATUS_BG were a dead parallel palette; the redesign also
  // removed the old token-based STATUS_TOKEN + STATUS_ICON (only the deleted
  // config table used them). STATUS_VAR (design tokens) is now the single source
  // of truth for the cell dot.
  it('no longer exports the dead/Fluent palettes', () => {
    expect('STATUS_COLOR' in cellStatus).toBe(false)
    expect('STATUS_BG' in cellStatus).toBe(false)
    expect('STATUS_TOKEN' in cellStatus).toBe(false)
    expect('STATUS_ICON' in cellStatus).toBe(false)
  })

  it('STATUS_VAR covers every browser status used by the cell dot', () => {
    for (const key of ['live', 'loading', 'error', 'dead', 'crashed', 'idle', 'empty']) {
      expect(STATUS_VAR[key]).toBeTruthy()
    }
  })
})

describe('countProxyDead (#14 — proxy-health is a separate headline count)', () => {
  it('counts only the live cells whose proxy verification is dead', () => {
    const live = [{ slotIndex: 0 }, { slotIndex: 1 }, { slotIndex: 2 }]
    const pv = new Map([
      [0, { dead: true }],
      [1, { dead: false }],
      [2, { dead: true }],
    ])
    expect(countProxyDead(live, pv)).toBe(2)
  })

  it('is 0 when nothing is dead or unverified', () => {
    expect(countProxyDead([{ slotIndex: 0 }], new Map([[0, { dead: false }]]))).toBe(0)
    expect(countProxyDead([{ slotIndex: 0 }], new Map())).toBe(0)
  })
})

describe('countProxyLeak (leak = proxy configured but real IP exposed)', () => {
  const withProxy = (slotIndex: number): { slotIndex: number; proxy: { raw: string } } => ({
    slotIndex,
    proxy: { raw: 'gw:8080' },
  })

  it('counts only proxied live cells whose verified result is direct (leaking)', () => {
    const live = [withProxy(0), withProxy(1), withProxy(2)]
    const pv = new Map([
      [0, { dead: false, direct: true }],   // leak
      [1, { dead: false, direct: false }],  // properly masked
      [2, { dead: true, direct: true }],    // dead — counted by proxyDead, not leak
    ])
    expect(countProxyLeak(live, pv)).toBe(1)
  })

  it('does NOT count a no-proxy (intentional direct) cell as a leak', () => {
    const noProxy = [{ slotIndex: 0 }]
    expect(countProxyLeak(noProxy, new Map([[0, { dead: false, direct: true }]]))).toBe(0)
  })

  it('is 0 when masked, unverified, or unknown', () => {
    expect(countProxyLeak([withProxy(0)], new Map([[0, { dead: false, direct: false }]]))).toBe(0)
    expect(countProxyLeak([withProxy(0)], new Map())).toBe(0)
  })
})

describe('countCrashed (M4 — crashed cells are their own headline count)', () => {
  it('counts only the live cells whose renderer crashed', () => {
    const live = [
      { status: 'live' as const },
      { status: 'crashed' as const },
      { status: 'loading' as const },
      { status: 'crashed' as const },
    ]
    expect(countCrashed(live)).toBe(2)
  })

  it('is 0 when nothing crashed', () => {
    expect(countCrashed([{ status: 'live' as const }, { status: 'dead' as const }])).toBe(0)
    expect(countCrashed([])).toBe(0)
  })
})
