import { describe, it, expect } from 'vitest'
import {
  normalizeUrl,
  parseLines,
  buildLaunchPlan,
  buildImportCells,
  gridForCount,
  hasUsableProxy,
  parseImportLines,
  importGrid,
  alignEditLines,
} from '../../../renderer/src/lib/launchPlan'

describe('buildImportCells (strict line position, no broadcast)', () => {
  it('pairs the three columns strictly by line', () => {
    const cells = buildImportCells('a\nb', 'p1\np2', 'x.com\ny.com')
    expect(cells.map((c) => [c.label, c.proxyLine, c.display])).toEqual([
      ['a', 'p1', 'x.com'],
      ['b', 'p2', 'y.com'],
    ])
  })

  it('does NOT broadcast a single URL or proxy to every row', () => {
    // One URL, two labels → row 2 has no URL (a no-url placeholder), not the URL copied.
    const cells = buildImportCells('a\nb', '', 'only.com')
    expect(cells).toHaveLength(2)
    expect(cells[0].display).toBe('only.com')
    expect(cells[1].url).toBe('')
    expect(cells[1].status).toBe('no-url')
  })

  it('row count = the column with content furthest down', () => {
    expect(buildImportCells('a\nb\nc\nd', 'p1', 'u.com')).toHaveLength(4)
  })

  it('keeps blanks as positional gaps; an interior all-blank line stays a row', () => {
    // Proxy line 2 blank; labels present → row 2 keeps its label, no proxy.
    const gap = buildImportCells('a\nb\nc', 'p1\n\np3', 'u.com\nv.com\nw.com')
    expect(gap.map((c) => c.proxyLine)).toEqual(['p1', '', 'p3'])
    // A line blank in ALL three is NOT dropped — it becomes a default-named cell
    // (row number) with no proxy/URL, and the following row keeps its position.
    const blank = buildImportCells('a\n\nb', 'p1\n\np2', 'u.com\n\nv.com')
    expect(blank.map((c) => [c.label, c.proxyLine, c.display])).toEqual([
      ['a', 'p1', 'u.com'],
      ['Cell 2', '', ''], // interior blank → default name, no proxy/url, row 2
      ['b', 'p2', 'v.com'],
    ])
    // Trailing all-blank lines are still dropped.
    expect(buildImportCells('a\n\n', 'p1\n\n', 'u.com\n\n')).toHaveLength(1)
  })

  it('a blank label with a URL/proxy gets a default name (row number)', () => {
    const cells = buildImportCells('\nb', 'p1\np2', 'u.com\nv.com')
    expect(cells.map((c) => c.label)).toEqual(['Cell 1', 'b'])
  })

  it('flags a row with no URL as no-url (a placeholder, not a hard error)', () => {
    const cells = buildImportCells('persona-1', 'socks5://h:1', '')
    expect(cells[0].status).toBe('no-url')
    expect(cells[0].label).toBe('persona-1')
  })
})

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

// The Import sheet ("Launch from list") parses URL + optional proxy + optional
// label per line into one cell each.
describe('parseImportLines', () => {
  it('parses URL + proxy + label into a row (the headline format)', () => {
    const [row] = parseImportLines('https://site.com  socks5://user:pass@res-us.io:7001  persona-ny-01')
    expect(row).toMatchObject({
      url: 'https://site.com',
      display: 'site.com',
      proxyLine: 'socks5://user:pass@res-us.io:7001',
      type: 'SOCKS5',
      host: 'res-us.io',
      label: 'persona-ny-01',
    })
  })

  it('prepends https:// and strips the scheme for the URL column', () => {
    const [row] = parseImportLines('marketplace.example/seller  http://dc.io:8080')
    expect(row.url).toBe('https://marketplace.example/seller')
    expect(row.display).toBe('marketplace.example/seller')
    expect(row.type).toBe('HTTP')
    expect(row.host).toBe('dc.io')
  })

  it('treats a non-proxy second token as the label (url label, no proxy)', () => {
    const [row] = parseImportLines('https://site.com my-label')
    expect(row.proxyLine).toBe('')
    expect(row.type).toBe('')
    expect(row.host).toBe('')
    expect(row.label).toBe('my-label')
  })

  it('handles a bare URL (no proxy, no label)', () => {
    expect(parseImportLines('site.com')).toEqual([
      { url: 'https://site.com', display: 'site.com', proxyLine: '', type: '', host: '', label: '' },
    ])
  })

  it('skips blank lines and lines with no URL', () => {
    expect(parseImportLines('\n  \nsite.com\n\n')).toHaveLength(1)
  })
})

describe('importGrid', () => {
  const current = { rows: 4, cols: 4 } // 16 capacity

  it('auto keeps the current grid when the count already fits (grow-only)', () => {
    expect(importGrid(4, current, 'auto', { rows: 2, cols: 2 })).toEqual({ rows: 4, cols: 4 })
  })

  it('auto grows to a near-square fit when the count exceeds the current grid', () => {
    expect(importGrid(20, current, 'auto', { rows: 2, cols: 2 })).toEqual(gridForCount(20))
  })

  it('manual uses the explicit rows × cols verbatim', () => {
    expect(importGrid(50, current, 'manual', { rows: 3, cols: 5 })).toEqual({ rows: 3, cols: 5 })
  })
})

describe('alignEditLines (positional, for edit-in-place)', () => {
  it('pairs columns by line index and KEEPS interior blanks (position holds)', () => {
    const lines = alignEditLines('A\n\nC', 'p1\n\np3', 'u1\nu2\nu3')
    expect(lines).toEqual([
      { label: 'A', proxyLine: 'p1', url: 'u1' },
      { label: '', proxyLine: '', url: 'u2' }, // line 2 keeps its position
      { label: 'C', proxyLine: 'p3', url: 'u3' },
    ])
  })

  it('trims trailing all-blank lines but not interior ones', () => {
    const lines = alignEditLines('A\nB\n\n', 'p\n\n\n', 'u\n\n\n')
    expect(lines).toEqual([
      { label: 'A', proxyLine: 'p', url: 'u' },
      { label: 'B', proxyLine: '', url: '' },
    ])
  })

  it('handles uneven column lengths (missing cells become blank)', () => {
    expect(alignEditLines('A\nB', '', 'u1')).toEqual([
      { label: 'A', proxyLine: '', url: 'u1' },
      { label: 'B', proxyLine: '', url: '' },
    ])
  })
})
