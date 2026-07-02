import { describe, it, expect } from 'vitest'
import {
  normalizeUrl,
  parseLines,
  broadcastFirstLine,
  buildLaunchPlan,
  buildImportCells,
  gridForCount,
  hasUsableProxy,
  parseImportLines,
  importGrid,
  alignEditLines,
  planGridEdits,
  type ImportEditLine,
  type GridCellSnapshot,
} from '../launchPlan'

const line = (label = '', proxyLine = '', url = ''): ImportEditLine => ({ label, proxyLine, url })
const cell = (
  slotIndex: number,
  label = '',
  proxyRaw = '',
  url = '',
  isLive = true,
): GridCellSnapshot => ({ slotIndex, label, proxyRaw, url, isLive })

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

describe('broadcastFirstLine (Launch-sheet ⇊)', () => {
  it('repeats the first line down to N rows', () => {
    expect(broadcastFirstLine('https://a.com', 3)).toBe('https://a.com\nhttps://a.com\nhttps://a.com')
  })
  it('uses the FIRST line only, replacing any others', () => {
    expect(broadcastFirstLine('a.com\nb.com\nc.com', 2)).toBe('a.com\na.com')
  })
  it('is a no-op (returns value unchanged) with fewer than 2 rows', () => {
    expect(broadcastFirstLine('a.com', 1)).toBe('a.com')
    expect(broadcastFirstLine('a.com', 0)).toBe('a.com')
  })
  it('is a no-op when the first line is blank (never wipes with empties)', () => {
    expect(broadcastFirstLine('', 5)).toBe('')
    expect(broadcastFirstLine('   ', 5)).toBe('   ')
    expect(broadcastFirstLine('\nb.com', 5)).toBe('\nb.com')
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

// A no-proxy launch sends every cell out on the real IP; this drives the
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

describe('planGridEdits (Cells sheet → grid reconciliation)', () => {
  it('no change → no actions', () => {
    const cells = [cell(0, 'A', '', 'https://a.com')]
    expect(planGridEdits([line('A', '', 'https://a.com')], cells)).toEqual([])
  })

  it('a label change → rename only', () => {
    const cells = [cell(0, 'A', '', 'https://a.com')]
    expect(planGridEdits([line('B', '', 'https://a.com')], cells)).toEqual([
      { kind: 'rename', slotIndex: 0, label: 'B' },
    ])
  })

  it('a URL change navigates a live cell', () => {
    const cells = [cell(0, 'A', '', 'https://a.com', true)]
    expect(planGridEdits([line('A', '', 'https://b.com')], cells)).toEqual([
      { kind: 'navigate', slotIndex: 0, url: 'https://b.com' },
    ])
  })

  it('a URL on a not-yet-launched cell relaunches (launches) it', () => {
    const cells = [cell(0, 'A', '', '', false)] // no-URL cell
    expect(planGridEdits([line('A', '', 'https://b.com')], cells)).toEqual([
      { kind: 'relaunch', slotIndex: 0, proxyLine: '', url: 'https://b.com' },
    ])
  })

  it('a proxy change relaunches (keeps the current URL when none given)', () => {
    const cells = [cell(0, 'A', 'socks5://h:1', 'https://a.com', true)]
    expect(planGridEdits([line('A', 'socks5://h:2', '')], cells)).toEqual([
      { kind: 'relaunch', slotIndex: 0, proxyLine: 'socks5://h:2', url: 'https://a.com' },
    ])
  })

  it('an UNTOUCHED proxy is left alone (creds preserved) — only the label renames', () => {
    const cells = [cell(0, 'A', 'socks5://h:1:user', 'https://a.com', true)]
    const actions = planGridEdits([line('B', 'socks5://h:1:user', 'https://a.com')], cells)
    // No relaunch (the proxy line is unchanged) → its stored credentials survive.
    expect(actions).toEqual([{ kind: 'rename', slotIndex: 0, label: 'B' }])
    expect(actions.some((a) => a.kind === 'relaunch')).toBe(false)
  })

  it('extra lines append (URL → launch with label; no URL → placeholder w/ default name)', () => {
    const cells = [cell(0, 'A', '', 'https://a.com')]
    const actions = planGridEdits(
      [line('A', '', 'https://a.com'), line('New', 'h:9', 'https://new.com'), line('', '', '')],
      cells,
    )
    expect(actions).toEqual([
      { kind: 'append-launch', slotIndex: 1, proxyLine: 'h:9', url: 'https://new.com', label: 'New' },
      // an interior blank append line is an active cell with a default name (row 3)
      { kind: 'append-placeholder', slotIndex: 2, proxyLine: '', label: 'Cell 3' },
    ])
  })

  it('a blank line over an existing cell never closes it (no action)', () => {
    const cells = [cell(0, 'A', '', 'https://a.com'), cell(1, 'B', '', 'https://b.com')]
    expect(planGridEdits([line(), line('B', '', 'https://b.com')], cells)).toEqual([])
  })

  it('appends after the HIGHEST existing slot (never overwrites / fills a gap)', () => {
    // A closed-middle gap: cells at slots 0 and 2 (slot 1 was closed).
    const cells = [cell(0, 'A', '', 'https://a.com'), cell(2, 'C', '', 'https://c.com')]
    const actions = planGridEdits(
      [line('A', '', 'https://a.com'), line('C', '', 'https://c.com'), line('D', '', 'https://d.com')],
      cells,
    )
    expect(actions).toEqual([
      { kind: 'append-launch', slotIndex: 3, proxyLine: '', url: 'https://d.com', label: 'D' },
    ])
  })
})
