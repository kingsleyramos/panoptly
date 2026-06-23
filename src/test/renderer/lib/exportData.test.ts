import { describe, it, expect } from 'vitest'
import {
  toCSV,
  toTSV,
  toJSON,
  buildExportRows,
  formatResults,
  RESULT_COLUMNS,
  type ResultColumnKey,
} from '../../../renderer/src/lib/exportData'

// ── Sample data ───────────────────────────────────────────────────────────────

const sampleRows = [
  { slot: 0, label: 'US West',    proxy: '10.0.0.1:8080', ip: '1.2.3.4',   geo: 'Los Angeles, CA, US', url: 'https://example.com', browserStatus: 'live',  proxyStatus: 'verified'   },
  { slot: 1, label: '',           proxy: '10.0.0.2:8080', ip: '5.6.7.8',   geo: 'New York, NY, US',    url: 'https://other.com',   browserStatus: 'error', proxyStatus: 'unreachable'},
  { slot: 2, label: 'EU Proxy',   proxy: '',              ip: '',           geo: '',                    url: '',                    browserStatus: 'empty', proxyStatus: 'none'       },
]

// ── toCSV ─────────────────────────────────────────────────────────────────────

describe('toCSV', () => {
  it('produces a header row', () => {
    const csv = toCSV([])
    expect(csv).toContain('Slot')
    expect(csv).toContain('Proxy')
    expect(csv).toContain('IP')
    expect(csv).toContain('Geo')
    expect(csv).toContain('URL')
  })

  it('produces the correct number of data rows', () => {
    const lines = toCSV(sampleRows).split('\r\n')
    expect(lines).toHaveLength(1 + sampleRows.length) // header + 3 data
  })

  it('uses CRLF line endings (RFC 4180)', () => {
    const csv = toCSV(sampleRows)
    expect(csv).toContain('\r\n')
  })

  it('wraps a field containing a comma in double quotes', () => {
    const rows = [{ slot: 0, label: '', proxy: '', ip: '', geo: '', url: '', browserStatus: 'live', proxyStatus: 'verified' }]
    rows[0].geo = 'Los Angeles, CA, US'
    const csv = toCSV(rows)
    expect(csv).toContain('"Los Angeles, CA, US"')
  })

  it('escapes internal double quotes by doubling them', () => {
    const rows = [{ slot: 0, label: 'say "hello"', proxy: '', ip: '', geo: '', url: '', browserStatus: 'live', proxyStatus: 'verified' }]
    const csv = toCSV(rows)
    expect(csv).toContain('"say ""hello"""')
  })

  it('handles empty rows array (header only)', () => {
    const csv = toCSV([])
    const lines = csv.split('\r\n').filter(Boolean)
    expect(lines).toHaveLength(1) // just the header
  })

  it('includes all sample rows in output', () => {
    const csv = toCSV(sampleRows)
    expect(csv).toContain('US West')
    expect(csv).toContain('1.2.3.4')
    expect(csv).toContain('unreachable')
  })
})

// ── toTSV ─────────────────────────────────────────────────────────────────────

describe('toTSV', () => {
  it('uses tab as separator', () => {
    const tsv = toTSV(sampleRows)
    const firstLine = tsv.split('\n')[0]
    expect(firstLine.split('\t').length).toBeGreaterThan(1)
  })

  it('uses LF (not CRLF) line endings', () => {
    const tsv = toTSV(sampleRows)
    expect(tsv).not.toContain('\r\n')
    expect(tsv).toContain('\n')
  })

  it('replaces literal tab characters in values', () => {
    const rows = [{ slot: 0, label: 'a\tb', proxy: '', ip: '', geo: '', url: '', browserStatus: 'live', proxyStatus: 'verified' }]
    const tsv = toTSV(rows)
    // The tab in the label should be replaced with a space
    expect(tsv).toContain('a b')
  })

  it('has the same number of fields per row as the CSV', () => {
    const csvCols = toCSV(sampleRows).split('\r\n')[0].split(',').length
    const tsvCols = toTSV(sampleRows).split('\n')[0].split('\t').length
    expect(tsvCols).toBe(csvCols)
  })
})

// ── toJSON ────────────────────────────────────────────────────────────────────

describe('toJSON', () => {
  it('produces valid JSON', () => {
    expect(() => JSON.parse(toJSON(sampleRows))).not.toThrow()
  })

  it('parses back to an array of the same length', () => {
    const parsed = JSON.parse(toJSON(sampleRows))
    expect(parsed).toHaveLength(sampleRows.length)
  })

  it('preserves all field values round-trip', () => {
    const parsed: typeof sampleRows = JSON.parse(toJSON(sampleRows))
    expect(parsed[0].label).toBe('US West')
    expect(parsed[1].proxyStatus).toBe('unreachable')
    expect(parsed[2].browserStatus).toBe('empty')
  })

  it('is pretty-printed (has indentation)', () => {
    const json = toJSON(sampleRows)
    expect(json).toContain('\n  ')
  })
})

