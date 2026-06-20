import { describe, it, expect } from 'vitest'
import {
  normalizeUrl,
  parseLines,
  buildLaunchPlan,
  gridForCount,
  hasUsableProxy,
} from '../../../renderer/src/lib/launchPlan'

describe('normalizeUrl', () => {
  it('prepends https:// when no scheme is present', () => {
    expect(normalizeUrl('example.com')).toBe('https://example.com')
  })
  it('leaves explicit schemes untouched', () => {
    expect(normalizeUrl('http://x.com')).toBe('http://x.com')
    expect(normalizeUrl('https://x.com')).toBe('https://x.com')
    expect(normalizeUrl('about:blank')).toBe('about:blank')
  })
  it('trims and treats blank as empty', () => {
    expect(normalizeUrl('   ')).toBe('')
    expect(normalizeUrl('  a.com ')).toBe('https://a.com')
  })
})

describe('parseLines', () => {
  it('splits, trims, and drops blanks', () => {
    expect(parseLines('a\n  b \n\n c')).toEqual(['a', 'b', 'c'])
  })
})

describe('buildLaunchPlan', () => {
  it('single URL, no proxy → one direct item', () => {
    expect(buildLaunchPlan(['a.com'], [])).toEqual([
      { slotIndex: 0, proxyLine: '', url: 'https://a.com' },
    ])
  })

  it('one URL + a proxy list → same site across each proxy (the headline case)', () => {
    const plan = buildLaunchPlan(['a.com'], ['p1', 'p2', 'p3'])
    expect(plan).toHaveLength(3)
    expect(plan.map((i) => i.url)).toEqual([
      'https://a.com',
      'https://a.com',
      'https://a.com',
    ])
    expect(plan.map((i) => i.proxyLine)).toEqual(['p1', 'p2', 'p3'])
  })

  it('a URL list, no proxy → a wall of sites', () => {
    const plan = buildLaunchPlan(['a.com', 'b.com'], [])
    expect(plan.map((i) => i.url)).toEqual(['https://a.com', 'https://b.com'])
    expect(plan.every((i) => i.proxyLine === '')).toBe(true)
  })

  it('paired lists map positionally', () => {
    const plan = buildLaunchPlan(['a.com', 'b.com'], ['p1', 'p2'])
    expect(plan).toEqual([
      { slotIndex: 0, proxyLine: 'p1', url: 'https://a.com' },
      { slotIndex: 1, proxyLine: 'p2', url: 'https://b.com' },
    ])
  })

  it('broadcasts a single proxy across a URL list', () => {
    const plan = buildLaunchPlan(['a.com', 'b.com'], ['p1'])
    expect(plan.map((i) => i.proxyLine)).toEqual(['p1', 'p1'])
  })

  it('proxied cell with no URL opens about:blank', () => {
    const plan = buildLaunchPlan([], ['p1', 'p2'])
    expect(plan.map((i) => i.url)).toEqual(['about:blank', 'about:blank'])
  })

  it('empty input → empty plan', () => {
    expect(buildLaunchPlan([], [])).toEqual([])
    expect(buildLaunchPlan(['  '], ['  '])).toEqual([])
  })
})

describe('gridForCount', () => {
  it('chooses a near-square, landscape-biased grid', () => {
    expect(gridForCount(1)).toEqual({ rows: 1, cols: 1 })
    expect(gridForCount(2)).toEqual({ rows: 1, cols: 2 })
    expect(gridForCount(4)).toEqual({ rows: 2, cols: 2 })
    expect(gridForCount(6)).toEqual({ rows: 2, cols: 3 })
    expect(gridForCount(12)).toEqual({ rows: 3, cols: 4 })
  })
  it('clamps to a minimum of one', () => {
    expect(gridForCount(0)).toEqual({ rows: 1, cols: 1 })
  })
})

// #19 — a no-proxy launch sends every cell out on the real IP; this drives the
// passive warning.
describe('hasUsableProxy', () => {
  it('is false for empty / blank / invalid lines', () => {
    expect(hasUsableProxy([])).toBe(false)
    expect(hasUsableProxy(['', '   '])).toBe(false)
    expect(hasUsableProxy(['not-a-proxy'])).toBe(false)
  })
  it('is true when at least one line parses to a valid proxy', () => {
    expect(hasUsableProxy(['user:pass@host:8080'])).toBe(true)
    expect(hasUsableProxy(['garbage', '1.2.3.4:8080'])).toBe(true)
  })
})