// ── buildExportRows ────────────────────────────────────────────────────────────

describe('buildExportRows', () => {
  const allRows = [
    { i: 0, label: 'US',  rawProxy: '1.2.3.4:8080', parsedProxy: { valid: true, host: '1.2.3.4', port: 8080 }, verification: { ip: '1.2.3.4', geo: 'US', dead: false }, displayUrl: 'https://a.com', proxyStatusKey: 'verified', browserStatusKey: 'live' },
    { i: 1, label: '',    rawProxy: '5.5.5.5:9000', parsedProxy: { valid: true, host: '5.5.5.5', port: 9000 }, verification: { ip: '', geo: '', dead: true },             displayUrl: 'https://b.com', proxyStatusKey: 'unreachable', browserStatusKey: 'error' },
    { i: 2, label: '',    rawProxy: '',              parsedProxy: null,                                          verification: undefined,                                   displayUrl: '',              proxyStatusKey: 'none', browserStatusKey: 'empty' },
  ]

  // #12 — slot numbering is 1-based everywhere user-facing (table "#", export,
  // aria-names, mirror tooltip all agree). Internal slotIndex stays 0-based; the
  // export "Slot" column is the +1 display value so a CSV row cross-references
  // to the same cell the grid + table label.
  it('exports a 1-based slot number (matches the table "#" column)', () => {
    const rows = buildExportRows(allRows)
    expect(rows[0].slot).toBe(1)
    expect(rows[1].slot).toBe(2)
    expect(rows[2].slot).toBe(3)
  })

  it('shows verified IP when proxy is alive', () => {
    const rows = buildExportRows(allRows)
    expect(rows[0].ip).toBe('1.2.3.4')
    expect(rows[0].geo).toBe('US')
  })

  it('leaves ip and geo empty when proxy is dead', () => {
    const rows = buildExportRows(allRows)
    expect(rows[1].ip).toBe('')
    expect(rows[1].geo).toBe('')
  })

  it('uses parsedProxy host:port as proxy field when valid', () => {
    const rows = buildExportRows(allRows)
    expect(rows[0].proxy).toBe('1.2.3.4:8080')
  })

  it('falls back to rawProxy when parsedProxy is null', () => {
    const rows = buildExportRows(allRows)
    expect(rows[2].proxy).toBe('')
  })

  it('filters to live-only when liveOnly=true', () => {
    const rows = buildExportRows(allRows, true)
    // liveOnly filters out 'empty' browserStatusKey
    expect(rows.every(r => r.browserStatus !== 'empty')).toBe(true)
  })

  it('includes all rows when liveOnly=false (default)', () => {
    expect(buildExportRows(allRows)).toHaveLength(3)
  })

  it('uses label as proxy display when set and proxy is valid', () => {
    // When a label is set the export still shows host:port (label is a separate column)
    const rows = buildExportRows(allRows)
    expect(rows[0].label).toBe('US')
  })
})

// ── Column selection (Export Results modal) ─────────────────────────────────────

describe('column selection', () => {
  const cols: ResultColumnKey[] = ['ip', 'geo']

  it('emits only the chosen columns (CSV header + width)', () => {
    expect(toCSV(sampleRows, cols).split('\r\n')[0]).toBe('IP,Geo')
    // A comma-free row proves the projection is exactly the two chosen columns.
    const simple = [{ slot: 0, label: '', proxy: '', ip: '9.9.9.9', geo: 'US', url: '', browserStatus: '', proxyStatus: '' }]
    expect(toCSV(simple, cols).split('\r\n')[1]).toBe('9.9.9.9,US')
  })

  it('emits only the chosen columns (TSV header)', () => {
    expect(toTSV(sampleRows, cols).split('\n')[0]).toBe('IP\tGeo')
  })

  it('projects JSON to only the chosen columns', () => {
    const parsed: Record<string, unknown>[] = JSON.parse(toJSON(sampleRows, cols))
    expect(Object.keys(parsed[0]).sort()).toEqual(['geo', 'ip'])
  })

  it('formatResults dispatches by spec.format', () => {
    expect(formatResults(sampleRows, { columns: cols, format: 'csv', liveOnly: false })).toContain('\r\n')
    expect(formatResults(sampleRows, { columns: cols, format: 'tsv', liveOnly: false })).toContain('\t')
    expect(() => JSON.parse(formatResults(sampleRows, { columns: cols, format: 'json', liveOnly: false }))).not.toThrow()
  })

  it('exposes a tooltip for every non-self-explanatory column', () => {
    // Slot is self-explanatory (no tooltip); the rest explain themselves.
    const withTooltip = RESULT_COLUMNS.filter((c) => c.tooltip)
    expect(withTooltip.length).toBeGreaterThanOrEqual(RESULT_COLUMNS.length - 1)
  })
})
